import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {taskContext,reviewTask,findFiles,changedFiles} from '../src/workspace-review.js';
import {recordCommit,gitBundle} from '../src/git-bundle.js';
const source=JSON.stringify({version:1,kind:'node',files:{'index.js':'one\ntwo','lib/a.js':'α\n','lib.txt':'private','zero':''}});
const request=(path,before,after)=>JSON.stringify({version:1,kind:'node',changes:[{path,before,after}]});
test('only selected context is shared, reviewed writes are bounded and stale edits fail',()=>{
  const task=taskContext(source,'Improve',['index.js'],false);
  assert.deepEqual(Object.keys(JSON.parse(task.prompt).files),['index.js']);
  assert.ok(!task.prompt.includes('private'));
  assert.throws(()=>reviewTask(source,request('lib.txt','private',null),task));
  assert.throws(()=>reviewTask(source,request('new.js',null,'x'),task));
  const create=taskContext(source,'Add',['index.js'],true);
  const next=reviewTask(source,request('new.js',null,'x'),create).next;
  assert.throws(()=>reviewTask(next,request('b.js',null,'x'),create),/changed/);
  assert.throws(()=>reviewTask(source,request('package.json',null,'{}'),create),/dependencies/);
  assert.throws(()=>taskContext(source,'password=FAKE_FIXTURE_ONLY',['index.js'],false),/credential/);
  assert.deepEqual(changedFiles(source,next),[{path:'new.js',status:'Added'}]);
  assert.deepEqual(findFiles(JSON.parse(source).files,'TWO'),[{path:'index.js',line:2}]);
  assert.equal(findFiles({a:'x\n'.repeat(200)},'x').length,50);
});
test('exported history imports in native Git with exact UTF-8, empty files, trees and commit parents',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'arh-git-'));
  const git=(...args)=>execFileSync('git',args,{cwd:dir,env:{PATH:process.env.PATH,HOME:dir,GIT_CONFIG_NOSYSTEM:'1',GIT_ALLOW_PROTOCOL:'file'},timeout:10000,encoding:'utf8',stdio:['ignore','pipe','pipe']});
  try{
    const first=recordCommit([],source,'First');
    const next=reviewTask(source,request('index.js','one\ntwo','updated 🌱'.repeat(200)),null).next;
    const history=recordCommit(first,next,'Second');
    const bundle=await gitBundle(history,'feature');
    writeFileSync(join(dir,'project.bundle'),new Uint8Array(await bundle.arrayBuffer()));
    git('init','-q','--object-format=sha1');
    git('bundle','verify','project.bundle');
    git('fetch','-q','project.bundle','refs/heads/arh/feature:refs/heads/review');
    git('fsck','--strict','--no-dangling');
    assert.equal(git('show','review:lib/a.js'),'α\n');
    assert.equal(git('show','review:zero'),'');
    assert.equal(git('show','review:index.js'),'updated 🌱'.repeat(200));
    assert.equal(git('show','review^:index.js'),'one\ntwo');
    assert.equal(git('log','--format=%s','review'),'Second\nFirst\n');
    await assert.rejects(gitBundle(history,'../bad'));
    assert.throws(()=>recordCommit(first,source,'No changes'));
    assert.throws(()=>recordCommit([],source,'Bad\nmessage'));
    assert.throws(()=>recordCommit([],source.replace('private','api_key=FAKE_ONLY'),'Fixture'));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
