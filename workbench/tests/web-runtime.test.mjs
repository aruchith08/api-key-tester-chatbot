import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBundlerURL,bootExclusive} from '../src/web-runtime.js';
test('bundler URL must be separate HTTPS without credentials or query/hash',()=>{
  for(const url of [undefined,'http://example.com','https://workbench.example','https://user:pass@example.com','https://example.com/?key=x','https://example.com/#x','javascript:alert(1)']){
    assert.throws(()=>validateBundlerURL(url,'https://workbench.example'),/reviewed separate HTTPS/);
  }
  assert.equal(validateBundlerURL('https://bundler.example/path','https://workbench.example'),'https://bundler.example/path');
});
test('cancelled boot tears down late instance and prevents concurrent boot',async()=>{
  let resolve,active=true,disposed=0,starts=0;
  const pending=bootExclusive(()=>{starts++;return new Promise(r=>resolve=r);},()=>active);
  active=false;
  await assert.rejects(bootExclusive(()=>{starts++;},()=>true),/still cleaning up/);
  resolve({teardown(){disposed++;}});
  assert.equal(await pending,null);assert.equal(starts,1);assert.equal(disposed,1);
  const instance={teardown(){}};
  assert.equal(await bootExclusive(async()=>instance,()=>true),instance);
});
test('boot errors release startup gate',async()=>{
  await assert.rejects(bootExclusive(async()=>{throw Error('fixture boot failure');},()=>true),/fixture boot failure/);
  assert.equal(await bootExclusive(async()=>{throw Error('should not boot');},()=>false),null);
});
