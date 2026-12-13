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
    if (!window.confirm('Run this Python code on the dedicated ARH runtime? It receives only the script, not your API key. Review the code in chat before approving.\n\n' + code.slice(0, 1500) + (code.length > 1500 ? '\n… (preview truncated)' : ''))) return failure('Execution declined.');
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

  terminate(reason = 'Execution cancelled.') { this.cancel?.(reason); }
}
export const sandboxRunner = new SandboxRunner();
