// Copy only reviewed core asset names from the exact installed npm release.
import {readFile,mkdir,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
const prefix=process.argv[2];if(!prefix)throw Error('Missing browser dependency prefix.');
const versions=JSON.parse(await readFile(new URL('./runtime-versions.json',import.meta.url),'utf8'));
const source=join(prefix,'node_modules/pyodide');
const pkg=JSON.parse(await readFile(join(source,'package.json'),'utf8'));
if(pkg.version!==versions.pyodide)throw Error('Unexpected installed Pyodide version.');
const major=Number(pkg.version.split('.')[0]);
const loader=major>=314?'pyodide.asm.mjs':'pyodide.asm.js';
const destination=join(process.cwd(),'runtime-host/pyodide');
await mkdir(destination,{recursive:true});
for(const name of ['pyodide.mjs',loader,'pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']){
  await copyFile(join(source,name),join(destination,name));
}
console.log('Provisioned Pyodide core '+pkg.version+' with '+loader);
