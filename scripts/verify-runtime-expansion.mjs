// Run from any working directory. No live API keys, deployments or paid service calls.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const workbench=join(root,'workbench');
const args=new Set(process.argv.slice(2));
if([...args].some(a=>!['--install','--resolve-workbench','--quick'].includes(a))){console.error('Usage: node scripts/verify-runtime-expansion.mjs [--quick | --install [--resolve-workbench]]');process.exit(2);}
if(args.has('--quick')&&args.size>1){console.error('--quick cannot be combined with install options.');process.exit(2);}
if(args.has('--resolve-workbench')&&!args.has('--install')){console.error('--resolve-workbench requires --install.');process.exit(2);}
const env={...process.env};
for(const key of Object.keys(env))if(key.startsWith('ARH_TEST_')||key.startsWith('VITE_ARH_'))delete env[key];
const npm=process.platform==='win32'?'npm.cmd':'npm';
const results=[];
function step(label,command,argv,cwd=root,extraEnv={}){
  console.log('\n=== '+label+' ===');
  const p=spawnSync(command,argv,{cwd,env:{...env,...extraEnv},stdio:'inherit',shell:process.platform==='win32'&&command===npm,timeout:10*60*1000});
  const ok=p.status===0&&!p.error;
  results.push({label,status:ok?'passed':'failed',exitCode:p.status,error:p.error?.message});
  return ok;
}
function skip(label,reason){results.push({label,status:'blocked',reason});console.error(label+': '+reason);}
step('Project contract unit tests',process.execPath,['--test','tests/project.test.mjs','tests/workspace-review.test.mjs','tests/sql-values.test.mjs','tests/web-runtime.test.mjs','tests/data-runtime.test.mjs','tests/duck-worker.test.mjs'],workbench);
step('Runtime-host HTTP contract tests',process.execPath,['--test','runtime-host/host.test.mjs']);
step('Release origin and header contract tests',process.execPath,['--test','scripts/runtime-release.test.mjs']);
step('Staging HTTP verification contracts',process.execPath,['--test','scripts/verify-runtime-release.test.mjs','scripts/staging-auth.test.mjs']);
step('Vercel static runtime routing contracts',process.execPath,['--test','scripts/prepare-vercel-runtime.test.mjs']);
if(!args.has('--quick')){
  let appReady=existsSync(join(root,'node_modules','vite','package.json'));
  let wbReady=existsSync(join(workbench,'node_modules','vite','package.json'));
  if(args.has('--install')){
    appReady=step('Main app locked installation',npm,['ci','--no-audit','--no-fund']);
    const lock=join(workbench,'package-lock.json');
    let lockReady=existsSync(lock);
    if(!lockReady&&args.has('--resolve-workbench'))lockReady=step('Resolve workbench lockfile for review',npm,['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund'],workbench);
    if(!lockReady){skip('Workbench install','No workbench lockfile; explicitly rerun with --install --resolve-workbench.');wbReady=false;}
    else wbReady=step('Workbench locked installation',npm,['ci','--no-audit','--no-fund'],workbench);
  }
  if(appReady){
    step('Main app production build',npm,['run','build']);
    step('Main app TypeScript check',npm,['exec','--offline','--','tsc','--noEmit','-p','tsconfig.app.json']);
    step('Main app regression suite (live keys removed)',npm,['test']);
  }else skip('Main app checks','Dependencies unavailable or installation failed.');
  if(wbReady){
    step('QuickJS isolation and module tests',process.execPath,['--test','tests/javascript.test.mjs','tests/react-runtime.test.mjs'],workbench);
    step('Web workbench production build',npm,['run','build','--','--outDir','dist-web'],workbench,{VITE_ARH_WORKBENCH_MODE:'web'});
    step('Data workbench production build',npm,['run','build','--','--outDir','dist-data'],workbench,{VITE_ARH_WORKBENCH_MODE:'data'});
  }else skip('Workbench builds','Dependencies unavailable or installation failed.');
  if(args.has('--install')){
    if(appReady)step('Main app dependency audit',npm,['audit','--audit-level=high']);
    if(wbReady)step('Workbench dependency audit',npm,['audit','--audit-level=high'],workbench);
  }
}
const report={generatedAt:new Date().toISOString(),mode:args.has('--quick')?'quick':'full-local',results,notCovered:['Browser security verification','Actual WASM/OCR execution','Provider API checks','Deployment verification']};
const reportDir=join(root,'.arh-verification');mkdirSync(reportDir,{recursive:true});writeFileSync(join(reportDir,'report.json'),JSON.stringify(report,null,2));
console.table(results.map(({label,status})=>({label,status})));
console.log('Report: .arh-verification/report.json');
if(results.some(r=>r.status!=='passed'))process.exitCode=1;
