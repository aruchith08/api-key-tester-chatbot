import React,{useState} from 'react';
import {commandFor} from './terminal.js';

export default function Terminal({source,apply,runScript,cancelScript}){
  const [cwd,cd]=useState(''),[line,input]=useState(''),[log,write]=useState('');
  const [history,remember]=useState([]),[cursor,move]=useState(0);
  function submit(e){
    e.preventDefault();
    const command=line.trim();
    if(!command)return;
    input('');
    if(command==='run js'&&runScript){runScript();return;}
    if(command==='reset'){cd('');remember([]);move(0);write('');return;}
    const next=[...history,command].slice(-40);
    remember(next);move(next.length);
    if(command==='clear'){write('');return;}
    let output;
    try{
      const result=commandFor(source,cwd,command);
      if(result.confirm&&!window.confirm(result.confirm))return;
      if(result.next||result.active)apply(result);
      cd(result.cwd);output=result.output;
    }catch(error){output='Error: '+error.message;}
    write(previous=>(previous+'/'+cwd+' > '+command+'\n'+output+'\n').slice(-32768));
  }
  function key(e){
    if(e.nativeEvent.isComposing)return;
    if(e.ctrlKey&&e.key==='l'){e.preventDefault();write('');}
    if(e.ctrlKey&&e.key==='c'&&e.currentTarget.selectionStart===e.currentTarget.selectionEnd){e.preventDefault();cancelScript?.();input('');move(history.length);}
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      const i=Math.max(0,Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));
      input(history[i]??'');move(i);
    }
  }
  return <details><summary>Project terminal</summary>
    <p>Project files only. No shell or network. Type help for commands. Editor changes reset terminal history. {runScript&&'Use run js to review index.js and its modules. Output appears below. Ctrl+C stops execution.'}</p>
    <pre role="log" aria-label="Terminal output" style={{maxHeight:260,overflow:'auto',whiteSpace:'pre-wrap'}}>{log}</pre>
    <form onSubmit={submit}><label>/{cwd} &gt; <input aria-label="Project command" autoComplete="off" spellCheck={false} maxLength={256} value={line} onChange={e=>input(e.target.value)} onKeyDown={key}/></label>
    <button type="submit">Submit command</button></form>
  </details>;
}
