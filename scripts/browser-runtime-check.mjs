import {verifyPythonLab} from './python-lab-browser.mjs';
import {verifyWorkspace} from './workspace-browser.mjs';
import {verifyReact} from './react-browser.mjs';
// CI-only browser checks. No real provider credentials, no deployment, no external browsing.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const engine=process.env.ARH_BROWSER_ENGINE||'chromium';
if(!['chromium','firefox'].includes(engine))throw Error('Unsupported CI browser engine');
const playwright=await import(pathToFileURL(join(process.env.ARH_BROWSER_DEPS,'node_modules/playwright/index.mjs')).href);
const browserType=playwright[engine];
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
  const start=performance.now();
  try{await fn();results.push({name,status:'passed',durationMs:Math.round(performance.now()-start)});console.log('PASS '+name);}
  catch(e){results.push({name,status:'failed',durationMs:Math.round(performance.now()-start),error:String(e?.stack||e).slice(0,4000)});console.error('FAIL '+name+': '+e);}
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
  browser=await browserType.launch({headless:true});
  console.log('ARH_BROWSER '+engine+' '+browser.version());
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
  await check('Python lab reviews inputs, plots CSV data and cancels isolated execution',()=>verifyPythonLab(page));
  await check('Tool starters preserve drafts and assistant-ui streams through ARH',async()=>{
    const chat=await ctx.newPage();
    try {
      await chat.goto(app);
      const input=chat.getByRole('textbox',{name:'Chat message',exact:true});
      await input.fill('Existing draft');
      await chat.getByRole('button',{name:'Tools',exact:true}).click();
      await chat.getByRole('button',{name:'Add starter for Data workbench'}).click();
      assert.match(await input.inputValue(),/^Existing draft\nWrite a self-contained SQL/);
      assert.equal(await chat.locator('[data-arh-message]').count(),0);
      assert.equal(await chat.getByRole('button',{name:'Agent off'}).getAttribute('aria-pressed'),'false');
      await chat.evaluate(async()=>{
        const {ProviderRegistry}=await import('/src/providers/registry.ts');
        const {useAppStore}=await import('/src/store/appStore.ts');
        ProviderRegistry.resolveAdapter=()=>({async *streamChat(){
          yield {type:'token',content:'Synthetic reply'};yield {type:'complete'};
        }});
        useAppStore.setState({selectedProvider:ProviderRegistry.getById('groq'),selectedModel:{id:'fixture',name:'Fixture',capabilities:{text:true,streaming:true}},apiKey:'DUMMY_ONLY'});
      });
      for(let i=0;i<2;i++){
        await input.fill('Fixture '+i);
        await input.press('Enter');
        await chat.locator('[data-arh-message=assistant]').filter({hasText:'Synthetic reply'}).nth(i).waitFor();
        assert.equal(await chat.locator('[data-arh-message]').count(),2*(i+1));
      }
      await chat.getByTitle('Clear temporary session').click();
      await chat.locator('[data-arh-message]').first().waitFor({state:'detached'});
    } finally { await chat.close(); }
  });
  await check('Untrusted fenced code stays inert in highlighting fallback',async()=>{
    const payload='<img src="/arh-inert-code-fixture" data-arh-code-fixture="true" onerror="window.__arhCodeExecuted=true">';
    await page.evaluate(async payload=>{
      const {useAppStore}=await import('/src/store/appStore.ts');
      window.__arhCodeExecuted=false;
      const message=['constructor','unknown-fixture','javascript'].map(lang=>'\x60\x60\x60'+lang+'\n'+payload+'\n\x60\x60\x60').join('\n\n');
      useAppStore.setState({messages:[{id:'inert-code-fixture',role:'assistant',content:message,timestamp:Date.now()}]});
    },payload);
    const code=page.locator('pre code').filter({hasText:payload});
    await code.first().waitFor();
    assert.equal(await code.count(),3);
    assert.equal(await page.locator('[data-arh-code-fixture]').count(),0);
    assert.equal(await page.evaluate(()=>window.__arhCodeExecuted),false);
    await page.evaluate(async()=>{const {useAppStore}=await import('/src/store/appStore.ts');useAppStore.getState().clearChat();});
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
  // Test actual mounted dual chat with two mock provider slots, not live credentials.
  const dual=await ctx.newPage();dual.setDefaultTimeout(15000);
  await check('Dual chat routes left, right and both to distinct credentials',async()=>{
    await dual.goto(app+'/dual');
    await dual.evaluate(async()=>{
      const {ProviderRegistry}=await import('/src/providers/registry.ts');
      const {useAppStore}=await import('/src/store/appStore.ts');
      const p=ProviderRegistry.getById('groq');
      const a={id:'fixture-a',name:'Fixture A',provider:'Groq',capabilities:{text:true,streaming:true}};
      const b={id:'fixture-b',name:'Fixture B',provider:'Groq',capabilities:{text:true,streaming:true}};
      window.__dualCalls=[];window.__dualFail=false;
      window.__dualState=()=>{const s=useAppStore.getState();return {state:s.autoChatState,turn:s.autoChatCurrentTurn,generating:s.isDualGenerating,error:s.dualMessages.at(-1)?.error,streaming:s.dualMessages.some(m=>m.isStreaming)};};
      ProviderRegistry.resolveAdapter=()=>({async *streamChat(params){
        window.__dualCalls.push({key:params.apiKey,model:params.model,messages:structuredClone(params.messages)});
        if(window.__dualFail){yield {type:'error',error:{message:'Fixture provider failure'}};return;}
        yield {type:'token',content:'Reply '+params.model+' '+window.__dualCalls.length};yield {type:'complete'};
      }});
      useAppStore.setState({dualInteractionMode:'compare',dualProviderA:p,dualProviderB:p,dualModelA:a,dualModelB:b,dualApiKeyA:'DUMMY_LEFT',dualApiKeyB:'DUMMY_RIGHT',dualNameA:'Fixture A',dualNameB:'Fixture B',dualMessages:[],autoChatState:'idle',autoChatCurrentTurn:0,autoChatTurnLimit:5});
    });
    const input=dual.locator('textarea:visible');
    const send=async(text,button,count)=>{
      await input.fill(text);
      if(button)await dual.keyboard.down(button);
      try{await input.press('Enter');}finally{if(button)await dual.keyboard.up(button);}
      await dual.waitForFunction(n=>window.__dualCalls.length===n&&!window.__dualState().generating&&!window.__dualState().streaming,count);
    };
    await send('Left fixture','ArrowLeft',1);
    await send('Right fixture','ArrowRight',2);
    await send('Both fixture',null,4);
    const calls=await dual.evaluate(()=>window.__dualCalls);
    assert.deepEqual(calls.map(c=>[c.key,c.model]),[['DUMMY_LEFT','fixture-a'],['DUMMY_RIGHT','fixture-b'],['DUMMY_LEFT','fixture-a'],['DUMMY_RIGHT','fixture-b']]);
    assert.ok(calls[0].messages.some(m=>m.role==='user'&&m.content==='Left fixture'));
    assert.ok(calls[1].messages.some(m=>m.role==='user'&&m.content==='Right fixture'));
    for(const c of calls.slice(2))assert.ok(c.messages.some(m=>m.role==='user'&&m.content==='Both fixture'));
  });
  await check('Automatic dual conversation alternates, stops at limit and restarts',async()=>{
    await dual.evaluate(async()=>{const {useAppStore}=await import('/src/store/appStore.ts');useAppStore.getState().clearDualChat();useAppStore.setState({dualInteractionMode:'conversation'});window.__dualCalls=[];});
    const start=dual.getByRole('button',{name:'Start Talk',exact:true}).filter({visible:true});
    await start.click();
    await dual.waitForFunction(()=>{const s=window.__dualState();return window.__dualCalls.length===5&&s.state==='idle'&&s.turn===5&&!s.generating&&!s.streaming;});
    const calls=await dual.evaluate(()=>window.__dualCalls);
    assert.deepEqual(calls.map(c=>c.model),['fixture-a','fixture-b','fixture-a','fixture-b','fixture-a']);
    assert.ok(calls[1].messages.some(m=>m.role==='user'&&m.content.includes('Reply fixture-a')));
    await start.click();
    await dual.waitForFunction(()=>{const s=window.__dualState();return window.__dualCalls.length===10&&s.state==='idle'&&s.turn===5&&!s.generating&&!s.streaming;});
    assert.deepEqual(await dual.evaluate(()=>window.__dualCalls.slice(5).map(c=>c.model)),['fixture-b','fixture-a','fixture-b','fixture-a','fixture-b']);
  });
  await check('Automatic dual conversation stops on provider failure',async()=>{
    await dual.evaluate(async()=>{const {useAppStore}=await import('/src/store/appStore.ts');useAppStore.getState().clearDualChat();window.__dualCalls=[];window.__dualFail=true;});
    await dual.getByRole('button',{name:'Start Talk',exact:true}).filter({visible:true}).click();
    await dual.waitForFunction(()=>{const s=window.__dualState();return window.__dualCalls.length===1&&s.state==='idle'&&!s.generating&&!s.streaming&&Boolean(s.error);});
    const state=await dual.evaluate(async()=>{const {useAppStore}=await import('/src/store/appStore.ts');const s=useAppStore.getState();return {turn:s.autoChatCurrentTurn,error:s.dualMessages.at(-1)?.error};});
    assert.equal(state.turn,0);assert.match(state.error,/Fixture provider failure/);
    await dual.waitForTimeout(1000);assert.equal(await dual.evaluate(()=>window.__dualCalls.length),1,'Unexpected retry after provider failure');
  });
  await dual.close();
  const run=async(code,timeout=60000)=>page.evaluate(async ({code,timeout})=>{
    const {sandboxRunner}=await import('/src/sandbox/sandboxRunner.ts');
    const result=await sandboxRunner.runPython(code,undefined,timeout);
    const files=await Promise.all(result.files.map(async f=>({name:f.name,text:await(await fetch(f.url)).text()})));
    result.files.forEach(f=>URL.revokeObjectURL(f.url));return {...result,files};
  },{code,timeout});
  await check('Long Python source is fully visible and cancellable before execution',async()=>{
    const review=page.getByRole('dialog',{name:'Review Python code'});
    const pending=run('#'.repeat(1600)+'END_OF_REVIEW');
    await review.waitFor();
    assert.ok((await review.locator('pre').textContent()).endsWith('END_OF_REVIEW'));
    assert.equal(await page.locator('iframe[title="ARH Python execution"]').count(),0);
    await review.getByRole('button',{name:'Cancel'}).click();
    assert.equal((await pending).error,'Execution declined.');
    assert.equal(await review.count(),0);
  });
  await check('Actual Pyodide arithmetic and generated CSV',async()=>{
    const r=await run("print(6*7)\nwith open('test.csv','w') as f:\n    f.write('x,y\\n1,2\\n')");
    assert.equal(r.success,true,JSON.stringify(r));assert.match(r.stdout,/42/);
    assert.deepEqual(r.files,[{name:'test.csv',text:'x,y\n1,2\n'}]);assert.equal(await page.locator('iframe[title="ARH Python execution"]').count(),0);
  });
  await check('Actual Python runtime version matches provisioned lock',async()=>{
    const pin=JSON.parse(readFileSync(join(root,'scripts/runtime-versions.json'),'utf8')).pyodide;
    const lock=JSON.parse(readFileSync(join(root,'runtime-host/pyodide/pyodide-lock.json'),'utf8'));
    const expected=lock.info.python;
    assert.ok(/^\d+\.\d+\.\d+/.test(expected),'Missing expected Python version');
    const r=await run("import sys\nprint('.'.join(map(str,sys.version_info[:3])))");
    assert.equal(r.success,true,JSON.stringify(r));assert.equal(r.stdout.trim(),expected.match(/^\d+\.\d+\.\d+/)[0]);
    if(pin.startsWith('314.'))assert.ok(r.stdout.trim().startsWith('3.14.'));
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
  await check('Python single-run gate and fresh filesystem across repeated execution',async()=>{
    const result=await page.evaluate(async()=>{
      const {sandboxRunner}=await import('/src/sandbox/sandboxRunner.ts');
      const first=sandboxRunner.runPython("from pathlib import Path\nPath('isolated.txt').write_text('fixture')",undefined,60000);
      const concurrent=await sandboxRunner.runPython("print('unexpected')",undefined,60000);
      const done=await first;
      for(const file of done.files)URL.revokeObjectURL(file.url);
      const next=await sandboxRunner.runPython("from pathlib import Path\nprint(Path('isolated.txt').exists())",undefined,60000);
      for(const file of next.files)URL.revokeObjectURL(file.url);
      return {concurrent,success:done.success,nextSuccess:next.success,nextStdout:next.stdout,frames:document.querySelectorAll('iframe[title="ARH Python execution"]').length};
    });
    assert.equal(result.concurrent.success,false);assert.match(result.concurrent.error,/already running/);
    assert.equal(result.success,true);assert.equal(result.nextSuccess,true);assert.equal(result.nextStdout.trim(),'False');assert.equal(result.frames,0);
  });
  await check('Python recovers after cancellation',async()=>{
    const r=await run("print('RECOVERED')");assert.equal(r.success,true,JSON.stringify(r));assert.match(r.stdout,/RECOVERED/);
  });
  await check('Bundled NumPy and standard library document source',async()=>{
    const r=await run("import numpy as np\nfrom pathlib import Path\nprint(int(np.array([10,20,12]).sum()))\nPath('report.html').write_text('<h1>ARH report</h1><p>42</p>',encoding='utf-8')");
    assert.equal(r.success,true,JSON.stringify(r));assert.match(r.stdout,/42/);
    assert.deepEqual(r.files,[{name:'report.html',text:'<h1>ARH report</h1><p>42</p>'}]);
  });
  await check('Mock provider agent tool loop creates actual artifact',async()=>{
    await page.evaluate(async()=>{
      const {ProviderRegistry}=await import('/src/providers/registry.ts');
      const {useAppStore}=await import('/src/store/appStore.ts');
      const provider=ProviderRegistry.getById('groq');
      const model={id:'arh-fixture-model',name:'Fixture',provider:'Groq',capabilities:{text:true,tools:true,streaming:true}};
      const calls=[];
      window.__arhMockCalls=calls;
      ProviderRegistry.resolveAdapter=()=>({async *streamChat(params){
        calls.push({key:params.apiKey,model:params.model,tools:params.tools?.map(t=>t.function.name),messages:structuredClone(params.messages)});
        if(params.messages.some(m=>m.role==='tool')){
          yield {type:'token',content:'Fixture artifact complete'};yield {type:'complete'};return;
        }
        yield {type:'tool_calls',toolCalls:[{id:'arh-fixture-tool',type:'function',function:{name:'create_text_artifact',arguments:JSON.stringify({name:'ci-result.csv',content:'x,y\n1,2\n'})}}]};
        yield {type:'complete'};
      }});
      useAppStore.setState({apiKey:'DUMMY_CI_ONLY',selectedProvider:provider,selectedModel:model,models:[model],isAgentMode:true});
    });
    const input=page.getByPlaceholder('How can I help you today?');await input.fill('Create fixture CSV');await input.press('Enter');
    await page.getByText('Fixture artifact complete',{exact:true}).waitFor();
    const result=await page.evaluate(async()=>{
      const {useAppStore}=await import('/src/store/appStore.ts');
      const messages=useAppStore.getState().messages;
      const artifact=messages.flatMap(m=>m.execution?.files||[]).find(f=>f.name==='ci-result.csv');
      return {calls:window.__arhMockCalls.map(c=>({key:c.key,tools:c.tools,toolResults:c.messages.filter(m=>m.role==='tool')})),content:artifact?await(await fetch(artifact.url)).text():null};
    });
    assert.equal(result.calls.length,2);assert.equal(result.calls[0].key,'DUMMY_CI_ONLY');assert.ok(result.calls[0].tools.includes('create_text_artifact'));
    assert.match(result.calls[1].toolResults[0].content,/Status: Success/);assert.equal(result.content,'x,y\n1,2\n');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByRole('button',{name:'Saved',exact:true}).waitFor();
  });
  await check('IndexedDB artifact survives reload, downloads and deletes',async()=>{
    await page.reload();await page.getByRole('button',{name:'Saved files',exact:true}).click();
    const dialog=page.getByRole('dialog');await dialog.getByText('ci-result.csv',{exact:true}).waitFor();
    const downloadPromise=page.waitForEvent('download');
    await dialog.getByRole('button',{name:'Download ci-result.csv'}).click();
    const download=await downloadPromise;assert.equal(download.suggestedFilename(),'ci-result.csv');
    const chunks=[];for await(const chunk of await download.createReadStream())chunks.push(chunk);
    assert.equal(Buffer.concat(chunks).toString(),'x,y\n1,2\n');
    await dialog.getByRole('button',{name:'Delete ci-result.csv'}).click();
    await dialog.getByText('No saved files yet.',{exact:false}).waitFor();
    await dialog.getByRole('button',{name:'Close saved files'}).click();
  });
  // Full real adapter -> browser fetch -> SSE parser -> agent dispatcher -> result replay.
  // Route only a synthetic same-origin endpoint; no provider network or actual keys.
  for(const kind of ['gemini','anthropic']){
    await check('Native '+kind+' HTTP/SSE agent artifact and replay',async()=>{
      const p=await ctx.newPage();p.setDefaultTimeout(15000);
      const requests=[];
      const routePattern='**/arh-ci-native-'+kind+'/**';
      try{
        await p.route(routePattern,async route=>{
          const req=route.request();
          const body=req.postDataJSON();
          requests.push({body,headers:req.headers(),url:req.url()});
          const args={name:kind+'-fixture.csv',content:'x,y\n3,4\n'};
          const events=kind==='gemini'
            ?requests.length===1?[
              {candidates:[{content:{role:'model',parts:[{functionCall:{name:'create_text_artifact',args,id:'native-fixture'},thoughtSignature:'fixture-signature'}]},finishReason:'STOP'}]}
            ]:[{candidates:[{content:{role:'model',parts:[{text:'Native fixture complete'}]},finishReason:'STOP'}]}]
            :requests.length===1?[
              {type:'message_start',message:{usage:{input_tokens:10}}},
              {type:'content_block_start',index:0,content_block:{type:'tool_use',id:'toolu_fixture',name:'create_text_artifact',input:{}}},
              {type:'content_block_delta',index:0,delta:{type:'input_json_delta',partial_json:JSON.stringify(args)}},
              {type:'content_block_stop',index:0},{type:'message_delta',delta:{stop_reason:'tool_use'},usage:{output_tokens:10}},{type:'message_stop'}
            ]:[
              {type:'message_start',message:{usage:{input_tokens:10}}},
              {type:'content_block_start',index:0,content_block:{type:'text',text:''}},
              {type:'content_block_delta',index:0,delta:{type:'text_delta',text:'Native fixture complete'}},
              {type:'content_block_stop',index:0},{type:'message_delta',delta:{stop_reason:'end_turn'}},{type:'message_stop'}
            ];
          await route.fulfill({status:200,contentType:'text/event-stream',body:events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join('')});
        });
        await p.goto(app);
        await p.evaluate(async({kind,app})=>{
          const {ProviderRegistry}=await import('/src/providers/registry.ts');
          const {useAppStore}=await import('/src/store/appStore.ts');
          const provider={...ProviderRegistry.getById(kind),baseUrl:app+'/arh-ci-native-'+kind};
          const model={id:'fixture-native-'+kind,name:'Native fixture',provider:provider.name,capabilities:{text:true,tools:true,streaming:true}};
          useAppStore.setState({apiKey:'DUMMY_NATIVE_ONLY',selectedProvider:provider,selectedModel:model,models:[model],isAgentMode:true,messages:[]});
        },{kind,app});
        const input=p.getByPlaceholder('How can I help you today?');await input.fill('Create native fixture CSV');await input.press('Enter');
        await p.getByText('Native fixture complete',{exact:true}).waitFor();
        assert.equal(requests.length,2);
        const body=requests[1].body;
        if(kind==='gemini'){
          assert.equal(requests[0].body.tools[0].functionDeclarations[1].name,'create_text_artifact');
          assert.ok(body.contents.some(m=>m.parts.some(q=>q.thoughtSignature==='fixture-signature'&&q.functionCall?.id==='native-fixture')));
          assert.ok(body.contents.some(m=>m.parts.some(q=>q.functionResponse?.id==='native-fixture'&&q.functionResponse.response.result.includes('Status: Success'))));
        }else{
          assert.ok(requests[0].body.tools.some(q=>q.name==='create_text_artifact'&&q.input_schema));
          assert.equal(requests[0].headers['x-api-key'],'DUMMY_NATIVE_ONLY');
          assert.ok(body.messages.some(m=>Array.isArray(m.content)&&m.content.some(q=>q.type==='tool_use'&&q.id==='toolu_fixture')));
          assert.ok(body.messages.some(m=>Array.isArray(m.content)&&m.content.some(q=>q.type==='tool_result'&&q.tool_use_id==='toolu_fixture'&&q.content.includes('Status: Success'))));
        }
        const artifact=await p.evaluate(async name=>{
          const {useAppStore}=await import('/src/store/appStore.ts');
          const f=useAppStore.getState().messages.flatMap(m=>m.execution?.files||[]).find(f=>f.name===name);
          return f?await(await fetch(f.url)).text():null;
        },kind+'-fixture.csv');
        assert.equal(artifact,'x,y\n3,4\n');
      }finally{await p.close();}
    });
  }
  await check('Truncated Gemini HTTP/SSE tool stream never executes or retries',async()=>{
    const p=await ctx.newPage();p.setDefaultTimeout(15000);let requests=0;
    try{
      await p.route('**/arh-ci-native-truncated/**',async route=>{
        requests++;
        await route.fulfill({status:200,contentType:'text/event-stream',body:'data: '+JSON.stringify({candidates:[{content:{role:'model',parts:[{functionCall:{name:'create_text_artifact',args:{name:'must-not-exist.csv',content:'forbidden fixture'}}}]}}]})+'\n\n'});
      });
      await p.goto(app);
      await p.evaluate(async app=>{
        const {ProviderRegistry}=await import('/src/providers/registry.ts');
        const {useAppStore}=await import('/src/store/appStore.ts');
        const provider={...ProviderRegistry.getById('gemini'),baseUrl:app+'/arh-ci-native-truncated'};
        const model={id:'fixture-truncated',name:'Truncated fixture',provider:provider.name,capabilities:{text:true,tools:true,streaming:true}};
        useAppStore.setState({apiKey:'DUMMY_NATIVE_ONLY',selectedProvider:provider,selectedModel:model,models:[model],isAgentMode:true,messages:[]});
        window.__nativeState=()=>{const s=useAppStore.getState();return {generating:s.isGenerating,error:s.messages.some(m=>Boolean(m.error)),files:s.messages.flatMap(m=>m.execution?.files||[]).length,results:s.messages.filter(m=>m.role==='tool').length};};
      },app);
      const input=p.getByPlaceholder('How can I help you today?');await input.fill('Create truncated fixture');await input.press('Enter');
      await p.waitForFunction(()=>{const s=window.__nativeState();return s.error&&!s.generating;});
      assert.equal(requests,1);
      const state=await p.evaluate(()=>window.__nativeState());
      assert.equal(state.files,0);assert.equal(state.results,0);
    }finally{await p.close();}
  });
  await check('Bounded CSV preview preserves quoted cells and limits rendered rows',async()=>{
    const p=await ctx.newPage();p.setDefaultTimeout(15000);
    try{
      await p.goto(app);
      const parsed=await p.evaluate(async()=>{
        const {parseDelimitedPreview}=await import('/src/sandbox/delimitedPreview.ts');
        const quoted=parseDelimitedPreview('name,notes\r\n"A, B","line 1\nline ""2"""\r\n',',');
        const limited=parseDelimitedPreview(Array.from({length:250},(_,i)=>String(i)).join('\n'),',');
        const wide=parseDelimitedPreview(Array.from({length:60},()=> 'x').join(','),',');
        let malformed=false;try{parseDelimitedPreview('"unfinished',',');}catch{malformed=true;}
        return {quoted,limited:limited.rows.length,limitedFlag:limited.truncated,wide:wide.rows[0].length,wideFlag:wide.truncated,malformed};
      });
      assert.deepEqual(parsed.quoted,{rows:[['name','notes'],['A, B','line 1\nline "2"']],truncated:false});
      assert.equal(parsed.limited,200);assert.equal(parsed.limitedFlag,true);assert.equal(parsed.wide,50);assert.equal(parsed.wideFlag,true);assert.equal(parsed.malformed,true);
    }finally{await p.close();}
  });
  await check('Office downloads do not load third-party document scripts',async()=>{
    const p=await ctx.newPage();p.setDefaultTimeout(15000);
    const external=[];p.on('request',r=>{if(!['localhost','127.0.0.1'].includes(new URL(r.url()).hostname)&&r.resourceType()==='script')external.push(r.url());});
    try{
      await p.goto(app);
      for(const name of ['fixture.docx','fixture.xlsx']){
        await p.evaluate(async name=>{
          const {useAppStore}=await import('/src/store/appStore.ts');
          const blob=new Blob(['dummy office file'],{type:'application/octet-stream'});
          useAppStore.getState().setPreviewFile({name,url:URL.createObjectURL(blob),size:blob.size,mimeType:blob.type,createdAt:Date.now()});
        },name);
        await p.getByText('Office preview is temporarily unavailable.',{exact:true}).waitFor();
        const downloadPromise=p.waitForEvent('download');
        await p.getByTitle('Download File',{exact:true}).click();
        const dl=await downloadPromise;assert.equal(dl.suggestedFilename(),name);
        const bytes=[];for await(const chunk of await dl.createReadStream())bytes.push(chunk);
        assert.equal(Buffer.concat(bytes).toString(),'dummy office file');
        await p.getByTitle('Close Preview (Esc)',{exact:true}).click();
      }
      assert.deepEqual(external,[]);
    }finally{await p.close();}
  });
  await check('Direct transport rejects redirect and never silently retries via proxy',async()=>{
    const p=await ctx.newPage();let directHits=0,proxyHits=0,redirectHits=0;
    try{
      await p.route('**/arh-ci-network/fail',async r=>{directHits++;await r.abort('failed');});
      await p.route('**/arh-ci-network/redirect',async r=>{directHits++;await r.fulfill({status:302,headers:{location:app+'/arh-ci-network/destination'}});});
      await p.route('**/arh-ci-network/destination',async r=>{redirectHits++;await r.fulfill({status:200,body:'unexpected'});});
      await p.route('**/api/proxy?*',async r=>{proxyHits++;await r.fulfill({status:500,body:'unexpected proxy'});});
      await p.goto(app);
      const failures=await p.evaluate(async app=>{
        const {DirectTransport}=await import('/src/providers/transport/DirectTransport.ts');
        const t=new DirectTransport();let count=0;
        for(const suffix of ['fail','redirect']){
          try{await t.request({url:app+'/arh-ci-network/'+suffix,method:'POST',headers:{Authorization:'Bearer DUMMY_ONLY'},body:{test:true}});}catch{count++;}
          try{for await(const _ of t.stream({url:app+'/arh-ci-network/'+suffix,method:'POST',headers:{Authorization:'Bearer DUMMY_ONLY'},body:{test:true}})){} }catch{count++;}
        }
        return count;
      },app);
      assert.equal(failures,4);assert.equal(directHits,4);assert.equal(proxyHits,0);assert.equal(redirectHits,0);
    }finally{await p.close();}
  });
  await check('Direct transport cancels stalled body, timeout and early stream exit',async()=>{
    const p=await ctx.newPage();
    try{
      await p.goto(app);
      const result=await p.evaluate(async app=>{
        const {DirectTransport}=await import('/src/providers/transport/DirectTransport.ts');
        const original=window.fetch;let cancelled=0;const opts=[];
        window.fetch=async(_url,init)=>{
          opts.push({credentials:init.credentials,redirect:init.redirect,referrerPolicy:init.referrerPolicy});
          const stream=new ReadableStream({
            start(controller){
              init.signal.addEventListener('abort',()=>{try{controller.error(init.signal.reason);}catch{}},{once:true});
              if(String(_url).endsWith('/early'))controller.enqueue(new TextEncoder().encode('first'));
            },
            cancel(){cancelled++;}
          });
          return new Response(stream);
        };
        try{
          const t=new DirectTransport();let bodyTimeout=false,streamTimeout=false,abort=false,first='';
          try{await t.request({url:app+'/stall',timeoutMs:50});}catch{bodyTimeout=true;}
          try{for await(const _ of t.stream({url:app+'/stall',timeoutMs:50})){} }catch{streamTimeout=true;}
          const c=new AbortController();setTimeout(()=>c.abort(),50);
          try{await t.request({url:app+'/stall',signal:c.signal,timeoutMs:1000});}catch(e){abort=e.name==='AbortError';}
          for await(const chunk of t.stream({url:app+'/early',timeoutMs:1000})){first=chunk;break;}
          return {bodyTimeout,streamTimeout,abort,first,opts,cancelled};
        }finally{window.fetch=original;}
      },app);
      assert.equal(result.bodyTimeout,true);assert.equal(result.streamTimeout,true);assert.equal(result.abort,true);assert.equal(result.first,'first');
      assert.ok(result.opts.every(o=>o.credentials==='omit'&&o.redirect==='error'&&o.referrerPolicy==='no-referrer'));
    }finally{await p.close();}
  });
  await check('Legacy dev proxy is closed for all destinations and methods',async()=>{
    for(const method of ['GET','POST','OPTIONS']){
      const res=await fetch(app+'/api/proxy?url='+encodeURIComponent('https://api.openai.com/v1/models'),{method,redirect:'manual',headers:{Origin:'https://untrusted.example'}});
      assert.equal(res.status,503,method+' legacy proxy status');
      assert.equal(res.headers.get('cache-control'),'no-store');
      assert.equal(res.headers.has('access-control-allow-origin'),false);
      assert.match(await res.text(),/Legacy ARH proxy is disabled/);
    }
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
  await check('DuckDB CSV aggregation',async()=>{
    await d.getByRole('button',{name:'DuckDB',exact:true}).click();
    await d.locator('input[type=file]').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('amount\n10\n20\n12\n')});
    await d.locator('textarea').fill("SELECT sum(amount) AS total FROM read_csv_auto('input.csv')");
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.waitForFunction(()=>document.querySelector('pre')||document.querySelector('[role=alert]'),{},{timeout:90000});
    assert.deepEqual(await d.getByRole('alert').allTextContents(),[]);
    assert.equal(Number(JSON.parse(await d.locator('pre').textContent()).rows[0].total),42);
  });
  await check('DuckDB exact wide integer and decimal results',async()=>{
    await d.locator('textarea').fill("SELECT 900719925474099312345::HUGEINT AS wide, -12.345::DECIMAL(10,3) AS price, NULL::DECIMAL(10,3) AS missing");
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.waitForFunction(()=>document.querySelector('pre')||document.querySelector('[role=alert]'),{},{timeout:90000});
    assert.deepEqual(await d.getByRole('alert').allTextContents(),[]);
    assert.deepEqual(JSON.parse(await d.locator('pre').textContent()).rows[0],{wide:'900719925474099312345',price:'-12.345',missing:null});
  });
  await check('PDF.js extracts real PDF text',async()=>{
    const pdf=readFileSync(join(root,'scripts/fixtures/embedded-text.pdf'));
    await d.getByRole('button',{name:'PDF',exact:true}).click();
    await d.locator('input[type=file]').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:pdf});
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.waitForFunction(()=>document.querySelector('pre')||document.querySelector('[role=alert]'),{},{timeout:90000});
    assert.deepEqual(await d.getByRole('alert').allTextContents(),[]);
    assert.match(await d.locator('pre').textContent(),/ARH PDF FIXTURE 42/);
  });
  await check('Tesseract recognizes English fixture locally',async()=>{
    const fixture=await ctx.newPage();
    let png;
    try{await fixture.setViewportSize({width:800,height:200});await fixture.setContent('<html><body style="margin:0;background:white;color:black;font: bold 56px Arial;padding:40px">ARH TEST 42</body></html>');png=await fixture.screenshot({type:'png'});}finally{await fixture.close();}
    await d.getByRole('button',{name:'OCR',exact:true}).click();
    await d.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:png});
    await d.getByRole('button',{name:'Run',exact:true}).click();
    await d.waitForFunction(()=>document.querySelector('pre')||document.querySelector('[role=alert]'),{},{timeout:90000});
    assert.deepEqual(await d.getByRole('alert').allTextContents(),[]);
    assert.match((await d.locator('pre').textContent()).replace(/\s+/g,' '),/ARH TEST 42/i);
  });
  await check('Mermaid renders an image',async()=>{
    await d.getByRole('button',{name:'Mermaid',exact:true}).click();
    await d.getByRole('button',{name:'Run',exact:true}).click();
    const img=d.getByRole('img',{name:'Rendered Mermaid diagram'});await img.waitFor({timeout:90000});
    await d.waitForFunction(()=>document.querySelector('img[alt="Rendered Mermaid diagram"]')?.naturalWidth>0);
  });
  await check('Offline GeoJSON and OBJ render and clear',async()=>{
    for(const name of ['GeoJSON','3D OBJ']){
      await d.getByRole('button',{name,exact:true}).click();
      await d.getByRole('button',{name:'Preview geometry'}).click();
      const canvas=d.locator('canvas[aria-label="Geometry preview"]');
      await canvas.waitFor();
      await d.waitForFunction(()=>{
        const c=document.querySelector('canvas[aria-label="Geometry preview"]');
        return c&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((value,i)=>i%4===0&&value>180);
      });
      if(name==='3D OBJ'){
        const before=await canvas.evaluate(c=>c.toDataURL());
        await d.getByRole('slider',{name:'Rotation'}).press('End');
        await d.waitForFunction(prev=>document.querySelector('canvas[aria-label="Geometry preview"]').toDataURL()!==prev,before);
      }
      await d.getByRole('button',{name:'Clear',exact:true}).click();
      assert.equal(await canvas.count(),0);
    }
  });
  await check('React workbench confirmation, bundler gate and project round-trip',async()=>{
    const response=await d.goto(web);
    const headers=await response.allHeaders();
    assert.equal(headers['cross-origin-opener-policy'],'same-origin');
    assert.equal(headers['cross-origin-embedder-policy'],'require-corp');
    assert.equal(await d.evaluate(()=>crossOriginIsolated),true);
    await d.getByRole('heading',{name:'React preview'}).waitFor();
    {
    d.once('dialog',dialog=>dialog.accept());
    await d.getByRole('button',{name:'Start local preview'}).click();
    const local=d.frameLocator('iframe[title="Local React output"]');
    await local.getByRole('button',{name:'Count: 0'}).click();
    await local.getByRole('button',{name:'Count: 1'}).waitFor();
    const editor=d.getByLabel('File contents');
    const original=await editor.inputValue();
    await editor.fill(original.replace('ARH demo','Updated locally'));
    await local.getByRole('heading',{name:'Updated locally'}).waitFor();
    await d.getByRole('button',{name:'Stop local preview'}).click();
    assert.equal(await d.locator('iframe').count(),0);
    await d.getByText('Local drafts',{exact:true}).click();
    await d.getByRole('button',{name:'Save draft',exact:true}).click();
    await d.reload();
    await d.getByText('Local drafts',{exact:true}).click();
    d.once('dialog',dialog=>dialog.accept());
    await d.getByRole('button',{name:'Restore draft'}).click();
    assert.ok((await editor.inputValue()).includes('Updated locally'));
    assert.equal(await d.locator('iframe').count(),0);
    d.once('dialog',dialog=>dialog.accept());
    await d.getByRole('button',{name:'Delete drafts'}).click();
    await d.getByText('Local versions removed.',{exact:true}).waitFor();
    await editor.fill(original);
    }
    {
      await d.getByText('Review changes and export Git patch',{exact:true}).click();
      await d.getByRole('button',{name:'Set checkpoint'}).click();
      const proposal=d.getByLabel('Change proposal');
      await proposal.fill(JSON.stringify({version:1,kind:'react',changes:[{path:'notes.txt',before:null,after:'reviewed'}]}));
      await d.getByRole('button',{name:'Review proposal'}).click();
      const apply=d.getByRole('button',{name:'Apply reviewed changes'});
      d.once('dialog',dialog=>dialog.dismiss());await apply.click();
      assert.equal(JSON.parse(await d.locator('#project-source').inputValue()).files['notes.txt'],undefined);
      d.once('dialog',dialog=>dialog.accept());await apply.click();
      assert.equal(JSON.parse(await d.locator('#project-source').inputValue()).files['notes.txt'],'reviewed');
      const patch=d.waitForEvent('download');
      await d.getByRole('button',{name:'Export Git patch'}).click();
      assert.equal((await patch).suggestedFilename(),'workspace.patch');
      await d.reload();
      await d.getByRole('heading',{name:'React preview'}).waitFor();
    }

    const fixture={version:1,kind:'react',files:{'App.jsx':'export default function App(){return null;}'}};
    await d.locator('input[type=file]').setInputFiles({name:'fixture.arhapp',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
    await d.waitForFunction(()=>document.querySelector('#project-source').value.includes('return null'));
    await d.getByLabel('New file path').fill('src/helper.js');
    await d.getByRole('button',{name:'Add file',exact:true}).click();
    await d.getByLabel('File contents').fill('export const answer = 42;');
    fixture.files['src/helper.js']='export const answer = 42;';
    await d.getByText('Project terminal',{exact:true}).click();
    const command=d.getByLabel('Project command',{exact:true});
    for(const value of ['cd src','cat helper.js']){
      await command.fill(value);await command.press('Enter');
    }
    const output=d.getByRole('log',{name:'Terminal output'});
    assert.match(await output.textContent(),/export const answer = 42;/);
    await command.press('ArrowUp');
    assert.equal(await command.inputValue(),'cat helper.js');
    await command.fill('reset');await command.press('Enter');
    assert.equal(await output.textContent(),'');
    for(const value of ['mkdir lib','cd lib','touch draft.js','write result.js export default 42;','cp result.js copy.js','mv copy.js final.js','edit final.js']){
      await command.fill(value);await command.press('Enter');
    }
    assert.equal(await d.getByLabel('File contents').inputValue(),'export default 42;');
    d.once('dialog',dialog=>dialog.dismiss());
    await command.fill('rm draft.js');await command.press('Enter');
    assert.ok(Object.hasOwn(JSON.parse(await d.locator('#project-source').inputValue()).files,'lib/draft.js'));
    d.once('dialog',dialog=>dialog.accept());
    await command.fill('rm draft.js');await command.press('Enter');
    fixture.directories=['lib'];
    fixture.files['lib/result.js']='export default 42;';
    fixture.files['lib/final.js']='export default 42;';
    const downloadPromise=d.waitForEvent('download');await d.getByRole('button',{name:'Export project'}).click();
    const download=await downloadPromise;assert.equal(download.suggestedFilename(),'project.arhapp');
    const bytes=[];for await(const chunk of await download.createReadStream())bytes.push(chunk);
    assert.deepEqual(JSON.parse(Buffer.concat(bytes).toString()),fixture);
    d.once('dialog',dialog=>dialog.dismiss());await d.getByRole('button',{name:'Run project'}).click();
    assert.equal(await d.getByRole('alert').count(),0);assert.equal(await d.locator('iframe').count(),0);
    d.once('dialog',dialog=>dialog.accept());await d.getByRole('button',{name:'Run project'}).click();
    await d.getByRole('alert').getByText('Configure a reviewed separate HTTPS Sandpack bundler.',{exact:true}).waitFor();
    assert.equal(await d.locator('iframe').count(),0);
  });
  await check('Scoped agent change, undo and native Git bundle verification',()=>verifyWorkspace(d,web,app));
  await check('Interactive React, local TSX, approval and edit lifecycle',()=>verifyReact(d,web));
  await check('QuickJS review, local dependencies, cancellation, isolation and recovery',async()=>{
    await d.goto(web);
    await d.getByRole('button',{name:'Node.js',exact:true}).click();
    const source=d.locator('#project-source');
    const output=d.getByLabel('Execution output');
    const button=name=>d.getByRole('button',{name,exact:true});
    const fixture=code=>source.fill(JSON.stringify({version:1,kind:'node',files:{
      'index.js':code,'lib/answer.js':'module.exports=6*7;','note.txt':'excluded fixture'
    }}));
    const review=()=>button('Review and run JavaScript').click();
    const approve=()=>button('Run reviewed JavaScript').click();
    await fixture("console.log(require('./lib/answer'),typeof fetch,typeof localStorage,typeof process,typeof postMessage)");
    await review();
    const modal=d.getByRole('dialog',{name:'Review JavaScript'});
    await modal.getByText('module.exports=6*7;', {exact:true}).waitFor();
    assert.doesNotMatch(await modal.textContent(),/excluded fixture/);
    await modal.getByRole('button',{name:'Cancel'}).click();
    assert.match(await output.textContent(),/No execution output/);
    await d.getByText('Project terminal',{exact:true}).click();
    const cmd=d.getByLabel('Project command');
    await cmd.fill('run js');await cmd.press('Enter');await approve();
    await output.filter({hasText:'42 undefined undefined undefined undefined'}).waitFor();
    await fixture('while(true){}');
    await review();await approve();await button('Stop').click();
    assert.equal(await button('Stop').isDisabled(),true);
    await review();await approve();
    await d.getByRole('alert').filter({hasText:'JavaScript timed out'}).waitFor();
    await fixture('console.log("Recovered")');
    await review();await approve();
    await output.filter({hasText:'Recovered'}).waitFor();
    assert.equal(await d.getByRole('alert').count(),0);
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
  writeFileSync(join(output,'browser-report.json'),JSON.stringify({engine,browserVersion:browser?.version(),results,notCovered:['Real AI API requests','Production hosts','Sandpack live preview','WebContainers execution','Other OCR languages','Python packages beyond NumPy','WebKit/Safari, real mobile devices and low-memory hardware']},null,2));
  console.table(results.map(({name,status,durationMs})=>({name,status,durationMs})));
  if(results.some(r=>r.status!=='passed'))process.exitCode=1;
}
