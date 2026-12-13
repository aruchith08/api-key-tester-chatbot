import { safeArtifactName } from './workspace';
import type { GeneratedFile } from '../types/chat';

export function runtimeUrl(raw: string | undefined, appOrigin: string): URL {
  if (!raw) throw new Error('Python runtime is not configured. Set VITE_ARH_RUNTIME_URL to the dedicated runtime host.');
  const url = new URL(raw);
  const app = new URL(appOrigin);
  const loopback = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
  const local = loopback(url.hostname) && loopback(app.hostname);
  if (url.origin === app.origin || (!local && url.hostname === app.hostname) ||
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Runtime must be a dedicated HTTPS origin (different localhost port allowed for development), with no path or credentials.');
  }
  return url;
}

export function isRuntimeMessage(event: Pick<MessageEvent, 'origin' | 'source' | 'data'>, origin: string, source: MessageEventSource | null, id: string): boolean {
  return source !== null && event.origin === origin && event.source === source &&
    event.data !== null && typeof event.data === 'object' &&
    event.data.protocol === 'arh-runtime-v1' && event.data.id === id;
}

const MIME: Record<string, string> = {
  txt: 'text/plain', csv: 'text/csv', tsv: 'text/tab-separated-values', json: 'application/json',
  md: 'text/plain', py: 'text/plain', js: 'text/plain', ts: 'text/plain', sql: 'text/plain',
  html: 'text/plain', htm: 'text/plain', svg: 'text/plain',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  pdf: 'application/pdf', zip: 'application/zip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

export function collectRuntimeFiles(raw: unknown): GeneratedFile[] {
  if (!Array.isArray(raw) || raw.length > 50) throw new Error('Invalid runtime file list.');
  let total = 0;
  const files: GeneratedFile[] = [];
  try {
    for (const item of raw) {
      if (!item || !safeArtifactName(item.name) || !(item.data instanceof ArrayBuffer) ||
          item.data.byteLength > 10 * 1024 * 1024) throw new Error('Invalid runtime file.');
      total += item.data.byteLength;
      if (total > 25 * 1024 * 1024) throw new Error('Runtime files exceed 25 MB.');
      const ext = item.name.split('.').pop()?.toLowerCase() || '';
      const type = Object.prototype.hasOwnProperty.call(MIME, ext) ? MIME[ext] : 'application/octet-stream';
      const blob = new Blob([item.data], { type });
      files.push({name: item.name, url: URL.createObjectURL(blob), mimeType: type, size: blob.size, createdAt: Date.now()});
    }
    return files;
  } catch (err) {
    files.forEach(file => URL.revokeObjectURL(file.url));
    throw err;
  }
}
