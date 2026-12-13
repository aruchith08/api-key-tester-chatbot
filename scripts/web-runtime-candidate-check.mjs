// Isolated POC: stock synthetic project files only. No protected staging host,
// Vercel bypass, real provider credentials, deployment, or imported user project.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const wb=join(root,'workbench'),url='http://127.0.0.1:8799/';
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>['PATH','HOME','TMPDIR','TMP','TEMP','LANG','LC_ALL','CI','PLAYWRIGHT_BROWSERS_PATH','LD_LIBRARY_PATH','SYSTEMROOT','DISPLAY','XDG_RUNTIME_DIR'].includes(k)));
const server=spawn(process.execPath,[join(wb,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port','8799','--strictPort','--outDir','dist-candidate'],{cwd:wb,env:{...env,VITE_ARH_WORKBENCH_MODE:'web',VITE_ARH_WEB_CANDIDATE_COEP:'credentialless'},stdio:'inherit'});
const results=[],hosts=new Set(),issues=[],blocked=[];
let browser;
try{
  for(let i=0;;i++){
    if(server.exitCode!==null)throw Error('Candidate preview server exited');
    try{const r=await fetch(url,{signal:AbortSignal.timeout(1000)});if(r.ok)break;}catch{}
    if(i>=50)throw Error('Candidate preview did not start');
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  const {chromium}=await import(pathToFileURL(join(process.env.ARH_BROWSER_DEPS,'node_modules/playwright/index.mjs')).href);
  browser=await chromium.launch({headless:true,env});
  async function check(name,fn){
    const started=performance.now();
    let ctx;
    try{
      ctx=await browser.newContext({serviceWorkers:'allow',viewport:{width:1280,height:900}});
      ctx.on('request',r=>{try{const u=new URL(r.url());if(u.protocol==='https:'&&hosts.size<100)hosts.add(u.hostname);}catch{}});
      ctx.on('requestfailed',r=>{try{const u=new URL(r.url());if(issues.length<60&&u.protocol==='https:')issues.push({host:u.hostname,error:String(r.failure()?.errorText||'failed').slice(0,100)});}catch{}});
      const p=await ctx.newPage();
      p.setDefaultTimeout(15000);
      p.on('dialog',d=>d.accept());
      const cdp=await ctx.newCDPSession(p);
      await cdp.send('Network.enable');
      cdp.on('Network.loadingFailed',e=>{
        if(e.blockedReason&&blocked.length<60)blocked.push({test:name,reason:String(e.blockedReason).slice(0,80),type:String(e.type).slice(0,40)});
      });
      const response=await p.goto(url);
      assert.equal(response.status(),200);
      assert.equal((await response.allHeaders())['cross-origin-embedder-policy'],'credentialless');
      assert.equal(await p.evaluate(()=>crossOriginIsolated),true);
      await p.getByRole('heading',{name:'ARH Web Workbench'}).waitFor();
      await fn(p);
      results.push({name,status:'passed',durationMs:Math.round(performance.now()-started)});console.log('PASS '+name);
    }catch(e){
      // No external URLs, response bodies, browser storage, or credentials in reports.
      const error=String(e?.message||e).replace(/https?:\/\/[^\s"')]+/g,'[url]').slice(0,1000);
      results.push({name,status:'failed',error,durationMs:Math.round(performance.now()-started)});console.log('FAIL '+name+': '+error);
    }finally{await ctx?.close();}
  }
  await check('Sandpack React stock fixture compiles, renders and responds',async p=>{
    await p.getByRole('heading',{name:'React preview'}).waitFor();
    await p.getByRole('button',{name:'Run project',exact:true}).click();
    const deadline=Date.now()+90000;let frame;
    while(Date.now()<deadline){
      for(const f of p.frames().filter(f=>f!==p.mainFrame())){
        if(await f.getByRole('heading',{name:'ARH demo',exact:true}).isVisible().catch(()=>false)){frame=f;break;}
      }
      if(frame)break;
      if(await p.getByRole('alert').isVisible().catch(()=>false))throw Error('React workbench reported a startup error');
      await new Promise(resolve=>setTimeout(resolve,300));
    }
    assert.ok(frame,'Sandpack fixture did not render in an iframe');
    assert.notEqual(new URL(frame.url()).origin,new URL(url).origin);
    await frame.getByRole('button',{name:'Count: 0',exact:true}).click();
    await frame.getByRole('button',{name:'Count: 1',exact:true}).waitFor();
    await p.getByRole('button',{name:'Stop',exact:true}).click();
    assert.equal(await frame.getByRole('heading',{name:'ARH demo',exact:true}).isVisible().catch(()=>false),false);
  });
  await check('WebContainer stock Node fixture executes and exits',async p=>{
    await p.getByRole('button',{name:'Node.js',exact:true}).click();
    await p.getByRole('button',{name:'Run project',exact:true}).click();
    await p.waitForFunction(()=>document.querySelector('pre')?.textContent?.includes('Process exited:')||document.querySelector('[role=alert]'),{},{timeout:90000});
    const alerts=await p.getByRole('alert').allTextContents();
    assert.deepEqual(alerts,[],'Node candidate reported an error');
    const output=await p.locator('pre').innerText();
    assert.match(output,/Hello from ARH Node\.js/);
    assert.match(output,/(?:^|\n)6(?:\n|$)/);
    assert.match(output,/Process exited: 0/);
    assert.equal(await p.getByRole('button',{name:'Run project',exact:true}).isEnabled(),true);
  });
}finally{
  await browser?.close();
  server.kill();
  await mkdir(join(root,'.arh-verification'),{recursive:true});
  await writeFile(join(root,'.arh-verification/web-runtime-candidate.json'),JSON.stringify({results,observedHttpsHosts:[...hosts].sort(),networkFailures:issues,blockedReasons:blocked,coep:'credentialless',limitations:['Local synthetic POC; not deployed','No production licensing approval','No real API credentials or private projects','Not an egress enforcement test; service workers may make unobserved network requests','Chromium only']},null,2));
}
if(results.length!==2||results.some(x=>x.status!=='passed'))process.exitCode=1;
