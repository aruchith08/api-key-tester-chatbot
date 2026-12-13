export async function runAnthropicAdapterTests(server: any, assert: (cond: boolean, msg: string) => void) {
  console.log('\n--- SUITE: Anthropic Claude Adapter ---');
  const { AnthropicAdapter } = await server.ssrLoadModule('./src/providers/adapters/AnthropicAdapter.ts');
  const { PROVIDER_CATALOG } = await server.ssrLoadModule('./src/providers/catalog.ts');

  const anthropicDef = PROVIDER_CATALOG.find((p: any) => p.id === 'anthropic')!;
  const adapter = new AnthropicAdapter(anthropicDef);

  // 1. Required Headers: x-api-key, anthropic-version, browser direct access
  const headers = (adapter as any).getHeaders('sk-ant-dummy-key');
  assert(headers['x-api-key'] === 'sk-ant-dummy-key', 'Sets x-api-key header');
  assert(headers['anthropic-version'] === '2023-06-01', 'Sets anthropic-version to 2023-06-01');
  assert(headers['anthropic-dangerous-direct-browser-access'] === 'true', 'Sets browser direct access header');

  // 2. Message formatting: roles must strictly be user / assistant
  const messages = [
    { id: '1', role: 'user', content: 'What is entropy?', timestamp: Date.now() },
    { id: '2', role: 'assistant', content: 'Entropy is...', timestamp: Date.now() }
  ];
  const formatted = (adapter as any).formatMessages(messages);
  assert(formatted.length === 2, 'Formatted 2 messages');
  assert(formatted[0].role === 'user' && formatted[0].content === 'What is entropy?', 'User role and content match');
  assert(formatted[1].role === 'assistant' && formatted[1].content === 'Entropy is...', 'Assistant role and content match');

  // 3. Fallback models
  const fallbackModels = await adapter.getModels('sk-ant-dummy-key');
  assert(fallbackModels.length >= 3, 'Anthropic returns fallback Claude models on restricted /models endpoint');
  assert(fallbackModels.some((m: any) => m.id === 'claude-3-5-sonnet-20241022'), 'Contains claude-3-5-sonnet-20241022');
  assert(fallbackModels.some((m: any) => m.id === 'claude-3-5-haiku-20241022'), 'Contains claude-3-5-haiku-20241022');

  // Native tool wire protocol: deterministic transport, no live calls.
  const requests:any[]=[];
  const events:any[]=[
    {type:'message_start',message:{usage:{input_tokens:12}}},
    {type:'content_block_start',index:0,content_block:{type:'tool_use',id:'toolu_a',name:'arh_probe_echo',input:{}}},
    {type:'content_block_delta',index:0,delta:{type:'input_json_delta',partial_json:'{"val'}},
    {type:'content_block_delta',index:0,delta:{type:'input_json_delta',partial_json:'ue":42}'}},
    {type:'content_block_stop',index:0},
    {type:'content_block_start',index:1,content_block:{type:'tool_use',id:'toolu_b',name:'arh_probe_echo',input:{value:43}}},
    {type:'content_block_stop',index:1},
    {type:'message_delta',delta:{stop_reason:'tool_use'},usage:{output_tokens:20}},
    {type:'message_stop'}
  ];
  const transport={async *stream(req:any){requests.push(req);for(const e of events)yield 'data: '+JSON.stringify(e)+'\n\n';}};
  const native=new AnthropicAdapter(anthropicDef,transport as any);
  const tools=[{type:'function',function:{name:'arh_probe_echo',description:'Fixture',parameters:{type:'object',properties:{value:{type:'integer'}},required:['value']}}}];
  const params={apiKey:'DUMMY_NATIVE_ONLY',model:'fixture-claude',messages:[{id:'u',role:'user',content:'Echo',timestamp:0}],tools};
  const collect=async()=>{const output:any[]=[];for await(const e of native.streamChat(params as any))output.push(e);return output;};
  let output=await collect();
  const calls=output.find(e=>e.type==='tool_calls')?.toolCalls;
  assert(requests[0].body.tools[0].input_schema.properties.value.type==='integer','Native Anthropic tool schema translated');
  assert(calls?.length===2&&calls[0].id==='toolu_a'&&JSON.parse(calls[0].function.arguments).value===42&&JSON.parse(calls[1].function.arguments).value===43,'Native fragmented and complete tool arguments reconstructed');
  assert(output.at(-1)?.type==='complete','Native tool stream completes');
  const replay=(native as any).formatMessages([...params.messages,{id:'a',role:'assistant',content:'',tool_calls:calls,timestamp:1},{id:'r1',role:'tool',tool_call_id:'toolu_a',content:'Status: Success',timestamp:2},{id:'r2',role:'tool',tool_call_id:'toolu_b',content:'Status: Failed',timestamp:3}]);
  assert(replay.length===3&&replay[1].content[0].type==='tool_use'&&replay[2].role==='user'&&replay[2].content.length===2&&replay[2].content[1].is_error===true,'Native tool history groups parallel results and preserves IDs');
  const stop=events.pop();
  output=await collect();
  assert(output.some(e=>e.type==='error')&&!output.some(e=>e.type==='tool_calls'),'Truncated native tool stream cannot execute');
  events.push(stop);
  events.splice(1,0,{type:'content_block_start',index:9,content_block:{type:'thinking',thinking:'fixture',signature:'fixture'}});
  output=await collect();
  assert(output.some(e=>e.type==='error')&&!output.some(e=>e.type==='tool_calls'),'Unsupported signed thinking tool turn fails closed');

}
