// Provision public, pinned test assets only. Run in the clean CI checkout.
import {readFile,mkdir,writeFile,copyFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.cwd();
const versions=JSON.parse(await readFile(new URL('./runtime-versions.json',import.meta.url),'utf8'));
if(!/^\d+\.\d+\.\d+$/.test(versions.pyodide))throw Error('Expected exact Pyodide version.');
const py=join(root,'runtime-host/pyodide');
const lock=JSON.parse(await readFile(join(py,'pyodide-lock.json'),'utf8'));
const done=new Set();
async function packageWheel(name){
  if(done.has(name))return;done.add(name);
  const p=lock.packages[name];
  if(!p||typeof p.file_name!=='string'||!/^[a-zA-Z0-9_.+-]+$/.test(p.file_name)||!/^[a-f0-9]{64}$/i.test(p.sha256))throw Error('Invalid locked package: '+name);
  for(const dep of p.depends||[])await packageWheel(dep);
  const res=await fetch('https://cdn.jsdelivr.net/pyodide/v'+versions.pyodide+'/full/'+p.file_name,{redirect:'error',signal:AbortSignal.timeout(90000)});
  if(!res.ok)throw Error('Wheel download failed: '+name+' '+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(createHash('sha256').update(bytes).digest('hex')!==p.sha256.toLowerCase())throw Error('Hash mismatch: '+name);
  await writeFile(join(py,p.file_name),bytes);
  console.log('Verified wheel: '+name);
}
await packageWheel('numpy');
const modules=join(root,'workbench/node_modules');
const publicDir=join(root,'workbench/public/ocr');
await mkdir(join(publicDir,'core'),{recursive:true});await mkdir(join(publicDir,'lang'),{recursive:true});
await copyFile(join(modules,'tesseract.js/dist/worker.min.js'),join(publicDir,'worker.min.js'));
const core=join(modules,'tesseract.js-core');
const ocrPkg=JSON.parse(await readFile(join(modules,'tesseract.js/package.json'),'utf8'));
const corePkg=JSON.parse(await readFile(join(core,'package.json'),'utf8'));
if(ocrPkg.version.split('.')[0]!==corePkg.version.split('.')[0])throw Error('Tesseract worker/core major-version mismatch: '+ocrPkg.version+' / '+corePkg.version);
console.log('Provisioning matched Tesseract worker/core '+ocrPkg.version+' / '+corePkg.version);
// English OCR uses OEM 1 (LSTM only). Preserve all three supported CPU-feature variants.
await rm(join(publicDir,'core'),{recursive:true,force:true});
await mkdir(join(publicDir,'core'),{recursive:true});
for(const variant of ['lstm','simd-lstm','relaxedsimd-lstm']){
  for(const ext of ['wasm','wasm.js']){
    const name='tesseract-core-'+variant+'.'+ext;
    await copyFile(join(core,name),join(publicDir,'core',name));
  }
}
await copyFile(join(process.env.ARH_BROWSER_DEPS,'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),join(publicDir,'lang/eng.traineddata.gz'));
console.log('Local OCR assets provisioned.');
