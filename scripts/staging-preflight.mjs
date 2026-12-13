// Read-only staging reachability with optional authorized automation credentials.
import {stagingAccess} from './staging-auth.mjs';
import {lookup} from 'node:dns/promises';
import {mkdir,writeFile} from 'node:fs/promises';
import {validateReleaseOrigins} from './prepare-runtime-release.mjs';
import {describeVerificationError} from './verify-runtime-release.mjs';
const values=['APP','PYTHON','WEB','DATA'].map(k=>process.env['ARH_RELEASE_'+k+'_ORIGIN']);
const origins=validateReleaseOrigins(values);
const checks=[];
const access=stagingAccess(origins);
for(const origin of origins){
  const host=new URL(origin).hostname;
  const result={origin};
  try{
    const addresses=await lookup(host,{all:true});
    result.dns=addresses.map(a=>({family:a.family,address:a.address}));
  }catch(e){result.dnsError=access.redact(describeVerificationError(e));}
  try{
    const r=await access.request(origin+'/',{redirect:'manual',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000)});
    result.httpStatus=r.status;
    result.hasCookie=r.headers.has('set-cookie');
    await r.body?.cancel();
  }catch(e){result.httpError=access.redact(describeVerificationError(e));}
  result.passed=result.httpStatus===200&&!result.hasCookie;
  checks.push(result);
  console.log(JSON.stringify(result));
}
await mkdir('.arh-verification',{recursive:true});
await writeFile('.arh-verification/staging-preflight.json',JSON.stringify({checks},null,2));
if(checks.some(c=>!c.passed))process.exitCode=1;
