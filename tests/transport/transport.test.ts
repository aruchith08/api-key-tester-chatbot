import {boundedResponseChunks,readBoundedResponseText,MAX_PROVIDER_RESPONSE_BYTES,MAX_PROVIDER_ERROR_BYTES} from '../../src/providers/transport/boundedResponse';
import { DirectTransport } from '../../src/providers/transport/DirectTransport';
import { RelayTransport } from '../../src/providers/transport/RelayTransport';
import { resolveConnectionStrategy } from '../../src/providers/transport/resolver';
import { PROVIDER_CATALOG } from '../../src/providers/catalog';

export async function runTransportTests(server: any, assert: (cond: boolean, msg: string) => void) {
  console.log('\n--- Transport & Connection Strategy Tests ---');

  // 1. DirectTransport
  const direct = new DirectTransport();
  assert(direct.name.includes('Direct'), 'DirectTransport identifies correctly');
  assert(direct.isAvailable === true, 'DirectTransport is marked available');


  // Bounded readers: split UTF-8, actual decoded byte cap, cancellation, and
  // advertised oversized bodies. Synthetic streams only; never a live provider.
  const encoder=new TextEncoder();
  const utf8=encoder.encode('a₹b');
  const split=new Response(new ReadableStream<Uint8Array>({start(c){c.enqueue(utf8.slice(0,2));c.enqueue(utf8.slice(2));c.close();}}));
  assert(await readBoundedResponseText(split,utf8.length,new AbortController().signal)==='a₹b','Bounded response preserves split UTF-8 at exact byte limit');
  let cancelled=false,tooBig=false;
  const endless=new Response(new ReadableStream<Uint8Array>({pull(c){c.enqueue(new Uint8Array(4));},cancel(){cancelled=true;}}));
  try{await readBoundedResponseText(endless,7,new AbortController().signal);}catch(e:any){tooBig=/safety limit/.test(e.message);}
  assert(tooBig&&cancelled&&!endless.body?.locked,'Bounded reader rejects actual oversized body and releases stream');
  let earlyCancelled=false,earlyRejected=false;
  const early=new Response(new ReadableStream<Uint8Array>({pull(c){c.enqueue(new Uint8Array(1));},cancel(){earlyCancelled=true;}}),{headers:{'Content-Length':'999'}});
  try{for await(const _ of boundedResponseChunks(early,8,new AbortController().signal)){} }catch(e:any){earlyRejected=/safety limit/.test(e.message);}
  assert(earlyRejected&&earlyCancelled&&!early.body?.locked,'Bounded stream rejects oversized advertised body before delivery');
  let stopCancelled=false;
  const stop=new Response(new ReadableStream<Uint8Array>({pull(c){c.enqueue(new Uint8Array(1));},cancel(){stopCancelled=true;}}));
  for await(const _ of boundedResponseChunks(stop,8,new AbortController().signal))break;
  assert(stopCancelled&&!stop.body?.locked,'Consumer early stop cancels and releases bounded stream');
  const originalFetch=globalThis.fetch;
  let requests=0;
  try{
    globalThis.fetch=async()=>{requests++;return new Response('{"ok":true}',{headers:{'Content-Type':'application/json'}});};
    assert((await direct.request({url:'https://fixture.invalid/'})).data.ok===true,'Direct transport reads bounded JSON');
    globalThis.fetch=async()=>{requests++;return new Response('x',{headers:{'Content-Length':String(MAX_PROVIDER_RESPONSE_BYTES+1)}});};
    let rejected=false;
    try{await direct.request({url:'https://fixture.invalid/'});}catch(e:any){rejected=/safety limit/.test(e.message);}
    assert(rejected&&requests===2,'Direct request rejects over-budget body without retry');
    globalThis.fetch=async()=>{requests++;return new Response('x',{status:429,headers:{'Content-Length':String(MAX_PROVIDER_ERROR_BYTES+1)}});};
    let status=0;
    try{for await(const _ of direct.stream({url:'https://fixture.invalid/'})){} }catch(e:any){status=e.status;}
    assert(status===429&&requests===3,'Oversized HTTP error retains status without reading payload or retrying');
  }finally{globalThis.fetch=originalFetch;}

  // 2. RelayTransport
  const relay = new RelayTransport();
  assert(relay.name.includes('Relay'), 'RelayTransport identifies correctly');
  assert(relay.isAvailable === false, 'RelayTransport is honest about unavailable proxy');

  let relayThrewExpected = false;
  try {
    await relay.request({ url: 'https://example.com', method: 'GET' });
  } catch (err: any) {
    if (err.code === 'RELAY_NOT_CONFIGURED') {
      relayThrewExpected = true;
    }
  }
  assert(relayThrewExpected, 'RelayTransport throws RELAY_NOT_CONFIGURED on request');

  // 3. Strategy Resolver
  const groq = PROVIDER_CATALOG.find(p => p.id === 'groq');
  assert(!!groq, 'Found Groq in catalog');
  if (groq) {
    const groqStrat = resolveConnectionStrategy(groq);
    assert(groqStrat.mode === 'DIRECT', 'Groq resolves to DIRECT mode');
    assert(groqStrat.transport === 'DIRECT', 'Groq uses DIRECT transport');
    assert(groqStrat.badge.text.includes('Direct Connection'), 'Groq displays Direct Connection badge');
  }

  const gemini = PROVIDER_CATALOG.find(p => p.id === 'gemini');
  assert(!!gemini, 'Found Gemini in catalog');
  if (gemini) {
    const geminiStrat = resolveConnectionStrategy(gemini);
    assert(geminiStrat.mode === 'DIRECT_WITH_WARNING', 'Gemini resolves to DIRECT_WITH_WARNING mode');
    assert(geminiStrat.badge.text.includes('Direct (Caveats)'), 'Gemini displays Direct (Caveats) badge');
    assert(!!geminiStrat.privacyNotice, 'Gemini provides API key in URL exposure notice');
  }

  const openai = PROVIDER_CATALOG.find(p => p.id === 'openai');
  assert(!!openai, 'Found OpenAI in catalog');
  if (openai) {
    const openaiStrat = resolveConnectionStrategy(openai);
    assert(openaiStrat.mode === 'RELAY_REQUIRED', 'OpenAI resolves to RELAY_REQUIRED mode');
    assert(openaiStrat.transport === 'RELAY', 'OpenAI recommends RELAY transport');
    assert(openaiStrat.badge.text.includes('Relay Required'), 'OpenAI displays Relay Required badge');
  }

  const deepseek = PROVIDER_CATALOG.find(p => p.id === 'deepseek');
  assert(!!deepseek, 'Found DeepSeek in catalog');
  if (deepseek) {
    const deepseekStrat = resolveConnectionStrategy(deepseek);
    assert(deepseekStrat.mode === 'RELAY_REQUIRED', 'DeepSeek resolves to RELAY_REQUIRED mode');
  }

  const nvidia = PROVIDER_CATALOG.find(p => p.id === 'nvidia' || p.id === 'nvidia-nim');
  assert(!!nvidia, 'Found NVIDIA in catalog');
  if (nvidia) {
    const nvidiaStrat = resolveConnectionStrategy(nvidia);
    assert(nvidiaStrat.mode === 'UNKNOWN', 'NVIDIA resolves to UNKNOWN connection mode');
    assert(nvidiaStrat.badge.text.includes('Connection Unknown'), 'NVIDIA displays Connection Unknown badge');
  }

  const bazaarlink = PROVIDER_CATALOG.find(p => p.id === 'bazaarlink');
  assert(!!bazaarlink, 'Found BazaarLink in catalog');
  if (bazaarlink) {
    const blStrat = resolveConnectionStrategy(bazaarlink);
    assert(blStrat.mode === 'DIRECT', 'BazaarLink resolves to DIRECT mode');
    assert(blStrat.transport === 'DIRECT', 'BazaarLink uses DIRECT transport');
    assert(blStrat.badge.text.includes('Direct Connection'), 'BazaarLink displays Direct Connection badge');
  }

  const nrouter = PROVIDER_CATALOG.find(p => p.id === 'nrouter');
  assert(!!nrouter, 'Found NRouter in catalog');
  if (nrouter) {
    const nrStrat = resolveConnectionStrategy(nrouter);
    assert(nrStrat.mode === 'RELAY_REQUIRED', 'NRouter resolves to RELAY_REQUIRED mode');
    assert(nrStrat.transport === 'RELAY', 'NRouter uses RELAY transport');
    assert(nrStrat.badge.text.includes('Relay Required'), 'NRouter displays Relay Required badge');
  }

  // 4. Provider Truth Model Integrity
  console.log('\n--- Provider Truth Model Integrity ---');
  assert(PROVIDER_CATALOG.length === 22, `Catalog contains all 22 providers (found ${PROVIDER_CATALOG.length})`);

  let allHaveTruth = true;
  let noFalselyClaimed = true;
  let allNotTested = true;

  for (const p of PROVIDER_CATALOG) {
    if (!p.truth) {
      allHaveTruth = false;
      console.error(`Missing truth on ${p.id}`);
    } else {
      if ((p.truth.browser as any) === 'CONFIRMED' || (p.truth.browser as any) === 'BROWSER_VERIFIED') {
        noFalselyClaimed = false;
        console.error(`Unjustified claim on ${p.id}: ${p.truth.browser}`);
      }
      if (p.truth.realApi !== 'NOT_TESTED') {
        allNotTested = false;
      }
    }
  }

  assert(allHaveTruth, 'All 22 providers have strongly-typed truth model metadata');
  assert(noFalselyClaimed, 'Zero providers falsely claim CONFIRMED or BROWSER_VERIFIED without live test');
  assert(allNotTested, 'All providers start honestly at realApi: NOT_TESTED');
}
