import {verifyPythonLab} from './python-lab-browser.mjs';
import {verifyWorkspace} from './workspace-browser.mjs';
// Staging smoke test, no live provider credentials or external provider requests.
import {verifyReact} from './react-browser.mjs';
import {checkCoverage} from './staging-cases.mjs';
import {stagingAccess} from './staging-auth.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateReleaseOrigins} from './prepare-runtime-release.mjs';
const [app,python,web,data]=validateReleaseOrigins(['APP','PYTHON','WEB','DATA'].map(k=>process.env['ARH_RELEASE_'+k+'_ORIGIN']));
const access=stagingAccess([app,python,web,data]);
const engine=process.env.ARH_BROWSER_ENGINE||'chromium';
if(!['chromium','firefox'].includes(engine))throw Error('Unsupported browser engine');
const report=JSON.parse(await readFile('.arh-verification/staging-http-report.json','utf8'));
assert.equal(report.status,'passed','HTTP verification must pass first');
assert.deepEqual(report.origins,{app,python,web,data});
const manifest=JSON.parse(await readFile('.arh-verification/runtime-release/release-manifest.json','utf8'));
assert.deepEqual(manifest.origins,{app,python,web,data});
const reviewed=new Map();
for(const [kind,origin] of [['python',python],['web',web],['data',data]]){
  for(const asset of manifest.files[kind])reviewed.set(origin+'/'+asset.path,asset);
  reviewed.set(origin+'/',manifest.files[kind].find(a=>a.path==='index.html'));
}
const networkIssues=[];
function noteNetwork(url,reason){
  if(networkIssues.length>=80)return;
  try{const u=new URL(url);if(![app,python,web,data].includes(u.origin))return;
    networkIssues.push({origin:u.origin,path:u.pathname.slice(0,240),reason:access.redact(reason).slice(0,180)});
  }catch{}
}

const {chromium,firefox}=await import(pathToFileURL(join(process.env.ARH_BROWSER_DEPS,'node_modules/playwright/index.mjs')).href);
const browser=await ({chromium,firefox})[engine].launch({headless:true});
const results=[];
async function check(name,fn){
  const started=performance.now();
  try{await fn();results.push({name,status:'passed',durationMs:Math.round(performance.now()-started)});console.log('PASS '+name);}
  catch(e){results.push({name,status:'failed',error:access.redact(e?.message||e).slice(0,600),durationMs:Math.round(performance.now()-started)});console.error('FAIL '+name+': '+access.redact(e?.message||e));}
}
try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:800}});
  const origins=new Set([app,python,web,data]);
  // The browser never receives a reusable credential or authenticated URL.
  // Fetch only exact-origin GETs; never forward redirects or auth cookies.
  await ctx.route('**/*',async route=>{
    const request=route.request();
    if(!origins.has(new URL(request.url()).origin)||request.method()!=='GET')return route.abort();
    if(!access.protected)return route.continue();
    try{
      const u=new URL(request.url());
      if(u.origin===app){
        const headers=Object.fromEntries(access.headersFor(request.url(),await request.allHeaders()));
        const response=await route.fetch({headers,maxRedirects:0,maxRetries:0,timeout:60000});
        try{
          if(response.status()>=300&&response.status()<400||response.headers()['set-cookie'])throw Error('App request redirected or returned cookie');
          await route.fulfill({response});
        }finally{await response.dispose();}
        return;
      }
      // Fetch real deployed bytes, not the local rebuild. Bound and recheck
      // each runtime asset before delivering the decoded response to Chromium.
      const asset=reviewed.get(u.origin+u.pathname);
      if(!asset)throw Error('Request outside reviewed static manifest');
      const response=await access.request(request.url(),{method:'GET',cache:'no-store',signal:AbortSignal.timeout(60000)});
      try{
        if(response.status!==200||response.headers.has('set-cookie')||!response.body)throw Error('Runtime HTTP '+response.status);
        const reader=response.body.getReader(),chunks=[];let size=0;
        const hash=createHash('sha256');
        try{
          while(true){
            const {done,value}=await reader.read();if(done)break;
            size+=value.byteLength;if(size>asset.bytes)throw Error('Runtime body exceeds reviewed size');
            hash.update(value);chunks.push(Buffer.from(value));
          }
        }finally{try{await reader.cancel();}catch{}reader.releaseLock();}
        if(size!==asset.bytes||hash.digest('hex')!==asset.sha256)throw Error('Runtime asset integrity mismatch');
        const headers=Object.fromEntries(response.headers);
        // Node fetch returns decompressed bytes; do not replay stale wire headers.
        for(const name of ['content-encoding','content-length','transfer-encoding','connection','keep-alive'])delete headers[name];
        await route.fulfill({status:200,headers,body:Buffer.concat(chunks,size)});
      }finally{try{await response.body?.cancel();}catch{}}
    }catch(e){noteNetwork(request.url(),e?.message||e);await route.abort().catch(()=>{});}
  });
  ctx.on('requestfailed',request=>noteNetwork(request.url(),request.failure()?.errorText||'request failed'));
  ctx.on('response',response=>{if(response.status()>=400||response.status()>=300&&response.status()<400)noteNetwork(response.url(),'HTTP '+response.status());});
  const p=await ctx.newPage();p.setDefaultTimeout(30000);
  await check('ARH staging entry and no real API key',async()=>{
    const r=await p.goto(app);assert.equal(r.status(),200);
    await p.getByRole('button',{name:'Agent off',exact:true}).waitFor();
    await p.getByRole('button',{name:'Tools',exact:true}).click();
    const guide=p.getByRole('dialog',{name:'Workspace tools'});
    await guide.waitFor();
    assert.equal(await guide.getByText('Configured',{exact:true}).count(),3);
    await guide.getByRole('button',{name:'Add starter for Python runtime'}).click();
    const draft=p.getByRole('textbox',{name:'Chat message',exact:true});
    assert.match(await draft.inputValue(),/^Write a short NumPy/);
    assert.equal(await p.locator('[data-arh-message]').count(),0);
    await draft.fill('');
    await p.evaluate(()=>{localStorage.setItem('arh-staging-fixture','DUMMY_STAGING_ONLY');sessionStorage.setItem('arh-staging-fixture','DUMMY_STAGING_ONLY');});
  });
  await check('ARH preview workbench links use exact isolated origins',async()=>{
    for(const [label,origin] of [['Web workbench',web],['Data workbench',data]]){
      const link=p.getByRole('link',{name:new RegExp(label)});
      await link.waitFor({timeout:30000});
      assert.equal(await link.getAttribute('href'),origin+'/');
      assert.equal(await link.getAttribute('target'),'_blank');
      const rel=(await link.getAttribute('rel')).split(/\s+/);
      assert.ok(rel.includes('noopener')&&rel.includes('noreferrer'));
      const popupPromise=ctx.waitForEvent('page');
      await link.click();
      const popup=await popupPromise;
      try{
        await popup.waitForURL(origin+'/',{timeout:30000});
        assert.equal(await popup.evaluate(()=>window.opener===null),true);
        await popup.getByRole('heading',{name:label==='Web workbench'?'ARH Web Workbench':'ARH Data Workbench'}).waitFor();
      }finally{await popup.close();}
    }
  });
  await check('Python lab reviews inputs, plots CSV data and cancels isolated execution',()=>verifyPythonLab(p));
  await check('Deployed Python worker executes arithmetic and NumPy from exact parent',async()=>{
    assert.equal(new URL(p.url()).origin,app);
    const result=await p.evaluate(({python})=>new Promise(resolve=>{
      const id=crypto.randomUUID(),f=document.createElement('iframe');
      f.hidden=true;f.setAttribute('sandbox','allow-scripts allow-same-origin');f.referrerPolicy='no-referrer';
      let sent=false;const finish=r=>{clearTimeout(timer);window.removeEventListener('message',receive);f.remove();resolve(r);};
      const timer=setTimeout(()=>finish({type:'TIMEOUT'}),90000);
      function receive(e){
        if(e.origin!==python||e.source!==f.contentWindow||e.data?.protocol!=='arh-runtime-v1'||e.data.id!==id)return;
        if(e.data.type==='READY'&&!sent){sent=true;f.contentWindow.postMessage({protocol:'arh-runtime-v1',id,type:'RUN',code:"import numpy as np\nfrom js import self\nprint(int(np.array([10,20,12]).sum()))\nprint('localStorage' in dir(self))"},python);}
        if(['SUCCESS','ERROR'].includes(e.data.type))finish(e.data);
      }
      window.addEventListener('message',receive);
      f.src=python+'/#'+new URLSearchParams({parent:location.origin,id});
      document.body.appendChild(f);
    }),{python});
    assert.equal(result.type,'SUCCESS',JSON.stringify(result));const lines=result.stdout.trim().split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
    assert.deepEqual(lines.slice(-2),['42','False']);
    assert.ok(lines.slice(0,-2).every(l=>['Loading numpy','Loaded numpy'].includes(l)),'Unexpected Python output before fixture result');
  });
  const w=await ctx.newPage();w.setDefaultTimeout(30000);
  await check('Web workbench is cross-origin isolated and gated',async()=>{
    assert.equal((await w.goto(web)).status(),200);
    await w.getByRole('heading',{name:'ARH Web Workbench'}).waitFor();
    assert.equal(await w.evaluate(()=>crossOriginIsolated),true);
    await w.getByRole('heading',{name:'React preview'}).waitFor();
    {
    w.once('dialog',dialog=>dialog.accept());
    await w.getByRole('button',{name:'Start local preview'}).click();
    const local=w.frameLocator('iframe[title="Local React output"]');
    await local.getByRole('button',{name:'Count: 0'}).click();
    await local.getByRole('button',{name:'Count: 1'}).waitFor();
    const previewFrame=w.locator('iframe[title="Local React output"]');
    assert.equal(await previewFrame.getAttribute('sandbox'),'allow-same-origin');
    assert.match(await previewFrame.getAttribute('srcdoc'),/default-src 'none'/);
    assert.equal(await local.locator('script,iframe,object,embed,form').count(),0);
    const editor=w.getByLabel('File contents');
    const original=await editor.inputValue();
    await editor.fill(original.replace('ARH demo','Updated locally'));
    await local.getByRole('heading',{name:'Updated locally'}).waitFor();
    await w.getByRole('button',{name:'Stop local preview'}).click();
    assert.equal(await w.locator('iframe').count(),0);
    await w.getByText('Local drafts',{exact:true}).click();
    await w.getByRole('button',{name:'Save draft',exact:true}).click();
    await w.reload();
    await w.getByText('Local drafts',{exact:true}).click();
    w.once('dialog',dialog=>dialog.accept());
    await w.getByRole('button',{name:'Restore draft'}).click();
    assert.ok((await editor.inputValue()).includes('Updated locally'));
    assert.equal(await w.locator('iframe').count(),0);
    w.once('dialog',dialog=>dialog.accept());
    await w.getByRole('button',{name:'Delete drafts'}).click();
    await w.getByText('Local versions removed.',{exact:true}).waitFor();
    await editor.fill(original);
    }
    {
      await w.getByText('Review changes and export Git patch',{exact:true}).click();
      await w.getByRole('button',{name:'Set checkpoint'}).click();
      const proposal=w.getByLabel('Change proposal');
      await proposal.fill(JSON.stringify({version:1,kind:'react',changes:[{path:'notes.txt',before:null,after:'reviewed'}]}));
      await w.getByRole('button',{name:'Review proposal'}).click();
      const apply=w.getByRole('button',{name:'Apply reviewed changes'});
      w.once('dialog',dialog=>dialog.dismiss());await apply.click();
      assert.equal(JSON.parse(await w.locator('#project-source').inputValue()).files['notes.txt'],undefined);
      w.once('dialog',dialog=>dialog.accept());await apply.click();
      assert.equal(JSON.parse(await w.locator('#project-source').inputValue()).files['notes.txt'],'reviewed');
      const patch=w.waitForEvent('download');
      await w.getByRole('button',{name:'Export Git patch'}).click();
      assert.equal((await patch).suggestedFilename(),'workspace.patch');
      await w.reload();
      await w.getByRole('heading',{name:'React preview'}).waitFor();
    }

    await w.getByLabel('New file path').fill('src/helper.js');
    await w.getByRole('button',{name:'Add file',exact:true}).click();
    await w.getByLabel('File contents').fill('export const answer = 42;');
    const edited=JSON.parse(await w.locator('#project-source').inputValue());
    assert.equal(edited.files['src/helper.js'],'export const answer = 42;');
    assert.equal(await w.locator('iframe').count(),0);
    await w.getByText('Project terminal',{exact:true}).click();
    const command=w.getByLabel('Project command',{exact:true});
    const output=w.getByRole('log',{name:'Terminal output'});
    for(const value of ['cd src','cat helper.js','npm install']){
      await command.fill(value);await command.press('Enter');
    }
    assert.match(await output.textContent(),/export const answer = 42;/);
    assert.match(await output.textContent(),/Unsupported command/);
    await command.fill('reset');await command.press('Enter');
    assert.equal(await output.textContent(),'');
    for(const value of ['mkdir lib','cd lib','touch temp.js','write first.js export default 42;','cp first.js second.js','mv second.js final.js','edit final.js']){
      await command.fill(value);await command.press('Enter');
    }
    assert.equal(await w.getByLabel('File contents').inputValue(),'export default 42;');
    w.once('dialog',dialog=>dialog.accept());
    await command.fill('rm temp.js');await command.press('Enter');
    const workspace=JSON.parse(await w.locator('#project-source').inputValue());
    assert.equal(workspace.files['lib/final.js'],'export default 42;');
    assert.equal(Object.hasOwn(workspace.files,'lib/temp.js'),false);
    assert.deepEqual(workspace.directories,['lib']);
    w.on('dialog',d=>d.accept());
    await w.getByRole('button',{name:'Run project',exact:true}).click();
    await w.getByRole('alert').waitFor();
    assert.match(await w.getByRole('alert').innerText(),/bundler|configured/i);
    await w.getByRole('button',{name:'Node.js',exact:true}).click();
    await w.getByRole('button',{name:'Run project',exact:true}).click();
    await w.getByRole('alert').waitFor();
    assert.match(await w.getByRole('alert').innerText(),/disabled/i);
  });
  await check('Deployed agent selection, draft review, undo and native Git bundle',async()=>{
    const workspace=await ctx.newPage();
    workspace.setDefaultTimeout(30000);
    try{await verifyWorkspace(workspace,web,app);}
    finally{await workspace.close();}
  });
  await check('Deployed React reconciles TSX, clicks, live edits and locked Day.js',async()=>{
    const interactive=await ctx.newPage();
    interactive.setDefaultTimeout(30000);
    try{await verifyReact(interactive,web);}
    finally{await interactive.close();}
  });
  await check('Deployed QuickJS runs reviewed CommonJS modules in a fresh worker',async()=>{
    await w.goto(web);
    await w.getByRole('button',{name:'Node.js',exact:true}).click();
    const source=w.locator('#project-source');
    await source.fill(JSON.stringify({version:1,kind:'node',files:{
      'index.js':"console.log(require('./product'),typeof fetch,typeof indexedDB,typeof process,typeof postMessage)",
      'product.js':'module.exports=6*7;'
    }}));
    const review=w.getByRole('button',{name:'Review and run JavaScript',exact:true});
    await review.click();
    const modal=w.getByRole('dialog',{name:'Review JavaScript'});
    await modal.getByText('module.exports=6*7;',{exact:true}).waitFor();
    await modal.getByRole('button',{name:'Cancel'}).click();
    const output=w.getByLabel('Execution output');
    assert.match(await output.textContent(),/No execution output/);
    await review.click();
    await modal.getByRole('button',{name:'Run reviewed JavaScript'}).click();
    await output.filter({hasText:'JavaScript finished.'}).or(w.getByRole('alert')).first().waitFor();
    assert.equal(await w.getByRole('alert').count(),0);
    assert.match(await output.textContent(),/^42 undefined undefined undefined undefined/);
    await w.getByLabel('File contents').fill('while(true){}');
    await review.click();
    await modal.getByRole('button',{name:'Run reviewed JavaScript'}).click();
    await w.getByRole('button',{name:'Stop',exact:true}).click();
    assert.equal(await w.getByRole('button',{name:'Stop',exact:true}).isDisabled(),true);
  });
  const d=await ctx.newPage();d.setDefaultTimeout(60000);
  for(const tab of ['DuckDB','PGlite']){
    await check('Deployed '+tab+' executes query',async()=>{
      assert.equal((await d.goto(data)).status(),200);
      assert.equal(await d.evaluate(()=>crossOriginIsolated),true);
      await d.getByRole('button',{name:tab,exact:true}).click();
      await d.getByRole('textbox',{name:'SQL query'}).fill('SELECT 42 AS answer');
      await d.getByRole('button',{name:'Run',exact:true}).click();
      const start=networkIssues.length;
      try{
        await d.waitForFunction(()=>document.querySelector('pre')||document.querySelector('[role=alert]'),{},{timeout:90000});
        const errors=await d.getByRole('alert').allTextContents();
        assert.deepEqual(errors,[],tab+' reported '+access.redact(errors.join(' ')));
        const result=JSON.parse(await d.locator('pre').innerText());assert.equal(Number(result.rows[0].answer),42);
      }catch(e){
        throw Error(tab+': '+access.redact(e?.message||e)+'; network: '+JSON.stringify(networkIssues.slice(start).slice(-6)));
      }
    });
  }
  await check('Deployed PDF extraction',async()=>{
    await d.getByRole('button',{name:'PDF',exact:true}).click();
    await d.locator('input[type=file]').setInputFiles('scripts/fixtures/embedded-text.pdf');
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.getByRole('button',{name:'Download result'}).waitFor();
    assert.match(await d.locator('pre').innerText(),/ARH PDF FIXTURE 42/);
  });
  await check('Deployed Mermaid renderer',async()=>{
    await d.getByRole('button',{name:'Mermaid',exact:true}).click();
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.getByAltText('Rendered Mermaid diagram').waitFor();
  });
  await check('Deployed GeoJSON and OBJ previews draw and clear',async()=>{
    assert.equal((await d.goto(data)).status(),200);
    for(const name of ['GeoJSON','3D OBJ']){
      await d.getByRole('button',{name,exact:true}).click();
      await d.getByRole('button',{name:'Preview geometry',exact:true}).click();
      await d.waitForFunction(()=>{
        const c=document.querySelector('canvas[aria-label="Geometry preview"]');
        return c&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v>180);
      });
      await d.getByRole('button',{name:'Clear',exact:true}).click();
      assert.equal(await d.locator('canvas').count(),0);
    }
  });
  await check('Deployed English OCR',async()=>{
    const fixture=await ctx.newPage();await fixture.setContent('<body style="margin:0;background:white;color:black;font:bold 48px Arial">ARH TEST 42</body>');
    const png=await fixture.screenshot({type:'png'});await fixture.close();
    await d.getByRole('button',{name:'OCR',exact:true}).click();
    await d.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:png});
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.getByRole('button',{name:'Download result'}).waitFor();
    assert.match(await d.locator('pre').innerText(),/ARH\s+TEST\s+42/i);
  });
}finally{
  await browser.close();
  await mkdir('.arh-verification',{recursive:true});
  await writeFile('.arh-verification/staging-browser-report.json',JSON.stringify({engine,results,networkIssues,notCovered:['Sandpack external bundler','WebContainers execution','Live provider keys','Real-device performance','Main app Python tool invocation through a real provider']},null,2));
}
console.log(checkCoverage(results));
