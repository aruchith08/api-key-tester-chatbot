// No external service or Node execution is enabled by this module.
export function validateBundlerURL(value,ownOrigin){
  let url;
  try{url=new URL(value);}catch{throw Error('Configure a reviewed separate HTTPS Sandpack bundler.');}
  if(url.protocol!=='https:'||url.origin===ownOrigin||url.username||url.password||url.search||url.hash)throw Error('Configure a reviewed separate HTTPS Sandpack bundler.');
  return url.href;
}
// WebContainer supports one instance at a time. A cancelled unresolved boot
// must finish and teardown before another boot is permitted.
let booting=false;
export async function bootExclusive(boot,isCurrent){
  if(booting)throw Error('Previous Node startup is still cleaning up.');
  booting=true;
  try{
    if(!isCurrent())return null;
    const instance=await boot();
    if(!isCurrent()){instance.teardown();return null;}
    return instance;
  }finally{booting=false;}
}
