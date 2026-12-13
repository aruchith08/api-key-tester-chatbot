import React,{lazy,Suspense,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const WebTools=lazy(()=>import('./WebTools.jsx'));
const mode=import.meta.env.VITE_ARH_WORKBENCH_MODE;
function App(){
  const [tab,setTab]=useState('react');
  if(mode!=='web')return <main><h1>Workbench unavailable</h1><p>Configure this dedicated host in web mode.</p></main>;
  return <main><header><h1>ARH Workbench</h1><p>Separate execution origin · no API keys · files imported manually</p></header><nav aria-label="Runtime">{['react','node'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t==='react'?'React / Sandpack':'Node.js'}</button>)}</nav><Suspense fallback={<p role="status">Loading runtime…</p>}><WebTools key={tab} kind={tab}/></Suspense></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
