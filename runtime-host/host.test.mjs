import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';

let child, origin;
before(async()=>{
  child=spawn(process.execPath,[fileURLToPath(new URL('./serve.mjs',import.meta.url))],{env:{...process.env,ARH_RUNTIME_PORT:'0',ARH_PARENT_ORIGIN:'http://localhost:5173'},stdio:['ignore','pipe','pipe']});
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Runtime host did not start')),5000);
    let output='';
    child.stdout.on('data',data=>{
      output+=data;
      const match=output.match(/http:\/\/127\.0\.0\.1:\d+/);
      if(match){clearTimeout(timer);origin=match[0];resolve();}
    });
    child.once('error',err=>{clearTimeout(timer);reject(err);});
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Runtime exited: '+code));});
  });
});
after(async()=>{if(child&&child.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit');}});
test('runtime document restricts framing and permissions',async()=>{
  const r=await fetch(origin+'/');
  assert.equal(r.status,200);
  const csp=r.headers.get('content-security-policy');
  assert.match(csp,/default-src 'none'/);
  assert.match(csp,/frame-ancestors http:\/\/localhost:5173/);
  assert.match(csp,/connect-src 'self'/);
  assert.equal(r.headers.get('referrer-policy'),'no-referrer');
  assert.match(r.headers.get('permissions-policy'),/camera=\(\)/);
  assert.equal(r.headers.get('set-cookie'),null);
});
test('worker policy denies child workers and cross-origin connections',async()=>{
  const r=await fetch(origin+'/python-worker.js');
  assert.equal(r.status,200);
  const csp=r.headers.get('content-security-policy');
  assert.match(csp,/worker-src 'none'/);
  assert.match(csp,/connect-src 'self'/);
  assert.match(csp,/frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
});
test('non-runtime files and API endpoints denied',async()=>{
  for(const p of ['/README.md','/serve.mjs','/host.test.mjs','/api/chat','/pyodide/../serve.mjs']){
    assert.equal((await fetch(origin+p)).status,404,p);
  }
});
test('write requests and query-bearing URLs denied',async()=>{
  assert.equal((await fetch(origin+'/bridge.js',{method:'POST',body:'x'})).status,405);
  assert.equal((await fetch(origin+'/bridge.js?data=example')).status,400);
});
