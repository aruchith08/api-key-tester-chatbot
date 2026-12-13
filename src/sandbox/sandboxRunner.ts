import type { GeneratedFile } from '../types/chat';
import { runtimeUrl, isRuntimeMessage, collectRuntimeFiles } from './runtimeProtocol';

export interface ExecutionResult {
  success: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  files: GeneratedFile[];
  error?: string;
}

const failure = (error: string): ExecutionResult => ({ success: false, stdout: '', stderr: '', durationMs: 0, files: [], error });
const bounded = (input: unknown) => typeof input === 'string' ? input.slice(0, 65_536) : '';

class SandboxRunner {
  private cancel: ((reason: string) => void) | null = null;

  async runPython(code: string, onProgress?: (message: string) => void, timeoutMs = 90_000, signal?: AbortSignal): Promise<ExecutionResult> {
    if (signal?.aborted) return failure('Execution cancelled.');
    if (this.cancel) return failure('Python is already running. Stop it or wait for it to finish.');
    if (typeof code !== 'string' || !code.trim() || code.length > 100_000) return failure('Python code must contain 1–100,000 characters.');
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return failure('Invalid execution timeout.');
    if (typeof window === 'undefined') return failure('Python requires a configured browser runtime.');
    let url: URL;
    try { url = runtimeUrl(import.meta.env.VITE_ARH_RUNTIME_URL, window.location.origin); }
    catch (error) { return failure(error instanceof Error ? error.message : 'Runtime is not configured.'); }
    if (code.length > 500 || code.split('\n').length > 8) {
      const approved = await this.review(code, signal);
      if (!approved) return failure(signal?.aborted ? 'Execution cancelled.' : 'Execution declined.');
      if (this.cancel) return failure('Python is already running.');
    } else if (!window.confirm('Run this Python code on the dedicated ARH runtime? Never include secrets.\n\n' + code)) {
      return failure('Execution declined.');
    }
    if (signal?.aborted) return failure('Execution cancelled.');

    const id = crypto.randomUUID();
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'ARH Python execution';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.referrerPolicy = 'no-referrer';
    url.hash = new URLSearchParams({parent: window.location.origin, id}).toString();
    const started = Date.now();
    const origin = url.origin;

    return new Promise<ExecutionResult>(resolve => {
      let done = false;
      let sent = false;
      const finish = (result: ExecutionResult) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener('message', receive);
        signal?.removeEventListener('abort', abort);
        frame.remove();
        this.cancel = null;
        resolve(result);
      };
      const cancel = (reason: string) => {
        try { frame.contentWindow?.postMessage({ protocol: 'arh-runtime-v1', type: 'CANCEL', id }, origin); } catch {}
        finish(failure(reason));
      };
      const abort = () => cancel('Execution cancelled.');
      const timer = setTimeout(() => cancel('Runtime timed out or unavailable.'), Math.min(timeoutMs, 90_000));
      const receive = (event: MessageEvent) => {
        if (done || !isRuntimeMessage(event, origin, frame.contentWindow, id)) return;
        const data = event.data;
        if (data.type === 'READY' && !sent) {
          sent = true;
          try { frame.contentWindow?.postMessage({ protocol: 'arh-runtime-v1', type: 'RUN', id, code }, origin); }
          catch { cancel('Could not contact runtime.'); }
        } else if (sent && data.type === 'STATUS') {
          onProgress?.(bounded(data.message).slice(0, 200));
        } else if (data.type === 'ERROR') {
          finish({ ...failure(bounded(data.error) || 'Runtime failed.'), stdout: bounded(data.stdout), stderr: bounded(data.stderr), durationMs: Date.now() - started });
        } else if (sent && data.type === 'SUCCESS') {
          try {
            finish({ success: true, stdout: bounded(data.stdout), stderr: bounded(data.stderr), durationMs: Date.now() - started, files: collectRuntimeFiles(data.files) });
          } catch { cancel('Runtime returned invalid output.'); }
        }
      };
      this.cancel = cancel;
      window.addEventListener('message', receive);
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) { abort(); return; }
      try {
        onProgress?.('Connecting to isolated runtime…');
        frame.src = url.href;
        document.body.appendChild(frame);
      } catch { cancel('Could not initialize runtime.'); }
    });
  }

  private review(code: string, signal?: AbortSignal): Promise<boolean> {
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.setAttribute('aria-label', 'Review Python code');
      dialog.style.cssText = 'margin:auto;width:min(92vw,760px);background:#151817;color:#f2f4f1;padding:20px;border:1px solid #4d5551;border-radius:16px';
      const title = document.createElement('h2');
      title.textContent = 'Review Python code before running';
      const note = document.createElement('p');
      note.textContent = 'Only this script goes to the isolated runtime. Check every line for secrets and unexpected actions.';
      const source = document.createElement('pre');
      source.style.cssText = 'max-height:52vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:#111312;padding:12px;margin:16px 0';
      source.tabIndex = 0;
      source.textContent = code;
      const decline = document.createElement('button');
      const approve = document.createElement('button');
      decline.textContent = 'Cancel';
      decline.autofocus = true;
      approve.textContent = 'Run Python';
      approve.style.cssText = 'margin-left:20px;color:#58e6a9';
      let done = false;
      const finish = (allowed: boolean) => {
        if (done) return;
        done = true;
        signal?.removeEventListener('abort', cancel);
        this.cancel = null;
        dialog.remove();
        resolve(allowed);
      };
      const cancel = () => finish(false);
      this.cancel = cancel;
      signal?.addEventListener('abort', cancel, { once: true });
      decline.onclick = cancel;
      approve.onclick = () => finish(true);
      dialog.oncancel = cancel;
      dialog.onclose = cancel;
      dialog.append(title, note, source, decline, approve);
      try { document.body.append(dialog); dialog.showModal(); }
      catch { cancel(); }
    });
  }

  terminate(reason = 'Execution cancelled.') { this.cancel?.(reason); }
}
export const sandboxRunner = new SandboxRunner();
