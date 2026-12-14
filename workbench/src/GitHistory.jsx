import React,{useEffect,useRef,useState} from 'react';
import {parseProject} from './project.js';
import {changedFiles} from './workspace-review.js';
import {gitBundle,recordCommit} from './git-bundle.js';

const Snapshot=React.memo(function Snapshot({source}){
  const [open,setOpen]=useState(false);
  return <details onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>Inspect committed files</summary>
    {open&&Object.entries(parseProject(source).files).map(([name,body])=><details key={name}>
      <summary>{name}</summary><pre>{body}</pre>
    </details>)}
  </details>;
});

export default function GitHistory({source,base,apply,hasCommits}){
  const [history,setHistory]=useState([]),[branch,setBranch]=useState('workspace');
  const [subject,setSubject]=useState(''),[status,notify]=useState(''),[busy,setBusy]=useState(false);
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const {changes,error}=React.useMemo(()=>{
    try{return {changes:changedFiles(history.at(-1)?.source??base,source)};}
    catch{return {changes:[],error:'Fix the project source to review changes.'};}
  },[history,base,source]);
  function commit(){
    try{
      const next=recordCommit(history,source,subject);
      hasCommits.current=true;setHistory(next);setSubject('');notify('Local commit '+next.length+' recorded.');
    }catch(e){notify(e.message);}
  }
  async function download(){
    if(!window.confirm('Download all '+history.length+' recorded snapshots, including files deleted later? Review every commit for secrets first.'))return;
    setBusy(true);
    try{
      const blob=await gitBundle(history,branch);
      if(!mounted.current)return;
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download='arh-'+branch+'.bundle';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      notify('Bundle prepared for refs/heads/arh/'+branch+'.');
    }catch(e){if(mounted.current)notify(e.message);}
    finally{if(mounted.current)setBusy(false);}
  }
  return <details><summary>Git history and bundle</summary>
    <p>Record all project files as a new local Git history. Up to eight commits or 4 MiB. Empty directories are excluded. Export before importing, restoring a draft, replacing project source, switching runtimes or reloading.</p>
    <label>Branch under arh/ <input value={branch} maxLength={48} disabled={busy||!!history.length} onChange={e=>setBranch(e.target.value)}/></label>
    <p>{history.length?'Changes since last commit':'Changes since checkpoint'} · {changes.length}</p>
    {error&&<p role="alert">{error}</p>}
    <ul>{changes.map(({status,path})=><li key={path}>{status} · {path}</li>)}</ul>
    <label>Commit message <input maxLength={120} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
    <button disabled={busy||!!error||!subject.trim()||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(branch)} onClick={commit}>Record local commit</button>
    <ol>{history.map((item,index)=><li key={index}>
      <details><summary>{item.message}</summary>
        <Snapshot source={item.source}/>
        <button disabled={busy} onClick={()=>{
          if(window.confirm('Replace working files with this commit and stop execution? Unsaved edits will be lost.')){
            apply(item.source);notify('Restored commit '+(index+1)+' without execution.');
          }
        }}>Restore commit {index+1}</button>
      </details>
    </li>)}</ol>
    <button disabled={busy||!history.length} onClick={download}>{busy?'Building bundle…':'Export Git bundle'}</button>
    <button disabled={busy||!history.length} onClick={()=>{
      if(window.confirm('Forget local commits? Working files will stay unchanged.')){
        hasCommits.current=false;setHistory([]);notify('Local commits cleared.');
      }
    }}>Clear Git history</button>
    <p role="status">{status}</p>
  </details>;
}
