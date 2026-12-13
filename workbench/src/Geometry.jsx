import React,{useEffect,useRef,useState} from 'react';
import {parseGeometry,project} from './geometry.js';

export default function Geometry({kind}){
  const geo=kind==='geo';
  const [source,setSource]=useState(geo?'{"type":"LineString","coordinates":[[78.47,17.38],[78.5,17.44],[78.55,17.4]]}':'v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 2 4\nf 2 3 4');
  const [model,setModel]=useState(null),[error,setError]=useState('');
  const [yaw,rotate]=useState(30),[pitch,tilt]=useState(20);
  const canvas=useRef(null),rev=useRef(0);
  useEffect(()=>()=>{rev.current++;},[]);
  function reset(){rev.current++;setModel(null);setError('');}
  useEffect(()=>{
    if(!model)return;
    const ctx=canvas.current.getContext('2d');
    if(!ctx){setError('Canvas unavailable in this browser.');return;}
    const points=project(model.vertices,geo?0:yaw,geo?0:pitch);
    ctx.fillStyle='#111312';ctx.fillRect(0,0,800,440);
    ctx.strokeStyle='#58e6a9';ctx.lineWidth=2;ctx.fillStyle='#ffcb78';
    for(const path of model.paths){
      ctx.beginPath();
      path.forEach((id,i)=>i?ctx.lineTo(...points[id]):ctx.moveTo(...points[id]));
      ctx.stroke();
    }
    for(const [x,y] of points)ctx.fillRect(x-2,y-2,4,4);
  },[model,geo,yaw,pitch]);
  return <section><h2>{geo?'GeoJSON map':'OBJ wireframe'}</h2>
    <p>{geo?'Longitude / latitude, north up. Local points, lines and polygon outlines. No basemap or antimeridian wrap.':'Simple OBJ vertices, faces and lines. No material or external file loading.'} Up to 512 KiB and 8,000 vertices.</p>
    <label>Local geometry <input type="file" accept={geo?'.geojson,.json':'.obj'} onChange={async e=>{
      const file=e.target.files?.[0];if(!file)return;
      reset();setSource('');const token=rev.current;
      if(file.size>524288){setError('Maximum file size is 512 KiB.');return;}
      try{const value=await file.text();if(token===rev.current)setSource(value);}
      catch{if(token===rev.current)setError('Could not read file.');}
    }}/></label>
    <textarea rows={6} aria-label="Geometry source" maxLength={524288} value={source} onChange={e=>{reset();setSource(e.target.value);}}/>
    <button disabled={!source} onClick={()=>{reset();try{setModel(parseGeometry(kind,source));}catch(e){setError(e.message);}}}>Preview geometry</button>
    <button onClick={()=>{reset();setSource('');}}>Clear</button>
    {error&&<p role="alert">{error}</p>}
    {model&&<><p>{model.vertices.length} vertices · {model.paths.length} paths</p>
      {!geo&&<><label>Rotation<input type="range" min="-180" max="180" value={yaw} onChange={e=>rotate(Number(e.target.value))}/></label>
      <label>Tilt<input type="range" min="-90" max="90" value={pitch} onChange={e=>tilt(Number(e.target.value))}/></label></>}
      <canvas ref={canvas} aria-label="Geometry preview" width="800" height="440" style={{maxWidth:'100%'}}/>
    </>}
  </section>;
}
