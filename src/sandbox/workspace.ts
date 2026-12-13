import type { GeneratedFile } from '../types/chat';

// Local artifact library. Never pass the API key, request headers, or app state here.
const DB = 'arh-artifacts-v1';
const STORE = 'files';
export const MAX_ARTIFACT_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
const MAX_FILES = 200;

export interface SavedArtifact {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
  blob: Blob;
}

function openWorkspace(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Browser file storage is unavailable.'));
      return;
    }
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open saved files.'));
    request.onblocked = () => reject(new Error('Close other ARH tabs and try again.'));
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore, done: (value: T) => void, fail: (error: Error) => void) => void): Promise<T> {
  const db = await openWorkspace();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let value: T;
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error ?? new Error('File storage failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('File storage was cancelled.'));
      action(tx.objectStore(STORE), result => { value = result; }, error => {
        reject(error);
        tx.abort();
      });
    });
  } finally {
    db.close();
  }
}

export function safeArtifactName(name: string): boolean {
  return typeof name === 'string' && name.length > 0 && name.length <= 160 &&
    name.trim() === name && name !== '.' && name !== '..' && !name.endsWith('.') &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) &&
    !/[<>:"|?*\u202a-\u202e\u2066-\u2069]/.test(name) &&
    !/[\\/\u0000-\u001f\u007f]/.test(name);
}

export async function saveArtifact(file: GeneratedFile): Promise<string> {
  if (!safeArtifactName(file.name)) throw new Error('Invalid file name.');
  if (!Number.isFinite(file.size) || file.size < 0 || file.size > MAX_ARTIFACT_BYTES) {
    throw new Error('Saved files must be at most 10 MB each.');
  }
  const url = new URL(file.url);
  if (url.protocol !== 'blob:' || url.origin !== location.origin) {
    throw new Error('Only files generated in this ARH session can be saved.');
  }
  const response = await fetch(url.href);
  if (!response.ok) throw new Error('This file is no longer available.');
  const blob = await response.blob();
  if (blob.size > MAX_ARTIFACT_BYTES) throw new Error('File exceeds the 10 MB limit.');
  const id = crypto.randomUUID();
  const record: SavedArtifact = { id, name: file.name, mimeType: blob.type || file.mimeType, size: blob.size, createdAt: Date.now(), blob };
  return transaction<string>('readwrite', (store, done, fail) => {
    const existing = store.getAll();
    existing.onsuccess = () => {
      const rows = existing.result as SavedArtifact[];
      if (rows.length >= MAX_FILES || rows.reduce((sum, row) => sum + row.size, 0) + blob.size > MAX_TOTAL_BYTES) {
        fail(new Error('Saved files are full (200 files or 100 MB). Delete files and retry.'));
        return;
      }
      const add = store.add(record);
      add.onsuccess = () => done(id);
    };
  });
}

export function listSavedArtifacts(): Promise<SavedArtifact[]> {
  return transaction<SavedArtifact[]>('readonly', (store, done) => {
    const request = store.getAll();
    request.onsuccess = () => done((request.result as SavedArtifact[]).sort((a, b) => b.createdAt - a.createdAt));
  });
}

export function deleteSavedArtifact(id: string): Promise<void> {
  return transaction<void>('readwrite', (store, done) => {
    const request = store.delete(id);
    request.onsuccess = () => done(undefined);
  });
}

export function downloadSavedArtifact(file: SavedArtifact): void {
  // Force a download, not navigation to potentially active content.
  const url = URL.createObjectURL(new Blob([file.blob], { type: 'application/octet-stream' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
