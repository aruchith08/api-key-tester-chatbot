// Test-only transport. Never use in app code or expose secrets to client JavaScript.
import {validateReleaseOrigins} from './prepare-runtime-release.mjs';
export const headerName='x-vercel-protection-bypass';
export function stagingAccess(approved,env=process.env){
  const origins=validateReleaseOrigins(approved);
  const keys=['APP','PYTHON','WEB','DATA'].map(k=>'ARH_STAGING_'+k+'_BYPASS');
  const secrets=new Map(origins.map((o,i)=>[o,env[keys[i]]||'']));
  const count=[...secrets.values()].filter(Boolean).length;
  if(count!==0&&count!==4)throw Error('Configure all four staging automation secrets, or none.');
  for(const value of secrets.values())if(value&&(!/^[A-Za-z0-9_-]{16,256}$/.test(value)))throw Error('Invalid staging credential format.');
  function headersFor(url,headers={}){
    const u=new URL(url);
    if(u.username||u.password||!secrets.has(u.origin))throw Error('Unapproved staging origin.');
    const h=new Headers(headers);
    for(const name of [headerName,'authorization','cookie','x-vercel-set-bypass-cookie'])h.delete(name);
    const value=secrets.get(u.origin);
    if(value)h.set(headerName,value);
    return h;
  }
  function request(url,options={},fetcher=fetch){
    return fetcher(url,{...options,headers:headersFor(url,options.headers),redirect:'manual',credentials:'omit',referrerPolicy:'no-referrer'});
  }
  function redact(value){
    let message=String(value);
    for(const secret of secrets.values())if(secret)message=message.split(secret).join('[redacted]');
    return message;
  }
  return {protected:count===4,headersFor,request,redact};
}
