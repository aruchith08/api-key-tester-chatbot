import type { AIProviderAdapter } from './BaseAdapter';
import type { ProviderDefinition, ConnectionResult, AIModel, StreamEvent, ChatParams } from '../types';
import type { AITransport } from '../transport';
import { DirectTransport } from '../transport';
import { normalizeError } from '../error-normalizer';
import type { ChatMessage, ToolCall } from '../../types/chat';
import { sanitizeUrl } from '../../utils/maskApiKey';
import { classifyUniversalModel } from '../modelClassifier';
import { getCachedModels, setCachedModels } from '../modelCache';
import { SSEParser, type SSEParsedEvent } from '../../utils/sseParser';

export class GeminiAdapter implements AIProviderAdapter {
  public provider: ProviderDefinition;
  public transport: AITransport;

  constructor(provider: ProviderDefinition, transport: AITransport = new DirectTransport()) {
    this.provider = provider;
    this.transport = transport;
  }

  public async validateConnection(apiKey: string): Promise<ConnectionResult> {
    const startTime = Date.now();
    try {
      const url = `${this.provider.baseUrl}/models?key=${apiKey}`;
      const res = await this.transport.request({
        url,
        method: 'GET'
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
      if (err.status === 404 && this.provider.fallbackModels && this.provider.fallbackModels.length > 0) {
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

    try {
      const url = `${this.provider.baseUrl}/models?key=${apiKey}`;
      const res = await this.transport.request({
        url,
        method: 'GET'
      });
      const models = this.normalizeModels(res.data);
      const resolved = models.length > 0 ? models : (this.provider.fallbackModels || []);

      setCachedModels(this.provider.id, resolved, apiKey);
      return resolved;
    } catch (err: any) {
      if (this.provider.fallbackModels && this.provider.fallbackModels.length > 0) {
        return this.provider.fallbackModels;
      }
      throw err;
    }
  }

  protected normalizeModels(data: any): AIModel[] {
    const rawList: any[] = data.models || [];
    const models: AIModel[] = [];

    for (const m of rawList) {
      const id = (m.name || '').replace(/^models\//, '');
      const methods: string[] = m.supportedGenerationMethods || [];

      if (methods.includes('generateContent') && !id.includes('embedding') && !id.includes('aqa')) {
        const classified = classifyUniversalModel(
          {
            ...m,
            id,
            displayName: m.displayName || id,
            description: m.description,
            contextWindow: m.inputTokenLimit,
            maxOutputTokens: m.outputTokenLimit,
            freeEndpoint: true
          },
          this.provider.id,
          this.provider.name,
          this.provider.capabilities,
          this.provider.defaultModelId || 'gemini-2.0-flash'
        );
        classified.publisher = 'Google';
        classified.supportsVision = true;
        classified.supportsAudio = true;
        if (/thinking/i.test(id)) {
          classified.supportsReasoning = true;
          classified.category = 'reasoning';
        }
        models.push(classified);
      }
    }

    if (models.length > 0 && !models.some(m => m.isDefault)) {
      const preferred = models.find(m => m.id === 'gemini-2.0-flash' || m.id === 'gemini-1.5-flash') || models[0];
      preferred.isDefault = true;
    }

    return models;
  }

  protected formatContents(messages: ChatMessage[], model?:string): any[] {
    const contents: any[] = [];
    const pending=new Map<string,{name:string;nativeId?:string}>();
    for (const msg of messages) {
      if (msg.role==='system') continue;
      if (msg.role==='assistant' && !msg.content && !msg.tool_calls?.length) continue;
      if (msg.role==='tool') {
        const call=pending.get(msg.tool_call_id||'');
        if(!call)throw Error('Missing matching Gemini tool call');
        pending.delete(msg.tool_call_id!);
        const part={functionResponse:{name:call.name,...(call.nativeId?{id:call.nativeId}:{}),response:{result:msg.content}}};
        const last=contents.at(-1);
        if(last?.role==='user'&&last.parts.every((p:any)=>p.functionResponse))last.parts.push(part);
        else contents.push({role:'user',parts:[part]});
        continue;
      }
      if(pending.size)throw Error('Missing Gemini tool results before next message');
      if(msg.role==='assistant'&&msg.tool_calls?.length){
        const native=msg.tool_calls[0].geminiReplay;
        if(!native||native.providerId!==this.provider.id||native.model!==model)throw Error('Native Gemini tool history is unavailable for this provider/model; start a new chat');
        const nativeCalls=native.parts.filter(p=>p.functionCall);
        if(nativeCalls.length!==msg.tool_calls.length)throw Error('Gemini tool history mismatch');
        for(let i=0;i<msg.tool_calls.length;i++){
          const tc=msg.tool_calls[i],fc=nativeCalls[i].functionCall!;
          if(fc.name!==tc.function.name||JSON.stringify(fc.args)!==tc.function.arguments||pending.has(tc.id))throw Error('Gemini tool history mismatch');
          pending.set(tc.id,{name:fc.name,nativeId:fc.id});
        }
        contents.push({role:'model',parts:structuredClone(native.parts)});
        continue;
      }

      const role = msg.role === 'assistant' ? 'model' : 'user';
      const parts: any[] = [];

      if (msg.attachments && msg.attachments.length > 0) {
        for (const att of msg.attachments) {
          if (att.type === 'image' && att.url.startsWith('data:')) {
            const matches = att.url.match(/^data:([^;]+);base64,(.+)$/);
            if (matches) {
              parts.push({
                inlineData: {
                  mimeType: matches[1],
                  data: matches[2]
                }
              });
            }
          }
        }
      }

      if (msg.content) {
        parts.push({ text: msg.content });
      }

      if (parts.length > 0) {
        contents.push({ role, parts });
      }
    }

    if(pending.size)throw Error('Incomplete Gemini tool history');
    return contents;
  }

  public async chat(params: ChatParams): Promise<string> {
    const model = params.model || this.provider.defaultModelId || 'gemini-1.5-flash';
    const url = `${this.provider.baseUrl}/models/${model}:generateContent?key=${params.apiKey}`;

    const payload: any = {
      contents: this.formatContents(params.messages,model)
    };

    const system=[params.systemPrompt,...params.messages.filter(m=>m.role==='system').map(m=>m.content)].filter(Boolean).join('\n\n');
    if(system)payload.systemInstruction={parts:[{text:system}]};
    if(params.maxTokens!==undefined||params.temperature!==undefined)payload.generationConfig={...(params.maxTokens!==undefined?{maxOutputTokens:params.maxTokens}:{}),...(params.temperature!==undefined?{temperature:params.temperature}:{})};

    const startTime = Date.now();
    if (params.onRequestInspector) {
      params.onRequestInspector({
        method: 'POST',
        url: url.replace(params.apiKey, '••••••••'),
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        timestamp: startTime
      });
    }

    const res = await this.transport.request({
      url,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      signal: params.signal
    });

    if (params.onResponseInspector) {
      params.onResponseInspector({
        status: res.status,
        statusText: res.ok ? 'OK' : 'Error',
        headers: res.headers,
        body: res.data,
        timestamp: Date.now()
      });
    }

    const candidate = res.data?.candidates?.[0];
    const text = candidate?.content?.parts?.map((p: any) => p.text).join('') || '';
    return text;
  }

  public async *streamChat(params: ChatParams): AsyncIterable<StreamEvent> {
    const model = params.model || this.provider.defaultModelId || 'gemini-1.5-flash';
    const url = `${this.provider.baseUrl}/models/${model}:streamGenerateContent?alt=sse&key=${params.apiKey}`;

    const payload: any = {
      contents: this.formatContents(params.messages,model)
    };

    const system=[params.systemPrompt,...params.messages.filter(m=>m.role==='system').map(m=>m.content)].filter(Boolean).join('\n\n');
    if(system)payload.systemInstruction={parts:[{text:system}]};
    if(params.maxTokens!==undefined||params.temperature!==undefined)payload.generationConfig={...(params.maxTokens!==undefined?{maxOutputTokens:params.maxTokens}:{}),...(params.temperature!==undefined?{temperature:params.temperature}:{})};

    if(params.tools?.length)payload.tools=[{functionDeclarations:params.tools.map(t=>({name:t.function.name,description:t.function.description,parameters:t.function.parameters}))}];
    const requestStartTime = Date.now();
    let firstTokenTime: number | null = null;
    let fullText = '';
    let usageMetadata: any = null;
    let finishReason: string | undefined;
    const nativeParts:NonNullable<ToolCall['geminiReplay']>['parts']=[];
    const calls:ToolCall[]=[];
    const ids=new Set<string>();
    let nativeBytes=0;
    let unsupportedPart=false;

    if (params.onRequestInspector) {
      params.onRequestInspector({
        method: 'POST',
        url: sanitizeUrl(url),
        headers: { 'Content-Type': 'application/json' },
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
      if(data.error)throw Error(data.error.message||'Gemini stream error');

      if (data.usageMetadata) {
        usageMetadata = data.usageMetadata;
        eventsToYield.push({
          type: 'usage',
          inputTokens: usageMetadata.promptTokenCount,
          outputTokens: usageMetadata.candidatesTokenCount,
          totalTokens: usageMetadata.totalTokenCount
        });
      }

      const candidate = data.candidates?.[0];
      if (candidate?.finishReason) {
        finishReason = candidate.finishReason;
      }

      const parts = candidate?.content?.parts || [];
      for (const p of parts) {
        if(params.tools?.length){
          nativeBytes+=JSON.stringify(p).length;
          if(nativeBytes>4000000||nativeParts.length>=4096)throw Error('Gemini tool history exceeds limit');
          if(Object.keys(p).some(k=>!['text','thought','thoughtSignature','functionCall'].includes(k)))unsupportedPart=true;
          nativeParts.push(structuredClone(p));
        }
        if(p.functionCall){
          const f=p.functionCall;
          if(!params.tools?.length||calls.length>=16||typeof f.name!=='string'||!f.name||!f.args||typeof f.args!=='object'||Array.isArray(f.args)||f.partialArgs||f.willContinue||Object.keys(f).some(k=>!['name','args','id'].includes(k)))throw Error('Unsupported or incomplete Gemini function call');
          const args=JSON.stringify(f.args);
          if(args.length>1100000)throw Error('Gemini function arguments exceed limit');
          const id=typeof f.id==='string'&&f.id?f.id:'arh-gemini-'+crypto.randomUUID();
          if(ids.has(id))throw Error('Duplicate Gemini function call ID');
          ids.add(id);
          calls.push({id,type:'function',function:{name:f.name,arguments:args}});
        }
        if (p.thought && p.text) {
          eventsToYield.push({
            type: 'thinking',
            content: p.text
          });
        } else if (p.text) {
          if (firstTokenTime === null) {
            firstTokenTime = Date.now();
          }
          fullText += p.text;
          eventsToYield.push({
            type: 'token',
            content: p.text
          });
        }
      }

      return eventsToYield;
    };

    try {
      const streamChunks = this.transport.stream({
        url,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: params.signal
      });

      for await (const chunk of streamChunks) {
        const events = sseParser.feed(chunk);
        for (const ev of events) {
          const yielded = processEvent(ev);
          for (const out of yielded) {
            yield out;
          }
        }
      }

      // Flush trailing events
      const trailingEvents = sseParser.flush();
      for (const ev of trailingEvents) {
        const yielded = processEvent(ev);
        for (const out of yielded) {
          yield out;
        }
      }
      if(calls.length){
        if(params.signal?.aborted)return;
        if(finishReason!=='STOP'||unsupportedPart)throw Error('Incomplete or unsupported Gemini tool response; no tool executed');
        calls[0].geminiReplay={providerId:this.provider.id,model,parts:nativeParts};
      }
    } catch (err: any) {
      const norm = err.normalized || normalizeError(err, err.status, this.provider.name, model);
      yield { type: 'error', error: norm };
      return;
    }

    const totalDurationMs = Date.now() - requestStartTime;
    const ttftMs = firstTokenTime !== null ? firstTokenTime - requestStartTime : undefined;

    const metrics = {
      requestStartTime,
      timeToFirstTokenMs: ttftMs,
      totalResponseTimeMs: totalDurationMs,
      promptTokens: usageMetadata?.promptTokenCount,
      completionTokens: usageMetadata?.candidatesTokenCount,
      totalTokens: usageMetadata?.totalTokenCount
    };

    if (params.onMetrics) {
      params.onMetrics(metrics);
    }

    if (params.onResponseInspector) {
      params.onResponseInspector({
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'text/event-stream' },
        body: { fullResponseText: fullText, usageMetadata },
        timestamp: Date.now()
      });
    }

    if(calls.length)yield {type:'tool_calls',toolCalls:calls};
    yield {
      type: 'complete',
      finishReason: finishReason || 'STOP',
      metrics,
      ...(calls.length?{toolCalls:calls}:{})
    };
  }
}
