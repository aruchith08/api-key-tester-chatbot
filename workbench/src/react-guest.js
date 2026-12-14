'use strict';
// Read as source text only. This renderer and all project modules run in QuickJS.
(function({packages,files,entry}){
  delete globalThis.input;
  const tasks=[];
  globalThis.setImmediate=callback=>tasks.push(callback);
  let log='',failure=null,priority=0,actions=[];
  const write=(...args)=>{log=(log+args.join(' ')+'\n').slice(-8192);};
  globalThis.console={log:write,info:write,warn:write,error:write};
  const cache=Object.create(null);
  function load(name,internal=false){
    const key=(internal?'pkg:':'src:')+name;
    if(cache[key])return cache[key].exports;
    const module=cache[key]={exports:{}};
    function resolve(spec){
      if(typeof spec!=='string')throw Error('Invalid dependency');
      if(internal||spec==='dayjs'||spec==='react'||spec==='react/jsx-runtime'){
        if(!Object.hasOwn(packages,spec))throw Error('Unknown runtime package');
        return load(spec,true);
      }
      if(!/^\.\.?\//.test(spec))throw Error('Only React and local modules are available');
      const parts=name.split('/').slice(0,-1);
      for(const part of spec.split('/')){
        if(part==='..'){
          if(!parts.length)throw Error('Outside project');
          parts.pop();
        }else if(part&&part!=='.')parts.push(part);
      }
      const path=parts.join('/');
      const target=['','.js','.jsx','.ts','.tsx','.json','/index.js','/index.jsx','/index.ts','/index.tsx']
        .map(ext=>path+ext).find(candidate=>Object.hasOwn(files,candidate));
      if(!target)throw Error('Missing local module');
      return load(target);
    }
    if(name.endsWith('.json'))module.exports=JSON.parse(files[name]);
    else new Function('module','exports','require',(internal?packages:files)[name])(module,module.exports,resolve);
    return module.exports;
  }

  const React=load('react',true);
  const root={children:[]};
  const noop=()=>{},no=()=>false;
  function remove(parent,node){
    const i=parent.children.indexOf(node);
    if(i!==-1)parent.children.splice(i,1);
  }
  function append(parent,node){remove(parent,node);parent.children.push(node);}
  function insert(parent,node,before){
    remove(parent,node);
    parent.children.splice(parent.children.indexOf(before),0,node);
  }
  const renderer=load('react-reconciler',true)({
    supportsMutation:true,isPrimaryRenderer:true,supportsMicrotasks:true,
    getRootHostContext:()=>({}),getChildHostContext:ctx=>ctx,getPublicInstance:n=>n,
    prepareForCommit:()=>null,resetAfterCommit:noop,finalizeInitialChildren:no,shouldSetTextContent:no,
    createInstance:(tag,props)=>({tag,props,children:[]}),createTextInstance:text=>({text}),
    appendInitialChild:append,appendChild:append,appendChildToContainer:append,
    insertBefore:insert,insertInContainerBefore:insert,removeChild:remove,removeChildFromContainer:remove,
    clearContainer:parent=>{parent.children=[];},detachDeletedInstance:noop,
    commitTextUpdate:(node,old,text)=>{node.text=text;},
    commitUpdate:(node,tag,old,props)=>{node.props=props;},
    scheduleMicrotask:callback=>tasks.push(callback),noTimeout:-1,
    setCurrentUpdatePriority:value=>{priority=value;},getCurrentUpdatePriority:()=>priority,
    resolveUpdatePriority:()=>priority||2,shouldAttemptEagerTransition:no,
    maySuspendCommit:no,maySuspendCommitOnUpdate:no,maySuspendCommitInSyncRender:no,
    trackSchedulerEvent:noop,resolveEventType:()=>null,resolveEventTimeStamp:()=>Date.now(),
    NotPendingTransition:null,HostTransitionContext:React.createContext(null)
  });
  const fail=error=>{failure=error||Error('Render failed');};
  const container=renderer.createContainer(root,1,null,false,null,'',fail,fail,fail,noop);
  const app=load(entry);
  const element=React.createElement(app.default||app);
  function serialize(node){
    if('text' in node)return node.text;
    const handler=node.props.onClick;
    return {tag:node.tag,click:typeof handler==='function'?actions.push(handler)-1:null,
      children:node.children.map(serialize)};
  }
  return function render(action){
    if(action===-1)renderer.updateContainerSync(element,container,null,null);
    else renderer.flushSyncFromReconciler(()=>actions[action]());
    renderer.flushSyncWork();
    for(let i=0;tasks.length;i++){
      if(i>=256)throw Error('Too many updates');
      tasks.shift()();
    }
    if(failure)throw failure;
    actions=[];
    return JSON.stringify({tree:root.children.map(serialize),log});
  };
})(JSON.parse(input))
