// Commands inspect an already validated ARH project, never the host filesystem.
const limit=16384;
function bounded(text){
  return text.length>limit?text.slice(0,limit-24)+'\n[output truncated]':text;
}
function resolve(cwd,input){
  const parts=input.startsWith('/')?[]:cwd.split('/').filter(Boolean);
  for(const part of input.split('/')){
    if(!part||part==='.')continue;
    if(part==='..'){
      if(!parts.length)throw Error('Outside project root.');
      parts.pop();
    }else parts.push(part);
  }
  return parts.join('/');
}
export function inspect(files,cwd,line){
  if(typeof line!=='string'||line.length>256||/[\x00-\x1f|;&<>$]/.test(line))throw Error('Use a single command of at most 256 characters.');
  const [cmd,...args]=line.trim().split(/\s+/);
  const names=Object.keys(files).sort();
  const result=output=>({cwd,output:bounded(output)});
  if(cmd==='help')return result('pwd · ls [dir] · cd [dir] · cat file · wc file · find text · deps · clear · reset\n↑/↓ history · Ctrl+L clear · Ctrl+C discard input');
  if(cmd==='pwd'&&!args.length)return result('/'+cwd);
  if((cmd==='ls'||cmd==='cd')&&args.length<=1){
    const dir=resolve(cwd,args[0]??(cmd==='cd'?'/':'.'));
    const prefix=dir?dir+'/':'';
    const paths=names.filter(n=>n.startsWith(prefix)).map(n=>n.slice(prefix.length));
    if(!paths.length)throw Error('Directory not found.');
    if(cmd==='cd')return {cwd:dir,output:'/'+dir};
    return result([...new Set(paths.map(p=>p.includes('/')?p.split('/')[0]+'/':p))].join('\n'));
  }
  if((cmd==='cat'||cmd==='wc')&&args.length===1){
    const path=resolve(cwd,args[0]);
    if(!Object.hasOwn(files,path))throw Error('File not found.');
    const text=files[path];
    return result(cmd==='cat'?text:(text.match(/\n/g)||[]).length+' newlines · '+new TextEncoder().encode(text).length+' bytes');
  }
  if(cmd==='find'&&args.length){
    const term=args.join(' ');
    return result(names.filter(n=>(!cwd||n.startsWith(cwd+'/'))&&files[n].includes(term)).join('\n')||'No matches.');
  }
  if(cmd==='deps'&&!args.length){
    if(!Object.hasOwn(files,'package.json'))return result('No root package.json. Template dependencies are managed separately.');
    const manifest=JSON.parse(files['package.json']);
    if(!manifest||Array.isArray(manifest)||typeof manifest!=='object')throw Error('Invalid package manifest.');
    let out='Declared dependencies only. Installation disabled.';
    if(manifest.scripts)out+='\nScripts present (never run here).';
    for(const key of ['dependencies','devDependencies','optionalDependencies','peerDependencies']){
      const deps=manifest[key];
      if(deps===undefined)continue;
      if(!deps||Array.isArray(deps)||typeof deps!=='object')throw Error('Invalid '+key);
      for(const [name,version] of Object.entries(deps)){
        if(typeof version!=='string')throw Error('Invalid version in '+key);
        out+='\n'+key+' '+name+' '+version+(/^\d+\.\d+\.\d+$/.test(version)?'':' [review source or range]');
        if(out.length>limit)return result(out);
      }
    }
    return result(out);
  }
  throw Error('Unsupported command or arguments. Type help.');
}
