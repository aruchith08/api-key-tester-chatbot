export async function runGeminiAdapterTests(server: any, assert: (cond: boolean, msg: string) => void) {
  console.log('\n--- SUITE: Google Gemini Adapter ---');
  const { GeminiAdapter } = await server.ssrLoadModule('./src/providers/adapters/GeminiAdapter.ts');
  const { PROVIDER_CATALOG } = await server.ssrLoadModule('./src/providers/catalog.ts');

  const geminiDef = PROVIDER_CATALOG.find((p: any) => p.id === 'gemini')!;
  const adapter = new GeminiAdapter(geminiDef);

  // 1. Role conversion: assistant -> model, user -> user
  const messages = [
    { id: '1', role: 'user', content: 'What is photosynthesis?', timestamp: Date.now() },
    { id: '2', role: 'assistant', content: 'Photosynthesis is...', timestamp: Date.now() },
    { id: '3', role: 'user', content: 'Explain in simple terms', timestamp: Date.now() }
  ];
  const contents = (adapter as any).formatContents(messages);
  assert(contents.length === 3, 'Formatted 3 contents items');
  assert(contents[0].role === 'user' && contents[0].parts[0].text === 'What is photosynthesis?', 'User role preserved');
  assert(contents[1].role === 'model' && contents[1].parts[0].text === 'Photosynthesis is...', 'Assistant correctly converted to Gemini model role');
  assert(contents[2].role === 'user', 'Follow-up user role mapped correctly');

  // 2. Multimodal inline data conversion
  const imageMsg = [
    {
      id: 'img1',
      role: 'user',
      content: 'Describe this image',
      attachments: [
        { id: 'a1', type: 'image', url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==' }
      ],
      timestamp: Date.now()
    }
  ];
  const mmContents = (adapter as any).formatContents(imageMsg);
  assert(mmContents[0].parts.some((p: any) => p.inlineData && p.inlineData.mimeType === 'image/png'), 'Base64 image correctly parsed into inlineData parts');
  assert(mmContents[0].parts.some((p: any) => p.text === 'Describe this image'), 'Text prompt retained alongside inlineData');

  // 3. Model filtering from raw Gemini models response
  const rawData = {
    models: [
      { name: 'models/gemini-1.5-flash', displayName: 'Gemini 1.5 Flash', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1048576 },
      { name: 'models/text-embedding-004', displayName: 'Embedding 004', supportedGenerationMethods: ['embedContent'], inputTokenLimit: 2048 },
      { name: 'models/aqa', displayName: 'Attributed Question Answering', supportedGenerationMethods: ['generateAnswer'] }
    ]
  };
  const normalized = (adapter as any).normalizeModels(rawData);
  assert(normalized.length === 1, 'Filtered out non-generateContent and embedding models');
  assert(normalized[0].id === 'gemini-1.5-flash', 'Model prefix models/ successfully stripped');
  assert(normalized[0].contextWindow === 1048576, 'Input token limit mapped to contextWindow');

  // 4. Fallback models
  const fallbackModels = await adapter.getModels('AIzaSyDummyKey');
  assert(fallbackModels.length > 0, 'Gemini returns fallback models when network is unavailable');
  assert(fallbackModels.some((m: any) => m.id === 'gemini-1.5-flash'), 'Fallback models contain gemini-1.5-flash');

  // Native generateContent function calling: synthetic wire fixtures only.
  const requests:any[]=[];
  const parts=[{text:'',thoughtSignature:'opaque-text-signature'},{functionCall:{name:'arh_probe_echo',args:{value:42},id:'native-a'},thoughtSignature:'opaque-call-signature'},{functionCall:{name:'arh_probe_echo',args:{value:43}}}];
  const chunks:any[]=[{candidates:[{content:{role:'model',parts:[parts[0],parts[1]]}}]},{candidates:[{content:{role:'model',parts:[parts[2]]},finishReason:'STOP'}]}];
  const transport={async *stream(req:any){requests.push(req);for(const c of chunks)yield 'data: '+JSON.stringify(c)+'\n\n';}};
  const native=new GeminiAdapter(geminiDef,transport as any);
  const tools=[{type:'function',function:{name:'arh_probe_echo',description:'Fixture',parameters:{type:'object',properties:{value:{type:'integer'}},required:['value']}}}];
  const params={apiKey:'DUMMY_NATIVE_ONLY',model:'fixture-gemini',messages:[{id:'u',role:'user',content:'Echo',timestamp:0}],tools,maxTokens:128,temperature:0};
  const collect=async()=>{const output:any[]=[];for await(const e of native.streamChat(params as any))output.push(e);return output;};
  let output=await collect();
  const calls=output.find(e=>e.type==='tool_calls')?.toolCalls;
  assert(requests[0].body.tools[0].functionDeclarations[0].name==='arh_probe_echo','Gemini native declaration translated');
  assert(requests[0].body.generationConfig.maxOutputTokens===128&&requests[0].body.generationConfig.temperature===0,'Gemini probe budget and temperature forwarded');
  assert(calls?.length===2&&calls[0].id==='native-a'&&JSON.parse(calls[1].function.arguments).value===43,'Gemini parallel native calls reconstructed');
  const history=[...params.messages,{id:'a',role:'assistant',content:'',tool_calls:calls,timestamp:1},{id:'r1',role:'tool',tool_call_id:calls[0].id,content:'Status: Success',timestamp:2},{id:'r2',role:'tool',tool_call_id:calls[1].id,content:'Status: Failed',timestamp:3}];
  const replay=(native as any).formatContents(history,params.model);
  assert(JSON.stringify(replay[1].parts)===JSON.stringify(parts),'Gemini preserves original signed and unsigned parts in exact order');
  assert(replay[2].parts.length===2&&replay[2].parts[0].functionResponse.id==='native-a'&&!('id' in replay[2].parts[1].functionResponse),'Gemini groups function results and preserves optional native IDs');
  let rejected=false;try{(native as any).formatContents(history,'different-model');}catch{rejected=true;}
  assert(rejected,'Gemini rejects native replay across models');
  chunks[1].candidates[0].finishReason='MAX_TOKENS';
  output=await collect();
  assert(output.some(e=>e.type==='error')&&!output.some(e=>e.type==='tool_calls'),'Gemini truncated tool response cannot execute');
  chunks[1].candidates[0].finishReason='STOP';
  chunks[1].candidates[0].content.parts[0]={functionCall:{name:'arh_probe_echo',args:{},willContinue:true}};
  output=await collect();
  assert(output.some(e=>e.type==='error')&&!output.some(e=>e.type==='tool_calls'),'Gemini partial argument protocol fails closed');

}
