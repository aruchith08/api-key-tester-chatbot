// Read-only checks of explicitly approved staging runtime origins. No deploy or provider calls.
import {stagingAccess} from './staging-auth.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateReleaseOrigins,releasePolicies} from './prepare-runtime-release.mjs';
const kinds=['python','web','data'];
const envNames=['ARH_RELEASE_APP_ORIGIN','ARH_RELEASE_PYTHON_ORIGIN','ARH_RELEASE_WEB_ORIGIN','ARH_RELEASE_DATA_ORIGIN'];
const mimeTypes={html:['text/html'],js:['text/javascript','application/javascript'],mjs:['text/javascript','application/javascript'],wasm:['application/wasm'],json:['application/json'],css:['text/css'],whl:['application/octet-stream','application/zip'],zip:['application/zip','application/octet-stream'],gz:['application/gzip','application/octet-stream','application/x-gzip'],svg:['image/svg+xml'],png:['image/png'],woff:['font/woff','application/font-woff'],woff2:['font/woff2'],data:['application/octet-stream']};
export function validateManifest(m,approved){
  const expected=validateReleaseOrigins(approved);
  if(m?.status!=='prepared-not-deployed'||!m.origins||!m.files)throw Error('Expected a prepared release manifest.');
  const actual=validateReleaseOrigins(['app',...kinds].map(k=>m.origins[k]));
  if(actual.some((v,i)=>v!==expected[i]))throw Error('Manifest does not match explicitly approved origins.');
  let total=0;
  for(const kind of kinds){
    const list=m.files[kind];
    if(!Array.isArray(list)||!list.length||list.length>1000)throw Error('Invalid file list: '+kind);
    const names=new Set();
    for(const f of list){
      if(typeof f.path!=='string'||f.path.length>240||!f.path.split('/').every(p=>/^[a-zA-Z0-9_][a-zA-Z0-9_.+-]*$/.test(p))||names.has(f.path)||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>128*1024*1024||!/^[a-f0-9]{64}$/.test(f.sha256))throw Error('Invalid asset metadata: '+kind);
      if(kind==='python'&&!/^(?:index\.html|bridge\.js|python-worker\.js|pyodide\/[a-zA-Z0-9_.+-]+)$/.test(f.path))throw Error('Unexpected Python asset');
      if(kind!=='python'&&!/^(?:index\.html|assets\/[a-zA-Z0-9_.+/-]+|ocr\/[a-zA-Z0-9_.+/-]+)$/.test(f.path))throw Error('Unexpected workbench asset');
      if(kind==='web'&&f.path.startsWith('ocr/'))throw Error('Unexpected web OCR asset');
      names.add(f.path);total+=f.bytes;
    }
    if(!names.has('index.html'))throw Error('Missing runtime entry point');
    if(kind==='python'&&['bridge.js','python-worker.js','pyodide/pyodide.mjs','pyodide/pyodide.asm.wasm','pyodide/pyodide-lock.json','pyodide/python_stdlib.zip'].some(p=>!names.has(p)))throw Error('Incomplete Python manifest');
    if(kind==='data'&&['ocr/worker.min.js','ocr/lang/eng.traineddata.gz'].some(p=>!names.has(p)))throw Error('Incomplete data manifest');
  }
  if(total>512*1024*1024)throw Error('Manifest exceeds verification byte budget.');
  return {origins:Object.fromEntries(['app',...kinds].map((k,i)=>[k,expected[i]])),policies:releasePolicies(expected[0])};
}
// Preserve safe transport error codes, not request headers, URLs or credentials.
export function describeVerificationError(error){
  const parts=[String(error?.message||error).slice(0,200)];
  const codes=new Set();
  const visit=(e,depth=0)=>{
    if(!e||depth>3)return;
    if(typeof e.code==='string'&&/^[A-Z0-9_]{1,64}$/.test(e.code))codes.add(e.code);
    if(e.cause)visit(e.cause,depth+1);
    if(Array.isArray(e.errors))for(const child of e.errors.slice(0,8))visit(child,depth+1);
  };
  visit(error);
  return (parts[0]+(codes.size?' ['+[...codes].join(', ')+']':'')).slice(0,300);
}
function normalize(value){return value.trim().replace(/\s+/g,' ').replace(/\s*;\s*/g,';').replace(/;$/,'');}
export async function verifyAsset({origin,kind,asset,path=asset.path,policy,fetcher=fetch}){
  const target=new URL('/'+path.split('/').map(encodeURIComponent).join('/'),origin);
  const expectedHeaders={...policy.default,...policy.overrides['/'+path]};
  const res=await fetcher(target.href,{method:'GET',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(60000)});
  try{
    if(res.status!==200||res.redirected)throw Error('Expected direct HTTP 200');
    if(res.headers.has('set-cookie'))throw Error('Runtime returned a cookie');
    if(kind==='python'&&(path===''||path==='index.html')&&res.headers.has('x-frame-options'))throw Error('Python runtime must permit the approved parent to frame it');
    for(const [name,value] of Object.entries(expectedHeaders)){
      if(normalize(res.headers.get(name)||'')!==normalize(value))throw Error('Missing or mismatched '+name);
    }
    const ext=asset.path.split('.').at(-1).toLowerCase(),accepted=mimeTypes[ext];
    if(accepted&&!accepted.includes((res.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()))throw Error('Incorrect MIME type');
    if(!res.body)throw Error('Empty response body');
    const reader=res.body.getReader();let bytes=0;const hash=createHash('sha256');
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        bytes+=value.byteLength;
        if(bytes>asset.bytes)throw Error('Response exceeds manifest byte length');
        hash.update(value);
      }
    }finally{try{await reader.cancel();}catch{}reader.releaseLock();}
    if(bytes!==asset.bytes||hash.digest('hex')!==asset.sha256)throw Error('Asset digest or size mismatch');
    return {bytes};
  }finally{try{await res.body?.cancel();}catch{}}
}
export async function verifyRelease(manifest,approved,fetcher=fetch){
  const {origins,policies}=validateManifest(manifest,approved);
  const results=[];
  for(const kind of kinds){
    const list=manifest.files[kind];
    const entries=[...list.map(asset=>({asset,path:asset.path})),{asset:list.find(f=>f.path==='index.html'),path:''}];
    for(const {asset,path} of entries){
      try{const r=await verifyAsset({origin:origins[kind],kind,asset,path,policy:policies[kind],fetcher});results.push({kind,path:path||'/',status:'passed',...r});}
      catch(e){results.push({kind,path:path||'/',status:'failed',error:describeVerificationError(e)});}
    }
    for(const path of ['/api/arh-staging-probe','/.env','/arh-missing-static-fixture']){
      try{
        const response=await fetcher(origins[kind]+path,{method:'GET',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000)});
        try{if(![403,404,410].includes(response.status)||response.headers.has('set-cookie')||response.redirected)throw Error('Expected denied or missing static route');}
        finally{await response.body?.cancel();}
        results.push({kind,path,status:'passed'});
      }catch(e){results.push({kind,path,status:'failed',error:describeVerificationError(e)});}
    }
  }
  return {status:results.every(r=>r.status==='passed')?'passed':'failed',origins,results,limitations:['HTTP asset and header checks only; browser isolation and runtime execution require staging smoke tests','No live provider calls or write-method probes','Exact header policy required; alternative policies require manual review']};
}
async function main(){
  if(!process.argv[2])throw Error('Supply a trusted locally generated release-manifest.json and the four ARH_RELEASE_*_ORIGIN environment variables.');
  const manifest=JSON.parse(await readFile(resolve(process.argv[2]),'utf8'));
  const approved=envNames.map(n=>process.env[n]);
  const access=stagingAccess(approved);
  const report=await verifyRelease(manifest,approved,(url,options)=>access.request(url,options));
  for(const r of report.results)if(r.error)r.error=access.redact(r.error);
  const path=resolve('.arh-verification/staging-http-report.json');
  await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(report,null,2)+'\n');
  console.log(report.status+': '+report.results.filter(r=>r.status==='passed').length+'/'+report.results.length+' checks; '+path);
  if(report.status!=='passed')process.exitCode=1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
