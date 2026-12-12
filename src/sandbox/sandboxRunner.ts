import type { GeneratedFile } from '../types/chat';

export interface ExecutionResult {
  success: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  files: GeneratedFile[];
  error?: string;
}

const failure = (error: string, durationMs = 0): ExecutionResult => ({ success: false, stdout: '', stderr: error, durationMs, files: [], error });

class SandboxRunner {
  private worker: Worker | null = null;
  private pending: { id: string; finish: (result: ExecutionResult) => void } | null = null;

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./pyodideWorker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    return worker;
  }

  async runPython(code: string, onProgress?: (message: string) => void, timeoutMs = 90_000, signal?: AbortSignal): Promise<ExecutionResult> {
    if (signal?.aborted) return failure('Execution cancelled.');
    if (this.pending) return failure('Python is already running. Stop it or wait for it to finish.');
    if (typeof code !== 'string' || !code.trim() || code.length > 100_000) return failure('Python code must contain 1–100,000 characters.');
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return failure('Invalid execution timeout.');
    const started = Date.now();
    let worker: Worker;
    try { worker = this.getWorker(); }
    catch { return failure('Could not start the Python worker.'); }
    const id = crypto.randomUUID();
    return new Promise<ExecutionResult>(resolve => {
      let done = false;
      const finish = (result: ExecutionResult) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        this.pending = null;
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        resolve(result);
      };
      const abort = () => this.terminate('Execution cancelled.');
      const timer = setTimeout(() => this.terminate('Execution timed out.'), Math.min(timeoutMs, 90_000));
      this.pending = { id, finish };
      worker.onmessage = (event: MessageEvent) => {
        if (done || this.worker !== worker) return;
        const data = event.data;
        if (data?.type === 'STATUS') {
          onProgress?.(String(data.message));
          return;
        }
        if (data?.id !== id) return;
        if (data.type === 'ERROR') {
          finish({ ...failure(String(data.error || 'Execution failed'), data.durationMs || Date.now() - started), stdout: data.stdout || '', stderr: data.stderr || '' });
        } else if (data.type === 'SUCCESS') {
          const files: GeneratedFile[] = [];
          try {
            for (const file of data.files || []) {
              const blob = new Blob([file.data], { type: file.mimeType });
              files.push({ name: file.name, url: URL.createObjectURL(blob), size: blob.size, mimeType: blob.type, createdAt: Date.now() });
            }
            finish({ success: true, stdout: data.stdout || '', stderr: data.stderr || '', durationMs: data.durationMs || Date.now() - started, files });
          } catch {
            files.forEach(file => URL.revokeObjectURL(file.url));
            this.terminate('Could not collect generated files.');
          }
        }
      };
      worker.onerror = () => this.terminate('Python worker failed.');
      worker.onmessageerror = () => this.terminate('Invalid Python worker response.');
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) { abort(); return; }
      try {
        onProgress?.('Preparing Python sandbox…');
        worker.postMessage({ type: 'RUN', id, code });
      } catch { this.terminate('Could not send code to Python worker.'); }
    });
  }

  terminate(reason = 'Execution cancelled.') {
    const pending = this.pending;
    this.worker?.terminate();
    this.worker = null;
    pending?.finish(failure(reason));
  }
}

export const sandboxRunner = new SandboxRunner();
