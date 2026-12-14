import { useRef, useState } from 'react';
import { readTask, taskLimit } from '../../sandbox/agentTask';

export function AgentTaskImport({onDraft}: {onDraft: (text: string) => void}) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const generation = useRef(0);
  async function load(file?: File) {
    const id = ++generation.current;
    setError('');
    setPreview('');
    if (!file) return;
    if (file.size > taskLimit) {
      setError('Choose a task no larger than 128 KiB.');
      return;
    }
    try {
      const text = readTask(new TextDecoder('utf-8', {fatal:true}).decode(await file.arrayBuffer()));
      if (generation.current === id) setPreview(text);
    } catch {
      if (generation.current === id) setError('Invalid or sensitive task. Check the selection in Web workbench.');
    }
  }
  return <section className="mt-4 border-t border-[#363e3b] pt-4 text-sm">
    <label className="block font-medium">Import agent task
      <input type="file" accept=".json" className="mt-2 block w-full text-xs file:mr-2 file:rounded-lg file:border file:border-[#363e3b] file:px-3 file:py-2"
        onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
    <p className="mt-2 text-xs text-[#a2aba6]">Choose the task exported from Web workbench. Review every selected file. Sending the draft shares its contents with your provider.</p>
    {error && <p role="alert" className="mt-2 text-red-300">{error}</p>}
    {preview && <>
      <pre aria-label="Review task context" className="my-3 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#101413] p-3 text-xs select-text">{preview}</pre>
      <button type="button" className="min-h-10 text-[#58e6a9]" onClick={()=>onDraft(preview)}>Add reviewed task to draft</button>
      <button type="button" className="ml-4 min-h-10 text-[#a2aba6]" onClick={()=>void load()}>Discard task</button>
    </>}
  </section>;
}
