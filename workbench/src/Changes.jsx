import React,{useState} from 'react';
import {gitPatch,propose} from './changes.js';
import {downloadText,parseProject} from './project.js';

export default function Changes({source,apply}){
  const [base,checkpoint]=useState(source),[raw,input]=useState(''),[review,show]=useState(null);
  const [message,notify]=useState('');
  function attempt(action){
    notify('');
    try{action();}catch(e){notify(e.message);}
  }
  return <details><summary>Review changes and export Git patch</summary>
    <p>Set a checkpoint after importing a project. Patches compare text files with that checkpoint. Empty directories and file permissions are excluded.</p>
    <button onClick={()=>attempt(()=>{parseProject(source);checkpoint(source);notify('Checkpoint set.');})}>Set checkpoint</button>
    <button onClick={()=>attempt(()=>downloadText('workspace.patch',gitPatch(base,source)))}>Export Git patch</button>
    <p>Paste an agent proposal. Use null for a missing file and exact text otherwise.</p>
    <textarea aria-label="Change proposal" rows={5} maxLength={1048576} value={raw} onChange={e=>{input(e.target.value);show(null);}}/>
    <button onClick={()=>attempt(()=>show(propose(source,raw)))}>Review proposal</button>
    {review&&<div>
      {review.changes.map(({path,before,after})=><article key={path}><h3>{path}</h3>
        <strong>Before</strong><pre>{JSON.stringify(before)}</pre>
        <strong>After</strong><pre>{JSON.stringify(after)}</pre></article>)}
      <button onClick={()=>attempt(()=>{
        if(review.source!==source)throw Error('Workspace changed. Review again.');
        if(!window.confirm('Apply all reviewed changes and stop the current preview?'))return;
        apply(review.next);show(null);input('');notify('Changes applied.');
      })}>Apply reviewed changes</button>
      <button onClick={()=>{show(null);input('');}}>Discard proposal</button>
    </div>}
    <p role="status">{message}</p>
  </details>;
}
