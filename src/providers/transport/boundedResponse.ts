// Count decoded network bytes, not characters or an untrusted Content-Length.
// These are application budgets, not a process-wide memory guarantee.
export const MAX_PROVIDER_RESPONSE_BYTES=32*1024*1024;
export const MAX_PROVIDER_ERROR_BYTES=256*1024;
export const MAX_PROVIDER_STREAM_BYTES=32*1024*1024;
function tooLarge(res:Response,limit:number){
  const message='Provider response exceeds ARH safety limit ('+limit+' bytes).';
  return Object.assign(new Error(message),res.ok?{}:{status:res.status});
}
export async function* boundedResponseChunks(res:Response,limit:number,signal:AbortSignal):AsyncGenerator<Uint8Array>{
  if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid response limit');
  if(!res.body){signal.throwIfAborted();return;}
  const reader=res.body.getReader();
  let bytes=0;
  try{
    signal.throwIfAborted();
    const length=res.headers.get('content-length');
    // Encoded Content-Length may differ from decoded bytes; actual reads are
    // always independently counted, including compressed and chunked responses.
    if(length&&/^\d+$/.test(length)&&Number(length)>limit)throw tooLarge(res,limit);
    while(true){
      const {done,value}=await reader.read();
      signal.throwIfAborted();
      if(done)break;
      if(!value)continue;
      bytes+=value.byteLength;
      if(bytes>limit)throw tooLarge(res,limit);
      yield value;
    }
  }finally{
    try{await reader.cancel();}catch{}finally{reader.releaseLock();}
  }
}
export async function readBoundedResponseText(res:Response,limit:number,signal:AbortSignal):Promise<string>{
  const decoder=new TextDecoder(),parts:string[]=[];
  for await(const bytes of boundedResponseChunks(res,limit,signal))parts.push(decoder.decode(bytes,{stream:true}));
  parts.push(decoder.decode());
  return parts.join('');
}
