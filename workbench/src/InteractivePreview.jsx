import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {readFrame} from './react-contract.js';

export default function InteractivePreview({source}){
  const send=useRef(null);
  const [body,setBody]=useState(null),[frame,setFrame]=useState(null);
  const [error,setError]=useState(''),[pending,setPending]=useState(true);
  useEffect(()=>{
    let worker,timer,closed=false,waiting=false;
    function stop(){
      closed=true;clearTimeout(timer);worker?.terminate();send.current=null;
    }
    function fail(reason){
      if(closed)return;
      stop();setFrame(null);setError(reason);
    }
    function dispatch(action){
      if(closed||waiting)return;
      waiting=true;setPending(true);
      clearTimeout(timer);
      timer=setTimeout(()=>fail('React worker timed out.'),action===-1?15000:3000);
      worker.postMessage(action===-1?{source,action}:{action});
    }
    timer=setTimeout(()=>{
      try{
        if(!crossOriginIsolated||typeof WebAssembly==='undefined')throw Error();
        worker=new Worker(new URL('./react.worker.js',import.meta.url),{type:'module'});
        worker.onerror=worker.onmessageerror=()=>fail('Cannot start the React worker.');
        worker.onmessage=({data})=>{
          if(closed||!waiting)return;
          clearTimeout(timer);waiting=false;
          if(data.error)return fail(data.error);
          try{
            setFrame(readFrame(JSON.stringify(data.frame)));
            setPending(false);
            timer=setTimeout(()=>fail('Preview closed after five minutes of inactivity.'),300000);
          }catch{fail('Invalid React output.');}
        };
        send.current=dispatch;
        dispatch(-1);
      }catch{fail('React requires an isolated page with WebAssembly and workers.');}
    },350);
    return stop;
  },[source]);
  function draw(node,key){
    if(typeof node==='string')return node;
    const props={key};
    if(node.click!==null)props.onClick=e=>{e.stopPropagation();send.current?.(node.click);};
    return React.createElement(node.tag,props,...node.children.map(draw));
  }
  if(error)return <p role="alert">{error}</p>;
  return <>
    {pending&&<p role="status">Rendering React…</p>}
    <iframe title="Interactive React output" sandbox="allow-same-origin" referrerPolicy="no-referrer"
      style={{width:'100%',height:320,background:'white'}}
      srcDoc={'<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><style>body{font:16px system-ui;padding:12px}button{cursor:pointer;padding:6px 12px}</style><body></body>'}
      onLoad={e=>setBody(e.currentTarget.contentDocument?.body)}/>
    {body&&frame&&createPortal(frame.tree.map(draw),body)}
    {frame?.log&&<pre aria-label="React console">{frame.log}</pre>}
  </>;
}
