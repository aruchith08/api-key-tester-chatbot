import test from 'node:test';
import assert from 'node:assert/strict';
import {onceAsync,releaseOwned} from '../src/data-runtime.js';
test('cleanup is idempotent even during asynchronous teardown',async()=>{
  let calls=0,finish;
  const cleanup=onceAsync(()=>{calls++;return new Promise(r=>finish=r);});
  const first=cleanup(),second=cleanup();
  assert.equal(first,second);
  await Promise.resolve();assert.equal(calls,1);finish();
  await first;await cleanup();assert.equal(calls,1);
});
test('late cleanup cannot erase newer operation ownership',async()=>{
  let finish;
  const old=onceAsync(()=>new Promise(r=>finish=r));
  const next=onceAsync(()=>{});
  const slot={current:old};
  const pending=releaseOwned(slot,old);
  await Promise.resolve();
  slot.current=next;finish();await pending;
  assert.equal(slot.current,next);
  await releaseOwned(slot,next);assert.equal(slot.current,null);
});
test('failed cleanup clears only its own ownership',async()=>{
  const cleanup=onceAsync(()=>{throw Error('fixture cleanup error');});
  const slot={current:cleanup};
  await assert.rejects(releaseOwned(slot,cleanup),/fixture cleanup error/);
  assert.equal(slot.current,null);
  await assert.rejects(cleanup(),/fixture cleanup error/);
});
