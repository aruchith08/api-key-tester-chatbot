import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProject,sampleReact,sampleNode} from '../src/project.js';
test('sample projects pass',()=>{assert.equal(parseProject(sampleReact).kind,'react');assert.equal(parseProject(sampleNode).kind,'node');});
test('invalid input and traversal rejected',()=>{for(const files of [{'../index.js':'x'},{'node_modules/a.js':'x'},{'index.js':1},{'constructor/x':'x'}])assert.throws(()=>parseProject(JSON.stringify({version:1,kind:'node',files})));});
test('missing entry rejected',()=>assert.throws(()=>parseProject('{"version":1,"kind":"react","files":{"foo.js":"x"}}')));

test('conflicting file and directory rejected',()=>assert.throws(()=>parseProject(JSON.stringify({version:1,kind:'node',files:{'index.js':'x','data':'x','data/a.js':'x'}}))));
test('custom React package manifest rejected',()=>assert.throws(()=>parseProject(JSON.stringify({version:1,kind:'react',files:{'App.jsx':'x','package.json':'{}'}}))));
test('oversized project rejected before parsing',()=>assert.throws(()=>parseProject('x'.repeat(1048577))));
test('source is preserved without evaluating it',()=>{const src='throw new Error("not executed")';assert.equal(parseProject(JSON.stringify({version:1,kind:'node',files:{'index.js':src}})).files['index.js'],src);});
