export const lockPath: 'arh.dependencies.json';
export const dayVersion: '1.11.23';
export function useDayJS(files: Record<string,string>): boolean;
export function reactFiles(files: Record<string,string>): Record<string,string>;
export type FrameNode = string | { tag: string; click: number|null; children: FrameNode[] };
export function readFrame(raw: string): { tree: FrameNode[]; log: string };
