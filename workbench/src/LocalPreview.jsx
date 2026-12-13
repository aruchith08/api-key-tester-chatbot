import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {compilePreview} from './preview.js';

function View({model}){
  const [values,setValues]=useState(model.state);
  const [body,setBody]=useState(null);
  function draw(node,key){
    if(typeof node==='string')return node;
    if(node.name)return values.get(node.name);
    const props={key,className:node.className};
    if(node.action){
      const {name,delta}=node.action;
      props.onClick=()=>setValues(old=>new Map(old).set(name,old.get(name)+delta));
    }
    return React.createElement(node.tag,props,...node.children.map(draw));
  }
  return <>
    <iframe title="Local React output" sandbox="allow-same-origin" referrerPolicy="no-referrer"
      style={{width:'100%',height:320,background:'white'}}
      srcDoc={'<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><body></body>'}
      onLoad={e=>setBody(e.currentTarget.contentDocument?.body)}/>
    {body&&createPortal(<><style>{model.css}</style>{draw(model.tree,0)}</>,body)}
  </>;
}
export default function LocalPreview({files}){
  const [result,setResult]=useState(null);
  useEffect(()=>{
    setResult(null);
    const timer=setTimeout(()=>{
      try{setResult({model:compilePreview(files)});}
      catch(error){setResult({error:error.message});}
    },200);
    return ()=>clearTimeout(timer);
  },[files]);
  if(!result)return <p role="status">Updating preview…</p>;
  return result.error?<p role="alert">{result.error}</p>:<View model={result.model}/>;
}
