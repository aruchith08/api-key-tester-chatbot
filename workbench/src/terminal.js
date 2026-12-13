import {parseProject} from "./project.js";
// Commands operate on an already validated ARH project, never the host filesystem.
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
export function inspect(files,cwd,line,dirs=[]){
  if(typeof line!=='string'||line.length>256||/[\x00-\x1f|;&<>$]/.test(line))throw Error('Use a single command of at most 256 characters.');
  const [cmd,...args]=line.trim().split(/\s+/);
  const names=Object.keys(files).sort();
  const result=output=>({cwd,output:bounded(output)});
  if(cmd==='help')return result('mkdir dir · touch file · write file text · mv file dest · cp file dest · rm file · edit file\npwd · ls [dir] · cd [dir] · cat file · wc file · find text · deps · clear · reset\n↑/↓ history · Ctrl+L clear · Ctrl+C discard input');
  if(cmd==='pwd'&&!args.length)return result('/'+cwd);
  if((cmd==='ls'||cmd==='cd')&&args.length<=1){
    const dir=resolve(cwd,args[0]??(cmd==='cd'?'/':'.'));
    const prefix=dir?dir+'/':'';
    const paths=[...names,...dirs.map(d=>d+'/')].filter(n=>n.startsWith(prefix)).map(n=>n.slice(prefix.length));
    if(!paths.length&&!dirs.includes(dir))throw Error('Directory not found.');
    if(cmd==='cd')return {cwd:dir,output:'/'+dir};
    return result([...new Set(paths.filter(Boolean).map(p=>p.includes('/')?p.split('/')[0]+'/':p))].join('\n'));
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

export function commandFor(source,cwd,line){
  const project=parseProject(source);
  const {files,directories=[]}=project;
  if(typeof line!=='string'||line.length>256||/[\x00-\x1f]/.test(line))throw Error('Invalid command.');
  const [op,...args]=line.trim().split(/\s+/);
  if(!['mkdir','touch','write','mv','cp','rm','edit'].includes(op))return inspect(files,cwd,line,directories);
  const pair=op==='mv'||op==='cp';
  if(op==='write'?args.length<2:args.length!==(pair?2:1))throw Error('Check arguments with help.');
  const path=resolve(cwd,args[0]);
  const dest=pair?resolve(cwd,args[1]):path;
  const exists=Object.hasOwn(files,path);
  if(!path||!dest)throw Error('Root cannot be changed.');
  if((pair||op==='edit'||op==='rm')&&!exists)throw Error('Select an existing file. Recursive operations are disabled.');
  if(op==='edit')return {cwd,active:path,output:'Selected '+path};
  if(pair&&Object.hasOwn(files,dest))throw Error('Destination exists.');
  let confirm;
  if(op==='mkdir'){
    if(directories.includes(path)||Object.keys(files).some(n=>n.startsWith(path+'/')))throw Error('Directory exists.');
    project.directories=[...directories,path];
  }else if(pair){
    files[dest]=files[path];
    if(op==='mv')delete files[path];
  }else if(op==='rm'){
    confirm='Remove '+path+'?';
    delete files[path];
  }else if(op==='write'){
    if(exists)confirm='Overwrite '+path+'?';
    files[path]=line.trim().replace(/^write\s+\S+\s+/,'');
  }else if(!exists)files[path]='';
  const next=JSON.stringify(project);
  parseProject(next);
  const remains=[...Object.keys(files),...(project.directories||[])].some(n=>n.startsWith(cwd+'/')||n===cwd);
  return {cwd:remains?cwd:'',next,confirm,active:op==='mkdir'||op==='rm'?undefined:dest,output:op+' /'+dest};
}
