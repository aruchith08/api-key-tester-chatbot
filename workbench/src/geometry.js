// Inert local geometry only. No materials, expressions, remote tiles or textures.
export function parseGeometry(kind,text){
  if(text.length>524288||new TextEncoder().encode(text).length>524288)throw Error('Maximum file size is 512 KiB.');
  const vertices=[],paths=[];
  let references=0;
  function add(point){
    if(vertices.length>=8000||!Array.isArray(point)||point.length!==3||point.some(v=>!Number.isFinite(v)||Math.abs(v)>1e7))throw Error('Invalid coordinates or too many vertices.');
    return vertices.push(point)-1;
  }
  function path(ids){
    references+=ids.length;
    if(!ids.length||references>24000||paths.length>=4000)throw Error('Empty or oversized geometry.');
    paths.push(ids);
  }
  if(kind==='geo'){
    function position(p){
      if(!Array.isArray(p)||p.length<2||Math.abs(p[0])>180||Math.abs(p[1])>90)throw Error('Expected longitude and latitude.');
      return add([p[0],p[1],0]);
    }
    function geometry(g){
      const c=g?.coordinates;
      if(g?.type==='Point')path([position(c)]);
      else if(g?.type==='LineString')path(c.map(position));
      else if(g?.type==='Polygon')c.forEach(ring=>path(ring.map(position)));
      else throw Error('Use Point, LineString or Polygon geometry.');
    }
    const json=JSON.parse(text);
    if(json?.type==='FeatureCollection')json.features.forEach(feature=>geometry(feature.geometry));
    else geometry(json?.type==='Feature'?json.geometry:json);
  }else if(kind==='mesh'){
    for(const line of text.split(/\r?\n/)){
      const clean=line.split('#',1)[0].trim();
      if(!clean)continue;
      const [op,...args]=clean.split(/\s+/);
      if(op==='v')add(args.map(Number));
      else if(op==='f'||op==='l'){
        if(args.length<(op==='f'?3:2))throw Error('Incomplete face or line.');
        const ids=args.map(s=>{
          if(!/^[1-9]\d*$/.test(s)||Number(s)>vertices.length)throw Error('Invalid vertex index.');
          return Number(s)-1;
        });
        if(op==='f')ids.push(ids[0]);
        path(ids);
      }else throw Error('Only OBJ v, f and l records with positive vertex indices are supported.');
    }
  }else throw Error('Unknown geometry format.');
  if(!paths.length)throw Error('No drawable geometry.');
  return {vertices,paths};
}

export function project(vertices,yaw,pitch){
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
  const points=vertices.map(([x,y,z])=>[
    x*Math.cos(a)+z*Math.sin(a),
    y*Math.cos(b)-(z*Math.cos(a)-x*Math.sin(a))*Math.sin(b)
  ]);
  const bounds=[0,1].map(i=>{
    const values=points.map(p=>p[i]);
    return [Math.min(...values),Math.max(...values)];
  });
  const [[left,right],[bottom,top]]=bounds;
  const scale=Math.min(740/Math.max(right-left,1e-9),380/Math.max(top-bottom,1e-9));
  return points.map(([x,y])=>[400+(x-(left+right)/2)*scale,220-(y-(bottom+top)/2)*scale]);
}
