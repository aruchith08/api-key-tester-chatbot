import test from 'node:test';
import assert from 'node:assert/strict';
import {editProject,parseProject,sampleReact,sampleNode} from '../src/project.js';
test('sample projects pass',()=>{assert.equal(parseProject(sampleReact).kind,'react');assert.equal(parseProject(sampleNode).kind,'node');});
test('invalid input and traversal rejected',()=>{for(const files of [{'../index.js':'x'},{'node_modules/a.js':'x'},{'index.js':1},{'constructor/x':'x'}])assert.throws(()=>parseProject(JSON.stringify({version:1,kind:'node',files})));});
test('missing entry rejected',()=>assert.throws(()=>parseProject('{"version":1,"kind":"react","files":{"foo.js":"x"}}')));

test('conflicting file and directory rejected',()=>assert.throws(()=>parseProject(JSON.stringify({version:1,kind:'node',files:{'index.js':'x','data':'x','data/a.js':'x'}}))));
test('custom React package manifest rejected',()=>assert.throws(()=>parseProject(JSON.stringify({version:1,kind:'react',files:{'App.jsx':'x','package.json':'{}'}}))));
test('oversized project rejected before parsing',()=>assert.throws(()=>parseProject('x'.repeat(1048577))));
test('source is preserved without evaluating it',()=>{const src='throw new Error("not executed")';assert.equal(parseProject(JSON.stringify({version:1,kind:'node',files:{'index.js':src}})).files['index.js'],src);});

test('workspace edits round trip and protect the entry point',()=>{
  const next=editProject(sampleNode,'node','lib/a.js','','add');
  const edited=editProject(next,'node','lib/a.js','console.log(1)');
  assert.equal(parseProject(edited).files['lib/a.js'],'console.log(1)');
  assert.deepEqual(parseProject(editProject(edited,'node','lib/a.js','','remove')),parseProject(sampleNode));
  assert.throws(()=>editProject(next,'node','index.js','','remove'));
  assert.throws(()=>editProject(next,'react','lib/a.js',''));
  assert.throws(()=>editProject(next,'node','lib/a.js','x'.repeat(1048576)));
});
test('reject collisions, traversal and disguised manifests',()=>{
  for(const path of ['App.jsx','app.jsx','App.jsx/sub','../x','lib/Package.JSON','Node_Modules/x','x.','Constructor/x']){
    assert.throws(()=>editProject(sampleReact,'react',path,'','add'));
  }
});

import {inspect} from '../src/terminal.js';
test('project commands operate only on validated files',()=>{
  const files={'src/a.js':'hello\n','index.js':'root'};
  assert.equal(inspect(files,'','ls').output,'index.js\nsrc/');
  const dir=inspect(files,'','cd src').cwd;
  assert.equal(inspect(files,dir,'cat a.js').output,'hello\n');
  assert.equal(inspect(files,dir,'wc a.js').output,'1 newlines · 6 bytes');
  assert.equal(inspect(files,dir,'find hello').output,'src/a.js');
  assert.equal(inspect(files,dir,'cd ..').cwd,'');
  for(const cmd of ['cat ../../file','cat constructor','ls; pwd','npm install','node index.js','cd missing','cat /etc/passwd'])assert.throws(()=>inspect(files,dir,cmd));
  assert.ok(inspect({a:'x'.repeat(50000)},'','cat a').output.length<=16384);
});
test('manifest review never invokes scripts',()=>{
  const files={'package.json':'{"scripts":{"install":"throw"},"dependencies":{"a":"^1.0.0"}}'};
  assert.match(inspect(files,'','deps').output,/Scripts present.*\ndependencies a \^1.0.0 \[review/);
  assert.throws(()=>inspect({'package.json':'{"dependencies":[]}'},'','deps'));
});
