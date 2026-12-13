import type { AITransport, TransportRequest, TransportResponse } from './types';
import { normalizeError } from '../error-normalizer';
import {boundedResponseChunks,readBoundedResponseText,MAX_PROVIDER_RESPONSE_BYTES,MAX_PROVIDER_ERROR_BYTES,MAX_PROVIDER_STREAM_BYTES} from './boundedResponse';

function requestScope(req:TransportRequest,defaultMs:number){
  const controller=new AbortController();
  const timeoutMs=req.timeoutMs??defaultMs;
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error('Invalid request timeout');
  const abort=()=>controller.abort(req.signal?.reason);
  if(req.signal?.aborted)abort();
  else req.signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>controller.abort(new DOMException('Provider request timeout','TimeoutError')),timeoutMs);
  return {controller,close(){clearTimeout(timer);req.signal?.removeEventListener('abort',abort);}};
}

function headersOf(res:Response):Record<string,string>{
  const headers:Record<string,string>={};
  res.headers.forEach((v,k)=>{headers[k.toLowerCase()]=v;});
  return headers;
}
function parseBody(raw:string):any{
  try{return raw?JSON.parse(raw):null;}catch{return raw;}
}
function responseError(res:Response,data:any,headers:Record<string,string>){
  const requestId=headers['nvcf-reqid']||headers['x-request-id']||headers['request-id'];
  const normalized=normalizeError(data,res.status,{requestId});
  return Object.assign(new Error(normalized.message),{status:res.status,normalized,data,headers,requestId});
}
function wrapError(err:any,req:TransportRequest,signal:AbortSignal):never{
  if(req.signal?.aborted)throw req.signal.reason??new DOMException('Cancelled','AbortError');
  const source=signal.aborted?signal.reason:err;
  const normalized=source?.normalized||normalizeError(source,source?.status);
  throw Object.assign(new Error(normalized.message),{status:source?.status,normalized,requestId:source?.requestId});
}
async function directFetch(req:TransportRequest,method:string,signal:AbortSignal){
  signal.throwIfAborted();
  const url=new URL(req.url,typeof window!=='undefined'?window.location.href:undefined);
  const loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(url.username||url.password||url.hash||(url.protocol!=='https:'&&!(url.protocol==='http:'&&loopback)))throw Error('Provider URL must use HTTPS or local loopback HTTP.');
  const fetchFn=typeof window!=='undefined'?window.fetch.bind(window):globalThis.fetch;
  // A failed direct request never silently changes destination or retries via a relay.
  return fetchFn(url.href,{
    method:req.method||method,
    headers:req.headers,
    body:req.body!==undefined?(typeof req.body==='string'?req.body:JSON.stringify(req.body)):undefined,
    signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'
  });
}
export class DirectTransport implements AITransport {
  readonly name='Direct Browser Transport';
  readonly isAvailable=true;
  async request<T=any>(req:TransportRequest):Promise<TransportResponse<T>>{
    const startTime=Date.now();
    const scope=requestScope(req,30000);
    try{
      const res=await directFetch(req,'GET',scope.controller.signal);
      const headers=headersOf(res);
      const data=parseBody(await readBoundedResponseText(res,res.ok?MAX_PROVIDER_RESPONSE_BYTES:MAX_PROVIDER_ERROR_BYTES,scope.controller.signal));
      scope.controller.signal.throwIfAborted();
      if(!res.ok)throw responseError(res,data,headers);
      return {status:res.status,ok:res.ok,headers,data,latencyMs:Date.now()-startTime};
    }catch(err:any){wrapError(err,req,scope.controller.signal);}
    finally{scope.close();}
  }
  async *stream(req:TransportRequest):AsyncIterable<string>{
    const scope=requestScope(req,120000);
    try{
      const res=await directFetch(req,'POST',scope.controller.signal);
      if(!res.ok)throw responseError(res,parseBody(await readBoundedResponseText(res,MAX_PROVIDER_ERROR_BYTES,scope.controller.signal)),headersOf(res));
      if(!res.body)throw Error('Response body is null or streaming is unsupported by provider.');
      const decoder=new TextDecoder();
      for await(const bytes of boundedResponseChunks(res,MAX_PROVIDER_STREAM_BYTES,scope.controller.signal)){
        const chunk=decoder.decode(bytes,{stream:true});
        if(chunk)yield chunk;
      }
      const tail=decoder.decode();
      if(tail)yield tail;
    }catch(err:any){wrapError(err,req,scope.controller.signal);}
    finally{
      scope.controller.abort();
      scope.close();
    }
  }
}
