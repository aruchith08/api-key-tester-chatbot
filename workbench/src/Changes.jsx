import React,{useState} from 'react';
import {gitPatch} from './changes.js';
import {downloadText,parseProject} from './project.js';
import {taskContext,reviewTask} from './workspace-review.js';
import GitHistory from './GitHistory.jsx';

export default function Changes({source,files,apply,hasCommits}){
  const [base,checkpoint]=useState(source),[raw,input]=useState(''),[review,show]=useState(null);
  const [message,notify]=useState(''),[instruction,describe]=useState('');
  const [paths,select]=useState([]),[allowNew,permit]=useState(false),[task,prepare]=useState(null);
  const [undo,remember]=useState(null),[events,log]=useState([]);
  function report(text){
    notify(text);log(previous=>[text,...previous].slice(0,12));
  }
  function attempt(action){
    notify('');
    try{action();}catch(e){report(e.message);}
  }
  function reset(){
    prepare(null);show(null);input('');select([]);permit(false);describe('');
  }
  return <>
    <GitHistory hasCommits={hasCommits} source={source} base={base} apply={apply}/>
    <details><summary>Review changes and export Git patch</summary>
      <p>Compare working files with a checkpoint. Patches exclude empty directories and file permissions.</p>
      <button onClick={()=>attempt(()=>{parseProject(source);checkpoint(source);notify('Checkpoint set.');})}>Set checkpoint</button>
      <button onClick={()=>attempt(()=>downloadText('workspace.patch',gitPatch(base,source)))}>Export Git patch</button>
      <h3>Agent task</h3>
      <p>Choose files and review the complete request before sharing it manually. This page never sends a request to an AI. Check for secrets even if no warning appears.</p>
      {!task&&<fieldset disabled={!files}>
        <label>Task instructions <textarea rows={3} maxLength={2000} value={instruction} onChange={e=>describe(e.target.value)}/></label>
        {Object.keys(files||{}).map(path=><label key={path}>
          <input type="checkbox" checked={paths.includes(path)} onChange={e=>select(e.target.checked?[...paths,path]:paths.filter(p=>p!==path))}/> Include {path}
        </label>)}
        <label><input type="checkbox" checked={allowNew} onChange={e=>permit(e.target.checked)}/> Allow proposed new files</label>
        <button onClick={()=>attempt(()=>{
          const snapshot=taskContext(source,instruction,paths,allowNew);
          prepare(snapshot);show(null);input('');report('Task prepared for '+paths.length+' files.');
        })}>Prepare task</button>
      </fieldset>}
      {task&&<>
        {source!==task.source?<p role="alert">Workspace changed. Cancel and prepare a new task.</p>:<>
          <pre aria-label="Selected context">{task.prompt}</pre>
          <button onClick={()=>downloadText('agent-task.json',task.prompt)}>Export selected context</button>
        </>}
        <button onClick={()=>{reset();report('Task cancelled.');}}>Cancel task</button>
      </>}
      <p>{task?'Paste the response to this task. Only the reviewed permissions apply.':'Manual proposal review covers the entire project. Prepare a task first to restrict changes to selected files.'} Use null for a missing file and exact text otherwise.</p>
      <textarea aria-label="Change proposal" rows={5} maxLength={1048576} value={raw} onChange={e=>{input(e.target.value);show(null);}}/>
      <button disabled={!files||!!(task&&task.source!==source)} onClick={()=>attempt(()=>{
        const next=reviewTask(source,raw,task);show(next);report('Reviewing '+next.changes.length+' changes.');
      })}>Review proposal</button>
      {review&&<div>
        {review.changes.map(({path,before,after})=><article key={path}><h3>{path}</h3>
          <strong>Before</strong><pre>{JSON.stringify(before)}</pre>
          <strong>After</strong><pre>{JSON.stringify(after)}</pre></article>)}
        <button onClick={()=>attempt(()=>{
          if(review.source!==source)throw Error('Workspace changed. Review again.');
          if(!window.confirm('Apply all reviewed changes and stop the current preview?'))return;
          apply(review.next);remember({before:source,after:review.next});reset();report('Changes applied.');
        })}>Apply reviewed changes</button>
        <button onClick={()=>{show(null);input('');report('Proposal discarded.');}}>Discard proposal</button>
      </div>}
      {undo&&<button disabled={source!==undo.after} onClick={()=>{
        if(source!==undo.after||!window.confirm('Undo this proposal and stop execution?'))return;
        apply(undo.before);remember(null);reset();report('Proposal undone.');
      }}>Undo last proposal</button>}
      <p role="status">{message}</p>
      <details><summary>Task history</summary><ol>{events.map((event,i)=><li key={i}>{event}</li>)}</ol></details>
    </details>
  </>;
}
