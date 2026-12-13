import {parseProject} from './project.js';

export function propose(source,raw){
  if(raw.length>1048576||new TextEncoder().encode(raw).length>1048576)throw Error('Proposal exceeds 1 MiB.');
  const project=parseProject(source),request=JSON.parse(raw);
  if(request?.version!==1||request.kind!==project.kind||!Array.isArray(request.changes)||!request.changes.length||request.changes.length>40)throw Error('Expected 1–40 changes for this runtime.');
  const seen=new Set(),changes=[];
  for(const {path,before,after} of request.changes){
    if(typeof path!=='string'||seen.has(path.toLowerCase())||before===after||![before,after].every(v=>v===null||typeof v==='string'))throw Error('Invalid or duplicate change.');
    seen.add(path.toLowerCase());
    if((project.files[path]??null)!==before)throw Error('Stale proposal. Check the original contents of '+path.slice(0,160));
    if(after===null)delete project.files[path];
    else project.files[path]=after;
    changes.push({path,before,after});
  }
  const next=JSON.stringify(project);
  parseProject(next);
  return {source,next,changes};
}

function lines(text){
  if(!text)return [];
  if(text.includes('\0')||/[\ud800-\udfff]/u.test(text))throw Error('Git export requires valid text.');
  const parts=text.split('\n');
  if(parts.length>20001)throw Error('Too many lines for patch export.');
  if(parts.at(-1)==='')parts.pop();
  return parts;
}
export function gitPatch(base,source){
  const a=parseProject(base),b=parseProject(source);
  if(a.kind!==b.kind)throw Error('Runtime mismatch.');
  let patch='';
  for(const path of [...new Set([...Object.keys(a.files),...Object.keys(b.files)])].sort()){
    const old=a.files[path],next=b.files[path];
    if(old===next)continue;
    const minus=lines(old),plus=lines(next);
    patch+='diff --git a/'+path+' b/'+path+'\n';
    if(old===undefined)patch+='new file mode 100644\n';
    if(next===undefined)patch+='deleted file mode 100644\n';
    if(!minus.length&&!plus.length)continue;
    patch+='--- '+(old===undefined?'/dev/null':'a/'+path)+'\n+++ '+(next===undefined?'/dev/null':'b/'+path)+'\n';
    const range=arr=>arr.length?'1,'+arr.length:'0,0';
    patch+='@@ -'+range(minus)+' +'+range(plus)+' @@\n';
    for(const [items,value,prefix] of [[minus,old,'-'],[plus,next,'+']]){
      for(const item of items)patch+=prefix+item+'\n';
      if(items.length&&!value.endsWith('\n'))patch+='\\ No newline at end of file\n';
    }
  }
  if(!patch)throw Error('No file changes since checkpoint.');
  return patch;
}
