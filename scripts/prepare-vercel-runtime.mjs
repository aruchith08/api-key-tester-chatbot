// Offline adapter for Vercel Build Output API v3. Never creates projects, links or deploys.
import {readFile,writeFile,mkdir,copyFile,lstat,rm} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {validateManifest} from './verify-runtime-release.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const release=join(root,'.arh-verification/runtime-release');
const output=join(root,'.arh-verification/vercel-runtime');
const keys=['ARH_RELEASE_APP_ORIGIN','ARH_RELEASE_PYTHON_ORIGIN','ARH_RELEASE_WEB_ORIGIN','ARH_RELEASE_DATA_ORIGIN'];
const kinds=['python','web','data'];
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',wasm:'application/wasm',json:'application/json',css:'text/css; charset=utf-8',whl:'application/octet-stream',zip:'application/zip',gz:'application/gzip',data:'application/octet-stream',svg:'image/svg+xml',png:'image/png',woff:'font/woff',woff2:'font/woff2'};
export function buildVercelConfig(kind,policy,files){
  if(!kinds.includes(kind))throw Error('Unknown runtime');
  const routes=[
    {src:'^/.*$',methods:['POST','PUT','PATCH','DELETE','OPTIONS','CONNECT','TRACE'],status:405,headers:policy.default},
    // Non-overlapping rules: the Python worker gets its own complete policy,
    // never an appended second CSP or the broader document worker policy.
    ...(kind==='python'?[
      {src:'^/python-worker\\.js$',headers:{...policy.default,...policy.overrides['/python-worker.js']},continue:true},
      {src:'^/(?!python-worker\\.js$).*$',headers:policy.default,continue:true}
    ]:[{src:'^/.*$',headers:policy.default,continue:true}]),
    {src:'^/$',dest:'/index.html'},
    {handle:'filesystem'},
    {src:'^/.*$',status:404}
  ];
  const overrides=Object.fromEntries(files.map(({path})=>[path,types[path.split('.').at(-1).toLowerCase()]]).filter(([,type])=>type).map(([path,contentType])=>[path,{contentType}]));
  return {version:3,routes,overrides};
}
async function main(){
  const manifest=JSON.parse(await readFile(join(release,'release-manifest.json'),'utf8'));
  const {origins,policies}=validateManifest(manifest,keys.map(k=>process.env[k]));
  // Check all bytes and ordinary files before copying any release.
  for(const kind of kinds)for(const asset of manifest.files[kind]){
    const source=join(release,kind,asset.path),stat=await lstat(source);
    if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==asset.bytes||createHash('sha256').update(await readFile(source)).digest('hex')!==asset.sha256)throw Error('Release asset mismatch: '+kind+'/'+asset.path);
  }
  await rm(output,{recursive:true,force:true});
  for(const kind of kinds){
    const dir=join(output,kind,'.vercel/output');
    await mkdir(join(dir,'static'),{recursive:true});
    for(const asset of manifest.files[kind]){
      const destination=join(dir,'static',asset.path);
      await mkdir(dirname(destination),{recursive:true});
      await copyFile(join(release,kind,asset.path),destination);
    }
    await writeFile(join(dir,'config.json'),JSON.stringify(buildVercelConfig(kind,policies[kind],manifest.files[kind]),null,2)+'\n');
    console.log('Prepared '+kind+' Vercel Build Output v3 for '+origins[kind]+' (not linked or deployed)');
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
