const tags=new Set('main section article header footer nav div span h1 h2 h3 h4 h5 h6 p strong small em code pre button ul ol li br hr label output b i table tbody tr td th thead blockquote aside figure figcaption'.split(' '));

export function reactFiles(files){
  const selected=Object.entries(files).filter(([name])=>/\.(?:[jt]sx?|json)$/.test(name)&&!/(^|\/)package(-lock)?\.json$/i.test(name));
  return Object.fromEntries(selected);
}

// All guest output is untrusted, including output forged by replacing JS built-ins.
// Never spread its objects into DOM props or parse guest HTML.
export function readFrame(raw){
  if(typeof raw!=='string'||raw.length>65536||new TextEncoder().encode(raw).length>65536)throw Error('Preview output exceeds 64 KiB.');
  const {tree,log}=JSON.parse(raw);
  let count=0;
  function read(node,depth){
    if(++count>500||depth>24)throw Error('Preview tree is too large.');
    if(typeof node==='string')return node;
    if(!node||!tags.has(node.tag)||!Array.isArray(node.children))throw Error('Unsupported preview element.');
    if(['br','hr'].includes(node.tag)&&node.children.length)throw Error('Invalid preview children.');
    if(node.click!==null&&(!Number.isSafeInteger(node.click)||node.click<0||node.click>=500))throw Error('Invalid preview action.');
    return {tag:node.tag,click:node.click,children:node.children.map(child=>read(child,depth+1))};
  }
  if(!Array.isArray(tree)||typeof log!=='string')throw Error('Invalid preview response.');
  return {tree:tree.map(node=>read(node,0)),log:log.slice(-8192)};
}

export const lockPath='arh.dependencies.json';
export const dayVersion='1.11.23';
export function useDayJS(files){
  if(!Object.hasOwn(files,lockPath))return false;
  try{
    const lock=JSON.parse(files[lockPath]);
    if(lock?.dayjs===dayVersion&&Object.keys(lock).length===1)return true;
  }catch{ /* Fall through to the actionable policy error. */ }
  throw Error('Invalid arh.dependencies.json. Only dayjs '+dayVersion+' is supported.');
}
