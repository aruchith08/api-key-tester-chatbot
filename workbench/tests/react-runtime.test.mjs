import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {startReact} from '../src/react-runtime.js';
import {readFrame} from '../src/react-contract.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const packages=Object.fromEntries(['react','react/jsx-runtime','scheduler','react-reconciler'].map(key=>
  [key,read('node_modules/'+key.split('/')[0]+'/cjs/'+key.replace('/','-')+'.production.js')]));
packages.dayjs=read('node_modules/dayjs/dayjs.min.js');
const run=files=>startReact(JSON.stringify({version:1,kind:'react',files}),packages,read('src/react-guest.js'));
test('React reconciles state in multiple JSX and TSX modules',async()=>{
  const vm=await run({'App.jsx':"import Counter from './ui/Counter';export default function App(){return <Counter initial={6}/>}",
    'ui/Counter.tsx':"import {useState} from 'react';export default function Counter({initial}:{initial:number}){const [n,set]=useState(initial);return <button onClick={()=>set(n*7)}>{n}</button>}"});
  try{
    assert.deepEqual(vm.frame(-1).tree,[{tag:'button',click:0,children:['6']}]);
    assert.deepEqual(vm.frame(0).tree[0].children,['42']);
  } finally{vm.close();}
});
test('only approved versions and relative modules resolve',async()=>{
  const files={'App.tsx':"import dayjs from 'dayjs';export default function App(){return <p>{dayjs('2026-03-24').year()}</p>}"};
  await assert.rejects(run(files),/React failed/);
  for(const lock of ['{}','{"dayjs":"latest"}','{"dayjs":"1.11.23","extra":"1"}']){
    await assert.rejects(run({...files,'arh.dependencies.json':lock}),/Invalid arh/);
  }
  const vm=await run({...files,'arh.dependencies.json':'{"dayjs":"1.11.23"}'});
  try{assert.deepEqual(vm.frame(-1).tree[0].children,['2026']);}finally{vm.close();}
  for(const id of ['node:fs','../foo','https://example.invalid/test','scheduler','react-reconciler']){
    await assert.rejects(run({'App.jsx':"require("+JSON.stringify(id)+");export default function App(){return null}"}),/React failed/);
  }
});
test('untrusted frame payloads cannot supply DOM props, script or navigation',()=>{
  const raw=node=>JSON.stringify({log:'',tree:[{tag:'div',children:[],click:null,...node}]});
  for(const tag of ['script','a','img','iframe','svg','form','style','object','input','custom-element']){
    assert.throws(()=>readFrame(raw({tag})),/Unsupported/);
  }
  assert.deepEqual(readFrame(raw({dangerouslySetInnerHTML:{__html:'hidden'},style:{},onClick:'bad'})).tree,
    [{tag:'div',children:[],click:null}]);
  assert.throws(()=>readFrame(raw({click:700})),/Invalid/);
  assert.throws(()=>readFrame(raw({children:Array(501).fill('x')})),/large/);
});
test('guest failures, infinite callbacks and recovery',async()=>{
  await assert.rejects(run({'App.jsx':'export default <'}),/Compilation failed/);
  const vm=await run({'App.jsx':'export default function App(){return <button onClick={()=>{while(true){}}}>Run</button>}'});
  try{vm.frame(-1);assert.throws(()=>vm.frame(0),/timed out/);}finally{vm.close();}
  const fresh=await run({'App.jsx':'export default function App(){return <p>{typeof fetch} {typeof document} {typeof input}</p>}'});
  try{assert.equal(fresh.frame(-1).tree[0].children.join(''),'undefined undefined undefined');}finally{fresh.close();}
});
