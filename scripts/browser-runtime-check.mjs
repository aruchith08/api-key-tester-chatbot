// CI-only browser checks. No real provider credentials, no deployment, no external browsing.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const {chromium}=await import(pathToFileURL(join(process.env.ARH_BROWSER_DEPS,'node_modules/playwright/index.mjs')).href);
const results=[],children=[];
const app='http://localhost:5173',runtime='http://127.0.0.1:8788',data='http://127.0.0.1:8790',web='http://127.0.0.1:8789';
const output=join(root,'.arh-verification');mkdirSync(output,{recursive:true});
function launch(args,cwd=root,env={}){
  const p=spawn(process.execPath,args,{cwd,env:{...process.env,...env},stdio:['ignore','pipe','pipe']});
  p.stdout.on('data',d=>process.stdout.write(d));p.stderr.on('data',d=>process.stderr.write(d));children.push(p);return p;
}
async function ready(url){
  for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,300));}
  throw Error('Host did not become ready: '+url);
}
async function check(name,fn){
  try{await fn();results.push({name,status:'passed'});console.log('PASS '+name);}
  catch(e){results.push({name,status:'failed',error:String(e?.stack||e).slice(0,4000)});console.error('FAIL '+name+': '+e);}
}
let hits=0,browser;
const target=createServer((_req,res)=>{hits++;res.writeHead(200,{'Access-Control-Allow-Origin':'*'});res.end('dummy cross-origin response');});
try{
  await new Promise((resolve,reject)=>{target.once('error',reject);target.listen(8791,'127.0.0.1',resolve);});
  launch(['runtime-host/serve.mjs'],root,{ARH_PARENT_ORIGIN:app,ARH_RUNTIME_PORT:'8788'});
  launch(['node_modules/vite/bin/vite.js','--host','localhost','--port','5173','--strictPort'],root,{VITE_ARH_RUNTIME_URL:runtime+'/',VITE_ARH_DATA_WORKBENCH_URL:data+'/',VITE_ARH_WEB_WORKBENCH_URL:web+'/'});
  const wb=join(root,'workbench');
  launch(['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','8790','--strictPort','--bypass-lock','--outDir','dist-data'],wb,{VITE_ARH_WORKBENCH_MODE:'data'});
  launch(['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','8789','--strictPort','--bypass-lock','--outDir','dist-web'],wb,{VITE_ARH_WORKBENCH_MODE:'web'});
  await Promise.all([app,runtime,data,web].map(ready));
  browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({viewport:{width:1280,height:800}});
  // Deny any non-loopback destination before a request is sent, including accidental API calls.
  await ctx.route('**/*',route=>{const u=new URL(route.request().url());return ['localhost','127.0.0.1'].includes(u.hostname)?route.continue():route.abort();});
  const page=await ctx.newPage();page.setDefaultTimeout(15000);
  page.on('dialog',d=>d.accept());
  await check('Main chat UI and default direct mode',async()=>{
    await page.goto(app);await page.getByRole('button',{name:'Agent off',exact:true}).waitFor();
    await page.getByRole('button',{name:'Capability lab',exact:true}).click();
    await page.getByRole('dialog').getByText('Connect a provider').waitFor();
    assert.equal(await page.getByRole('dialog').getByRole('button',{name:'Test',exact:true}).first().isDisabled(),true);
    await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
    await page.getByRole('button',{name:'Saved files',exact:true}).click();
    await page.getByRole('dialog').getByText('No saved files yet.',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Close saved files'}).click();
  });
  await check('Mobile chat fits viewport',async()=>{
    await page.setViewportSize({width:390,height:844});await page.goto(app);
    await page.getByRole('button',{name:'Agent off',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await page.setViewportSize({width:1280,height:800});
  });
  await check('Dual navigation',async()=>{
    await page.getByRole('tab',{name:'Dual',exact:true}).first().click();
    await page.waitForURL('**/dual');await page.getByRole('tab',{name:'Chat',exact:true}).first().click();
    await page.waitForURL(app+'/');
  });
  const run=async(code,timeout=60000)=>page.evaluate(async ({code,timeout})=>{
    const {sandboxRunner}=await import('/src/sandbox/sandboxRunner.ts');
    const result=await sandboxRunner.runPython(code,undefined,timeout);
    const files=await Promise.all(result.files.map(async f=>({name:f.name,text:await(await fetch(f.url)).text()})));
    result.files.forEach(f=>URL.revokeObjectURL(f.url));return {...result,files};
  },{code,timeout});
  await check('Actual Pyodide arithmetic and generated CSV',async()=>{
    const r=await run("print(6*7)\nwith open('test.csv','w') as f:\n    f.write('x,y\\n1,2\\n')");
    assert.equal(r.success,true,JSON.stringify(r));assert.match(r.stdout,/42/);
    assert.deepEqual(r.files,[{name:'test.csv',text:'x,y\n1,2\n'}]);assert.equal(await page.locator('iframe[title="ARH Python execution"]').count(),0);
  });
  await check('Fake app storage unavailable in Python worker',async()=>{
    await page.evaluate(async()=>{
      localStorage.setItem('arh-ci-fake-marker','DUMMY_ONLY');sessionStorage.setItem('arh-ci-fake-marker','DUMMY_ONLY');
      await new Promise((resolve,reject)=>{const r=indexedDB.open('arh-ci-fake-marker',1);r.onupgradeneeded=()=>r.result.createObjectStore('dummy');r.onsuccess=()=>{r.result.close();resolve();};r.onerror=()=>reject(r.error);});
    });
    const r=await run("from js import self, indexedDB\nprint('localStorage' in dir(self))\nprint('sessionStorage' in dir(self))\nprint('arh-ci-fake-marker' in str((await indexedDB.databases()).to_py()))");
    assert.equal(r.success,true,JSON.stringify(r));assert.deepEqual(r.stdout.trim().split(/\s+/),['False','False','False']);
  });
  await check('Worker CSP blocks controlled cross-origin fetch',async()=>{
    const before=hits;
    const r=await run("from js import fetch\ntry:\n    await fetch('http://127.0.0.1:8791/blocked')\n    print('UNEXPECTED_ACCESS')\nexcept Exception:\n    print('BLOCKED')");
    assert.equal(r.success,true,JSON.stringify(r));assert.match(r.stdout,/^BLOCKED\s*$/);assert.equal(hits,before);
  });
  await check('Infinite Python loop times out and removes frame',async()=>{
    const r=await run('while True:\n    pass',8000);
    assert.equal(r.success,false);assert.match(r.error,/timed out/);assert.equal(await page.locator('iframe[title="ARH Python execution"]').count(),0);
  });
  await check('Python recovers after cancellation',async()=>{
    const r=await run("print('RECOVERED')");assert.equal(r.success,true,JSON.stringify(r));assert.match(r.stdout,/RECOVERED/);
  });
  const d=await ctx.newPage();d.setDefaultTimeout(90000);
  await check('Data workbench enforcing CSP',async()=>{
    const response=await d.goto(data);assert.match((await response.allHeaders())['content-security-policy'],/connect-src 'self'/);
    await d.getByRole('heading',{name:'ARH Data Workbench'}).waitFor();
  });
  for(const [name,tab] of [['DuckDB WASM query','DuckDB'],['PGlite WASM query','PGlite']]){
    await check(name,async()=>{
      await d.getByRole('button',{name:tab,exact:true}).click();
      await d.getByRole('button',{name:'Run',exact:true}).click();
      await d.waitForFunction(()=>document.querySelector('pre')||document.querySelector('[role=alert]'),{},{timeout:90000});
      const error=await d.getByRole('alert').allTextContents();assert.deepEqual(error,[]);
      const parsed=JSON.parse(await d.locator('pre').textContent());assert.equal(Number(parsed.rows[0].answer),42);
    });
  }
  await check('Mermaid renders an image',async()=>{
    await d.getByRole('button',{name:'Mermaid',exact:true}).click();
    await d.getByRole('button',{name:'Run',exact:true}).click();
    const img=d.getByRole('img',{name:'Rendered Mermaid diagram'});await img.waitFor({timeout:90000});
    await d.waitForFunction(()=>document.querySelector('img[alt="Rendered Mermaid diagram"]')?.naturalWidth>0);
  });
  await check('Web workbench project editor and disabled Node gate',async()=>{
    await d.goto(web);await d.getByRole('heading',{name:'React preview'}).waitFor();
    await d.getByRole('button',{name:'Node.js',exact:true}).click();
    d.once('dialog',dialog=>dialog.accept());
    await d.getByRole('button',{name:'Run project'}).click();
    await d.getByRole('alert').getByText('WebContainers is disabled',{exact:false}).waitFor();
  });
}catch(e){results.push({name:'Browser setup',status:'failed',error:String(e?.stack||e)});console.error(e);}
finally{
  await browser?.close();
  for(const p of children)p.kill();
  target.close();
  writeFileSync(join(output,'browser-report.json'),JSON.stringify({results,notCovered:['Real AI API requests','Production hosts','Sandpack live preview','WebContainers execution','OCR assets','Third-party Python packages','Firefox and real mobile devices']},null,2));
  console.table(results.map(({name,status})=>({name,status})));
  if(results.some(r=>r.status!=='passed'))process.exitCode=1;
}
