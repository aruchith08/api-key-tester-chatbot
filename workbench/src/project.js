// Pure project contract. No dependency installation or execution occurs here.
const MAX_BYTES = 1024*1024;
export function parseProject(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BYTES) throw Error('Project exceeds 1 MB.');
  const raw = JSON.parse(text);
  if (raw?.version !== 1 || !['react','node'].includes(raw.kind) || !raw.files || typeof raw.files !== 'object' || Array.isArray(raw.files)) throw Error('Expected an ARH project (version 1, kind react or node, files object).');
  const entries = Object.entries(raw.files);
  if (!entries.length || entries.length > 40) throw Error('Use 1–40 files.');
  const files = Object.create(null);
  for (const [path, content] of entries) {
    if (path.length > 160 || !path.split('/').every(p => /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(p) && !['constructor','prototype','__proto__','node_modules'].includes(p.toLowerCase()) && !p.endsWith('.')) || typeof content !== 'string') throw Error('Invalid project path or file contents.');
    files[path] = content;
  }
  const names = new Set(Object.keys(files).map(path=>path.toLowerCase()));
  if(names.size!==entries.length)throw Error('Duplicate project path.');
  for (const name of names) {
    const segments = name.split('/');
    for (let i=1;i<segments.length;i++) if (names.has(segments.slice(0,i).join('/'))) throw Error('Conflicting file and directory paths.');
  }
  if (raw.kind === 'react' && [...names].some(name=>name === 'package.json' || name.endsWith('/package.json'))) throw Error('Custom React package manifests are disabled.');
  if (raw.kind === 'react' && !Object.hasOwn(files,'App.jsx') && !Object.hasOwn(files,'App.js') && !Object.hasOwn(files,'App.tsx')) throw Error('React projects require App.jsx, App.tsx or App.js.');
  if (raw.kind === 'node' && !Object.hasOwn(files,'index.js')) throw Error('Node projects require index.js.');
  const directories=raw.directories===undefined?[]:raw.directories;
  if(!Array.isArray(directories)||directories.length>40||new Set(directories).size!==directories.length)throw Error('Use up to 40 unique directories.');
  const seen=new Map();
  for(const path of [...Object.keys(files),...directories]){
    if(typeof path!=='string'||path.length>160)throw Error('Invalid workspace path.');
    let prefix='';
    for(const part of path.split('/')){
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(part)||part.endsWith('.')||/^(constructor|prototype|node_modules|__proto__)$|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part))throw Error('Invalid workspace path.');
      prefix=prefix?prefix+'/'+part:part;
      const key=prefix.toLowerCase();
      if(seen.has(key)&&seen.get(key)!==prefix)throw Error('Ambiguous path casing.');
      if(names.has(key)&&(prefix!==path||directories.includes(path)))throw Error('Conflicting file and directory paths.');
      seen.set(key,prefix);
    }
  }
  return {version:1,kind:raw.kind,files,...(directories.length?{directories}:{})};
}
export const sampleReact = JSON.stringify({version:1,kind:'react',files:{'App.jsx':"import React from 'react';\nexport default function App(){const [count,setCount]=React.useState(0);return <main><h1>ARH demo</h1><button onClick={()=>setCount(count+1)}>Count: {count}</button></main>;}"}},null,2);
export const sampleNode = JSON.stringify({version:1,kind:'node',files:{'index.js':"console.log('Hello from ARH Node.js');\nconsole.log([1,2,3].reduce((a,b)=>a+b,0));"}},null,2);
export function downloadText(name,text) {
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function editProject(source,kind,path,content,operation='write'){
  const project=parseProject(source);
  if(project.kind!==kind)throw Error('Select the matching runtime.');
  const exists=Object.hasOwn(project.files,path);
  if(operation==='add' && exists)throw Error('File already exists.');
  if(operation!=='add' && !exists)throw Error('Select an existing file.');
  if(operation==='remove')delete project.files[path];
  else project.files[path]=content;
  const next=JSON.stringify(project);
  parseProject(next);
  return next;
}
