import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core';
import {scriptFiles} from './script-files.js';
import variant from '@jitl/quickjs-wasmfile-release-sync';
import {parseProject} from './project.js';

// This program runs entirely inside QuickJS. No host functions are injected.
// Guest code can see only the approved snapshot of JS and JSON modules.
const bootstrap = String.raw`
(function(files) {
  'use strict';
  let output = '';
  const write = (...values) => {
    if (output.length >= 65536) return;
    output = (output + values.join(' ') + '\n').slice(0,65536);
  };
  globalThis.console = Object.freeze({log:write, info:write, warn:write, error:write});
  const cache = Object.create(null);
  function load(path) {
    if (cache[path]) return cache[path].exports;
    const mod = cache[path] = {exports:{}};
    if (path.endsWith('.json')) {
      mod.exports = JSON.parse(files[path]);
    } else {
      const require = name => {
        if (typeof name !== 'string' || !/^\.\.?\//.test(name)) throw Error('Local modules only');
        const parts = path.split('/').slice(0,-1);
        for (const part of name.split('/')) {
          if (part === '..') {
            if (!parts.length) throw Error('Outside project');
            parts.pop();
          } else if (part && part !== '.') parts.push(part);
        }
        const key = parts.join('/');
        const target = [key,key+'.js',key+'.json'].find(p => Object.hasOwn(files,p));
        if (!target) throw Error('Unknown module');
        return load(target);
      };
      const execute = new Function('module','exports','require','__filename','__dirname',files[path]);
      execute.call(mod.exports,mod,mod.exports,require,'/'+path,'/'+path.split('/').slice(0,-1).join('/'));
    }
    return mod.exports;
  }
  load('index.js');
  return output;
})(snapshot)
`;

export async function executeJavaScript(source) {
  const project=parseProject(source);
  if(project.kind!=='node')throw Error('Select a JavaScript project.');
  const files=scriptFiles(project.files);
  const engine=await newQuickJSWASMModuleFromVariant(variant);
  const runtime=engine.newRuntime();
  runtime.setMemoryLimit(16*1024*1024);
  runtime.setMaxStackSize(256*1024);
  const deadline=performance.now()+1000;
  runtime.setInterruptHandler(()=>performance.now()>=deadline);
  try {
    const vm=runtime.newContext();
    try {
      const snapshot=vm.newString(JSON.stringify(files));
      try { vm.setProp(vm.global,'input',snapshot); } finally { snapshot.dispose(); }
      const result=vm.evalCode('const snapshot=JSON.parse(input); delete globalThis.input;\n'+bootstrap,'runner.js',{type:'global'});
      if(result.error){
        result.error.dispose();
        throw Error(performance.now()>=deadline?'JavaScript timed out.':'Script failed. Check syntax, local imports and memory usage.');
      }
      try {
        if(runtime.hasPendingJob())throw Error('Asynchronous jobs are unsupported.');
        if(vm.typeof(result.value)!=='string')throw Error('Invalid script output.');
        const output=vm.getString(result.value);
        return output.length>=65536?output.slice(0,65500)+'\n[output truncated]':output;
      } finally { result.value.dispose(); }
    } finally { vm.dispose(); }
  } finally { runtime.dispose(); }
}
