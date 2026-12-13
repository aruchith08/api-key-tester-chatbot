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

import {commandFor} from '../src/terminal.js';
test('atomic workspace edits and directory round trip',()=>{
  let source=sampleNode,cwd='';
  function run(line){
    const r=commandFor(source,cwd,line);
    source=r.next??source;cwd=r.cwd;return r;
  }
  run('mkdir src');run('cd src');assert.equal(run('ls').output,'');
  run('touch a.js');assert.match(run('write a.js const value = 42;').confirm,/Overwrite/);
  run('cp a.js b.js');run('mv b.js c.js');
  assert.equal(run('edit c.js').active,'src/c.js');
  assert.match(run('rm a.js').confirm,/Remove/);
  assert.equal(run('cat c.js').output,'const value = 42;');
  assert.deepEqual(parseProject(source).directories,['src']);
});
test('workbench rejects collisions, escapes, invalid entries and reserved paths',()=>{
  for(const cmd of ['rm index.js','mv index.js other','cp index.js index.js','touch ../x','mkdir index.js','mkdir node_modules','touch CON.txt','rm /','write index.js/sub bad','touch x\\y','rm -rf /','cp index.js .env'])
    assert.throws(()=>commandFor(sampleNode,'',cmd),cmd);
  assert.throws(()=>commandFor(sampleReact,'','write package.json {}'));
  const before=commandFor(sampleNode,'','mkdir lib').next;
  assert.throws(()=>commandFor(before,'','touch LIB/a.js'));
  assert.throws(()=>commandFor(before,'','touch lib'));
  assert.throws(()=>commandFor(sampleNode,'','write x '+ 'x'.repeat(260)));
});

import {compilePreview} from '../src/preview.js';
test('local preview accepts the stock React component and linked CSS',()=>{
  const files=parseProject(sampleReact).files;
  const model=compilePreview(files);
  assert.equal(model.state.get('count'),0);
  assert.deepEqual(model.tree.children[1].action,{name:'count',delta:1});
  files['App.jsx']="import './theme.css'; export default function App(){return (<p>OK</p>)}";
  files['theme.css']='p {color: #123456;}';
  assert.equal(compilePreview(files).css,files['theme.css']);
  files['theme.css']='p {background:url(https://example.invalid)}';
  assert.throws(()=>compilePreview(files));
});
test('preview rejects executable expressions, embedded content and resource abuse',()=>{
  for(const body of ['<script/>','<iframe/>','<img/>','<svg/>','<form/>','<a href="x"/>','<p>{window.location}</p>','<button onClick={()=>fetch(1)}/>','<p></div>','<div>'.repeat(40)+'</div>'.repeat(40),'x'.repeat(33000)]){
    assert.throws(()=>compilePreview({'App.jsx':'export default function App(){return '+body+';}'}));
  }
});

import {propose,gitPatch} from '../src/changes.js';
test('reviewed changes reject stale content, duplicates, traversal and entry deletion',()=>{
  const edit={path:'src/test.js',before:null,after:'hello'};
  const request=changes=>JSON.stringify({version:1,kind:'node',changes});
  const result=propose(sampleNode,request([edit]));
  assert.equal(parseProject(result.next).files[edit.path],'hello');
  assert.throws(()=>propose(result.next,request([edit])));
  for(const changes of [[edit,edit],[{...edit,path:'../bad'}],[{path:'index.js',before:parseProject(sampleNode).files['index.js'],after:null}]])assert.throws(()=>propose(sampleNode,request(changes)));
  assert.match(gitPatch(sampleNode,result.next),/new file mode 100644/);
  assert.match(gitPatch(result.next,sampleNode),/deleted file mode 100644/);
  assert.throws(()=>gitPatch(sampleNode,sampleNode));
});
