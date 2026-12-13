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

import {parseGeometry,project} from '../src/geometry.js';
test('GeoJSON features use north-up coordinates and bounded scaling',()=>{
  const model=parseGeometry('geo',JSON.stringify({type:'FeatureCollection',features:[
    {type:'Feature',geometry:{type:'Point',coordinates:[78,17]}},
    {type:'Feature',geometry:{type:'LineString',coordinates:[[78,17],[79,18]]}}
  ]}));
  const pts=project(model.vertices,0,0);
  assert.equal(model.paths.length,2);
  assert.ok(pts[2][1]<pts[0][1]&&pts[2][0]>pts[0][0]);
  assert.deepEqual(project([[0,0,0]],0,0),[[400,220]]);
});
test('wireframes close faces, rotate and reject external references',()=>{
  const model=parseGeometry('mesh','v 0 0 0\nv 1 0 0\nv 0 1 1\nf 1 2 3');
  assert.deepEqual(model.paths,[[0,1,2,0]]);
  assert.notDeepEqual(project(model.vertices,90,0),project(model.vertices,0,0));
  for(const input of ['mtllib https://example.invalid/file','v Infinity 0 0','v 1 2 3\nl 1 2','v 0 0 0\n'.repeat(8001),' '.repeat(524289)])assert.throws(()=>parseGeometry('mesh',input));
});
test('reject invalid geographic data and unsupported geometry',()=>{
  for(const point of [[181,0],[1,-91],[1,null],['1',1]])assert.throws(()=>parseGeometry('geo',JSON.stringify({type:'Point',coordinates:point})));
  assert.throws(()=>parseGeometry('geo','{"type":"GeometryCollection"}'));
});
