import type { AIProviderAdapter } from './BaseAdapter';
import type { ProviderDefinition, ConnectionResult, AIModel, StreamEvent, ChatParams } from '../types';
import type { AITransport } from '../transport';
import { DirectTransport } from '../transport';
import { normalizeError } from '../error-normalizer';
import type { ChatMessage, ToolCall } from '../../types/chat';
import { sanitizeHeaders } from '../../utils/maskApiKey';
import { classifyUniversalModel } from '../modelClassifier';
import { getCachedModels, setCachedModels } from '../modelCache';
import { SSEParser, type SSEParsedEvent } from '../../utils/sseParser';

export class AnthropicAdapter implements AIProviderAdapter {
  public provider: ProviderDefinition;
  public transport: AITransport;

  constructor(provider: ProviderDefinition, transport: AITransport = new DirectTransport()) {
    this.provider = provider;
    this.transport = transport;
  }

  protected getHeaders(apiKey: string): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    };
  }

  public async validateConnection(apiKey: string): Promise<ConnectionResult> {
    const startTime = Date.now();
    try {
      const modelsUrl = `${this.provider.baseUrl}/models`;
      const res = await this.transport.request({
        url: modelsUrl,
        method: 'GET',
        headers: this.getHeaders(apiKey)
      });

      const models = this.normalizeModels(res.data);
      const resolvedModels = models.length > 0 ? models : (this.provider.fallbackModels || []);

      // Cache models in multi-provider cache
      setCachedModels(this.provider.id, resolvedModels, apiKey);

      return {
        success: true,
        provider: this.provider.name,
        providerId: this.provider.id,
        status: res.status,
        models: resolvedModels,
        latencyMs: res.latencyMs
      };
    } catch (err: any) {
      const latencyMs = Date.now() - startTime;
      if ((err.status === 404 || err.status === 403) && this.provider.fallbackModels && this.provider.fallbackModels.length > 0) {
        return {
          success: true,
          provider: this.provider.name,
          providerId: this.provider.id,
          status: 200,
          models: this.provider.fallbackModels,
          latencyMs
        };
      }

      const norm = err.normalized || normalizeError(err, err.status, this.provider.name);
      return {
        success: false,
        provider: this.provider.name,
        providerId: this.provider.id,
        status: err.status,
        models: this.provider.fallbackModels || [],
        error: norm,
        latencyMs
      };
    }
  }

  public async getModels(apiKey: string, bypassCache: boolean = false): Promise<AIModel[]> {
    if (!bypassCache) {
      const cached = getCachedModels(this.provider.id, apiKey);
      if (cached && cached.length > 0) {
        return cached;
      }
    }

    if (!this.provider.modelsEndpoint) {
      return this.provider.fallbackModels || [];
    }

    try {
      const modelsUrl = `${this.provider.baseUrl}${this.provider.modelsEndpoint}`;
      const res = await this.transport.request({
        url: modelsUrl,
        method: 'GET',
        headers: this.getHeaders(apiKey)
      });
      const models = this.normalizeModels(res.data);
      const resolved = models.length > 0 ? models : (this.provider.fallbackModels || []);

      setCachedModels(this.provider.id, resolved, apiKey);
      return resolved;
    } catch (err: any) {
      if (this.provider.fallbackModels && this.provider.fallbackModels.length > 0) {
        return this.provider.fallbackModels;
      }
      return [
        {
          id: 'claude-3-7-sonnet-20250219',
          apiModelId: 'claude-3-7-sonnet-20250219',
          name: 'Claude 3.7 Sonnet',
          displayName: 'Claude 3.7 Sonnet',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'reasoning',
          contextWindow: 200000,
          isDefault: true,
          supportsChat: true,
          supportsVision: true,
          supportsReasoning: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        },
        {
          id: 'claude-3-5-sonnet-20241022',
          apiModelId: 'claude-3-5-sonnet-20241022',
          name: 'Claude 3.5 Sonnet',
          displayName: 'Claude 3.5 Sonnet',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'vision',
          contextWindow: 200000,
          isDefault: false,
          supportsChat: true,
          supportsVision: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        },
        {
          id: 'claude-3-5-haiku-20241022',
          apiModelId: 'claude-3-5-haiku-20241022',
          name: 'Claude 3.5 Haiku',
          displayName: 'Claude 3.5 Haiku',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'chat',
          contextWindow: 200000,
          isDefault: false,
          supportsChat: true,
          supportsVision: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        },
        {
          id: 'claude-3-opus-20240229',
          apiModelId: 'claude-3-opus-20240229',
          name: 'Claude 3 Opus',
          displayName: 'Claude 3 Opus',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'vision',
          contextWindow: 200000,
          isDefault: false,
          supportsChat: true,
          supportsVision: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        }
      ];
    }
  }

  protected normalizeModels(data: any): AIModel[] {
    const list: any[] = data.data || [];
    const models: AIModel[] = list.map((item: any) => {
      const classified = classifyUniversalModel(
        {
          ...item,
          displayName: item.display_name || item.id,
          contextWindow: 200000
        },
        this.provider.id,
        this.provider.name,
        this.provider.capabilities,
        this.provider.defaultModelId || 'claude-3-5-sonnet-20241022'
      );
      classified.publisher = 'Anthropic';
      classified.supportsVision = true;
      if (/3-7|thinking/i.test(item.id)) {
        classified.supportsReasoning = true;
        classified.category = 'reasoning';
      }
      return classified;
    });

    if (models.length === 0) {
      return [
        {
          id: 'claude-3-7-sonnet-20250219',
          apiModelId: 'claude-3-7-sonnet-20250219',
          name: 'Claude 3.7 Sonnet',
          displayName: 'Claude 3.7 Sonnet',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'reasoning',
          contextWindow: 200000,
          isDefault: true,
          supportsChat: true,
          supportsVision: true,
          supportsReasoning: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        },
        {
          id: 'claude-3-5-sonnet-20241022',
          apiModelId: 'claude-3-5-sonnet-20241022',
          name: 'Claude 3.5 Sonnet',
          displayName: 'Claude 3.5 Sonnet',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'vision',
          contextWindow: 200000,
          isDefault: false,
          supportsChat: true,
          supportsVision: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        },
        {
          id: 'claude-3-5-haiku-20241022',
          apiModelId: 'claude-3-5-haiku-20241022',
          name: 'Claude 3.5 Haiku',
          displayName: 'Claude 3.5 Haiku',
          provider: 'Anthropic',
          publisher: 'Anthropic',
          category: 'chat',
          contextWindow: 200000,
          isDefault: false,
          supportsChat: true,
          supportsVision: true,
          capabilities: { text: true, streaming: true, vision: true, tools: true, json: true }
        }
      ];
    }

    if (!models.some(m => m.isDefault)) {
      const preferred = models.find(m => m.id === 'claude-3-7-sonnet-20250219' || m.id === 'claude-3-5-sonnet-20241022') || models[0];
      preferred.isDefault = true;
    }

    return models;
  }

  protected formatMessages(messages: ChatMessage[]): any[] {
    const formatted: any[] = [];
    for (const msg of messages) {
      if (msg.role === 'system' || (msg.role === 'assistant' && !msg.content && !msg.tool_calls?.length)) continue;
      if (msg.role === 'tool') {
        if (!msg.tool_call_id) throw Error('Missing tool result ID');
        const block = {type:'tool_result',tool_use_id:msg.tool_call_id,content:msg.content,is_error:msg.content.startsWith('Status: Failed')};
        const previous = formatted.at(-1);
        if (previous?.role === 'user' && Array.isArray(previous.content) && previous.content.every((b:any)=>b.type==='tool_result')) previous.content.push(block);
        else formatted.push({role:'user',content:[block]});
        continue;
      }
      if (msg.role === 'assistant' && msg.tool_calls?.length) {
        const content:any[] = msg.content ? [{type:'text',text:msg.content}] : [];
        for (const call of msg.tool_calls) {
          const input=JSON.parse(call.function.arguments);
          if (!input || typeof input!=='object' || Array.isArray(input)) throw Error('Invalid tool input');
          content.push({type:'tool_use',id:call.id,name:call.function.name,input});
        }
        formatted.push({role:'assistant',content});
        continue;
      }

      if (msg.role === 'user' && msg.attachments && msg.attachments.length > 0) {
        const content: any[] = [];
        for (const att of msg.attachments) {
          if (att.type === 'image' && att.url.startsWith('data:')) {
            const matches = att.url.match(/^data:([^;]+);base64,(.+)$/);
            if (matches) {
              content.push({
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: matches[1],
                  data: matches[2]
                }
              });
            }
          }
        }
        if (msg.content) {
          content.push({ type: 'text', text: msg.content });
        }
        formatted.push({ role: 'user', content });
      } else {
        formatted.push({
          role: msg.role,
          content: msg.content
        });
      }
    }
    return formatted;
  }

  public async chat(params: ChatParams): Promise<string> {
    const url = `${this.provider.baseUrl}/messages`;
    const model = params.model || this.provider.defaultModelId || 'claude-3-5-sonnet-20241022';

    const payload: any = {
      model,
      max_tokens: params.maxTokens || 4096,
      messages: this.formatMessages(params.messages),
      temperature: params.temperature ?? 0.7
    };

    if (params.systemPrompt) {
      payload.system = params.systemPrompt;
    }

    const startTime = Date.now();
    if (params.onRequestInspector) {
      params.onRequestInspector({
        method: 'POST',
        url,
        headers: sanitizeHeaders(this.getHeaders(params.apiKey)),
        body: payload,
        timestamp: startTime
      });
    }

    const res = await this.transport.request<any>({
      url,
      method: 'POST',
      headers: this.getHeaders(params.apiKey),
      body: payload,
      signal: params.signal
    });

    if (params.onResponseInspector) {
      params.onResponseInspector({
        status: res.status,
        statusText: res.ok ? 'OK' : 'Error',
        headers: sanitizeHeaders(res.headers),
        body: res.data,
        timestamp: Date.now()
      });
    }

    return res.data?.content?.[0]?.text || '';
  }

  public async *streamChat(params: ChatParams): AsyncIterable<StreamEvent> {
    const url = `${this.provider.baseUrl}/messages`;
    const model = params.model || this.provider.defaultModelId || 'claude-3-5-sonnet-20241022';

    const payload: any = {
      model,
      max_tokens: params.maxTokens || 4096,
      messages: this.formatMessages(params.messages),
      temperature: params.temperature ?? 0.7,
      stream: true
    };

    if (params.systemPrompt) {
      payload.system = params.systemPrompt;
    }

    if (params.tools?.length) {
      payload.tools = params.tools.map(t=>({name:t.function.name,description:t.function.description,input_schema:t.function.parameters}));
    }
    const requestStartTime = Date.now();
    let firstTokenTime: number | null = null;
    let fullText = '';
    let inputTokens: number | undefined;
    let outputTokens: number | undefined;
    let finishReason: string | undefined;
    let messageStopped=false;
    let hasThinking=false;
    let unsupportedBlocks=false;
    const toolBlocks=new Map<number,{id:string;name:string;initial:unknown;json:string;closed:boolean}>();
    const calls:ToolCall[]=[];

    if (params.onRequestInspector) {
      params.onRequestInspector({
        method: 'POST',
        url,
        headers: sanitizeHeaders(this.getHeaders(params.apiKey)),
        body: payload,
        timestamp: requestStartTime
      });
    }

    const sseParser = new SSEParser();

    const processEvent = (event: SSEParsedEvent): StreamEvent[] => {
      const eventsToYield: StreamEvent[] = [];
      if (event.isDone) return eventsToYield;
      const data = event.parsedData;
      if (!data) return eventsToYield;

      if(data.type==='error')throw Error(data.error?.message||'Anthropic stream error');
      if(data.type==='message_stop')messageStopped=true;
      if(data.type==='content_block_start'){
        const b=data.content_block;
        if(b?.type==='thinking'||b?.type==='redacted_thinking')hasThinking=true;
        else if(b?.type==='tool_use'){
          if(!params.tools?.length||!Number.isInteger(data.index)||toolBlocks.has(data.index)||typeof b.id!=='string'||!b.id||typeof b.name!=='string'||!b.name||toolBlocks.size>=16)throw Error('Invalid native tool block');
          toolBlocks.set(data.index,{id:b.id,name:b.name,initial:b.input,json:'',closed:false});
        }else if(b?.type!=='text')unsupportedBlocks=true;
      }
      if(data.type==='content_block_delta'&&data.delta?.type==='input_json_delta'){
        const b=toolBlocks.get(data.index);
        if(!b||b.closed||typeof data.delta.partial_json!=='string')throw Error('Unexpected native tool argument delta');
        b.json+=data.delta.partial_json;
        if(b.json.length>1100000)throw Error('Native tool arguments exceed limit');
      }
      if(data.type==='content_block_stop'&&toolBlocks.has(data.index)){
        const b=toolBlocks.get(data.index)!;
        if(b.closed)throw Error('Duplicate native tool block stop');
        b.closed=true;
        const input=b.json?JSON.parse(b.json):b.initial;
        if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid native tool argument object');
      }
      if (data.type === 'message_start' && data.message?.usage) {
        inputTokens = data.message.usage.input_tokens;
      }

      if (data.type === 'message_delta') {
        if (data.usage) {
          outputTokens = data.usage.output_tokens;
          eventsToYield.push({
            type: 'usage',
            inputTokens,
            outputTokens,
            totalTokens: (inputTokens || 0) + (outputTokens || 0)
          });
        }
        if (data.delta?.stop_reason) {
          finishReason = data.delta.stop_reason;
        }
      }

      if (data.type === 'content_block_delta') {
        if (data.delta?.type === 'thinking_delta' && data.delta?.thinking) {
          eventsToYield.push({
            type: 'thinking',
            content: data.delta.thinking
          });
        } else if (data.delta?.text) {
          const textChunk = data.delta.text;
          if (firstTokenTime === null) {
            firstTokenTime = Date.now();
          }

          fullText += textChunk;
          eventsToYield.push({
            type: 'token',
            content: textChunk
          });
        }
      }

      return eventsToYield;
    };

    try {
      for await (const chunk of this.transport.stream({
        url,
        method: 'POST',
        headers: this.getHeaders(params.apiKey),
        body: payload,
        signal: params.signal
      })) {
        const events = sseParser.feed(chunk);
        for (const ev of events) {
          const yielded = processEvent(ev);
          for (const out of yielded) {
            yield out;
          }
        }
      }

      // Flush trailing events without trailing newline
      const trailingEvents = sseParser.flush();
      for (const ev of trailingEvents) {
        const yielded = processEvent(ev);
        for (const out of yielded) {
          yield out;
        }
      }
      if(toolBlocks.size||finishReason==='tool_use'){
        if(params.signal?.aborted)return;
        if(!messageStopped||finishReason!=='tool_use'||!toolBlocks.size||hasThinking||unsupportedBlocks||[...toolBlocks.values()].some(b=>!b.closed))throw Error('Incomplete or unsupported native tool response; no tool executed');
        const ids=new Set<string>();
        for(const [,b] of [...toolBlocks].sort((a,b)=>a[0]-b[0])){
          if(ids.has(b.id))throw Error('Duplicate native tool ID');
          ids.add(b.id);
          calls.push({id:b.id,type:'function',function:{name:b.name,arguments:JSON.stringify(b.json?JSON.parse(b.json):b.initial)}});
        }
      }
    } catch (err: any) {
      yield { type: 'error', error: normalizeError(err, err.status, this.provider.name, model) };
      return;
    }

    const totalDurationMs = Date.now() - requestStartTime;
    const ttftMs = firstTokenTime !== null ? firstTokenTime - requestStartTime : undefined;

    const metrics = {
      requestStartTime,
      timeToFirstTokenMs: ttftMs,
      totalResponseTimeMs: totalDurationMs,
      promptTokens: inputTokens,
      completionTokens: outputTokens,
      totalTokens: (inputTokens || 0) + (outputTokens || 0)
    };

    if (params.onMetrics) {
      params.onMetrics(metrics);
    }

    if (params.onResponseInspector) {
      params.onResponseInspector({
        status: 200,
        statusText: 'OK',
        headers: {},
        body: { fullResponseText: fullText, inputTokens, outputTokens },
        timestamp: Date.now()
      });
    }

    if(calls.length)yield {type:'tool_calls',toolCalls:calls};
    yield {
      type: 'complete',
      finishReason: finishReason || 'end_turn',
      metrics,
      ...(calls.length?{toolCalls:calls}:{})
    };
  }
}
