export interface WorkspaceProject {
  version: 1;
  kind: 'react' | 'node';
  files: Record<string,string>;
  directories?: string[];
}
export function parseProject(text: string): WorkspaceProject;
export function editProject(source: string,kind: WorkspaceProject['kind'],path: string,content: string,operation?: 'write'|'add'|'remove'): string;
export function downloadText(name: string,text: string): void;
export const sampleReact: string;
export const sampleNode: string;
