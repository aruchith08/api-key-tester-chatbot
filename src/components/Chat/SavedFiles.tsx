import { useEffect, useRef, useState } from 'react';
import { FolderOpen, Download, Trash2, X } from 'lucide-react';
import { listSavedArtifacts, downloadSavedArtifact, deleteSavedArtifact } from '../../sandbox/workspace';
import type { SavedArtifact } from '../../sandbox/workspace';

export function SavedFiles() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<SavedArtifact[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  async function refresh() {
    setBusy(true);
    setError('');
    try { setFiles(await listSavedArtifacts()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load saved files.'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      void refresh();
    }
  }, [open]);

  async function remove(id: string) {
    setBusy(true);
    try {
      await deleteSavedArtifact(id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete file.');
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-1.5 px-2 text-xs text-neutral-400 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 rounded-lg">
        <FolderOpen className="w-4 h-4" aria-hidden="true" /> Saved files
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-labelledby="arh-saved-files-title"
        className="w-[calc(100%-24px)] max-w-lg max-h-[85dvh] overflow-auto rounded-2xl border border-[#343439] bg-[#121214] text-[#EDEDED] p-0 backdrop:bg-black/75">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-[#232326]">
          <div>
            <h2 id="arh-saved-files-title" className="text-lg font-semibold">Saved files</h2>
            <p className="mt-1 text-sm text-neutral-400">Files you chose to keep in this browser. Download backups before clearing browser data.</p>
          </div>
          <button type="button" aria-label="Close saved files" onClick={() => dialog.current?.close()} className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg hover:bg-white/5 focus-visible:outline focus-visible:outline-2">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          {error && <p role="alert" className="text-sm text-red-300">{error} <button type="button" onClick={() => void refresh()} className="underline">Retry</button></p>}
          {busy && <p role="status" className="text-sm text-neutral-400">Loading saved files…</p>}
          {!busy && !error && files.length === 0 && <p className="text-sm text-neutral-400">No saved files yet. Use Save on a generated file to keep it here.</p>}
          {files.map(file => (
            <div key={file.id} className="flex items-center gap-2 border-b border-[#232326] pb-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm break-all">{file.name}</p>
                <p className="text-xs text-neutral-400">{(file.size / 1024).toFixed(1)} KB · {new Date(file.createdAt).toLocaleDateString()}</p>
              </div>
              <button type="button" title="Download" aria-label={'Download ' + file.name} onClick={() => downloadSavedArtifact(file)} className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-white/5 focus-visible:outline focus-visible:outline-2"><Download className="w-4 h-4" /></button>
              <button type="button" title="Delete" aria-label={'Delete ' + file.name} disabled={busy} onClick={() => { if (window.confirm('Delete this saved copy?')) void remove(file.id); }} className="w-11 h-11 flex items-center justify-center rounded-lg text-neutral-400 hover:text-red-300 focus-visible:outline focus-visible:outline-2 disabled:opacity-50"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <p className="text-xs text-neutral-400">Local storage only · 10 MB per file · 100 MB total. No cloud sync.</p>
        </div>
      </dialog>
    </>
  );
}
