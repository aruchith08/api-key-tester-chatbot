// Git bundle v2, a complete linear history with no prerequisites or deltas.
// SHA-1 is Git's object identifier here. It does not authenticate a sender.
import {parseProject} from './project.js';
import {assertShareable,changedFiles} from './workspace-review.js';
const utf8=s=>new TextEncoder().encode(s);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-1',bytes));
const join=async parts=>new Uint8Array(await new Blob(parts).arrayBuffer());

export function recordCommit(history,source,message,time=Math.floor(Date.now()/1000)){
  if(history.length>=8)throw Error('Export and clear history before adding more commits.');
  if(!message.trim()||message.length>120||/[\x00-\x1f\x7f]/.test(message))throw Error('Use a single-line commit message up to 120 characters.');
  assertShareable(message);
  const project=parseProject(source);
  for(const [path,text] of Object.entries(project.files)){
    assertShareable(path);assertShareable(text);
  }
  if(history.length&&!changedFiles(history.at(-1).source,source).length)throw Error('No file changes to commit.');
  if(!Number.isSafeInteger(time)||time<0)throw Error('Invalid commit time.');
  const next=[...history,{source:JSON.stringify(project),message:message.trim(),time}];
  if(next.reduce((n,c)=>n+utf8(c.source).length,0)>4194304)throw Error('Commit history exceeds 4 MiB.');
  return next;
}

export async function gitBundle(history,branch){
  if(!history.length||history.length>8)throw Error('Record 1–8 commits first.');
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(branch))throw Error('Use a short branch name with letters, numbers, hyphens or underscores.');
  assertShareable(branch);
  if(typeof CompressionStream==='undefined'||!globalThis.crypto?.subtle)throw Error('This browser cannot build Git bundles. Export a patch instead.');
  const objects=new Map();
  async function object(type,bytes){
    const id=await digest(await join([utf8(type+' '+bytes.length+'\0'),bytes]));
    const key=hex(id);
    if(!objects.has(key)){
      if(objects.size>=512)throw Error('Too many Git objects. Reduce directory depth or history.');
      const code={blob:3,tree:2,commit:1}[type];
      let size=bytes.length,byte=code*16+(size&15);
      const header=[];
      size>>>=4;
      while(size){header.push(byte|128);byte=size&127;size>>>=7;}
      header.push(byte);
      const compressed=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
      objects.set(key,[new Uint8Array(header),await new Response(compressed).arrayBuffer()]);
    }
    return id;
  }
  async function tree(dir){
    const entries=[];
    for(const [name,value] of dir){
      const folder=value instanceof Map;
      const id=folder?await tree(value):await object('blob',utf8(value));
      entries.push({key:name+(folder?'/':''),data:[utf8((folder?'40000 ':'100644 ')+name+'\0'),id]});
    }
    entries.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
    return object('tree',await join(entries.flatMap(e=>e.data)));
  }
  let parent='',checked=[];
  for(const {source,message,time} of history){
    checked=recordCommit(checked,source,message,time);
    const root=new Map();
    for(const [path,text] of Object.entries(parseProject(source).files)){
      const parts=path.split('/'),name=parts.pop();
      let dir=root;
      for(const part of parts){
        if(!dir.has(part))dir.set(part,new Map());
        dir=dir.get(part);
      }
      dir.set(name,text);
    }
    const identity='ARH Workspace <workspace@arh.invalid> '+time+' +0000';
    const content='tree '+hex(await tree(root))+'\n'+(parent?'parent '+parent+'\n':'')+
      'author '+identity+'\ncommitter '+identity+'\n\n'+message.trim()+'\n';
    parent=hex(await object('commit',utf8(content)));
  }
  const header=new Uint8Array(12),view=new DataView(header.buffer);
  header.set(utf8('PACK'));view.setUint32(4,2);view.setUint32(8,objects.size);
  const pack=await join([header,...Array.from(objects.values()).flat()]);
  const preamble='# v2 git bundle\n'+parent+' refs/heads/arh/'+branch+'\n\n';
  return new Blob([preamble,pack,await digest(pack)],{type:'application/octet-stream'});
}
