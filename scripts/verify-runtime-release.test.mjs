import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {releasePolicies} from './prepare-runtime-release.mjs';
import {validateManifest,verifyAsset,verifyRelease,describeVerificationError} from './verify-runtime-release.mjs';
const approved=['https://app.example','https://python.example','https://web.example','https://data.example'];
const policy=releasePolicies(approved[0]);
const body='fixture';
const asset=path=>({path,bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')});
const fixture=()=>({status:'prepared-not-deployed',origins:Object.fromEntries(['app','python','web','data'].map((k,i)=>[k,approved[i]])),files:{
 python:['index.html','bridge.js','python-worker.js','pyodide/pyodide.mjs','pyodide/pyodide.asm.wasm','pyodide/pyodide-lock.json','pyodide/python_stdlib.zip'].map(asset),web:[asset('index.html')],data:['index.html','ocr/worker.min.js','ocr/lang/eng.traineddata.gz'].map(asset)
}});
test('manifest approval and path validation precede fetch',async()=>{
  const bad=fixture();bad.files.web.push(asset('../secret'));
  let called=0;await assert.rejects(verifyRelease(bad,approved,async()=>{called++;}),/Invalid asset metadata/);
  assert.equal(called,0);
  assert.throws(()=>validateManifest(fixture(),[...approved.slice(0,3),'https://other.example']),/does not match/);
});
test('worker verification detects cookies, incorrect policy, MIME and corrupt bytes',async()=>{
  const args={origin:approved[1],kind:'python',asset:asset('python-worker.js'),policy:policy.python};
  const headers={...policy.python.default,...policy.python.overrides['/python-worker.js'],'content-type':'text/javascript'};
  for(const [override,content,error] of [
    [{'set-cookie':'fixture=1'},body,/cookie/],
    [{'Content-Security-Policy':"default-src *"},body,/Content-Security-Policy/],
    [{'content-type':'text/html'},body,/MIME/],
    [{},'changed',/digest/],
    [{},'oversized fixture',/byte length/]
  ])await assert.rejects(verifyAsset({...args,fetcher:async()=>new Response(content,{headers:{...headers,...override}})}),error);
  assert.deepEqual(await verifyAsset({...args,fetcher:async()=>new Response(body,{headers})}),{bytes:7});
});
test('complete read-only synthetic staging verification with entry and denied route probes',async()=>{
  const seen=[];
  const report=await verifyRelease(fixture(),approved,async(url,options)=>{
    seen.push({url,options});const u=new URL(url);const kind=['python','web','data'][approved.indexOf(u.origin)-1];
    if(['/api/arh-staging-probe','/.env','/arh-missing-static-fixture'].includes(u.pathname))return new Response('missing',{status:404});
    const ext=u.pathname.split('.').at(-1);
    const type=u.pathname==='/'||ext==='html'?'text/html':ext==='wasm'?'application/wasm':ext==='json'?'application/json':ext==='zip'?'application/zip':ext==='gz'?'application/gzip':'text/javascript';
    return new Response(body,{headers:{...policy[kind].default,...policy[kind].overrides[u.pathname],'content-type':type}});
  });
  assert.equal(report.status,'passed');assert.equal(report.results.length,23);
  assert.ok(seen.every(r=>r.options.method==='GET'&&r.options.redirect==='error'&&r.options.credentials==='omit'));
});

test('Vite generated underscore-prefixed assets are accepted without allowing traversal or hidden files',()=>{
  const m=fixture();m.files.web.push(asset('assets/__vite-browser-external-BJV9k08o.js'));
  assert.doesNotThrow(()=>validateManifest(m,approved));
  for(const path of ['assets/../secret','assets/.env','assets/%2e%2e/secret','assets//file.js']){
    const bad=fixture();bad.files.web.push(asset(path));assert.throws(()=>validateManifest(bad,approved),/Invalid asset metadata/);
  }
});

test('network diagnostics preserve nested error codes without exposing cause details',()=>{
  const cause=Object.assign(new Error('private transport detail'),{code:'ENOTFOUND'});
  assert.equal(describeVerificationError(new TypeError('fetch failed',{cause})),'fetch failed [ENOTFOUND]');
  assert.equal(describeVerificationError(new TypeError('fetch failed',{cause:new AggregateError([Object.assign(new Error('private'),{code:'ETIMEDOUT'}),cause])})),'fetch failed [ETIMEDOUT, ENOTFOUND]');
});
