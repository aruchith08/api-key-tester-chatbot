import {findFiles} from './workspace-review.js';
import {lockPath,dayVersion,useDayJS} from './react-contract.js';
import InteractivePreview from './InteractivePreview.jsx';
import ScriptReview from './ScriptReview.jsx';
import {scriptFiles} from './script-files.js';
import Changes from './Changes.jsx';
import LocalPreview from './LocalPreview.jsx';
import Drafts from './Drafts.jsx';
import Terminal from './Terminal.jsx';
import React,{useEffect,useRef,useState} from 'react';
import {editProject,parseProject,sampleReact,sampleNode,downloadText} from './project.js';
import {validateBundlerURL,bootExclusive} from './web-runtime.js';

export default function WebTools({kind}) {
  const [workspace,newWorkspace]=useState(0),[query,search]=useState('');
  const editorRef=useRef(null),hasCommits=useRef(false);
  function replaceWorkspace(raw){
    if(hasCommits.current&&!window.confirm('Replacing this workspace clears local commits. Cancel to export a Git bundle first. Continue?'))return;
    hasCommits.current=false;
    newWorkspace(n=>n+1);search('');setLive(false);stop();replaceSource(raw);select('');setError('');
  }
  function jump(path,line){
    select(path);
    requestAnimationFrame(()=>{
      const field=editorRef.current;
      if(!field)return;
      const lines=field.value.split('\n');
      const start=line>1?lines.slice(0,line-1).join('\n').length+1:0;
      field.focus();field.setSelectionRange(start,start+(lines[line-1]?.length||0));
    });
  }
  const [interactive,setInteractive]=useState(null);
  const [review,setReview]=useState(null);
  const [live,setLive]=useState(false);
  const [source,setSource]=useState(kind==='node'?sampleNode:sampleReact);
  const [project,setProject]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[logs,setLogs]=useState('');
  const [Editor,setEditor]=useState(null);
  const runtime=useRef(null), generation=useRef(0), timer=useRef(null);
  const [session,restart]=useState(0);
  const [selected,select]=useState(''),[filename,nameFile]=useState('');
  const files=React.useMemo(()=>{
    try{const p=parseProject(source);return p.kind===kind?p.files:null;}catch{return null;}
  },[source,kind]);
  const active=files && Object.hasOwn(files,selected)?selected:Object.keys(files||{})[0];
  let dayEnabled=false,lockError='';
  if(kind==='react'&&files){
    try{dayEnabled=useDayJS(files);}catch(err){lockError=err.message;}
  }
  function replaceSource(value){restart(n=>n+1);setSource(value);}
  function applyCommand({next,active}){
    if(next){stop();setSource(next);setError('');}
    if(active)select(active);
  }
  function edit(path,value,operation='write'){
    try{
      const updated=editProject(source,kind,path,value,operation);
      if(!interactive?.live||operation!=='write'||path===lockPath)stop();
      replaceSource(updated);setError('');select(path);
      if(operation==='add')nameFile('');
    }catch(err){setError(err.message);}
  }
  function requestScript(){
    if(busy||!files||kind!=='node')return;
    stop();setError('');setLogs('');
    setReview(source);
  }
  function executeScript(){
    if(!review||review!==source||kind!=='node'||!files||busy){
      setReview(null);setError('Project changed. Review it again.');return;
    }
    stop();
    const token=generation.current;
    function finish(error,output){
      if(generation.current!==token)return;
      stop();
      if(error)setError(error);
      else setLogs(output+'\nJavaScript finished.');
    }
    try{
      if(!crossOriginIsolated||typeof WebAssembly==='undefined'||typeof Worker==='undefined'){
        throw Error('Unavailable');
      }
      const worker=new Worker(new URL('./javascript.worker.js',import.meta.url),{type:'module'});
      runtime.current={teardown:()=>worker.terminate()};
      setBusy(true);
      timer.current=setTimeout(()=>finish('JavaScript worker timed out.'),10000);
      worker.onerror=worker.onmessageerror=()=>finish('JavaScript worker failed.');
      worker.onmessage=({data})=>{
        if(typeof data?.output==='string'&&data.output.length<=65536)finish(null,data.output);
        else finish(data?.error||'Invalid JavaScript output.');
      };
      worker.postMessage(JSON.stringify({version:1,kind:'node',files:scriptFiles(files)}));
    }catch{finish('JavaScript requires an isolated page with workers and WebAssembly.');}
  }
  function stop(){
    setReview(null);setInteractive(null);
    generation.current++;
    clearTimeout(timer.current);
    const previous=runtime.current;runtime.current=null;
    try{previous?.teardown();}catch{/* Runtime already closed. */}
    setProject(null);setBusy(false);
  }
  useEffect(()=>()=>{generation.current++;clearTimeout(timer.current);const previous=runtime.current;runtime.current=null;try{previous?.teardown();}catch{/* Runtime already closed. */}},[]);
  async function run(){
    setLive(false);
    stop();setError('');setLogs('');
    const token=generation.current;
    try {
      if(import.meta.env.VITE_ARH_WEB_CANDIDATE_COEP==='credentialless'&&location.origin!=='http://127.0.0.1:8799')throw Error('Experimental build is restricted to the local test origin.');
      const p=parseProject(source);
      if(p.kind!==kind)throw Error('Select the matching runtime.');
      if(!window.confirm('Run this project in a separate browser environment? Generated code may make network requests. Do not include secrets or private data.'))return;
      setBusy(true);
      timer.current=setTimeout(()=>{stop();setError('Runtime startup or execution timed out.');},60000);
      if(kind==='react'){
        validateBundlerURL(import.meta.env.VITE_ARH_SANDPACK_BUNDLER_URL,location.origin);
        if(Object.keys(p.files).some(f=>f==='package.json'))throw Error('Custom package manifests are disabled in this preview.');
        const mod=await import('@codesandbox/sandpack-react');
        if(token!==generation.current)return;
        clearTimeout(timer.current);
        setEditor(()=>mod.Sandpack);
        setProject(p);
      }else{
        if(import.meta.env.VITE_ARH_WEBCONTAINER_ENABLED!=='true')throw Error('WebContainers is disabled until licensing and cross-origin deployment are approved.');
        if(!crossOriginIsolated)throw Error('WebContainers needs cross-origin isolation (COOP/COEP).');
        const {WebContainer}=await import('@webcontainer/api');
        if(token!==generation.current)return;
        const wc=await bootExclusive(()=>WebContainer.boot(import.meta.env.VITE_ARH_WEB_CANDIDATE_COEP==='credentialless'?{coep:'credentialless'}:undefined),()=>token===generation.current);
        if(!wc)return;
        if(token!==generation.current){wc.teardown();return;}
        runtime.current=wc;
        const tree=Object.create(null);
        for(const [path,contents] of Object.entries(p.files)){
          const segments=path.split('/');let at=tree;
          for(const segment of segments.slice(0,-1)){
            if(at[segment]&&!at[segment].directory)throw Error('Conflicting project paths.');
            at[segment]??={directory:Object.create(null)};at=at[segment].directory;
          }
          const name=segments.at(-1);if(at[name])throw Error('Conflicting project paths.');at[name]={file:{contents}};
        }
        await wc.mount(tree);
        if(token!==generation.current)return;
        const proc=await wc.spawn('node',['index.js']);
        if(token!==generation.current){proc.kill();return;}
        let output='';
        const read=proc.output.pipeTo(new WritableStream({write(chunk){if(token!==generation.current)return;output=(output+chunk).slice(-65536);setLogs(output);}}));
        const [exit]=await Promise.all([proc.exit,read]);
        if(token!==generation.current)return;
        setLogs(s=>s+'\nProcess exited: '+exit);stop();
      }
    }catch(e){if(token===generation.current){stop();setError(String(e?.message||e));}}
    finally{if(token===generation.current)setBusy(false);}
  }
  const previewFiles=project?Object.fromEntries(Object.entries(project.files).map(([k,v])=>['/'+k,v])):{};
  if(project?.kind==='react'&&!Object.hasOwn(previewFiles,'/App.js'))previewFiles['/App.js']="export {default} from './App.jsx';";
  return <section><h2>{kind==='react'?'React preview':'Node.js execution'}</h2>
    <p>Import an ARH project from chat, review its files, then explicitly run it. The terminal edits local files. External React and Node engines require separate configuration.</p>
    <label>Import project <input type="file" accept=".arhapp,.json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>1048576){setError('File exceeds 1 MB.');return;}setLive(false);stop();const token=generation.current;try{const raw=await f.text();if(token!==generation.current)return;const imported=parseProject(raw);if(imported.kind!==kind)throw Error('Select the matching runtime.');replaceWorkspace(JSON.stringify(imported));}catch(err){if(token===generation.current)setError(err.message);}}}/></label>
    <Changes hasCommits={hasCommits} key={"workspace-"+workspace} source={source} files={files} apply={raw=>{setLive(false);stop();replaceSource(raw);select('');setError('');}}/>
    <Drafts kind={kind} source={source} restore={replaceWorkspace}/>
    {kind==='react'&&<>
      <h3>Interactive React</h3>
      <p>React 19 in QuickJS. Use App.jsx, App.tsx or App.js with local components, hooks and click handlers. No network, DOM APIs, package installs or raw HTML. Only supported text and layout elements appear.</p>
      <details><summary>Offline packages</summary>
        <p>React 19.3.1 is built in. Day.js {dayVersion} is bundled locally. Enabling it adds arh.dependencies.json to this project. No installation scripts run.</p>
        {lockError?<p role="alert">{lockError}</p>:<button disabled={!files} onClick={()=>{
          if(dayEnabled&&!window.confirm('Remove arh.dependencies.json and stop the preview?'))return;
          setLive(false);
          edit(lockPath,JSON.stringify({dayjs:dayVersion},null,2),dayEnabled?'remove':'add');
        }}>{dayEnabled?'Remove Day.js':'Enable Day.js'}</button>}
      </details>
      <button disabled={!files||!!lockError} onClick={()=>{
        stop();setLive(false);setError('');setReview(source);
      }}>Review and run React</button>
      {review&&files&&<ScriptReview react files={files} cancel={()=>setReview(null)} approve={updates=>{
        setReview(null);
        if(review!==source){setError('Project changed. Review again.');return;}
        setInteractive({live:updates});
      }}/>}
      {interactive&&files&&<>
        <button onClick={stop}>Stop interactive preview</button>
        <InteractivePreview key={"preview-"+session} source={source}/>
      </>}
      <h3>Lightweight preview</h3>
      <p>Local React supports a single App component, numeric React.useState, increment/decrement buttons, simple tags and local CSS. No arbitrary scripts, external packages or remote requests.</p>
      <button disabled={!files&&!live} onClick={()=>{
        if(!live&&!window.confirm('Render the restricted React subset and update on edits until stopped?'))return;
        stop();setError('');setLive(!live);
      }}>{live?'Stop local preview':'Start local preview'}</button>
      {live&&files&&<LocalPreview files={files}/>}
    </>}
    {files&&<fieldset><legend>Project files</legend>
      <label>Search project <input type="search" value={query} maxLength={128} onChange={e=>search(e.target.value)}/></label>
      {query.trim()&&<div className="actions">{findFiles(files,query).map(({path,line})=>
        <button key={path+':'+line} onClick={()=>jump(path,line)}>{path}{line?':'+line:''}</button>)}</div>}
      <label>Active file <select value={active} onChange={e=>select(e.target.value)}>
        {Object.keys(files).map(path=><option key={path}>{path}</option>)}
      </select></label>
      <textarea ref={editorRef} aria-label="File contents" rows={10} spellCheck={false} value={files[active]} onChange={e=>edit(active,e.target.value)}/>
      <label>New file path <input value={filename} maxLength={160} onChange={e=>nameFile(e.target.value)}/></label>
      <button disabled={!filename} onClick={()=>edit(filename,'','add')}>Add file</button>
      <button onClick={()=>{if(window.confirm('Remove '+active+'?'))edit(active,'','remove');}}>Remove file</button>
    </fieldset>}
    {kind==='node'&&<>
      <h3>Local JavaScript</h3>
      <p>QuickJS runs synchronous index.js with local CommonJS and JSON files. No Node APIs, network, npm or browser storage. One second of execution, 16 MiB guest heap.</p>
      <button disabled={!files||busy} onClick={requestScript}>Review and run JavaScript</button>
      {review&&files&&<ScriptReview files={files} approve={executeScript} cancel={()=>setReview(null)}/>}
    </>}
    {files&&<Terminal key={"terminal-"+session} source={source} apply={applyCommand}
      runScript={kind==='node'?requestScript:null} cancelScript={busy?stop:null}/>}
    <label htmlFor="project-source">Project source</label><textarea id="project-source" rows={11} value={source} onChange={e=>replaceWorkspace(e.target.value)} spellCheck={false}/>
    <div className="actions"><button disabled={busy} onClick={run}>{busy?'Starting…':'Run project'}</button><button onClick={()=>{stop();setLive(false);}} disabled={!busy&&!project&&!live&&!interactive}>Stop</button><button onClick={()=>{try{downloadText('project.arhapp',JSON.stringify(parseProject(source)));}catch(e){setError(e.message);}}}>Export project</button></div>
    {error&&<p role="alert">{error}</p>}
    {kind==='react'&&project&&Editor&&<Editor template="react" theme="dark" files={previewFiles} options={{readOnly:true,bundlerURL:import.meta.env.VITE_ARH_SANDPACK_BUNDLER_URL,showConsole:true,showConsoleButton:true,showNavigator:true,showTabs:true,showRefreshButton:true}}/>}
    {kind==='node'&&<pre aria-label="Execution output" aria-live="polite">{logs||'No execution output yet.'}</pre>}
  </section>;
}
