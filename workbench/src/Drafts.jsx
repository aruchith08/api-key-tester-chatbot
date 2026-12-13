import React,{useEffect,useState} from 'react';
import {parseProject} from './project.js';

export default function Drafts({kind,source,restore}){
  const key='arh:v1:'+kind;
  const [auto,setAuto]=useState(false),[status,setStatus]=useState('');
  function save(){
    try{
      const project=parseProject(source);
      if(project.kind!==kind)throw Error('Wrong project type.');
      const next=JSON.stringify(project),prior=localStorage.getItem(key);
      if(next!==prior){
        if(prior)localStorage.setItem(key+':previous',prior);
        localStorage.setItem(key,next);
      }
      setStatus('Draft saved locally.');
    }catch{setStatus('Save failed. Check the project or browser storage and export a backup.');}
  }
  useEffect(()=>{
    if(!auto)return;
    const timer=setTimeout(save,600);
    return ()=>clearTimeout(timer);
  },[auto,source]);
  function read(suffix){
    try{
      const raw=localStorage.getItem(key+suffix);
      if(!raw){setStatus('No saved version.');return;}
      const project=parseProject(raw);
      if(project.kind!==kind)throw Error();
      if(!window.confirm('Replace current files with this local version? Export unsaved changes first.'))return;
      setAuto(false);restore(JSON.stringify(project));setStatus('Restored without running.');
    }catch{setStatus('Cannot restore this draft.');}
  }
  return <details><summary>Local drafts</summary>
    <p>One draft and one previous version per runtime on this browser. Stored as plain text. Never save secrets.</p>
    <label><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/> Autosave during this session</label>
    <div className="actions">
      <button onClick={save}>Save draft</button>
      <button onClick={()=>read('')}>Restore draft</button>
      <button onClick={()=>read(':previous')}>Restore previous</button>
      <button onClick={()=>{
        if(!window.confirm('Delete both local versions?'))return;
        setAuto(false);
        try{localStorage.removeItem(key);localStorage.removeItem(key+':previous');setStatus('Local versions removed.');}
        catch{setStatus('Browser storage unavailable.');}
      }}>Delete drafts</button>
    </div><p role="status">{status}</p>
  </details>;
}
