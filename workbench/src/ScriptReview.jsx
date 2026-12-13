import React,{useEffect,useRef} from 'react';
import {scriptFiles} from './script-files.js';

export default function ScriptReview({files,approve,cancel}){
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} aria-labelledby="js-review" onCancel={cancel}
    style={{maxWidth:'min(90vw,760px)',maxHeight:'85vh',background:'#151918',color:'#f2f4f1',border:'1px solid #363e3b',borderRadius:16}}>
    <h3 id="js-review">Review JavaScript</h3>
    <p>Read the files available to index.js. Remove secrets before running. Console output stays in this tab.</p>
    <div style={{maxHeight:'50vh',overflow:'auto'}}>
      {Object.entries(scriptFiles(files)).map(([name,text])=><section key={name}>
        <strong>{name}</strong><pre dir="ltr" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{text}</pre>
      </section>)}
    </div>
    <div className="actions"><button autoFocus onClick={cancel}>Cancel</button>
      <button onClick={approve}>Run reviewed JavaScript</button></div>
  </dialog>;
}
