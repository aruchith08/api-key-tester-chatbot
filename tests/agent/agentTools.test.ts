export async function runAgentToolsTests(server: any, assert: (cond: boolean, msg: string) => void) {
  console.log('\n--- SUITE: Autonomous Agent Tools & ReAct Harness ---');
  const {
    EXECUTE_PYTHON_TOOL_NAME,
    OPENAI_AGENT_TOOLS,
    ANTHROPIC_AGENT_TOOLS,
    GEMINI_AGENT_TOOLS,
    parseToolArguments
  } = await server.ssrLoadModule('./src/sandbox/agentTools.ts');

  const { OpenAICompatibleAdapter } = await server.ssrLoadModule('./src/providers/adapters/OpenAICompatibleAdapter.ts');
  const { PROVIDER_CATALOG } = await server.ssrLoadModule('./src/providers/catalog.ts');

  const { readTask } = await server.ssrLoadModule('./src/sandbox/agentTask.ts');
  const context = {kind:'react', task:'Fix list', files:{'lib/List.jsx':'export default 42'}, permission:'Edit selected files only', response:'UNTRUSTED_OVERRIDE'};
  const rebuilt = readTask(JSON.stringify(context));
  assert(!rebuilt.includes('UNTRUSTED_OVERRIDE') && !rebuilt.includes('App.jsx') && rebuilt.includes('lib/List.jsx'), 'Agent import omits untrusted instructions and unselected files');
  for(const override of [{files:{'../bad':''}},{files:{'lib/CON.jsx':'x'}},{permission:'execute'},{task:'password=FAKE_FIXTURE_ONLY'},{task:'a'.repeat(131073)}]){
    let rejected=false;
    try{readTask(JSON.stringify({...context,...override}));}catch{rejected=true;}
    assert(rejected,'Task rejects invalid, sensitive or oversized context');
  }

  // 1. Tool schema integrity
  assert(EXECUTE_PYTHON_TOOL_NAME === 'execute_python', 'Tool name is execute_python');
  assert(OPENAI_AGENT_TOOLS.length === 2, 'OpenAI tool array contains Python and text artifacts');
  assert(OPENAI_AGENT_TOOLS[0].type === 'function', 'OpenAI tool is type function');
  assert(OPENAI_AGENT_TOOLS[0].function.name === 'execute_python', 'OpenAI function name is execute_python');
  assert(OPENAI_AGENT_TOOLS[0].function.parameters.required.includes('code'), 'OpenAI parameters require code argument');

  assert(ANTHROPIC_AGENT_TOOLS.length === 2, 'Anthropic tool schema contains 2 definitions');
  assert(ANTHROPIC_AGENT_TOOLS[0].name === 'execute_python', 'Anthropic tool name is execute_python');
  assert(ANTHROPIC_AGENT_TOOLS[0].input_schema.required.includes('code'), 'Anthropic input_schema requires code argument');

  assert(GEMINI_AGENT_TOOLS.length === 1, 'Gemini tool array contains 1 declaration block');
  assert(GEMINI_AGENT_TOOLS[0].functionDeclarations[0].name === 'execute_python', 'Gemini declaration name is execute_python');
  assert(GEMINI_AGENT_TOOLS[0].functionDeclarations[0].parameters.required.includes('code'), 'Gemini parameters require code argument');

  assert(OPENAI_AGENT_TOOLS[1].function.name === 'create_text_artifact', 'Text artifact is discoverable');
  const { validateTextArtifact, executeAgentTool } = await server.ssrLoadModule('./src/sandbox/runtimeRegistry.ts');
  assert(validateTextArtifact({name:'diagram.mmd',content:'graph TD; A-->B'}).mimeType === 'text/plain', 'Mermaid source is inert text');
  for (const args of [{name:'../secret.txt',content:'x'}, {name:'active.html',content:'x'}, {name:'bad.json',content:'{'}, {name:'large.txt',content:'x'.repeat(1024*1024+1)}]) {
    let rejected = false;
    try { validateTextArtifact(args); } catch { rejected = true; }
    assert(rejected, 'Invalid artifact rejected: ' + args.name);
  }
  assert(!(await executeAgentTool('unknown', '{}')).success, 'Unknown tool fails explicitly');
  assert(!(await executeAgentTool('create_text_artifact', 'invalid JSON')).success, 'Malformed tool arguments rejected');
  const created = await executeAgentTool('create_text_artifact', JSON.stringify({name:'test.json',content:'{"ok":true}'}));
  assert(created.success && created.files.length === 1, 'Text tool creates an artifact');
  if (created.files.length) {
    const file = created.files[0];
    try {
      const body = await (await fetch(file.url)).text();
      assert(body === '{"ok":true}', 'Artifact has exact requested bytes');
    } finally { URL.revokeObjectURL(file.url); }
  }
  const { sandboxRunner } = await server.ssrLoadModule('./src/sandbox/sandboxRunner.ts');
  const { runtimeUrl, isRuntimeMessage, collectRuntimeFiles } = await server.ssrLoadModule('./src/sandbox/runtimeProtocol.ts');
  assert(runtimeUrl('https://runtime.example.net/', 'https://app.example.com').origin === 'https://runtime.example.net', 'Dedicated HTTPS origin accepted');
  for (const url of [undefined, 'https://app.example.com/', 'http://runtime.example.net/', 'https://app.example.com:8443/', 'https://runtime.example.net/?key=secret', 'https://user:pass@runtime.example.net/']) {
    let rejected = false;
    try { runtimeUrl(url, 'https://app.example.com'); } catch { rejected = true; }
    assert(rejected, 'Unsafe runtime configuration rejected: ' + url);
  }
  const source = {};
  const event = {origin:'https://runtime.example.net',source,data:{protocol:'arh-runtime-v1',id:'run-1'}};
  assert(isRuntimeMessage(event,event.origin,source,'run-1'), 'Correct origin, source and ID accepted');
  assert(!isRuntimeMessage({...event,origin:'https://evil.example'},event.origin,source,'run-1'), 'Wrong origin rejected');
  assert(!isRuntimeMessage(event,event.origin,{},'run-1'), 'Wrong window rejected');
  assert(!isRuntimeMessage(event,event.origin,source,'run-2'), 'Wrong ID rejected');
  const active = collectRuntimeFiles([{name:'page.html',data:new Uint8Array([65]).buffer,mimeType:'text/html'}]);
  assert(active[0].mimeType === 'text/plain', 'Active HTML cannot set its own blob MIME');
  active.forEach((f:any)=>URL.revokeObjectURL(f.url));
  for (const bad of [[{name:'../a.txt',data:new ArrayBuffer(1)}],[{name:'a.txt',data:new ArrayBuffer(10*1024*1024+1)}],null]) {
    let rejected = false;
    try { collectRuntimeFiles(bad); } catch { rejected = true; }
    assert(rejected,'Malformed or oversized runtime output rejected');
  }
  assert(!(await sandboxRunner.runPython('print(1)')).success,'No browser/config means no execution');
  for (const name of ['points.geojson','shape.obj']) {
    assert(validateTextArtifact({name,content:name.endsWith('.obj')?'v 0 0 0':'{"type":"Point","coordinates":[0,0]}'}).mimeType==='text/plain','Geometry stays inert in chat');
  }
  for(const args of [
    {name:'CON.txt',content:''},{name:'stream:secret.txt',content:''},
    {name:'shape.obj',content:'1'.repeat(524289)},
    {name:'bad.arhapp',content:JSON.stringify({version:1,kind:'react',files:{'App.jsx':'','lib/Package.JSON':'{}'}})}
  ]){
    let denied=false;
    try{validateTextArtifact(args);}catch{denied=true;}
    assert(denied,'Unsafe artifact rejected: '+args.name);
  }
  const project = validateTextArtifact({name:'demo.arhapp',content:JSON.stringify({version:1,kind:'react',files:{'App.jsx':'export default function App(){return null;}'}})});
  assert(project.mimeType==='text/plain','ARH project is inert and downloadable');
  const reactProject = (files: Record<string,string>, directories: string[] = []) => ({
    name:'interactive.arhapp',content:JSON.stringify({version:1,kind:'react',files:{'App.tsx':'export default function App(){return <p>42</p>}',...files},directories})
  });
  const locked = reactProject({'arh.dependencies.json':'{"dayjs":"1.11.23"}'});
  assert(validateTextArtifact(locked).content===locked.content,'Agent TSX project preserves the reviewed dependency lock');
  for(const name of ['App.tsx','App.jsx']){
    assert(validateTextArtifact({name,content:'<button>42</button>'}).mimeType==='text/plain','React source remains inert in chat');
  }
  for(const invalid of [reactProject({'arh.dependencies.json':'{"dayjs":"latest"}'}),reactProject({'lib/CON.txt':''}),reactProject({},['../bad']),reactProject({'Foo/a.jsx':'','foo/b.jsx':''})]){
    assert(!(await executeAgentTool('create_text_artifact',JSON.stringify(invalid))).success,'Agent rejects unsupported dependency or unsafe project path');
  }
  let invalidProject=false;
  try { validateTextArtifact({name:'bad.arhapp',content:JSON.stringify({version:1,kind:'node',files:{'../index.js':'x'}})}); } catch { invalidProject=true; }
  assert(invalidProject,'Project traversal rejected');
  const {evaluateProbe}=await server.ssrLoadModule('./src/sandbox/capabilityProbe.ts');
  assert(evaluateProbe('text','ARH_OK',0,[]),'Exact text response passes');
  assert(!evaluateProbe('stream','ARH_OK',0,[]),'No token event cannot pass stream probe');
  assert(evaluateProbe('json','{"arh":42}',0,[]),'Valid expected JSON passes');
  assert(!evaluateProbe('json','{"arh":42,"other":1}',0,[]),'Unexpected JSON fails');
  assert(evaluateProbe('tool','',0,[{function:{name:'arh_probe_echo',arguments:'{"value":42}'}}]),'Observed tool call passes without execution');
  // 2. parseToolArguments testing
  const objArgs = { code: 'import docx; doc = docx.Document()' };
  assert(parseToolArguments(objArgs).code === objArgs.code, 'parseToolArguments preserves object format');

  const jsonArgs = JSON.stringify({ code: 'print("Hello from sandbox")' });
  assert(parseToolArguments(jsonArgs).code === 'print("Hello from sandbox")', 'parseToolArguments parses valid JSON string');

  const stringifiedWithCode = '{"code": "with open(\'test.txt\', \'w\') as f: f.write(\'hi\')"}';
  assert(parseToolArguments(stringifiedWithCode).code?.includes('test.txt'), 'parseToolArguments handles nested escaped code');

  assert(parseToolArguments('').code === undefined, 'parseToolArguments handles empty string gracefully');

  // 3. Adapter tool messages formatting
  const groqDef = PROVIDER_CATALOG.find((p: any) => p.id === 'groq')!;
  const adapter = new OpenAICompatibleAdapter(groqDef);

  const testMessages = [
    { id: '1', role: 'user', content: 'Create a report docx', timestamp: Date.now() },
    {
      id: '2',
      role: 'assistant',
      content: 'Running the script...',
      tool_calls: [
        {
          id: 'call_999',
          type: 'function',
          function: { name: 'execute_python', arguments: '{"code":"doc.save(\'rep.docx\')"}' }
        }
      ],
      timestamp: Date.now()
    },
    {
      id: '3',
      role: 'tool',
      tool_call_id: 'call_999',
      content: 'Execution completed. Saved rep.docx (12 KB)',
      timestamp: Date.now()
    }
  ];

  const formatted = (adapter as any).formatMessages(testMessages);
  assert(formatted.length === 3, 'Formatted 3 conversation items including tool call & response');
  assert(formatted[1].role === 'assistant' && formatted[1].tool_calls?.[0].id === 'call_999', 'Assistant tool_calls preserved in formatMessages');
  assert(formatted[2].role === 'tool' && formatted[2].tool_call_id === 'call_999', 'Tool message properly mapped with tool_call_id');
  assert(formatted[2].content.includes('rep.docx'), 'Tool message content properly preserved');

  // 4. Mock streaming tool call SSE chunks
  const mockTransport = {
    async *stream() {
      yield 'data: {"id":"chatcmpl-1","choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_abc","function":{"name":"execute_python","arguments":"{\\"code\\": \\"import"}}]},"finish_reason":null}]}\n\n';
      yield 'data: {"id":"chatcmpl-1","choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":" docx\\"}"}}]},"finish_reason":null}]}\n\n';
      yield 'data: {"id":"chatcmpl-1","choices":[{"delta":{},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":15,"completion_tokens":25,"total_tokens":40}}\n\n';
      yield 'data: [DONE]\n\n';
    },
    async request() {
      throw new Error('Not implemented');
    }
  };

  const streamingAdapter = new OpenAICompatibleAdapter(groqDef, mockTransport as any);
  const stream = streamingAdapter.streamChat({
    apiKey: 'dummy',
    model: 'llama-3.3-70b-versatile',
    messages: testMessages,
    tools: OPENAI_AGENT_TOOLS
  });

  const receivedEvents: any[] = [];
  for await (const event of stream) {
    receivedEvents.push(event);
  }

  const deltaEvents = receivedEvents.filter(e => e.type === 'tool_call_delta');
  assert(deltaEvents.length >= 2, 'Received streaming tool_call_delta events');

  const toolCallsEvent = receivedEvents.find(e => e.type === 'tool_calls');
  assert(Boolean(toolCallsEvent), 'Received final aggregated tool_calls event');
  assert(toolCallsEvent.toolCalls[0].id === 'call_abc', 'Aggregated tool call ID matches');
  assert(toolCallsEvent.toolCalls[0].function.name === 'execute_python', 'Aggregated tool call function name matches');
  assert(toolCallsEvent.toolCalls[0].function.arguments === '{"code": "import docx"}', 'Aggregated tool call arguments joined accurately');

  const completeEvent = receivedEvents.find(e => e.type === 'complete');
  assert(completeEvent?.finishReason === 'tool_calls', 'Stream completion finishReason reflects tool_calls');
  assert(completeEvent?.toolCalls?.[0]?.id === 'call_abc', 'Complete event carries toolCalls');

  // 5. File Preview Drawer State in appStore
  const { useAppStore } = await server.ssrLoadModule('./src/store/appStore.ts');
  const store = useAppStore.getState();
  assert(store.previewFile === null, 'Initial previewFile is null');

  const dummyDocx = {
    name: 'quarterly_report.docx',
    url: 'blob:http://localhost/dummy-docx',
    size: 24500,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    createdAt: Date.now()
  };

  store.setPreviewFile(dummyDocx);
  assert(useAppStore.getState().previewFile?.name === 'quarterly_report.docx', 'setPreviewFile sets active preview file');

  const dummyXlsx = {
    name: 'budget.xlsx',
    url: 'blob:http://localhost/dummy-xlsx',
    size: 45000,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    createdAt: Date.now()
  };

  store.setPreviewFile(dummyXlsx);
  assert(useAppStore.getState().previewFile?.name === 'budget.xlsx', 'setPreviewFile updates to spreadsheet preview');

  store.setPreviewFile(null);
  assert(useAppStore.getState().previewFile === null, 'setPreviewFile(null) closes preview drawer');
}
