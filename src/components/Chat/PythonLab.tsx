import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { sandboxRunner, type ExecutionResult } from '../../sandbox/sandboxRunner';

const example = `import csv, io, json
from pathlib import Path
import numpy as np

# Use a numeric JSON list or the first column of a CSV with a header.
if FORMAT == "json":
    values = json.loads(DATA)
elif FORMAT == "csv":
    rows = csv.reader(io.StringIO(DATA))
    next(rows)
    values = [float(row[0]) for row in rows if row]
else:
    values = [4, 12, 7, 19, 15]

x = np.asarray(values, dtype=float)
if x.ndim != 1 or not x.size or not np.isfinite(x).all():
    raise ValueError("Expected a nonempty list of finite numbers")
summary = dict(count=int(x.size), mean=float(x.mean()), median=float(np.median(x)))
print("Rows:", x.size, "Mean:", summary["mean"])
print("ARH_PLOT", json.dumps(x[:256].tolist()))
Path("summary.json").write_text(json.dumps(summary, indent=2))
`;

function Plot({ stdout }: { stdout: string }) {
  const line = stdout.split('\n').find(row => row.startsWith('ARH_PLOT '));
  if (!line) return null;
  try {
    const values = JSON.parse(line.slice(9));
    if (!Array.isArray(values) || !values.length || values.length > 256 ||
        !values.every(n => Number.isFinite(n) && Math.abs(n) <= 1e100)) throw Error();
    const high = Math.max(...values), low = Math.min(...values);
    return <figure>
      <svg viewBox="0 0 520 130" role="img" aria-label="Python series" className="w-full bg-black/30 rounded-lg">
        <polyline stroke="currentColor" className="text-[#58e6a9]" fill="none" strokeWidth="2"
          points={values.map((n,i) => `${10 + i * 500 / Math.max(1, values.length - 1)},${high === low ? 65 : 10 + 110 * ((high - n) / (high - low))}`).join(' ')} />
        {values.length === 1 && <circle cx="10" cy="65" r="3" fill="currentColor" />}
      </svg>
      <figcaption>{values.length} points · Min {low} · Max {high}</figcaption>
    </figure>;
  } catch {
    return <p>Plot requires 1–256 finite numbers with magnitude at most 1e100.</p>;
  }
}

function release(result?: ExecutionResult) {
  result?.files.forEach(file => URL.revokeObjectURL(file.url));
}

export function PythonLab() {
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef<AbortController | null>(null);
  const output = useRef<ExecutionResult | undefined>(undefined);
  const [result, setResult] = useState<ExecutionResult>();
  const [code, setCode] = useState(example);
  const [input, setInput] = useState({ format: '', text: '' });
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const version = useRef(0);

  function clear() {
    release(output.current);
    output.current = undefined;
    setResult(undefined);
    setStatus('');
  }
  function dispose() {
    version.current++;
    current.current?.abort();
    current.current = null;
    release(output.current);
    output.current = undefined;
  }
  useEffect(() => dispose, []);

  async function attach(file?: File) {
    const id = ++version.current;
    clear();
    setInput({ format: '', text: '' });
    setReading(!!file);
    if (!file) return;
    try {
      const format = /\.(csv|json)$/i.exec(file.name)?.[1].toLowerCase();
      if (!format || !file.size || file.size > 32768) throw Error();
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (format === 'json') JSON.parse(text);
      if (version.current === id) setInput({ format, text });
    } catch {
      if (version.current === id) setStatus('Choose a nonempty UTF-8 CSV or valid JSON file up to 32 KiB.');
    } finally {
      if (version.current === id) setReading(false);
    }
  }

  // Pass data as a quoted string literal. Never insert a filename or evaluate imported text.
  const literal = JSON.stringify(input.text).replace(/[\u0085\u2028-\u202e\u2066-\u2069]/g,
    ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  const source = `# Python lab\n# Approved input follows.\n\nFORMAT = "${input.format}"\nDATA = ${literal}\n\n# Editor source\n\n${code}`;
  async function run() {
    if (current.current || reading || !code.trim() || source.length > 100000) return;
    clear();
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setStatus('Awaiting approval…');
    try {
      const result = await sandboxRunner.runPython(source, setStatus, 90000, controller.signal);
      if (current.current !== controller) { release(result); return; }
      output.current = result;
      setResult(result);
      setStatus(result.success ? `Completed in ${result.durationMs} ms` : result.error || 'Execution failed.');
    } catch {
      if (current.current === controller) setStatus('Could not start the isolated runtime.');
    } finally {
      if (current.current === controller) {
        current.current = null;
        setBusy(false);
      }
    }
  }

  const button = 'rounded-lg border border-[#363e3b] px-3 py-2 hover:border-[#58e6a9] disabled:opacity-50';
  return <>
    <button type="button" className="ml-3 text-xs text-[#58e6a9] hover:underline" aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}>Open Python lab</button>
    <dialog ref={dialog} aria-label="Python lab" onClose={() => {
      dispose(); setResult(undefined); setStatus(''); setReading(false); setBusy(false); setInput({ format: '', text: '' }); setCode(example);
    }} className="m-auto w-[min(94vw,760px)] max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#151918] border border-[#363e3b] text-[#f2f4f1] p-5 backdrop:bg-black/70 text-sm space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-lg">Python lab</h2>
        <button type="button" aria-label="Close Python lab" className="p-2" onClick={() => dialog.current?.close()}><X size={18}/></button>
      </div>
      <p className="text-[#a2aba6]">Python + NumPy · No pandas or package installs. Each approved run sends the script and attached data to the isolated runtime for up to 90 seconds. Keep secrets out. Closing clears this session.</p>
      <label className="block">Optional CSV or JSON · UTF-8 up to 32 KiB
        <input aria-label="Python input file" className="block w-full my-2 file:mr-3 file:text-[#58e6a9]" type="file"
          disabled={busy} accept=".csv,.json" onChange={e => { void attach(e.target.files?.[0]); e.target.value = ''; }}/>
      </label>
      {input.format && <details>
        <summary>DATA · {input.format} · {input.text.length} characters</summary>
        <pre className="max-h-36 overflow-auto">{input.text}</pre>
        <button type="button" disabled={busy} className={button} onClick={() => void attach()}>Remove input</button>
      </details>}
      <textarea aria-label="Python source" spellCheck={false} autoCapitalize="off" disabled={busy}
        className="block w-full h-[32dvh] bg-black/40 rounded-lg p-3 font-mono text-sm whitespace-pre overflow-auto"
        maxLength={100000} value={code} onChange={e => {clear(); setCode(e.target.value);}}/>
      <p className="text-xs text-[#a2aba6]">Use DATA for text and FORMAT for the extension. Print ARH_PLOT followed by a JSON array of up to 256 numbers to draw a line.</p>
      <div className="flex flex-wrap gap-3 items-center">
        {busy ? <button type="button" className={button} onClick={() => current.current?.abort()}>Stop Python</button>
          : <button type="button" className={button + ' text-[#58e6a9]'} disabled={reading || !code.trim() || source.length > 100000}
              onClick={run}>Review and run</button>}
        <span role="status" className="whitespace-pre-wrap break-words max-w-full">{source.length > 100000 ? 'Combined source exceeds 100,000 characters.' : status}</span>
      </div>
      {result && <>
        <Plot stdout={result.stdout}/>
        <pre aria-label="Python output" className="max-h-48 overflow-auto">{result.stdout}</pre>
        {result.stderr && <pre className="max-h-48 overflow-auto text-red-300">{result.stderr}</pre>}
        {result.files.map((file,i) => <button type="button" className={button + ' max-w-full break-all'} key={i} onClick={() => {
          const a = document.createElement('a');
          a.href = file.url;
          a.download = file.name;
          a.click();
        }}>Download {file.name} ({file.size} B)</button>)}
      </>}
    </dialog>
  </>;
}
