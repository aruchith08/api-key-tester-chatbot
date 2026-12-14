import { PythonLab } from './PythonLab';
import { AgentTaskImport } from './AgentTaskImport';
import { useRef, useState } from 'react';
import { CodeXml, Database, FileCode2, PanelsTopLeft, X } from 'lucide-react';
import { runtimeUrl } from '../../sandbox/runtimeProtocol';

const tools = [
  {
    label: 'Web workbench', raw: import.meta.env.VITE_ARH_WEB_WORKBENCH_URL, icon: PanelsTopLeft,
    description: 'Edit files, save drafts and export Git patches. Review and run React or JavaScript in isolation. Use run js in the Node.js tab for local CommonJS files.',
    prompt: 'Draft an App.jsx and a local Counter.tsx for the ARH interactive React preview. Use React hooks, simple text and buttons with onClick. Avoid network, DOM APIs and third-party packages.',
  },
  {
    label: 'Data workbench', raw: import.meta.env.VITE_ARH_DATA_WORKBENCH_URL, icon: Database,
    description: 'Query DuckDB or PostgreSQL, extract PDF text, run English OCR and preview Mermaid, GeoJSON or OBJ files.',
    prompt: 'Write a self-contained SQL example using VALUES and GROUP BY that runs in both DuckDB and PostgreSQL.',
  },
  {
    label: 'Python runtime', raw: import.meta.env.VITE_ARH_RUNTIME_URL, icon: FileCode2,
    description: 'Use Agent mode to request Python and NumPy in isolation. Review the code and approve each run separately.',
    prompt: 'Write a short NumPy script to compare the mean and median of a synthetic dataset. Explain the results.',
  },
];

export function WorkbenchLink({ onDraft }: { onDraft: (prompt: string) => void }) {
  const [session, reset] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const urls = tools.map(({ raw }) => {
    try { return runtimeUrl(raw, window.location.origin); } catch { return null; }
  });
  const destinations = urls.map(url =>
    url && urls.filter(other => other?.origin === url.origin).length === 1 ? url.href : null
  );

  return <>
    {tools.map(({ label }, i) => label !== 'Python runtime' && destinations[i] && (
      <a key={label} href={destinations[i]} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center px-2 text-xs text-neutral-300 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2">
        {label} ↗
      </a>
    ))}
    <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}
      className="inline-flex items-center gap-1.5 min-h-11 px-2 text-xs text-[#58e6a9] hover:text-white">
      <CodeXml size={16} aria-hidden /> Tools
    </button>
    <dialog ref={dialog} onClose={() => reset(n => n + 1)} aria-labelledby="tools-heading"
      className="m-auto w-[min(92vw,480px)] max-h-[85dvh] overflow-y-auto rounded-2xl bg-[#151918] border border-[#363e3b] text-left text-[#f2f4f1] p-5 backdrop:bg-black/70">
      <div className="flex items-center justify-between">
        <h2 id="tools-heading" className="font-semibold text-lg">Workspace tools</h2>
        <button type="button" aria-label="Close tools" className="p-2" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </div>
      <p className="mb-4 text-sm text-[#a2aba6]">Add a starter to your draft. Nothing is sent or run until you choose.</p>
      {tools.map(({ label, description, prompt, icon: Icon }, i) => (
        <section key={label} className="border-t border-[#363e3b] py-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Icon size={16} className="text-[#58e6a9]" aria-hidden />
            <h3 className="font-medium text-sm">{label}</h3>
            <span className="ml-auto text-xs text-[#a2aba6]">{destinations[i] ? 'Configured' : 'Unavailable'}</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#a2aba6]">{description}</p>
          <button type="button" aria-label={'Add starter for ' + label}
            className="text-xs text-[#58e6a9] min-h-10 hover:underline"
            onClick={() => { dialog.current?.close(); onDraft(prompt); }}>+ Add starter</button>
          {label === "Python runtime" && destinations[i] && <PythonLab key={session} />}
        </section>
      ))}
      <button type="button" className="rounded-xl border border-[#363e3b] px-3 py-2 text-sm hover:border-[#58e6a9]"
        onClick={() => {
          dialog.current?.close();
          onDraft('Draft a JSON change proposal for manual review in ARH Web workbench. Return only JSON with this shape: {"version":1,"kind":"react","changes":[{"path":"Example.jsx","before":null,"after":"file text"}]}. Use exact original text for before, null for a missing file, and null for after to delete. Ask for missing context. Do not include secrets or package manifests. Requested change: ');
        }}>Draft a React file change</button>
      <AgentTaskImport key={session} onDraft={text=>{dialog.current?.close();onDraft(text);}} />
    </dialog>
  </>;
}
