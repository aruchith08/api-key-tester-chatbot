// These are pure validators. Never import a worker, engine or guest code into chat.
import { parseProject } from '../../workbench/src/project.js';
import { useDayJS } from '../../workbench/src/react-contract.js';
import { sandboxRunner } from './sandboxRunner';
import type { ExecutionResult } from './sandboxRunner';
import { safeArtifactName } from './workspace';

const TEXT_TYPES: Record<string, string> = {
  txt: 'text/plain', md: 'text/markdown', json: 'application/json',
  csv: 'text/csv', tsv: 'text/tab-separated-values', mmd: 'text/plain',
  py: 'text/plain', js: 'text/plain', ts: 'text/plain', jsx: 'text/plain', tsx: 'text/plain', sql: 'text/plain',
  css: 'text/plain', geojson: 'text/plain', obj: 'text/plain', arhapp: 'text/plain'
};
const MAX_TEXT_BYTES = 1024 * 1024;

export const ARTIFACT_TOOL_NAME = 'create_text_artifact';

export function validateTextArtifact(args: unknown): { name: string; content: string; mimeType: string } {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Expected an object.');
  const { name, content } = args as Record<string, unknown>;
  if (typeof name !== 'string' || !safeArtifactName(name) || typeof content !== 'string') {
    throw new Error('A safe file name and string content are required.');
  }
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (!Object.prototype.hasOwnProperty.call(TEXT_TYPES, ext)) throw new Error('Unsupported text file type.');
  if (new TextEncoder().encode(content).byteLength > MAX_TEXT_BYTES) throw new Error('Text artifact exceeds 1 MB.');
  if ((ext === 'geojson' || ext === 'obj') && new TextEncoder().encode(content).byteLength > 524288) throw new Error('Geometry exceeds 512 KiB.');
  if (ext === 'json' || ext === 'geojson') JSON.parse(content);
  if (ext === 'arhapp') {
    const project = parseProject(content);
    if (project.kind === 'react') useDayJS(project.files);
  }
  return { name, content, mimeType: TEXT_TYPES[ext] };
}

export function failedExecution(message: string): ExecutionResult {
  return { success: false, stdout: '', stderr: '', durationMs: 0, files: [], error: message };
}

export async function executeAgentTool(name: string, raw: string, signal?: AbortSignal, onProgress?: (message: string) => void): Promise<ExecutionResult> {
  try {
    if (signal?.aborted) return failedExecution('Execution cancelled.');
    const args: unknown = JSON.parse(raw);
    if (name === 'execute_python') {
      if (!args || typeof args !== 'object' || typeof (args as { code?: unknown }).code !== 'string') return failedExecution('Python requires a code string.');
      return await sandboxRunner.runPython((args as { code: string }).code, onProgress, 90_000, signal);
    }
    if (name === ARTIFACT_TOOL_NAME) {
      const start = performance.now();
      const artifact = validateTextArtifact(args);
      const blob = new Blob([artifact.content], { type: artifact.mimeType });
      return { success: true, stdout: 'Created ' + artifact.name, stderr: '', durationMs: Math.round(performance.now() - start), files: [{ name: artifact.name, mimeType: artifact.mimeType, url: URL.createObjectURL(blob), size: blob.size, createdAt: Date.now() }] };
    }
    return failedExecution('Unknown or disabled tool: ' + name);
  } catch (e) {
    return failedExecution(e instanceof Error ? e.message : 'Tool execution failed.');
  }
}
