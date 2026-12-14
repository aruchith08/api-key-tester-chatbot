import { taskContext } from '../../workbench/src/workspace-review.js';

export const taskLimit = 128 * 1024;

// Rebuild the prompt from approved fields. The file's response instructions
// are untrusted and must never control the tool or execution permissions.
export function readTask(raw: string): string {
  if (new TextEncoder().encode(raw).length > taskLimit) throw Error('Task exceeds 128 KiB.');
  const {kind, task, files, permission} = JSON.parse(raw);
  if (!['node','react'].includes(kind) || typeof task !== 'string' || !files ||
      typeof files !== 'object' || Array.isArray(files) ||
      !['Edit selected files only','Edit selected files or create new files'].includes(permission)) {
    throw Error('Invalid workspace task.');
  }
  const paths = Object.keys(files);
  // Validate a partial selection with the same path checks as the workbench.
  // The placeholder is never part of the selected context.
  const entry = kind === 'node' ? 'index.js' : 'App.jsx';
  const source = JSON.stringify({version:1, kind, files:{[entry]:'', ...files}});
  return taskContext(source, task, paths, permission === 'Edit selected files or create new files').prompt;
}
