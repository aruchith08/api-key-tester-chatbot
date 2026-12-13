import {executeJavaScript} from './javascript.js';

self.onmessage=async event=>{
  try {
    const output=await executeJavaScript(event.data);
    self.postMessage({output});
  } catch(error) {
    self.postMessage({error:['JavaScript timed out.','Asynchronous jobs are unsupported.'].includes(error.message)?error.message:
      'JavaScript failed. Check syntax, local imports, memory and WebAssembly support.'});
  }
};
