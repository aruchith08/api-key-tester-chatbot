import test from 'node:test';
import assert from 'node:assert/strict';
import {releasePolicies} from './prepare-runtime-release.mjs';
import {buildVercelConfig} from './prepare-vercel-runtime.mjs';
const policy=releasePolicies('https://app.example');
const files=[{path:'index.html'},{path:'python-worker.js'},{path:'pyodide/core.wasm'}];
test('Python worker matches exactly one complete enforcing header rule',()=>{
  const c=buildVercelConfig('python',policy.python,files);
  assert.equal(c.version,3);
  const headers=c.routes.filter(r=>r.continue&&new RegExp(r.src).test('/python-worker.js'));
  assert.equal(headers.length,1);
  assert.match(headers[0].headers['Content-Security-Policy'],/worker-src 'none'; frame-ancestors 'none'/);
  const page=c.routes.filter(r=>r.continue&&new RegExp(r.src).test('/'));
  assert.equal(page.length,1);
  assert.match(page[0].headers['Content-Security-Policy'],/frame-ancestors https:\/\/app\.example$/);
  assert.equal(c.overrides['pyodide/core.wasm'].contentType,'application/wasm');
});
test('static runtime routing has no function, external destination or SPA fallback',()=>{
  for(const kind of ['python','web','data']){
    const c=buildVercelConfig(kind,policy[kind],files);
    assert.equal(c.routes[0].status,405);
    assert.ok(c.routes[0].methods.includes('POST'));
    assert.equal(c.routes.find(r=>r.dest).dest,'/index.html');
    assert.equal(c.routes.at(-1).status,404);
    assert.ok(c.routes.some(r=>r.handle==='filesystem'));
    assert.equal(c.routes.filter(r=>r.dest).length,1);
    assert.ok(!Object.hasOwn(c,'functions'));
  }
});
