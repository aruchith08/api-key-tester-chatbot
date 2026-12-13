import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDuckAsset} from '../src/duck-worker.js';
test('DuckDB worker and WASM resolve to absolute reviewed same-origin assets',()=>{
  const base='https://data.example/assets/sql.worker-123.js';
  assert.equal(resolveDuckAsset('/assets/duckdb-mvp.wasm',base),'https://data.example/assets/duckdb-mvp.wasm');
  assert.equal(resolveDuckAsset('./duckdb-worker.js',base),'https://data.example/assets/duckdb-worker.js');
  for(const path of ['https://other.example/assets/worker.js','//other.example/assets/worker.js','blob:https://data.example/id','/api/worker.js','/assets/worker.js?token=x','/assets/worker.js#x','https://user@data.example/assets/worker.js'])assert.throws(()=>resolveDuckAsset(path,base),/Invalid local/);
});
