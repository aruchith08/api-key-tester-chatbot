import {useEffect,useRef,useState} from 'react';
import {useAppStore} from '../../store/appStore';
import {runCapabilityProbe} from '../../sandbox/capabilityProbe';
import type {ProbeKind,ProbeResult} from '../../sandbox/capabilityProbe';
import {getRuntimeModelId} from '../../types/provider';
const probes: {kind:ProbeKind;label:string}[]=[{kind:'text',label:'Text response'},{kind:'stream',label:'Streaming event'},{kind:'json',label:'JSON response text'},{kind:'tool',label:'Native tool call'}];
export function CapabilityLab(){
  const {apiKey,selectedProvider,selectedModel,isGenerating}=useAppStore();
  const dialog=useRef<HTMLDialogElement>(null),active=useRef<AbortController|null>(null),epoch=useRef(0);
  const [results,setResults]=useState<Partial<Record<ProbeKind,ProbeResult>>>({}),[busy,setBusy]=useState<ProbeKind|null>(null);
  const modelId=selectedModel?getRuntimeModelId(selectedModel):'';
  useEffect(()=>{epoch.current++;active.current?.abort();active.current=null;setResults({});setBusy(null);return()=>{epoch.current++;active.current?.abort();};},[apiKey,selectedProvider,modelId]);
  async function run(kind:ProbeKind){
    if(!apiKey||!selectedProvider||!selectedModel||active.current||isGenerating)return;
    if(!window.confirm('Send one test request to '+selectedProvider.name+' using your connected API key? Provider quotas or charges may apply.'))return;
    const controller=new AbortController(),id=epoch.current;active.current=controller;setBusy(kind);
    try{const result=await runCapabilityProbe(kind,selectedProvider,selectedModel,apiKey,controller.signal);
      if(id===epoch.current)setResults(prev=>({...prev,[kind]:result}));}
    finally{if(active.current===controller){active.current=null;setBusy(null);}}
  }
  function exportReport(){
    const blob=new Blob([JSON.stringify({provider:selectedProvider?.id,model:modelId,results:Object.values(results)},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='arh-capability-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  return <><button type="button" onClick={()=>dialog.current?.showModal()} className="min-h-11 px-2 text-xs text-neutral-300 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2">Capability lab</button>
  <dialog ref={dialog} onClose={()=>active.current?.abort()} aria-labelledby="capability-title" className="w-[calc(100%-24px)] max-w-lg max-h-[85dvh] overflow-auto rounded-2xl border border-[#343439] bg-[#121214] text-[#EDEDED] p-5 backdrop:bg-black/75">
    <div className="flex justify-between items-start gap-3"><h2 id="capability-title" className="text-lg font-semibold">Capability lab</h2><button type="button" className="min-h-11 px-2 text-sm" onClick={()=>dialog.current?.close()}>Close</button></div>
    <p className="text-sm text-neutral-400">{selectedProvider?.name||'Connect a provider'} · {selectedModel?.name||'Select a model'}</p>
    <p className="mt-3 text-sm text-neutral-300">Each probe is optional and sends a small live request. Results describe observed behavior, not every capability of the model. No generated code is executed.</p>
    <div className="mt-4 space-y-3">{probes.map(({kind,label})=><div key={kind} className="border-b border-[#232326] pb-3"><div className="flex items-center justify-between gap-2"><div><p className="text-sm">{label}</p><p className="text-xs text-neutral-400">{busy===kind?'Running…':results[kind]?.status||'Not tested'}</p></div><button type="button" onClick={()=>void run(kind)} disabled={!apiKey||!selectedModel||!selectedProvider||!!busy||isGenerating} className="min-h-11 px-3 border border-[#343439] rounded-lg text-sm disabled:opacity-40">Test</button></div>{results[kind]&&<p className="mt-1 text-xs text-neutral-400">{results[kind]?.detail} · {results[kind]?.elapsedMs} ms</p>}</div>)}</div>
    <h3 className="mt-4 text-sm font-medium">ARH-extended tools</h3><p className="text-xs text-neutral-400 mt-1">Python, project files and separate workbenches extend the chat experience. Their availability is not evidence of native model capabilities. Vision, audio and native JSON schema support are not tested by this lab.</p>
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={!busy} onClick={()=>active.current?.abort()} className="min-h-11 px-3 border border-[#343439] rounded-lg text-sm disabled:opacity-40">Cancel</button><button type="button" disabled={!Object.keys(results).length||!!busy} onClick={exportReport} className="min-h-11 px-3 border border-[#343439] rounded-lg text-sm disabled:opacity-40">Export report</button></div>
  </dialog></>;
}
