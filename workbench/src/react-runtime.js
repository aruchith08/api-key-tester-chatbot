import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core';
import variant from '@jitl/quickjs-wasmfile-release-sync';
import {transform} from 'sucrase';
import {reactFiles,readFrame,useDayJS} from './react-contract.js';
import {parseProject} from './project.js';

export async function startReact(source,packages,guest){
  const project=parseProject(source);
  if(project.kind!=='react')throw Error('Expected React files.');
  const files=reactFiles(project.files);
  const {dayjs,...core}=packages;
  if(!useDayJS(files))packages=core;
  const entry=['App.jsx','App.tsx','App.js'].find(path=>Object.hasOwn(files,path));
  if(!entry||new TextEncoder().encode(JSON.stringify(files)).length>262144)throw Error('Use a React entry and at most 256 KiB of modules.');
  for(const [path,text] of Object.entries(files)){
    if(path.endsWith('.json'))continue;
    try{
      files[path]=transform(text,{transforms:['jsx','imports',...(/\.tsx?$/.test(path)?['typescript']:[])],
        jsxRuntime:'automatic',production:true,filePath:path}).code;
    }catch{throw Error('Compilation failed in '+path);}
  }
  const engine=await newQuickJSWASMModuleFromVariant(variant);
  const runtime=engine.newRuntime();
  runtime.setMemoryLimit(32*1024*1024);
  runtime.setMaxStackSize(512*1024);
  let deadline=performance.now()+2000;
  runtime.setInterruptHandler(()=>performance.now()>=deadline);
  const vm=runtime.newContext();
  let render;
  function close(){
    render?.dispose();vm.dispose();runtime.dispose();
  }
  function unwrap(result){
    if(!result.error)return result.value;
    result.error.dispose();
    throw Error(performance.now()>=deadline?'React timed out.':'React failed. Check the component, imports and event handlers.');
  }
  try{
    const data=vm.newString(JSON.stringify({files,packages,entry}));
    try{vm.setProp(vm.global,'input',data);}finally{data.dispose();}
    render=unwrap(vm.evalCode(guest,'react-guest.js',{type:'global'}));
    return {close,frame(action){
      if(!Number.isInteger(action)||action< -1||action>=500)throw Error('Invalid event.');
      deadline=performance.now()+1000;
      const arg=vm.newNumber(action);
      try{
        const value=unwrap(vm.callFunction(render,vm.undefined,arg));
        try{
          if(runtime.hasPendingJob()||vm.typeof(value)!=='string')throw Error('Only synchronous rendering is available.');
          return readFrame(vm.getString(value));
        }finally{value.dispose();}
      }finally{arg.dispose();}
    }};
  }catch(error){close();throw error;}
}
