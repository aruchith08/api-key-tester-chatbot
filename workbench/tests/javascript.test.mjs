import test from 'node:test';
import assert from 'node:assert/strict';
import {executeJavaScript} from '../src/javascript.js';

const run=(code,files={})=>executeJavaScript(JSON.stringify({
  version:1,kind:'node',files:{'index.js':code,...files}
}));
test('CommonJS runs nested modules with a per-run cache and JSON',async()=>{
  assert.equal(await run("console.log(require('./lib/product'),require('./lib/product.js'))",{
    'lib/product.js':"console.log('once');module.exports=require('../values.json').reduce((a,b)=>a*b);",
    'values.json':'[6,7]'
  }),'once\n42 42\n');
});
test('browser, storage and host APIs stay outside the guest',async()=>{
  assert.equal(await run('console.log(typeof self,typeof fetch,typeof indexedDB,typeof process,typeof document,typeof postMessage,typeof WebAssembly)'),('undefined '.repeat(6)+'undefined\n'));
  for(const name of ['node:fs','../index.js','https://example.invalid','./package.json','./private.txt']){
    await assert.rejects(run('require('+JSON.stringify(name)+')',{'private.txt':'','package.json':'{}'}),/Script failed/);
  }
});
test('bounded output, interruption and a clean follow-up context',async()=>{
  await assert.rejects(run('Promise.resolve().then(()=>console.log(1))'),/Asynchronous/);
  const text=await run("console.log('x'.repeat(100000))");
  assert.ok(text.length<=65536&&text.endsWith('[output truncated]'));
  await assert.rejects(run('globalThis.marker=123; while(true){}'),/timed out/);
  assert.equal(await run('console.log(typeof marker)'),'undefined\n');
});
