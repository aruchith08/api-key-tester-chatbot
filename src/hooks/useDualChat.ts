import { useCallback, useRef } from 'react';
import { useAppStore } from '../store/appStore';
import { ProviderRegistry } from '../providers/registry';
import { ApiKeyStorage } from '../services/apiKeyStorage';
import type { MessageAttachment, ChatMessage } from '../types/chat';
import { getRuntimeModelId } from '../types/provider';

export function useDualChat() {
  const {
    apiKey,
    selectedProvider,
    dualModelA,
    dualModelB,
    dualProviderA,
    dualProviderB,
    dualApiKeyA,
    dualApiKeyB,
    dualNameA,
    dualNameB,
    dualSystemPromptA,
    dualSystemPromptB,
    dualTemperatureA,
    dualTemperatureB,
    isDualGenerating,
    autoChatState,
    autoChatTurnLimit,
    autoChatCurrentTurn,
    dualStartingModel,
    dualResponseDelayMs,
    dualShareContext,
    dualStopOnError,
    dualManualApproval,
    addDualUserMessage,
    addDualSlotPlaceholder,
    updateDualMessage,
    setDualGenerating,
    stopDualGeneration,
    setAutoChatState,
    setAutoChatCurrentTurn,
    setDualAwaitingApproval,
    clearDualChat,
    showNotification
  } = useAppStore();

  const activeAbortControllerRef = useRef<AbortController | null>(null);
  const autoLoopRef = useRef<symbol | null>(null);

  const resolveSlotContext = useCallback((slot: 'A' | 'B') => {
    const provider = slot === 'A' ? dualProviderA : dualProviderB;
    const model = slot === 'A' ? dualModelA : dualModelB;
    const displayName = slot === 'A' ? (dualNameA || 'AI 1') : (dualNameB || 'AI 2');
    const systemPrompt = slot === 'A' ? dualSystemPromptA : dualSystemPromptB;
    const temperature = slot === 'A' ? dualTemperatureA : dualTemperatureB;

    let keyToUse = slot === 'A' ? dualApiKeyA : dualApiKeyB;
    if (!keyToUse && provider?.id) {
      const storedKey = ApiKeyStorage.getAll().find(k => k.providerId === provider.id);
      if (storedKey) {
        keyToUse = storedKey.apiKey;
      } else if (selectedProvider?.id === provider.id && apiKey) {
        keyToUse = apiKey;
      }
    }

    return {
      provider,
      model,
      displayName,
      systemPrompt,
      temperature,
      apiKey: keyToUse
    };
  }, [
    dualProviderA,
    dualProviderB,
    dualModelA,
    dualModelB,
    dualNameA,
    dualNameB,
    dualSystemPromptA,
    dualSystemPromptB,
    dualTemperatureA,
    dualTemperatureB,
    dualApiKeyA,
    dualApiKeyB,
    selectedProvider,
    apiKey
  ]);

  const buildHistoryForSlot = useCallback((slot: 'A' | 'B', extraUserPrompt?: string, extraAttachments: MessageAttachment[] = []) => {
    const { systemPrompt, displayName } = resolveSlotContext(slot);
    const otherSlot = slot === 'A' ? 'B' : 'A';
    const otherContext = resolveSlotContext(otherSlot);
    const otherName = otherContext.displayName || (slot === 'A' ? 'AI 2' : 'AI 1');

    const history: ChatMessage[] = [];

    // System prompt: user's custom system prompt or natural conversational peer directive
    const effectiveSystemPrompt = systemPrompt?.trim()
      ? systemPrompt.trim()
      : `You are ${displayName}, in an active conversation with ${otherName}. Keep your responses direct, conversational, and concise, responding directly to what ${otherName} says.`;

    history.push({
      id: 'sys_' + slot,
      role: 'system',
      content: effectiveSystemPrompt,
      timestamp: 0
    });

    // Always read from live store snapshot to avoid stale closure state
    const liveState = useAppStore.getState();
    const currentDualMessages = liveState.dualMessages.filter(message => !message.isStreaming && !message.error);
    const shareContext = liveState.dualShareContext;

    const relevantMessages = shareContext
      ? currentDualMessages
      : currentDualMessages.slice(-1);

    relevantMessages.forEach((msg) => {
      if (msg.role === 'user') {
        history.push({
          id: msg.id,
          role: 'user',
          content: msg.content || msg.userPrompt || '',
          attachments: msg.attachments,
          timestamp: msg.timestamp
        });
      } else if ((slot === 'A' && msg.role === 'ai1') || (slot === 'B' && msg.role === 'ai2')) {
        // Own past responses
        if (msg.content && !msg.error) {
          history.push({
            id: msg.id,
            role: 'assistant',
            content: msg.content,
            timestamp: msg.timestamp
          });
        }
      } else if (msg.role === 'ai1' || msg.role === 'ai2') {
        // Opposing AI's turn from this AI's perspective
        if (msg.content && !msg.error) {
          const speaker = msg.senderName || (msg.role === 'ai1' ? 'AI 1' : 'AI 2');
          history.push({
            id: msg.id,
            role: 'user',
            content: `[${speaker}]: ${msg.content}`,
            timestamp: msg.timestamp
          });
        }
      }
    });

    if (extraUserPrompt && extraUserPrompt.trim()) {
      history.push({
        id: 'user_extra_' + Date.now(),
        role: 'user',
        content: extraUserPrompt.trim(),
        attachments: extraAttachments,
        timestamp: Date.now()
      });
    }

    return history;
  }, [resolveSlotContext]);

  const streamSlot = useCallback(async (
    slot: 'A' | 'B',
    signal: AbortSignal,
    overrideHistory?: ChatMessage[]
  ): Promise<boolean> => {
    const { provider, model, displayName, apiKey: slotApiKey, temperature } = resolveSlotContext(slot);
    const role = slot === 'A' ? 'ai1' : 'ai2';

    if (!provider) {
      addDualSlotPlaceholder(
        role,
        displayName,
        undefined,
        undefined
      );
      const lastId = useAppStore.getState().dualMessages[useAppStore.getState().dualMessages.length - 1]?.id;
      if (lastId) {
        updateDualMessage(lastId, {
          error: `Please select a provider for ${displayName}.`,
          isStreaming: false
        });
      }
      return false;
    }

    if (!model) {
      addDualSlotPlaceholder(
        role,
        displayName,
        undefined,
        provider.name
      );
      const lastId = useAppStore.getState().dualMessages[useAppStore.getState().dualMessages.length - 1]?.id;
      if (lastId) {
        updateDualMessage(lastId, {
          error: `Please select a model for ${displayName} (${provider.name}).`,
          isStreaming: false
        });
      }
      return false;
    }

    if (!slotApiKey && provider.id !== 'custom') {
      addDualSlotPlaceholder(
        role,
        displayName,
        model.name || model.id,
        provider.name
      );
      const lastId = useAppStore.getState().dualMessages[useAppStore.getState().dualMessages.length - 1]?.id;
      if (lastId) {
        updateDualMessage(lastId, {
          error: `No API key found for ${provider.name}. Please enter a key in the ${displayName} panel or Add API Key.`,
          isStreaming: false
        });
      }
      return false;
    }

    const placeholderId = addDualSlotPlaceholder(
      role,
      displayName,
      model.name || model.id,
      provider.name
    );

    const adapter = ProviderRegistry.resolveAdapter(provider);
    const targetModelId = getRuntimeModelId(model, provider.defaultModelId || 'default');
    const messages = overrideHistory || buildHistoryForSlot(slot);

    const startTime = Date.now();
    let ttftRecorded = false;
    let ttftMs: number | undefined;
    let accumulated = '';
    let accumulatedThinking = '';

    try {
      const stream = adapter.streamChat({
        apiKey: slotApiKey || '',
        model: targetModelId,
        messages,
        temperature,
        signal,
        onMetrics: (metrics) => {
          if (metrics.timeToFirstTokenMs && !ttftRecorded) {
            ttftMs = metrics.timeToFirstTokenMs;
            ttftRecorded = true;
          }
        }
      });

      for await (const chunk of stream) {
        if (signal.aborted) break;

        // Handle error events yielded by stream adapters
        if ((chunk as any).type === 'error') {
          const err = (chunk as any).error;
          throw new Error(err?.message || err?.providerMessage || 'Provider error');
        }

        let deltaContent = '';
        let deltaThinking = '';

        if ((chunk as any).type === 'token' && typeof (chunk as any).content === 'string') {
          deltaContent = (chunk as any).content;
        } else if ((chunk as any).type === 'thinking' && typeof (chunk as any).content === 'string') {
          deltaThinking = (chunk as any).content;
        } else if ((chunk as any).delta) {
          deltaContent = (chunk as any).delta;
        } else if ((chunk as any).thinking) {
          deltaThinking = (chunk as any).thinking;
        } else if (typeof chunk === 'string') {
          deltaContent = chunk;
        }

        if (deltaContent || deltaThinking) {
          if (!ttftRecorded) {
            ttftMs = Date.now() - startTime;
            ttftRecorded = true;
          }
          if (deltaContent) {
            accumulated += deltaContent;
          }
          if (deltaThinking) {
            accumulatedThinking += deltaThinking;
          }

          updateDualMessage(placeholderId, {
            content: accumulated,
            thinking: accumulatedThinking || undefined,
            isStreaming: true,
            metrics: {
              ttftMs: ttftMs ?? (Date.now() - startTime),
              totalDurationMs: Date.now() - startTime
            }
          });
        }
      }

      const totalDurationMs = Date.now() - startTime;
      updateDualMessage(placeholderId, {
        content: accumulated,
        thinking: accumulatedThinking || undefined,
        isStreaming: false,
        metrics: {
          ttftMs: ttftMs ?? totalDurationMs,
          totalDurationMs
        }
      });
      return !signal.aborted;
    } catch (err: any) {
      if (signal.aborted) {
        updateDualMessage(placeholderId, { isStreaming: false });
        return false;
      }
      const errMsg = err?.message || err?.error?.message || 'Error generating response';
      updateDualMessage(placeholderId, {
        error: errMsg,
        isStreaming: false,
        metrics: {
          totalDurationMs: Date.now() - startTime
        }
      });
      return false;
    }
  }, [
    resolveSlotContext,
    addDualSlotPlaceholder,
    updateDualMessage,
    buildHistoryForSlot
  ]);

  // 1. Send to AI 1 only
  const sendToAI1 = useCallback(async (prompt: string, attachments: MessageAttachment[] = []) => {
    if (!prompt.trim() && attachments.length === 0) return;
    if (isDualGenerating) return;

    if (autoChatState === 'running') {
      setAutoChatState('idle');
    }

    addDualUserMessage(prompt, 'ai1', attachments);
    const controller = new AbortController();
    activeAbortControllerRef.current = controller;
    setDualGenerating(true, controller);

    try {
      await streamSlot('A', controller.signal);
    } finally {
      if (activeAbortControllerRef.current === controller) {
        setDualGenerating(false, null);
        activeAbortControllerRef.current = null;
      }
    }
  }, [isDualGenerating, autoChatState, setAutoChatState, addDualUserMessage, setDualGenerating, streamSlot]);

  // 2. Send to AI 2 only
  const sendToAI2 = useCallback(async (prompt: string, attachments: MessageAttachment[] = []) => {
    if (!prompt.trim() && attachments.length === 0) return;
    if (isDualGenerating) return;

    if (autoChatState === 'running') {
      setAutoChatState('idle');
    }

    addDualUserMessage(prompt, 'ai2', attachments);
    const controller = new AbortController();
    activeAbortControllerRef.current = controller;
    setDualGenerating(true, controller);

    try {
      await streamSlot('B', controller.signal);
    } finally {
      if (activeAbortControllerRef.current === controller) {
        setDualGenerating(false, null);
        activeAbortControllerRef.current = null;
      }
    }
  }, [isDualGenerating, autoChatState, setAutoChatState, addDualUserMessage, setDualGenerating, streamSlot]);

  // 3. Send to both AIs independently in parallel
  const sendToBoth = useCallback(async (prompt: string, attachments: MessageAttachment[] = []) => {
    if (!prompt.trim() && attachments.length === 0) return;
    if (isDualGenerating) return;

    if (autoChatState === 'running') {
      setAutoChatState('idle');
    }

    addDualUserMessage(prompt, 'both', attachments);
    const controller = new AbortController();
    activeAbortControllerRef.current = controller;
    setDualGenerating(true, controller);

    try {
      await Promise.allSettled([
        streamSlot('A', controller.signal),
        streamSlot('B', controller.signal)
      ]);
    } finally {
      if (activeAbortControllerRef.current === controller) {
        setDualGenerating(false, null);
        activeAbortControllerRef.current = null;
      }
    }
  }, [isDualGenerating, autoChatState, setAutoChatState, addDualUserMessage, setDualGenerating, streamSlot]);

  // 4. Automatic AI-to-AI Conversation Loop
  const startAutoConversation = useCallback(async (starterPrompt?: string) => {
    if (useAppStore.getState().isDualGenerating || autoLoopRef.current) return;

    const { 
      dualProviderA, 
      dualProviderB, 
      dualModelA, 
      dualModelB,
      dualApiKeyA,
      dualApiKeyB,
      storedKeys,
      selectedProvider,
      apiKey
    } = useAppStore.getState();

    if (!dualProviderA || !dualModelA || !dualProviderB || !dualModelB) {
      showNotification('Please configure both AI 1 and AI 2 (provider & model) before starting auto conversation.');
      return;
    }

    const isSlotAConnected = Boolean(
      dualApiKeyA || 
      storedKeys.some(k => k.providerId === dualProviderA.id) ||
      (selectedProvider?.id === dualProviderA.id && apiKey)
    );
    const isSlotBConnected = Boolean(
      dualApiKeyB || 
      storedKeys.some(k => k.providerId === dualProviderB.id) ||
      (selectedProvider?.id === dualProviderB.id && apiKey)
    );

    if (!isSlotAConnected || !isSlotBConnected) {
      showNotification('Please connect API keys for both AI 1 and AI 2 before starting auto conversation.');
      return;
    }

    const currentMessages = useAppStore.getState().dualMessages;
    const liveSettings = useAppStore.getState();
    const preferredStarter = liveSettings.dualStartingModel || 'A';

    // If starting fresh or a prompt is explicitly given:
    if (starterPrompt && starterPrompt.trim()) {
      addDualUserMessage(starterPrompt.trim(), preferredStarter === 'A' ? 'ai1' : 'ai2');
    } else if (currentMessages.length === 0) {
      // Prompt the starting AI to introduce itself so the conversation kicks off!
      addDualUserMessage('Please introduce yourself and start the conversation.', preferredStarter === 'A' ? 'ai1' : 'ai2');
    }

    setDualAwaitingApproval(false);
    const loop = Symbol('auto-conversation');
    autoLoopRef.current = loop;
    const limit = autoChatTurnLimit || 10;
    let currentTurn = useAppStore.getState().autoChatState === 'paused' ? Math.min(autoChatCurrentTurn || 0, limit) : 0;
    setAutoChatCurrentTurn(currentTurn);
    setAutoChatState('running');
    try {

    // Determine who speaks next based on the latest completed message in the transcript
    const lastCompletedMsg = useAppStore.getState().dualMessages
      .slice()
      .reverse()
      .find(m => !m.isStreaming && !m.error);

    let nextSpeaker: 'A' | 'B' = preferredStarter;
    if (lastCompletedMsg?.role === 'ai1') {
      nextSpeaker = 'B';
    } else if (lastCompletedMsg?.role === 'ai2') {
      nextSpeaker = 'A';
    } else if (lastCompletedMsg?.target === 'ai2') {
      nextSpeaker = 'B';
    } else if (lastCompletedMsg?.target === 'ai1') {
      nextSpeaker = 'A';
    }

    // Run sequentially: one AI responds completely before the other begins
    while (currentTurn < limit) {
      const liveState = useAppStore.getState().autoChatState;
      if (liveState !== 'running' || autoLoopRef.current !== loop) {
        break;
      }

      const controller = new AbortController();
      activeAbortControllerRef.current = controller;
      setDualGenerating(true, controller);

      let success = false;
      try {
        // Await full completion of the current AI's response
        success = await streamSlot(nextSpeaker, controller.signal);
      } finally {
        if (activeAbortControllerRef.current === controller) {
          setDualGenerating(false, null);
          activeAbortControllerRef.current = null;
        }
      }

      if (autoLoopRef.current !== loop || useAppStore.getState().autoChatState !== 'running') break;
      if (controller.signal.aborted || (!success && useAppStore.getState().dualStopOnError)) {
        setAutoChatState('idle');
        break;
      }
      currentTurn += 1;
      setAutoChatCurrentTurn(currentTurn);

      // Alternate to the other AI for the next turn
      nextSpeaker = nextSpeaker === 'A' ? 'B' : 'A';

      // Require manual approval between turns if enabled
      if (useAppStore.getState().dualManualApproval && currentTurn < limit) {
        setDualAwaitingApproval(true);
        setAutoChatState('paused');
        return;
      }

      // Configured delay between turns for readability
      const delayMs = useAppStore.getState().dualResponseDelayMs ?? 1000;
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    if (autoLoopRef.current === loop && useAppStore.getState().autoChatState === 'running' && currentTurn >= limit) {
      setDualAwaitingApproval(false);
      setAutoChatState('idle');
      showNotification(`Completed ${limit} conversation turns between AI 1 and AI 2.`);
    }
    } finally {
      if (autoLoopRef.current === loop) {
        autoLoopRef.current = null;
        if (useAppStore.getState().autoChatState === 'running') setAutoChatState('idle');
      }
    }
  }, [
    autoChatCurrentTurn,
    autoChatTurnLimit,
    dualStartingModel,
    dualResponseDelayMs,
    dualShareContext,
    dualStopOnError,
    dualManualApproval,
    showNotification,
    addDualUserMessage,
    setAutoChatState,
    setAutoChatCurrentTurn,
    setDualAwaitingApproval,
    setDualGenerating,
    streamSlot
  ]);

  // 5. Pipeline Mode (A -> B -> A)
  const runPipeline = useCallback(async (prompt: string, attachments: MessageAttachment[] = []) => {
    if (!prompt.trim() && attachments.length === 0) return;
    if (isDualGenerating) return;

    const { dualStartingModel: starter } = useAppStore.getState();
    const first: 'A' | 'B' = starter === 'B' ? 'B' : 'A';
    const second: 'A' | 'B' = first === 'A' ? 'B' : 'A';

    addDualUserMessage(prompt, first === 'A' ? 'ai1' : 'ai2', attachments);
    const controller = new AbortController();
    activeAbortControllerRef.current = controller;
    setDualGenerating(true, controller);

    try {
      const ok1 = await streamSlot(first, controller.signal);
      if (!ok1 || controller.signal.aborted) return;

      const ok2 = await streamSlot(second, controller.signal);
      if (!ok2 || controller.signal.aborted) return;

      await streamSlot(first, controller.signal);
    } finally {
      if (activeAbortControllerRef.current === controller) {
        setDualGenerating(false, null);
        activeAbortControllerRef.current = null;
      }
    }
  }, [isDualGenerating, addDualUserMessage, setDualGenerating, streamSlot]);

  const pauseAutoConversation = useCallback(() => {
    autoLoopRef.current = null;
    setAutoChatState('paused');
    if (activeAbortControllerRef.current) {
      activeAbortControllerRef.current.abort();
    }
    setDualGenerating(false, null);
  }, [setAutoChatState, setDualGenerating]);

  const resumeAutoConversation = useCallback(() => {
    startAutoConversation();
  }, [startAutoConversation]);

  const stopAutoConversation = useCallback(() => {
    setDualAwaitingApproval(false);
    autoLoopRef.current = null;
    setAutoChatState('idle');
    setAutoChatCurrentTurn(0);
    if (activeAbortControllerRef.current) {
      activeAbortControllerRef.current.abort();
    }
    setDualGenerating(false, null);
  }, [setDualAwaitingApproval, setAutoChatState, setAutoChatCurrentTurn, setDualGenerating]);

  const stopGeneration = useCallback(() => {
    autoLoopRef.current = null;
    if (activeAbortControllerRef.current) {
      activeAbortControllerRef.current.abort();
    }
    stopDualGeneration();
    if (autoChatState === 'running') {
      setAutoChatState('idle');
    }
  }, [stopDualGeneration, autoChatState, setAutoChatState]);

  return {
    sendToAI1,
    sendToAI2,
    sendToBoth,
    runPipeline,
    sendMessage: sendToBoth, // Backwards-compatible alias
    startAutoConversation,
    pauseAutoConversation,
    resumeAutoConversation,
    stopAutoConversation,
    stopGeneration,
    clearDualChat,
    isDualGenerating,
    autoChatState,
    autoChatCurrentTurn,
    autoChatTurnLimit
  };
}
