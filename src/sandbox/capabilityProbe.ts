import { ProviderRegistry } from '../providers/registry';
import type { ProviderDefinition, AIModel, StreamEvent } from '../providers/types';
import { getRuntimeModelId } from '../providers/types';

export type ProbeKind = 'text' | 'stream' | 'json' | 'tool';
export type ProbeStatus = 'passed' | 'failed' | 'not-supported-by-adapter' | 'cancelled';
export interface ProbeResult {kind:ProbeKind;status:ProbeStatus;detail:string;elapsedMs:number;testedAt:string;providerId:string;modelId:string}
const PROBE_TOOL={type:'function',function:{name:'arh_probe_echo',description:'Return the value 42. This is a capability test; no code is executed.',parameters:{type:'object',properties:{value:{type:'integer'}},required:['value']}}};
const prompts:Record<ProbeKind,string>={
  text:'Reply with exactly ARH_OK and nothing else.',
  stream:'Reply with exactly ARH_OK and nothing else.',
  json:'Reply with exactly this JSON object and no markdown: {"arh":42}',
  tool:'Call the provided arh_probe_echo tool with value 42. Do not answer with text.'
};
export function evaluateProbe(kind:ProbeKind, text:string, tokenEvents:number, calls: {function:{name:string;arguments:string}}[]):boolean{
  if(kind==='text')return text.trim()==='ARH_OK';
  if(kind==='stream')return tokenEvents>0&&text.trim()==='ARH_OK';
  if(kind==='json'){try{const value=JSON.parse(text);return value?.arh===42&&Object.keys(value).length===1;}catch{return false;}}
  return calls.some(call=>{try{return call.function.name==='arh_probe_echo'&&JSON.parse(call.function.arguments)?.value===42;}catch{return false;}});
}
export async function runCapabilityProbe(kind:ProbeKind, provider:ProviderDefinition, model:AIModel, key:string, signal:AbortSignal):Promise<ProbeResult>{
  const started=performance.now();
  const modelId=getRuntimeModelId(model,provider.defaultModelId);
  const report=(status:ProbeStatus,detail:string):ProbeResult=>({kind,status,detail,elapsedMs:Math.round(performance.now()-started),testedAt:new Date().toISOString(),providerId:provider.id,modelId});
  if(signal.aborted)return report('cancelled','Cancelled before request.');
  if(kind==='tool'&&!['openai-compatible','custom','anthropic','gemini'].includes(provider.adapterType))return report('not-supported-by-adapter','ARH does not yet implement native tool-call probes on this adapter.');
  const controller=new AbortController();
  const abort=()=>controller.abort();
  signal.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,25000);
  let text='',tokenEvents=0,calls: {function:{name:string;arguments:string}}[]=[];
  let completed=false;
  try{
    const adapter=ProviderRegistry.resolveAdapter(provider);
    const params={apiKey:key,model:modelId,messages:[{id:crypto.randomUUID(),role:'user' as const,content:prompts[kind],timestamp:Date.now()}],maxTokens:128,temperature:0,signal:controller.signal,tools:kind==='tool'?[PROBE_TOOL]:undefined};
    if(kind==='text'||kind==='json'){
      text=await adapter.chat(params);completed=true;
    }else{
      for await(const event of adapter.streamChat(params) as AsyncIterable<StreamEvent>){
        if(controller.signal.aborted)break;
        if(event.type==='error')return report('failed','Provider returned an error ('+event.error.code+').');
        if(event.type==='token'){tokenEvents++;text+=event.content;if(text.length>4096){controller.abort();return report('failed','Response exceeded probe limit.');}}
        if(event.type==='tool_calls')calls=event.toolCalls;
        if(event.type==='complete'){completed=true;if(event.toolCalls)calls=event.toolCalls;}
      }
    }
    if(controller.signal.aborted)return report(signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled.':'Request timed out.');
    if(!completed)return report('failed','Response did not complete.');
    return evaluateProbe(kind,text,tokenEvents,calls)?report('passed',kind==='json'?'Valid JSON in response text (not native structured-output verification).':kind==='stream'?'Token event(s) received; not a latency or true incremental-stream guarantee.':kind==='tool'?'Expected tool call observed; no tool executed.':'Expected text received.'):report('failed','Expected result not observed. This does not prove the model lacks the capability.');
  }catch{return report(signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled.':'Request failed or timed out. Check provider and quota.');}
  finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}
}
