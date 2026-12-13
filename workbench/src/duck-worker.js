// Load the pinned same-origin classic DuckDB worker via an explicit bounded fetch.
// Avoid the direct nested worker-script navigation that failed in protected staging.
export function resolveDuckAsset(value,base=globalThis.location.href){
  const u=new URL(value,base),origin=new URL(base).origin;
  if(!['http:','https:'].includes(u.protocol)||u.origin!==origin||u.username||u.password||u.search||u.hash||!/^\/assets\/[A-Za-z0-9_.+-]+$/.test(u.pathname))throw Error('Invalid local DuckDB asset.');
  return u.href;
}
export async function createLocalDuckWorker(workerPath,wasmPath){
  const script=resolveDuckAsset(workerPath),wasmUrl=resolveDuckAsset(wasmPath);
  const res=await fetch(script,{credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!res.ok||res.redirected||!res.body||!/(?:text|application)\/javascript/i.test(res.headers.get('content-type')||'')){
    await res.body?.cancel();throw Error('DuckDB worker script request failed.');
  }
  const chunks=[];let bytes=0;
  const reader=res.body.getReader();
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.byteLength;if(bytes>8*1024*1024)throw Error('DuckDB worker script exceeds size limit.');
      chunks.push(value);
    }
  }finally{try{await reader.cancel();}catch{}reader.releaseLock();}
  if(!bytes)throw Error('DuckDB worker script is empty.');
  let url=URL.createObjectURL(new Blob(chunks,{type:'text/javascript'})),worker;
  const revoke=()=>{if(url){URL.revokeObjectURL(url);url=null;}};
  try{worker=new Worker(url);}catch(e){revoke();throw e;}
  // Surface startup/worker errors instead of leaving AsyncDuckDB waiting forever.
  let rejectFailure;const failed=new Promise((_resolve,reject)=>{rejectFailure=reject;});
  failed.catch(()=>{});
  const onError=()=>rejectFailure(Error('DuckDB execution worker failed.'));
  worker.addEventListener('error',onError);
  worker.addEventListener('messageerror',onError);
  let released=false;
  return {worker,wasmUrl,revoke,guard:promise=>Promise.race([promise,failed]),release(){
    if(released)return;released=true;revoke();
    worker.removeEventListener('error',onError);worker.removeEventListener('messageerror',onError);worker.terminate();
  }};
}
