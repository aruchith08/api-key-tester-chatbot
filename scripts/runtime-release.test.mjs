import test from 'node:test';
import assert from 'node:assert/strict';
import {validateReleaseOrigins,releasePolicies,assertRuntimeBudget} from './prepare-runtime-release.mjs';
const origins=['https://app.example','https://python.example','https://web.example','https://data.example'];
test('release requires four distinct exact HTTPS hostnames',()=>{
  assert.deepEqual(validateReleaseOrigins(origins),origins);
  for(const invalid of ['http://python.example','https://python.example/path','https://python.example?x=1','https://user:pass@python.example','https://python.example:8443','https://localhost','https://app.example']){
    assert.throws(()=>validateReleaseOrigins([origins[0],invalid,...origins.slice(2)]));
  }
});
test('release policies keep Python workers and data origins isolated',()=>{
  const p=releasePolicies(origins[0]);
  assert.match(p.python.default['Content-Security-Policy'],/frame-ancestors https:\/\/app\.example$/);
  assert.match(p.python.overrides['/python-worker.js']['Content-Security-Policy'],/worker-src 'none'; frame-ancestors 'none'/);
  assert.match(p.data.default['Content-Security-Policy'],/connect-src 'self'/);
  assert.match(p.data.default['Content-Security-Policy'],/frame-ancestors 'none'/);
  const policy=p.web.default['Content-Security-Policy'];
  assert.match(policy,/worker-src 'self'; connect-src 'self';/);
  assert.doesNotMatch(policy,/'unsafe-eval'|https:|blob:/);
  for(const kind of ['web','data'])assert.equal(p[kind].default['Cross-Origin-Embedder-Policy'],'require-corp');
});

test('runtime release budget rejects oversize and unrelated assets',()=>{
  assert.equal(assertRuntimeBudget('web',[{path:'assets/main.js',bytes:100}]),100);
  assert.throws(()=>assertRuntimeBudget('data',[{path:'assets/file.wasm',bytes:100000001}]),/100 MB/);
  assert.throws(()=>assertRuntimeBudget('web',[{path:'assets/duckdb-mvp-fixture.wasm',bytes:10}]),/Data engine/);
  assert.throws(()=>assertRuntimeBudget('data',[{path:'ocr/core/tesseract-core-simd.wasm.js',bytes:10}]),/legacy OCR/);
  assert.equal(assertRuntimeBudget('data',[{path:'ocr/core/tesseract-core-simd-lstm.wasm.js',bytes:10}]),10);
});
