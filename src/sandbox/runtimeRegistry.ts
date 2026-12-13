import { sandboxRunner } from './sandboxRunner';
import type { ExecutionResult } from './sandboxRunner';
import { safeArtifactName } from './workspace';

const TEXT_TYPES: Record<string, string> = {
  txt: 'text/plain', md: 'text/markdown', json: 'application/json',
  csv: 'text/csv', tsv: 'text/tab-separated-values', mmd: 'text/plain',
  py: 'text/plain', js: 'text/plain', ts: 'text/plain', sql: 'text/plain',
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
    const p = JSON.parse(content);
    if (p?.version !== 1 || !['react','node'].includes(p.kind) || !p.files || typeof p.files !== 'object' || Array.isArray(p.files)) throw new Error('Invalid ARH project.');
    const entries = Object.entries(p.files);
    if (!entries.length || entries.length > 40 || entries.some(([path,value])=>path.length > 160 || typeof value !== 'string' || !path.split('/').every(part=>/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(part) && !['constructor','prototype','__proto__','node_modules'].includes(part.toLowerCase()) && !part.endsWith('.')))) throw new Error('Invalid project files.');
    const names = new Set(Object.keys(p.files).map(path=>path.toLowerCase()));
    if(names.size!==entries.length)throw new Error('Duplicate project path.');
    for (const name of names) {
      const segments = name.split('/');
      for (let i=1;i<segments.length;i++) if (names.has(segments.slice(0,i).join('/'))) throw new Error('Conflicting project paths.');
    }
    if (p.kind==='react'&&[...names].some(name=>name==='package.json'||name.endsWith('/package.json'))) throw new Error('Custom React package manifests are disabled.');
    if (p.kind==='react'&&!Object.hasOwn(p.files,'App.jsx')&&!Object.hasOwn(p.files,'App.js') || p.kind==='node'&&!Object.hasOwn(p.files,'index.js')) throw new Error('Missing project entry file.');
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
