import { create } from 'zustand';
import type { Model, ProviderDefinition, ResolvedConnectionStrategy } from '../types/provider';
import type { NormalizedError } from '../providers/types';
import type { ChatMessage, MessageAttachment, CodeExecutionState, ToolCall, GeneratedFile, DualChatMessage, DualMessageResponse } from '../types/chat';
import type { InspectorRequestData, InspectorResponseData, PerformanceMetricsData } from '../types/capabilities';
import type { ProviderSessionVerification, VerificationStageResult } from '../types/verification';
import { createInitialVerification, calculateOverallStatus } from '../types/verification';
import type { StoredApiKey } from '../types/storage';
import { ApiKeyStorage } from '../services/apiKeyStorage';
import { ProviderRegistry } from '../providers/registry';
import { resolveConnectionStrategy } from '../providers/transport/resolver';

export type ConnectionState = 
  | 'idle' 
  | 'detecting' 
  | 'provider_detected'
  | 'awaiting_provider_selection'
  | 'resolving_transport'
  | 'connecting' 
  | 'connected' 
  | 'discovering_models' 
  | 'ready' 
  | 'error';

export type ChatState =
  | 'idle'
  | 'sending'
  | 'streaming'
  | 'stopping'
  | 'complete'
  | 'error';

interface CustomConfig {
  providerName?: string;
  baseUrl?: string;
  chatEndpoint?: string;
  authHeader?: string;
  customHeaders?: string;
  manualModelId?: string;
}

interface AppState {
  // Authentication & Provider
  apiKey: string;
  selectedProvider: ProviderDefinition | null;
  resolvedStrategy: ResolvedConnectionStrategy | null;
  sessionVerification: ProviderSessionVerification | null;
  customConfig: CustomConfig;
  connectionState: ConnectionState;
  connectionError: string | null;

  // Verification Actions
  initSessionVerification: (providerId: string, providerName: string) => void;
  updateVerificationStage: (stage: keyof ProviderSessionVerification['stages'], result: Partial<VerificationStageResult>) => void;
  resetSessionVerification: () => void;
  
  // Models
  models: Model[];
  selectedModel: Model | null;
  modelSource: 'live' | 'fallback' | null;
  
  // Chat Session (Temporary in memory)
  messages: ChatMessage[];
  chatState: ChatState;
  isGenerating: boolean;
  abortController: AbortController | null;
  isAgentMode: boolean;

  // Dual Chat Session
  dualMessages: DualChatMessage[];
  dualModelA: Model | null;
  dualModelB: Model | null;
  dualModelsA: Model[];
  dualModelsB: Model[];
  dualProviderA: ProviderDefinition | null;
  dualProviderB: ProviderDefinition | null;
  dualApiKeyA: string;
  dualApiKeyB: string;
  dualNameA: string;
  dualNameB: string;
  dualSystemPromptA: string;
  dualSystemPromptB: string;
  dualTemperatureA: number;
  dualTemperatureB: number;
  isDualGenerating: boolean;
  dualAbortController: AbortController | null;

  // Auto Chat Session & Dual Conversation Settings
  autoChatState: 'idle' | 'running' | 'paused' | 'stopped';
  autoChatTurnLimit: number;
  autoChatCurrentTurn: number;
  dualInteractionMode: 'conversation' | 'compare' | 'pipeline';
  dualStartingModel: 'A' | 'B';
  dualResponseDelayMs: number;
  dualShareContext: boolean;
  dualStopOnError: boolean;
  dualManualApproval: boolean;
  dualAwaitingApproval: boolean;
  
  // UI States
  activeChatTab: 'chat' | 'dual';
  setActiveChatTab: (tab: 'chat' | 'dual') => void;
  isApiKeyModalOpen: boolean;
  isModelSelectorOpen: boolean;
  isDeveloperModeOpen: boolean;
  isAboutModalOpen: boolean;
  isDualShortcutsOpen: boolean;
  notification: string | null;
  
  // Developer Inspector
  lastRequest: InspectorRequestData | null;
  lastResponse: InspectorResponseData | null;
  performanceMetrics: PerformanceMetricsData | null;

  // Actions
  setApiKey: (key: string) => void;
  setSelectedProvider: (provider: ProviderDefinition | null) => void;
  setResolvedStrategy: (strategy: ResolvedConnectionStrategy | null) => void;
  setCustomConfig: (config: Partial<CustomConfig>) => void;
  setConnectionState: (state: ConnectionState, error?: string | null) => void;
  setModels: (models: Model[], defaultModel?: Model | null, source?: 'live' | 'fallback') => void;
  setSelectedModel: (model: Model | null) => void;
  setChatState: (state: ChatState) => void;
  setAgentMode: (enabled: boolean) => void;
  
  // Stored Keys (Key Vault)
  storedKeys: StoredApiKey[];
  isKeyVaultOpen: boolean;
  setKeyVaultOpen: (open: boolean) => void;
  refreshStoredKeys: () => void;
  connectStoredKey: (storedKeyId: string) => Promise<{ success: boolean; error?: string }>;

  // Modal & Panel Toggles
  setApiKeyModalOpen: (open: boolean) => void;
  setModelSelectorOpen: (open: boolean) => void;
  setDeveloperModeOpen: (open: boolean) => void;
  setAboutModalOpen: (open: boolean) => void;
  setDualShortcutsOpen: (open: boolean) => void;
  previewFile: GeneratedFile | null;
  setPreviewFile: (file: GeneratedFile | null) => void;
  showNotification: (msg: string) => void;
  clearNotification: () => void;
  
  // Chat Actions
  addUserMessage: (content: string, attachments?: MessageAttachment[]) => string;
  addAssistantPlaceholder: () => string;
  updateAssistantMessage: (id: string, content: string, isStreaming?: boolean, metrics?: PerformanceMetricsData, thinking?: string, toolCalls?: ToolCall[]) => void;
  addToolMessage: (toolCallId: string, content: string) => string;
  setMessageExecution: (id: string, execution: CodeExecutionState) => void;
  setAssistantError: (id: string, error: string, errorDiagnostic?: NormalizedError) => void;
  setGenerating: (generating: boolean, controller?: AbortController | null) => void;
  stopGeneration: () => void;
  clearChat: () => void;

  // Dual Chat Actions
  setDualModelA: (model: Model | null, provider?: ProviderDefinition | null) => void;
  setDualModelB: (model: Model | null, provider?: ProviderDefinition | null) => void;
  setDualModelsA: (models: Model[]) => void;
  setDualModelsB: (models: Model[]) => void;
  setDualProviderA: (provider: ProviderDefinition | null) => void;
  setDualProviderB: (provider: ProviderDefinition | null) => void;
  setDualApiKeyA: (key: string) => void;
  setDualApiKeyB: (key: string) => void;
  setDualNameA: (name: string) => void;
  setDualNameB: (name: string) => void;
  setDualSystemPromptA: (prompt: string) => void;
  setDualSystemPromptB: (prompt: string) => void;
  setDualTemperatureA: (temp: number) => void;
  setDualTemperatureB: (temp: number) => void;
  setAutoChatState: (state: 'idle' | 'running' | 'paused' | 'stopped') => void;
  setAutoChatTurnLimit: (limit: number) => void;
  setAutoChatCurrentTurn: (turn: number) => void;
  setDualInteractionMode: (mode: 'conversation' | 'compare' | 'pipeline') => void;
  setDualStartingModel: (model: 'A' | 'B') => void;
  setDualResponseDelayMs: (delayMs: number) => void;
  setDualShareContext: (share: boolean) => void;
  setDualStopOnError: (stop: boolean) => void;
  setDualManualApproval: (manual: boolean) => void;
  setDualAwaitingApproval: (awaiting: boolean) => void;
  resetDualSettings: () => void;
  addDualUserMessage: (content: string, target: 'ai1' | 'ai2' | 'both', attachments?: MessageAttachment[]) => string;
  addDualSlotPlaceholder: (role: 'ai1' | 'ai2', senderName?: string, modelName?: string, providerName?: string) => string;
  updateDualMessage: (id: string, update: Partial<DualChatMessage>) => void;
  addDualMessagePlaceholder: (prompt: string, attachments?: MessageAttachment[]) => string;
  updateDualResponseA: (id: string, update: Partial<DualMessageResponse>) => void;
  updateDualResponseB: (id: string, update: Partial<DualMessageResponse>) => void;
  setDualGenerating: (isGenerating: boolean, controller?: AbortController | null) => void;
  stopDualGeneration: () => void;
  clearDualChat: () => void;
  
  // Developer Inspector
  setLastRequest: (req: InspectorRequestData) => void;
  setLastResponse: (res: InspectorResponseData) => void;
  setPerformanceMetrics: (metrics: PerformanceMetricsData) => void;
  
  // Reset
  resetConnection: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  apiKey: '',
  selectedProvider: null,
  resolvedStrategy: null,
  sessionVerification: null,
  customConfig: {},
  connectionState: 'idle',
  connectionError: null,
  
  models: [],
  selectedModel: null,
  modelSource: null,
  
  messages: [],
  chatState: 'idle',
  isGenerating: false,
  abortController: null,
  isAgentMode: false,

  dualMessages: [],
  dualModelA: null,
  dualModelB: null,
  dualModelsA: [],
  dualModelsB: [],
  dualProviderA: null,
  dualProviderB: null,
  dualApiKeyA: '',
  dualApiKeyB: '',
  dualNameA: 'AI 1',
  dualNameB: 'AI 2',
  dualSystemPromptA: '',
  dualSystemPromptB: '',
  dualTemperatureA: 0.7,
  dualTemperatureB: 0.7,
  isDualGenerating: false,
  dualAbortController: null,
  autoChatState: 'idle',
  autoChatTurnLimit: 10,
  autoChatCurrentTurn: 0,
  dualInteractionMode: 'conversation',
  dualStartingModel: 'A',
  dualResponseDelayMs: 1000,
  dualShareContext: true,
  dualStopOnError: true,
  dualManualApproval: false,
  dualAwaitingApproval: false,
  
  activeChatTab: (typeof window !== 'undefined' && window.location.pathname.startsWith('/dual')) ? 'dual' : 'chat',
  setActiveChatTab: (activeChatTab) => {
    if (typeof window !== 'undefined') {
      const targetPath = activeChatTab === 'dual' ? '/dual' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
    set({ activeChatTab, isDualShortcutsOpen: false });
  },
  storedKeys: ApiKeyStorage.getAll(),
  isKeyVaultOpen: false,
  isApiKeyModalOpen: false,
  isModelSelectorOpen: false,
  isDeveloperModeOpen: false,
  isAboutModalOpen: false,
  isDualShortcutsOpen: false,
  previewFile: null,
  notification: null,
  
  lastRequest: null,
  lastResponse: null,
  performanceMetrics: null,

  setApiKey: (apiKey) => set({ apiKey }),
  setSelectedProvider: (selectedProvider) => set({ selectedProvider }),
  setResolvedStrategy: (resolvedStrategy) => set({ resolvedStrategy }),
  
  initSessionVerification: (providerId, providerName) => set({
    sessionVerification: createInitialVerification(providerId, providerName)
  }),

  updateVerificationStage: (stage, update) => set((state) => {
    if (!state.sessionVerification) return state;
    const currentStage = state.sessionVerification.stages[stage];
    const updatedStage: VerificationStageResult = {
      ...currentStage,
      ...update,
      timestamp: update.timestamp ?? Date.now()
    };
    const newStages = {
      ...state.sessionVerification.stages,
      [stage]: updatedStage
    };
    return {
      sessionVerification: {
        ...state.sessionVerification,
        stages: newStages,
        overall: calculateOverallStatus(newStages),
        lastUpdatedAt: Date.now()
      }
    };
  }),

  resetSessionVerification: () => set({ sessionVerification: null }),

  setCustomConfig: (config) => set((state) => ({ customConfig: { ...state.customConfig, ...config } })),
  setConnectionState: (connectionState, connectionError = null) => set({ connectionState, connectionError }),
  setChatState: (chatState) => set({ chatState, isGenerating: chatState === 'sending' || chatState === 'streaming' }),
  
  setModels: (models, defaultModel = null, source = 'live') => {
    const isNvidia = get().selectedProvider?.id === 'nvidia' || get().selectedProvider?.id === 'nvidia-nim';
    // Selection priority: for NVIDIA preserve all models for multi-tab selector; for other providers filter non-chat utilities
    const pool = isNvidia 
      ? models 
      : (models.filter(m => !/embed|similarity|moderation|tts|whisper|dall-e|realtime/i.test(m.id)).length > 0
          ? models.filter(m => !/embed|similarity|moderation|tts|whisper|dall-e|realtime/i.test(m.id))
          : models);

    const currentSelected = get().selectedModel;
    let chosen: Model | null = defaultModel;

    // 1. Reconcile with existing selection: preserve user's selected model across model refreshes
    if (!chosen && currentSelected) {
      chosen = pool.find(m => 
        (m.id && (m.id === currentSelected.id || m.id === currentSelected.apiModelId)) ||
        (m.apiModelId && (m.apiModelId === currentSelected.id || m.apiModelId === currentSelected.apiModelId)) ||
        (m.name && currentSelected.name && m.name.toLowerCase() === currentSelected.name.toLowerCase())
      ) || null;
    }

    // 2. If no prior selection, prefer provider defaultModelId
    if (!chosen && pool.length > 0) {
      const providerDefaultId = get().selectedProvider?.defaultModelId;
      if (providerDefaultId) {
        chosen = pool.find(m => m.id === providerDefaultId || m.apiModelId === providerDefaultId) || null;
      }
    }

    // 3. Fallback: isDefault, or verified chat model (avoiding 01-ai/yi-large), or first chat model
    if (!chosen && pool.length > 0) {
      chosen = pool.find(m => m.isDefault) || 
               pool.find(m => m.supportsChat && !m.id.startsWith('01-ai/')) ||
               pool.find(m => m.supportsChat && m.capabilities?.streaming) || 
               pool.find(m => m.supportsChat) || 
               pool[0];
    }
    set({
      models: pool,
      selectedModel: chosen,
      modelSource: source,
    });
  },
  
  setSelectedModel: (selectedModel) => set({ selectedModel }),
  setAgentMode: (isAgentMode) => set({ isAgentMode }),
  
  setKeyVaultOpen: (isKeyVaultOpen) => set({ isKeyVaultOpen }),
  refreshStoredKeys: () => set({ storedKeys: ApiKeyStorage.getAll() }),

  connectStoredKey: async (storedKeyId) => {
    const item = ApiKeyStorage.getById(storedKeyId);
    if (!item) {
      return { success: false, error: 'Key not found in storage vault.' };
    }

    let provider = ProviderRegistry.getById(item.providerId);
    if (!provider && item.customConfig?.baseUrl) {
      provider = ProviderRegistry.createCustomProvider({
        baseUrl: item.customConfig.baseUrl,
        chatEndpoint: item.customConfig.chatEndpoint,
        authHeader: item.customConfig.authHeader,
        customHeaders: item.customConfig.customHeaders,
        modelId: item.customConfig.manualModelId
      });
    } else if (!provider) {
      const searchResults = ProviderRegistry.search(item.providerName);
      if (searchResults.length > 0) {
        provider = searchResults[0];
      }
    }

    if (!provider) {
      return { success: false, error: `Provider "${item.providerName}" (${item.providerId}) is not recognized.` };
    }

    get().initSessionVerification(provider.id, provider.name);
    get().updateVerificationStage('providerDetection', {
      status: 'PASSED',
      details: `Restored from saved key: ${item.name}`
    });

    const strategy = resolveConnectionStrategy(provider);
    get().setResolvedStrategy(strategy);
    get().updateVerificationStage('connectionStrategy', {
      status: 'PASSED',
      details: `${strategy.mode} via ${strategy.transport} transport`
    });

    get().setConnectionState('connecting');
    get().updateVerificationStage('authentication', { status: 'RUNNING' });
    const authStartTime = Date.now();

    try {
      const adapter = ProviderRegistry.resolveAdapter(provider);
      const result = await adapter.validateConnection(item.apiKey);

      if (!result.success) {
        get().setConnectionState('error', result.error?.message || 'Authentication rejected');
        get().updateVerificationStage('authentication', {
          status: 'FAILED',
          durationMs: Date.now() - authStartTime,
          error: result.error?.message || 'Authentication rejected'
        });
        ApiKeyStorage.update(item.id, { lastStatus: 'invalid', lastLatencyMs: result.latencyMs });
        get().refreshStoredKeys();
        return { success: false, error: result.error?.message || 'Authentication rejected by provider.' };
      }

      get().updateVerificationStage('authentication', {
        status: 'PASSED',
        durationMs: result.latencyMs || (Date.now() - authStartTime),
        details: `HTTP ${result.status || 200} OK`
      });

      get().setConnectionState('discovering_models');
      get().updateVerificationStage('modelDiscovery', { status: 'RUNNING' });
      const discoveryStartTime = Date.now();

      let models = result.models || [];
      let source: 'live' | 'fallback' = 'live';

      if (models.length === 0) {
        try {
          models = await adapter.getModels(item.apiKey);
        } catch (e) {
          // fallback to catalog
        }
      }

      if (models.length === 0 && provider.fallbackModels && provider.fallbackModels.length > 0) {
        models = provider.fallbackModels;
        source = 'fallback';
      }

      if (models.length === 0 && item.customConfig?.manualModelId) {
        models = [{
          id: item.customConfig.manualModelId,
          name: item.customConfig.manualModelId,
          provider: provider.name,
          isDefault: true,
          capabilities: { ...provider.capabilities }
        }];
        source = 'fallback';
      }

      get().updateVerificationStage('modelDiscovery', {
        status: 'PASSED',
        durationMs: Date.now() - discoveryStartTime,
        details: `${models.length} model(s) available (${source === 'live' ? 'Live Provider API' : 'Fallback Catalog'})`
      });

      const chosenModel = models.find((m) => m.isDefault) || models[0] || null;
      get().updateVerificationStage('modelSelection', {
        status: 'PASSED',
        details: chosenModel ? `Selected: ${chosenModel.id}` : 'Default model'
      });

      get().setApiKey(item.apiKey);
      get().setSelectedProvider(provider);
      if (item.customConfig) {
        get().setCustomConfig(item.customConfig);
      }
      get().setConnectionState('ready');
      get().setModels(models, null, source);

      ApiKeyStorage.update(item.id, {
        lastStatus: 'valid',
        lastLatencyMs: result.latencyMs,
        lastUsedAt: Date.now()
      });
      get().refreshStoredKeys();

      get().showNotification(`Connected to ${provider.name} (${item.name})!`);
      return { success: true };
    } catch (err: any) {
      get().setConnectionState('error', err.message || 'Connection error');
      ApiKeyStorage.update(item.id, { lastStatus: 'invalid' });
      get().refreshStoredKeys();
      return { success: false, error: err.message || 'Connection error. Please check network.' };
    }
  },

  setApiKeyModalOpen: (isApiKeyModalOpen) => set({ isApiKeyModalOpen }),
  setModelSelectorOpen: (isModelSelectorOpen) => set({ isModelSelectorOpen }),
  setDeveloperModeOpen: (isDeveloperModeOpen) => set({ isDeveloperModeOpen }),
  setAboutModalOpen: (isAboutModalOpen) => set({ isAboutModalOpen }),
  setDualShortcutsOpen: (isDualShortcutsOpen) => set({ isDualShortcutsOpen }),
  setPreviewFile: (previewFile) => set({ previewFile }),
  
  showNotification: (msg) => {
    set({ notification: msg });
    setTimeout(() => {
      if (get().notification === msg) {
        set({ notification: null });
      }
    }, 4000);
  },
  clearNotification: () => set({ notification: null }),
  
  addUserMessage: (content, attachments = []) => {
    const id = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newMessage: ChatMessage = {
      id,
      role: 'user',
      content,
      attachments,
      timestamp: Date.now()
    };
    set((state) => ({ messages: [...state.messages, newMessage] }));
    return id;
  },
  
  addAssistantPlaceholder: () => {
    const id = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const placeholder: ChatMessage = {
      id,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true
    };
    set((state) => ({ messages: [...state.messages, placeholder] }));
    return id;
  },
  
  updateAssistantMessage: (id, content, isStreaming = false, metrics, thinking, toolCalls) => {
    set((state) => ({
      messages: state.messages.map((m) => 
        m.id === id 
          ? { 
              ...m, 
              content, 
              ...(thinking !== undefined ? { thinking } : {}),
              ...(toolCalls !== undefined ? { tool_calls: toolCalls } : {}),
              isStreaming, 
              ...(metrics ? { metrics } : {}) 
            } 
          : m
      )
    }));
  },

  addToolMessage: (toolCallId, content) => {
    const id = 'msg_tool_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const toolMsg: ChatMessage = {
      id,
      role: 'tool',
      tool_call_id: toolCallId,
      content,
      timestamp: Date.now()
    };
    set((state) => ({ messages: [...state.messages, toolMsg] }));
    return id;
  },

  setMessageExecution: (id, execution) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, execution: { ...(m.execution || {}), ...execution } } : m
      )
    }));
  },
  
  setAssistantError: (id, error, errorDiagnostic) => {
    set((state) => ({
      isGenerating: false,
      messages: state.messages.map((m) => 
        m.id === id 
          ? { ...m, error, errorDiagnostic, isStreaming: false } 
          : m
      )
    }));
  },
  
  setGenerating: (isGenerating, abortController = null) => {
    set({ isGenerating, abortController });
  },
  
  stopGeneration: () => {
    const { abortController } = get();
    if (abortController) {
      abortController.abort();
    }
    set({ isGenerating: false, chatState: 'idle', abortController: null });
  },
  
  clearChat: () => {
    const { abortController } = get();
    if (abortController) abortController.abort();
    set({ messages: [], chatState: 'idle', isGenerating: false, abortController: null });
  },

  setDualModelA: (dualModelA, dualProviderA) => {
    set((state) => ({
      dualModelA,
      dualProviderA: dualProviderA !== undefined ? dualProviderA : state.dualProviderA
    }));
  },

  setDualModelB: (dualModelB, dualProviderB) => {
    set((state) => ({
      dualModelB,
      dualProviderB: dualProviderB !== undefined ? dualProviderB : state.dualProviderB
    }));
  },

  setDualModelsA: (dualModelsA) => set({ dualModelsA }),
  setDualModelsB: (dualModelsB) => set({ dualModelsB }),

  setDualProviderA: (dualProviderA) => {
    set({ dualProviderA, dualModelA: null });
  },

  setDualProviderB: (dualProviderB) => {
    set({ dualProviderB, dualModelB: null });
  },

  setDualApiKeyA: (dualApiKeyA) => set({ dualApiKeyA }),
  setDualApiKeyB: (dualApiKeyB) => set({ dualApiKeyB }),
  setDualNameA: (dualNameA) => set({ dualNameA }),
  setDualNameB: (dualNameB) => set({ dualNameB }),
  setDualSystemPromptA: (dualSystemPromptA) => set({ dualSystemPromptA }),
  setDualSystemPromptB: (dualSystemPromptB) => set({ dualSystemPromptB }),
  setDualTemperatureA: (dualTemperatureA) => set({ dualTemperatureA }),
  setDualTemperatureB: (dualTemperatureB) => set({ dualTemperatureB }),

  setAutoChatState: (autoChatState) => set({ autoChatState }),
  setAutoChatTurnLimit: (autoChatTurnLimit) => set({ autoChatTurnLimit }),
  setAutoChatCurrentTurn: (autoChatCurrentTurn) => set({ autoChatCurrentTurn }),
  setDualInteractionMode: (dualInteractionMode) => set({ dualInteractionMode }),
  setDualStartingModel: (dualStartingModel) => set({ dualStartingModel }),
  setDualResponseDelayMs: (dualResponseDelayMs) => set({ dualResponseDelayMs }),
  setDualShareContext: (dualShareContext) => set({ dualShareContext }),
  setDualStopOnError: (dualStopOnError) => set({ dualStopOnError }),
  setDualManualApproval: (dualManualApproval) => set({ dualManualApproval }),
  setDualAwaitingApproval: (dualAwaitingApproval) => set({ dualAwaitingApproval }),
  resetDualSettings: () => set({
    dualStartingModel: 'A',
    autoChatTurnLimit: 10,
    dualResponseDelayMs: 1000,
    dualSystemPromptA: '',
    dualSystemPromptB: '',
    dualShareContext: true,
    dualStopOnError: true,
    dualManualApproval: false,
    dualAwaitingApproval: false,
  }),

  addDualUserMessage: (content, target, attachments = []) => {
    const id = 'dual_user_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newMsg: DualChatMessage = {
      id,
      timestamp: Date.now(),
      role: 'user',
      content,
      target,
      attachments,
      userPrompt: content
    };
    set((state) => ({ dualMessages: [...state.dualMessages, newMsg] }));
    return id;
  },

  addDualSlotPlaceholder: (role, senderName, modelName, providerName) => {
    const id = `dual_${role}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newMsg: DualChatMessage = {
      id,
      timestamp: Date.now(),
      role,
      content: '',
      senderName,
      modelName,
      providerName,
      isStreaming: true
    };
    set((state) => ({ dualMessages: [...state.dualMessages, newMsg] }));
    return id;
  },

  updateDualMessage: (id, update) => {
    set((state) => ({
      dualMessages: state.dualMessages.map((m) =>
        m.id === id ? { ...m, ...update } : m
      )
    }));
  },

  addDualMessagePlaceholder: (prompt, attachments = []) => {
    const id = 'dual_msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const { dualModelA, dualModelB, selectedModel, dualProviderA, dualProviderB, selectedProvider } = get();
    const modelA = dualModelA || selectedModel;
    const modelB = dualModelB || selectedModel;
    const providerA = dualProviderA || selectedProvider;
    const providerB = dualProviderB || selectedProvider;

    const newDualMessage: DualChatMessage = {
      id,
      timestamp: Date.now(),
      role: 'user',
      content: prompt,
      userPrompt: prompt,
      attachments,
      responseA: {
        modelId: modelA?.id || 'model-a',
        modelName: modelA?.name || modelA?.id || 'Model A',
        providerId: providerA?.id || 'provider-a',
        providerName: providerA?.name || 'Provider A',
        content: '',
        isStreaming: true
      },
      responseB: {
        modelId: modelB?.id || 'model-b',
        modelName: modelB?.name || modelB?.id || 'Model B',
        providerId: providerB?.id || 'provider-b',
        providerName: providerB?.name || 'Provider B',
        content: '',
        isStreaming: true
      }
    };
    set((state) => ({ dualMessages: [...state.dualMessages, newDualMessage] }));
    return id;
  },

  updateDualResponseA: (id, update) => {
    set((state) => ({
      dualMessages: state.dualMessages.map((m) =>
        m.id === id && m.responseA ? { ...m, responseA: { ...m.responseA, ...update } } : m
      )
    }));
  },

  updateDualResponseB: (id, update) => {
    set((state) => ({
      dualMessages: state.dualMessages.map((m) =>
        m.id === id && m.responseB ? { ...m, responseB: { ...m.responseB, ...update } } : m
      )
    }));
  },

  setDualGenerating: (isDualGenerating, dualAbortController = null) => {
    set({ isDualGenerating, dualAbortController });
  },

  stopDualGeneration: () => {
    const { dualAbortController } = get();
    if (dualAbortController) dualAbortController.abort();
    set({ isDualGenerating: false, dualAbortController: null });
  },

  clearDualChat: () => {
    const { dualAbortController } = get();
    if (dualAbortController) dualAbortController.abort();
    set({ dualMessages: [], dualAwaitingApproval: false, isDualGenerating: false, dualAbortController: null, autoChatState: 'idle', autoChatCurrentTurn: 0 });
  },
  
  setLastRequest: (lastRequest) => set({ lastRequest }),
  setLastResponse: (lastResponse) => set({ lastResponse }),
  setPerformanceMetrics: (performanceMetrics) => set({ performanceMetrics }),
  
  resetConnection: () => {
    const { abortController } = get();
    if (abortController) abortController.abort();
    set({
      apiKey: '',
      selectedProvider: null,
      resolvedStrategy: null,
      sessionVerification: null,
      customConfig: {},
      connectionState: 'idle',
      connectionError: null,
      models: [],
      selectedModel: null,
      modelSource: null,
      messages: [],
      chatState: 'idle',
      isGenerating: false,
      abortController: null,
      lastRequest: null,
      lastResponse: null,
      performanceMetrics: null
    });
  }
}));
