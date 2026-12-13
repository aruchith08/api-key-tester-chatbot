import {webCSP} from '../workbench/web-policy.js';
// Creates isolated, static-only deployment inputs. Never deploys or calls a provider.
import {readFile,readdir,mkdir,writeFile,copyFile,lstat,rm} from 'node:fs/promises';
import {join,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'.arh-verification/runtime-release');
const envNames=['ARH_RELEASE_APP_ORIGIN','ARH_RELEASE_PYTHON_ORIGIN','ARH_RELEASE_WEB_ORIGIN','ARH_RELEASE_DATA_ORIGIN'];
export function validateReleaseOrigins(values){
  const parsed=values.map(value=>{
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.port||['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Release origins must be exact dedicated HTTPS origins.');
    return u;
  });
  if(parsed.length!==4||new Set(parsed.map(u=>u.hostname)).size!==4)throw Error('App and all three runtimes need distinct hostnames.');
  return parsed.map(u=>u.origin);
}
const common={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), usb=(), payment=(), clipboard-read=(), clipboard-write=()'};
const pythonCSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; ";
const dataCSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const crossOrigin={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'};
export function releasePolicies(parent){
  return {
    python:{default:{...common,'Cache-Control':'no-store','Content-Security-Policy':pythonCSP+"worker-src 'self'; frame-ancestors "+parent},overrides:{'/python-worker.js':{'Content-Security-Policy':pythonCSP+"worker-src 'none'; frame-ancestors 'none'"}}},
    web:{default:{...common,...crossOrigin,'Content-Security-Policy':webCSP,'X-Frame-Options':'DENY','Cache-Control':'no-store'},overrides:{}},
    data:{default:{...common,...crossOrigin,'Cache-Control':'no-store','Content-Security-Policy':dataCSP,'X-Frame-Options':'DENY'},overrides:{}}
  };
}
export function assertRuntimeBudget(kind,entries){
  const bytes=entries.reduce((sum,file)=>sum+file.bytes,0);
  // Conservative decimal 100 MB ceiling for a static upload, not a billing guarantee.
  if(bytes>100_000_000)throw Error(kind+' release exceeds 100 MB static upload budget: '+bytes);
  if(kind==='web'&&entries.some(f=>f.path.startsWith('ocr/')||/^(?:assets\/)(?:duckdb|pglite|pdf\.worker|mermaid|tesseract)/i.test(f.path)))throw Error('Data engine leaked into web build.');
  if(kind==='data'&&entries.some(f=>/^ocr\/core\/tesseract-core(?:-(?:simd|relaxedsimd))?\.wasm(?:\.js)?$/.test(f.path)))throw Error('Unused legacy OCR core included.');
  return bytes;
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function copyReviewed(source,destination,expectedHash){
  const stat=await lstat(source);
  if(!stat.isFile()||stat.isSymbolicLink())throw Error('Expected ordinary file: '+source);
  if(expectedHash&&sha(await readFile(source))!==expectedHash.toLowerCase())throw Error('Locked asset checksum mismatch: '+source);
  await mkdir(resolve(destination,'..'),{recursive:true});
  await copyFile(source,destination);
}
async function listFiles(dir){
  const list=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.isSymbolicLink())throw Error('Unexpected hidden file or symlink: '+entry.name);
    const path=join(dir,entry.name);
    if(entry.isDirectory())list.push(...await listFiles(path));
    else if(entry.isFile())list.push(path);
    else throw Error('Unexpected non-file: '+path);
  }
  return list;
}
async function copyWorkbench(kind){
  const dir=join(root,'workbench/dist-'+kind);
  const names=[];
  for(const source of await listFiles(dir)){
    const rel=relative(dir,source).split(sep).join('/');
    if(!/^(?:index\.html|assets\/[a-zA-Z0-9_.+/-]+|ocr\/[a-zA-Z0-9_.+/-]+)$/.test(rel)||/\.(?:map|env|pem|key)$/i.test(rel)||kind==='web'&&rel.startsWith('ocr/'))throw Error('Unexpected '+kind+' output: '+rel);
    await copyReviewed(source,join(out,kind,rel));names.push(rel);
  }
  if(!names.includes('index.html')||!names.some(n=>n.startsWith('assets/')))throw Error('Incomplete workbench build: '+kind);
  if(kind==='data'&&(!names.includes('ocr/worker.min.js')||!names.includes('ocr/lang/eng.traineddata.gz')||!names.some(n=>n.startsWith('ocr/core/')&&n.endsWith('.wasm'))))throw Error('Missing local OCR assets');
}
async function main(){
  const [app,python,web,data]=validateReleaseOrigins(envNames.map(n=>process.env[n]));
  if(process.env.VITE_ARH_WEBCONTAINER_ENABLED==='true'||process.env.VITE_ARH_SANDPACK_BUNDLER_URL||process.env.VITE_ARH_WEB_CANDIDATE_COEP)throw Error('This release preparation supports disabled external web runtimes only.');
  await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
  const versions=JSON.parse(await readFile(join(root,'scripts/runtime-versions.json'),'utf8'));
  const py=join(root,'runtime-host/pyodide'),lock=JSON.parse(await readFile(join(py,'pyodide-lock.json'),'utf8'));
  if(!/^\d+\.\d+\.\d+$/.test(versions.pyodide))throw Error('Invalid Python pin');
  const loader=Number(versions.pyodide.split('.')[0])>=314?'pyodide.asm.mjs':'pyodide.asm.js';
  for(const name of ['index.html','bridge.js','python-worker.js'])await copyReviewed(join(root,'runtime-host',name),join(out,'python',name));
  for(const name of ['pyodide.mjs',loader,'pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip'])await copyReviewed(join(py,name),join(out,'python/pyodide',name));
  const seen=new Set();
  async function wheel(name){
    if(seen.has(name))return;seen.add(name);
    const p=lock.packages[name];
    if(!p||!/^[a-zA-Z0-9_.+-]+$/.test(p.file_name)||!/^[a-f0-9]{64}$/i.test(p.sha256))throw Error('Invalid reviewed wheel '+name);
    for(const dep of p.depends||[])await wheel(dep);
    await copyReviewed(join(py,p.file_name),join(out,'python/pyodide',p.file_name),p.sha256);
  }
  await wheel('numpy');
  await copyWorkbench('web');await copyWorkbench('data');
  const policies=releasePolicies(app),manifest={status:'prepared-not-deployed',origins:{app,python,web,data},versions,policies,files:{},limitations:['Hosting headers must be installed and verified','No live Sandpack or WebContainer execution','Only reviewed bundled Python wheels','No real provider credentials or traffic']};
  for(const kind of ['python','web','data']){
    manifest.files[kind]=[];
    for(const path of (await listFiles(join(out,kind))).sort()){
      const bytes=await readFile(path);
      manifest.files[kind].push({path:relative(join(out,kind),path).split(sep).join('/'),bytes:bytes.length,sha256:sha(bytes)});
    }
  }
  for(const kind of ['python','web','data'])assertRuntimeBudget(kind,manifest.files[kind]);
  await writeFile(join(out,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  for(const [kind,entries] of Object.entries(manifest.files))console.log(kind+': '+entries.length+' static files, '+entries.reduce((s,f)=>s+f.bytes,0)+' bytes');
  console.log('Prepared isolated inputs in '+out+'; no deployment performed.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
