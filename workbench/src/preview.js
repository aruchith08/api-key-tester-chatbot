// A closed grammar. User source is never passed to eval, the DOM parser or a module loader.
const tags=new Set('main section article header footer nav div span h1 h2 h3 h4 p strong small em code pre button ul ol li br hr label output'.split(' '));
export function compilePreview(files){
  const src=files['App.jsx']??files['App.js'];
  if(typeof src!=='string'||src.length>32768)throw Error('Use an App.jsx or App.js entry up to 32 KiB.');
  let at=0,count=0;
  const state=new Map(),setters=new Map(),imports=new Set();
  function take(pattern,optional=false){
    const m=pattern.exec(src.slice(at));
    if(!m){if(optional)return null;throw Error('Unsupported syntax near character '+(at+1)+'.');}
    at+=m[0].length;
    return m;
  }
  take(/^\s*import\s+React\s+from\s+['"]react['"]\s*;?/,true);
  while(true){
    const m=take(/^\s*import\s+['"]\.\/([a-zA-Z0-9_/-]+\.css)['"]\s*;?/,true);
    if(!m)break;
    if(!Object.hasOwn(files,m[1]))throw Error('Missing local stylesheet.');
    imports.add(m[1]);
  }
  take(/^\s*export\s+default\s+function\s+(?:App)?\s*\(\s*\)\s*\{/);
  while(true){
    const m=take(/^\s*const\s*\[\s*(\w+)\s*,\s*(\w+)\s*\]\s*=\s*React\.useState\(\s*(-?\d{1,8})\s*\)\s*;?/,true);
    if(!m)break;
    if(state.size>=16||state.has(m[1])||setters.has(m[2]))throw Error('Use up to 16 unique numeric state bindings.');
    state.set(m[1],Number(m[3]));setters.set(m[2],m[1]);
  }
  take(/^\s*return\s*/);
  const paren=take(/^\(\s*/,true);
  function element(depth){
    if(depth>24||++count>400)throw Error('Preview tree limit exceeded.');
    const tag=take(/^<([a-z][a-z0-9]*)/)[1];
    if(!tags.has(tag))throw Error('Unsupported element: '+tag);
    const node={tag,children:[]};
    while(true){
      const cls=take(/^\s+className="([a-zA-Z0-9 _-]{1,100})"/,true);
      if(cls){node.className=cls[1];continue;}
      const click=take(/^\s+onClick=\{\s*\(\s*\)\s*=>\s*(\w+)\(\s*(\w+)\s*([+-])\s*(\d{1,6})\s*\)\s*\}/,true);
      if(!click)break;
      if(tag!=='button'||setters.get(click[1])!==click[2])throw Error('Use a declared numeric state setter on a button.');
      node.action={name:click[2],delta:Number(click[3]+click[4])};
    }
    if(take(/^\s*\/>/,true))return node;
    if(tag==='br'||tag==='hr')throw Error('Use a self-closing tag.');
    take(/^\s*>/);
    while(!src.startsWith('</',at)){
      if(src[at]==='<')node.children.push(element(depth+1));
      else if(src[at]==='{'){
        const name=take(/^\{\s*(\w+)\s*\}/)[1];
        if(!state.has(name))throw Error('Unknown state binding.');
        node.children.push({name});
      }else node.children.push(take(/^[^<{}]+/)[0]);
      if(node.children.length>500)throw Error('Too many children.');
    }
    if(take(/^<\/([a-z][a-z0-9]*)\s*>/)[1]!==tag)throw Error('Mismatched closing tag.');
    return node;
  }
  const tree=element(0);
  if(paren)take(/^\s*\)/);
  take(/^\s*;?\s*\}\s*;?\s*$/);
  let css='';
  for(const path of imports){
    const sheet=files[path].trim();
    if(sheet.length+css.length>8192)throw Error('Stylesheet exceeds 8 KiB.');
    let rest=sheet;
    while(rest){
      const rule=/^([a-z][a-z0-9]*|\.[a-zA-Z][\w-]*)\s*\{([^{}]*)\}/.exec(rest);
      if(!rule)throw Error('Use simple tag or class selectors.');
      for(const decl of rule[2].split(';').map(d=>d.trim()).filter(Boolean)){
        if(!/^(color|background-color|font-size|font-weight|text-align|padding|margin|border-radius|display|gap)\s*:\s*(#[a-fA-F0-9]{3,8}|[a-z-]{1,20}|\d{1,3}(px|em|rem)?)$/.test(decl))throw Error('Unsupported CSS declaration.');
      }
      css+=rule[0];rest=rest.slice(rule[0].length).trim();
    }
  }
  return {tree,state,css};
}
