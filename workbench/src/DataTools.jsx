import Geometry from './Geometry.jsx';
import React,{useEffect,useRef,useState} from 'react';
import {downloadText} from './project.js';
import {onceAsync,releaseOwned} from './data-runtime.js';
const sqlExample="SELECT 42 AS answer";
export default function DataTools({kind}){
  return kind==='geo'||kind==='mesh'?<Geometry kind={kind}/>:<ExecutionTools kind={kind}/>;
}
function ExecutionTools({kind}){
  const [source,setSource]=useState(kind==='mermaid'?'flowchart TD\n A[Input] --> B[Process]\n B --> C[Result]':sqlExample);
  const [file,setFile]=useState(null),[output,setOutput]=useState(''),[svg,setSvg]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const worker=useRef(null),timer=useRef(null),generation=useRef(0),dispose=useRef(null);
  function stop(){
    generation.current++;clearTimeout(timer.current);worker.current?.terminate();worker.current=null;
    const cleanup=dispose.current;dispose.current=null;
    if(cleanup)void cleanup().catch(()=>{});
    setBusy(false);
  }
  useEffect(()=>()=>{generation.current++;clearTimeout(timer.current);worker.current?.terminate();worker.current=null;const cleanup=dispose.current;dispose.current=null;if(cleanup)void cleanup().catch(()=>{});},[]);
  useEffect(()=>()=>{if(svg)URL.revokeObjectURL(svg);},[svg]);
  async function run(){
    stop();setBusy(true);setError('');setOutput('');setSvg('');
    const token=generation.current;
    const live=()=>generation.current===token;
    const finish=()=>{if(live()){clearTimeout(timer.current);setBusy(false);}};
    timer.current=setTimeout(()=>{if(live()){stop();setError('Operation timed out. Try a smaller input.');}},60000);
    try{
      if(kind==='duckdb'||kind==='postgres'){
        if(source.length>16000)throw Error('SQL exceeds 16,000 characters.');
        if(file&&(kind!=='duckdb'||file.size>5*1024*1024))throw Error('DuckDB CSV input limit is 5 MB.');
        const csv=file?await file.arrayBuffer():null;if(!live())return;
        const w=new Worker(new URL('./sql.worker.js',import.meta.url),{type:'module'});worker.current=w;
        w.onmessage=({data})=>{if(!live())return;if(data.ok)setOutput(data.output);else setError(data.error);stop();};
        w.onerror=()=>{if(live()){stop();setError('SQL worker failed.');}};
        w.postMessage({engine:kind,sql:source,csv},csv?[csv]:[]);return;
      }
      if(kind==='mermaid'){
        if(source.length>20000||/%%\{|^\s*---/m.test(source))throw Error('Limit diagrams to 20,000 characters; custom configuration is disabled.');
        const {default:mermaid}=await import('mermaid');if(!live())return;
        mermaid.initialize({startOnLoad:false,securityLevel:'strict',maxTextSize:20000,maxEdges:250,flowchart:{htmlLabels:false},suppressErrorRendering:true});
        const result=await mermaid.render('arh-'+crypto.randomUUID(),source);
        if(live())setSvg(URL.createObjectURL(new Blob([result.svg],{type:'image/svg+xml'})));
      }else if(kind==='pdf'){
        if(!file||file.size>10*1024*1024||!file.name.toLowerCase().endsWith('.pdf'))throw Error('Select a PDF up to 10 MB.');
        const pdf=await import('pdfjs-dist');
        pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        if(!live())return;
        const bytes=await file.arrayBuffer();if(!live())return;
        const task=pdf.getDocument({data:bytes,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
        const cleanup=onceAsync(()=>task.destroy());
        dispose.current=cleanup;
        const doc=await task.promise;let text='';
        for(let i=1;i<=Math.min(doc.numPages,30)&&live();i++){
          const page=await doc.getPage(i);if(!live())break;
          const result=await page.getTextContent();if(!live())break;
          text+='\n--- Page '+i+' ---\n';
          for(const item of result.items){
            const part=typeof item.str==='string'?item.str:'';
            const room=64000-text.length;
            if(room<=0)break;
            text+=(part+' ').slice(0,room);
          }
          page.cleanup();
          if(text.length>=64000){text=text.slice(0,64000)+'\n[Truncated]';break;}
          text+='\n';
        }
        if(live())setOutput('Pages: '+doc.numPages+' (first 30 examined)\n'+text);
        await releaseOwned(dispose,cleanup);
      }else if(kind==='ocr'){
        if(!file||file.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Select a PNG/JPEG/WebP image up to 5 MB.');
        const bitmap=await createImageBitmap(file);const pixels=bitmap.width*bitmap.height;bitmap.close();
        if(!live())return;
        if(pixels>12_000_000)throw Error('Image exceeds 12 megapixels.');
        const {createWorker}=await import('tesseract.js');if(!live())return;
        const root=new URL('/ocr/',location.origin).href;
        const w=await createWorker('eng',1,{workerPath:root+'worker.min.js',corePath:root+'core',langPath:root+'lang',workerBlobURL:false,cacheMethod:'none',legacyCore:false,legacyLang:false});
        const cleanup=onceAsync(()=>w.terminate());
        if(!live()){await cleanup();return;}
        dispose.current=cleanup;
        const result=await w.recognize(file);if(live())setOutput(result.data.text.slice(0,64000));
        await releaseOwned(dispose,cleanup);
      }
    }catch(e){if(live()){setError(String(e?.message||e));stop();}}
    finally{if(kind!=='duckdb'&&kind!=='postgres'||!worker.current)finish();}
  }
  const sql=kind==='duckdb'||kind==='postgres';
  return <section><h2>{{duckdb:'DuckDB analytics',postgres:'PostgreSQL / PGlite',mermaid:'Mermaid diagrams',pdf:'PDF text extraction',ocr:'Image OCR'}[kind]}</h2>
    <p>{sql?'Disposable in-memory SQL database. For DuckDB, import CSV and query read_csv_auto(\'input.csv\'). No persistent database or remote data access.':kind==='pdf'?'Extract embedded text from up to 30 PDF pages. Scanned PDFs need separate OCR.':kind==='ocr'?'English image-to-text. Requires locally provisioned OCR assets.':'Render a bounded Mermaid diagram in this separate origin.'}</p>
    {(kind==='pdf'||kind==='ocr'||kind==='duckdb')&&<label>Local file <input type="file" disabled={busy} accept={kind==='pdf'?'.pdf':kind==='ocr'?'image/png,image/jpeg,image/webp':'.csv'} onChange={e=>setFile(e.target.files?.[0]||null)}/></label>}
    {(sql||kind==='mermaid')&&<label>{sql?'SQL query':'Mermaid source'}<textarea rows={8} disabled={busy} value={source} onChange={e=>setSource(e.target.value)} spellCheck={false}/></label>}
    <div className="actions"><button onClick={run} disabled={busy}>{busy?'Running…':'Run'}</button><button onClick={stop} disabled={!busy}>Cancel</button>{output&&<button onClick={()=>downloadText(sql?'result.json':'extracted.txt',output)}>Download result</button>}{svg&&<button onClick={()=>{const a=document.createElement('a');a.href=svg;a.download='diagram.svg';a.click();}}>Download SVG</button>}</div>
    {error&&<p role="alert">{error}</p>}{output&&<pre>{output}</pre>}{svg&&<img src={svg} alt="Rendered Mermaid diagram"/>}
  </section>;
}
