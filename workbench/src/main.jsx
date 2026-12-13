import React,{lazy,Suspense,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const WebTools=lazy(()=>import('./WebTools.jsx'));
const DataTools=lazy(()=>import('./DataTools.jsx'));
const mode=import.meta.env.VITE_ARH_WORKBENCH_MODE;
const labels={react:'React / Sandpack',node:'Node.js',pdf:'PDF',mermaid:'Mermaid',duckdb:'DuckDB',postgres:'PGlite',ocr:'OCR'};
function App(){
  const tabs=mode==='web'?['react','node']:mode==='data'?['pdf','mermaid','duckdb','postgres','ocr']:[];
  const [tab,setTab]=useState(tabs[0]);
  if(!tabs.length)return <main><h1>Workbench unavailable</h1><p>Configure this dedicated host in web or data mode.</p></main>;
  return <main><header><h1>ARH {mode==='web'?'Web':'Data'} Workbench</h1><p>Separate execution origin · no API keys · files imported manually</p></header><nav aria-label="Runtime">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{labels[t]}</button>)}</nav><Suspense fallback={<p role="status">Loading runtime…</p>}>{mode==='web'?<WebTools key={tab} kind={tab}/>:<DataTools key={tab} kind={tab}/>}</Suspense></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
