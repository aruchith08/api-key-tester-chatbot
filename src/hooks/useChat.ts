import { useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import { ProviderRegistry } from '../providers/registry';
import { findExecutableFileScript } from '../utils/codeDetector';
import { sandboxRunner } from '../sandbox/sandboxRunner';
import { OPENAI_AGENT_TOOLS } from '../sandbox/agentTools';
import { executeAgentTool, failedExecution } from '../sandbox/runtimeRegistry';
import type { MessageAttachment, ToolCall } from '../types/chat';
import { getRuntimeModelId } from '../types/provider';
import { invalidateNvidiaCache } from '../providers/nvidia/nvidiaBuildCatalog';

export function useChat() {
  const {
    apiKey,
    selectedProvider,
    selectedModel,
    isGenerating,
    isAgentMode,
    addUserMessage,
    addAssistantPlaceholder,
    updateAssistantMessage,
    addToolMessage,
    setAssistantError,
    setGenerating,
    stopGeneration,
    setLastRequest,
    setLastResponse,
    setPerformanceMetrics,
    updateVerificationStage,
    showNotification
  } = useAppStore();

  const resolveRuntimeTargetModel = useCallback(async (adapter: any) => {
    let targetModel = getRuntimeModelId(selectedModel, selectedProvider!.defaultModelId || 'default');
    const isNvidia = selectedProvider!.id === 'nvidia' || selectedProvider!.id === 'nvidia-nim';
    if (isNvidia) {
      const currentModels = useAppStore.getState().models;
      const existsInCurrent = currentModels.some(m => m.id === targetModel || m.apiModelId === targetModel);
      if (currentModels.length > 0 && !existsInCurrent) {
        showNotification('Refreshing available NVIDIA models...');
        try {
          invalidateNvidiaCache();
          const freshModels = await adapter.getModels(apiKey, true);
          useAppStore.getState().setModels(freshModels, selectedModel, 'live');
          const stillExists = freshModels.find((m: any) => m.id === targetModel || m.apiModelId === targetModel);
          if (stillExists) {
            targetModel = getRuntimeModelId(stillExists, targetModel);
            useAppStore.getState().setSelectedModel(stillExists);
          } else {
            const fallback = 
              freshModels.find((m: any) => m.id === selectedProvider!.defaultModelId || m.apiModelId === selectedProvider!.defaultModelId) ||
              freshModels.find((m: any) => m.isDefault) ||
              freshModels.find((m: any) => (m.id.includes('llama-3.2-11b-vision') || m.id.includes('llama-3.1-8b') || m.id.includes('nemotron-70b')) && m.supportsChat) ||
              freshModels.find((m: any) => m.supportsChat && !m.id.startsWith('01-ai/')) ||
              freshModels.find((m: any) => m.supportsChat) ||
              freshModels[0];
            if (fallback) {
              targetModel = getRuntimeModelId(fallback, targetModel);
              useAppStore.getState().setSelectedModel(fallback);
            }
          }
        } catch (e) {
          // Continue with fallback
        }
      }

      if (typeof window !== 'undefined' && (import.meta as any).env?.DEV) {
        console.log('[NVIDIA] Chat Dispatch:', {
          selectedName: selectedModel?.name,
          selectedId: selectedModel?.id,
          selectedApiModelId: selectedModel?.apiModelId,
          targetModel
        });
      }
    }
    return targetModel;
  }, [apiKey, selectedProvider, selectedModel, showNotification]);

  const runGeneration = useCallback(async (targetModel: string, initialAssistantMsgId: string) => {
    let assistantMsgId = initialAssistantMsgId;
    const adapter = ProviderRegistry.resolveAdapter(selectedProvider!);

    // Create abort controller
    const controller = new AbortController();
    setGenerating(true, controller);

    const chatStartTime = Date.now();
    updateVerificationStage('chat', { status: 'RUNNING' });

    const MAX_AGENT_TURNS = 5;
    let turn = 0;
    let enableTools = isAgentMode;

    try {
      while (turn < MAX_AGENT_TURNS) {
        turn++;
        if (controller.signal.aborted) break;

        let tokenCount = 0;
        let accumulated = '';
        let accumulatedThinking = '';
        let finalMetrics: any = null;
        let emittedToolCalls: ToolCall[] | undefined = undefined;

        // Snapshot messages for conversation context
        const currentMessages = useAppStore.getState().messages;

        // Determine tool payload
        const toolsToPass = enableTools ? OPENAI_AGENT_TOOLS : undefined;

        const stream = adapter.streamChat({
          apiKey,
          model: targetModel,
          messages: currentMessages,
          tools: toolsToPass,
          signal: controller.signal,
          onRequestInspector: (req) => setLastRequest(req),
          onResponseInspector: (res) => setLastResponse(res),
          onMetrics: (metrics) => setPerformanceMetrics(metrics)
        });

        let hadStreamError = false;
        let receivedComplete = false;
        let sawToolDelta = false;

        for await (const event of stream) {
          if (controller.signal.aborted) break;

          if (event.type === 'token') {
            if (tokenCount === 0) {
              updateVerificationStage('streaming', { status: 'RUNNING', details: 'Receiving token stream' });
            }
            tokenCount++;

            if (useAppStore.getState().chatState !== 'streaming') {
              useAppStore.getState().setChatState('streaming');
            }
            accumulated += event.content;
            updateAssistantMessage(assistantMsgId, accumulated, true, finalMetrics, accumulatedThinking, emittedToolCalls);
          } else if (event.type === 'thinking') {
            if (tokenCount === 0) {
              updateVerificationStage('streaming', { status: 'RUNNING', details: 'Receiving reasoning stream' });
            }
            if (useAppStore.getState().chatState !== 'streaming') {
              useAppStore.getState().setChatState('streaming');
            }
            accumulatedThinking += event.content;
            updateAssistantMessage(assistantMsgId, accumulated, true, finalMetrics, accumulatedThinking, emittedToolCalls);
          } else if (event.type === 'tool_call_delta') {
            sawToolDelta = true;
            if (useAppStore.getState().chatState !== 'streaming') {
              useAppStore.getState().setChatState('streaming');
            }
          } else if (event.type === 'tool_calls') {
            emittedToolCalls = event.toolCalls;
          } else if (event.type === 'usage') {
            if (finalMetrics) {
              finalMetrics.inputTokens = event.inputTokens ?? finalMetrics.inputTokens;
              finalMetrics.outputTokens = event.outputTokens ?? finalMetrics.outputTokens;
              finalMetrics.totalTokens = event.totalTokens ?? finalMetrics.totalTokens;
              setPerformanceMetrics({ ...finalMetrics });
            }
          } else if (event.type === 'complete') {
            receivedComplete = true;
            finalMetrics = event.metrics || finalMetrics;
            if (event.toolCalls) {
              emittedToolCalls = event.toolCalls;
            }
          } else if (event.type === 'error') {
            if (controller.signal.aborted) {
              if (accumulated || accumulatedThinking) {
                updateAssistantMessage(assistantMsgId, accumulated, false, finalMetrics, accumulatedThinking);
              }
              setGenerating(false, null);
              useAppStore.getState().setChatState('idle');
              return;
            }

            // If the provider doesn't support tools, fallback to standard generation on turn 1
            if (turn === 1 && enableTools && event.error.statusCode === 400 && /(?:unsupported|not support|not allowed|invalid tool)/i.test(event.error.message) && !accumulated && !accumulatedThinking && !sawToolDelta && !emittedToolCalls?.length) {
              console.warn('Tools not supported by model or endpoint, retrying in direct mode');
              enableTools = false;
              hadStreamError = true;
              break;
            }

            setAssistantError(assistantMsgId, event.error.message, event.error);
            updateVerificationStage('chat', {
              status: 'FAILED',
              durationMs: Date.now() - chatStartTime,
              error: event.error.message
            });
            if (tokenCount === 0) {
              updateVerificationStage('streaming', {
                status: 'FAILED',
                durationMs: Date.now() - chatStartTime,
                error: event.error.message
              });
            }
            setGenerating(false, null);
            useAppStore.getState().setChatState('error');
            return;
          }
        }

        if (hadStreamError) {
          // Retry current turn without tools
          continue;
        }

        if (controller.signal.aborted) break;

        if (!receivedComplete) throw Error('Provider stream ended without completion; no tools executed.');
        // Finalize this assistant turn's text & tool calls
        updateAssistantMessage(assistantMsgId, accumulated, false, finalMetrics, accumulatedThinking, emittedToolCalls);

        // Check if model emitted tool calls
        if (emittedToolCalls && emittedToolCalls.length > 0) {
          const generatedFiles: import('../types/chat').GeneratedFile[] = [];
          for (const toolCall of emittedToolCalls) {
            if (controller.signal.aborted) break;
            {
              const toolName = toolCall.function.name;
              let scriptToRun = '';
              try {
                const args = JSON.parse(toolCall.function.arguments);
                if (typeof args?.code === 'string') scriptToRun = args.code;
              } catch { /* dispatcher returns a validation error */ }

              useAppStore.getState().setMessageExecution(assistantMsgId, {
                status: 'running',
                statusMessage: 'Running ' + toolName + '…',
                code: scriptToRun
              });

              const result = enableTools
                ? await executeAgentTool(toolName, toolCall.function.arguments, controller.signal, (statusMessage) => {
                  useAppStore.getState().setMessageExecution(assistantMsgId, {
                    status: 'running',
                    statusMessage,
                    code: scriptToRun
                  });
                })
                : failedExecution('Agent tools are disabled.');
              generatedFiles.push(...result.files);

              useAppStore.getState().setMessageExecution(assistantMsgId, {
                status: result.success ? 'success' : 'error',
                statusMessage: result.success ? 'Execution succeeded' : 'Execution failed',
                code: scriptToRun,
                stdout: result.stdout,
                stderr: result.stderr,
                durationMs: result.durationMs,
                files: [...generatedFiles],
                error: result.error
              });

              let toolOutput = '';
              if (result.success) {
                toolOutput = `Status: Success (${result.durationMs}ms)\nStandard Output:\n${result.stdout || '(no stdout output)'}`;
                if (result.files && result.files.length > 0) {
                  toolOutput += `\n\nGenerated files:\n${result.files.map(f => `- ${f.name} (${Math.round(f.size / 1024)} KB)`).join('\n')}\nFiles are ready for download; the user may choose to save them locally.`;
                }
              } else {
                toolOutput = `Status: Failed (${result.durationMs}ms)\nError:\n${result.error || result.stderr || 'Execution failed'}\nStandard Output:\n${result.stdout || '(none)'}`;
              }

              // Append tool response message into conversation history
              addToolMessage(toolCall.id, toolOutput);
            }
          }

          // If aborted while running tool, stop
          if (controller.signal.aborted) break;

          // Prepare next placeholder for the model's reaction/final reply
          assistantMsgId = addAssistantPlaceholder();
          continue; // Next agent iteration
        }

        // Autonomous in-browser sandbox execution fallback for code block file generation
        const autoScript = enableTools && !controller.signal.aborted ? findExecutableFileScript(accumulated) : null;
        if (autoScript) {
          useAppStore.getState().setMessageExecution(assistantMsgId, {
            status: 'running',
            statusMessage: '⚡ Initializing Python sandbox...',
            code: autoScript
          });

          await sandboxRunner.runPython(
            autoScript,
            (statusMessage) => {
              useAppStore.getState().setMessageExecution(assistantMsgId, {
                status: 'running',
                statusMessage,
                code: autoScript
              });
            },
            90_000,
            controller.signal
          ).then((result) => {
            useAppStore.getState().setMessageExecution(assistantMsgId, {
              status: result.success ? 'success' : 'error',
              statusMessage: result.success ? 'File generation complete' : 'Execution failed',
              code: autoScript,
              stdout: result.stdout,
              stderr: result.stderr,
              durationMs: result.durationMs,
              files: result.files,
              error: result.error
            });
          }).catch((err) => {
            useAppStore.getState().setMessageExecution(assistantMsgId, {
              status: 'error',
              statusMessage: 'Execution error',
              code: autoScript,
              stdout: '',
              stderr: err?.message || String(err),
              error: err?.message || 'Sandbox error'
            });
          });
        }

        if (controller.signal.aborted) break;

        // Mark Chat PASSED
        updateVerificationStage('chat', {
          status: 'PASSED',
          durationMs: Date.now() - chatStartTime,
          details: `${accumulated.length} characters received`
        });

        if (tokenCount > 0) {
          updateVerificationStage('streaming', {
            status: 'PASSED',
            durationMs: Date.now() - chatStartTime,
            details: `${tokenCount} token event(s) parsed via SSE`
          });
        }

        // Finished all agent tool turns
        break;
      }

      setGenerating(false, null);
      useAppStore.getState().setChatState('idle');

    } catch (err: any) {
      if (err.name === 'AbortError' || controller.signal.aborted) {
        setGenerating(false, null);
        useAppStore.getState().setChatState('idle');
        return;
      }

      const errMsg = err.message || 'An error occurred during response generation.';
      setAssistantError(assistantMsgId, errMsg, err.normalized);
      updateVerificationStage('chat', {
        status: 'FAILED',
        durationMs: Date.now() - chatStartTime,
        error: errMsg
      });
      setGenerating(false, null);
      useAppStore.getState().setChatState('error');
    }
  }, [
    apiKey,
    selectedProvider,
    isAgentMode,
    addAssistantPlaceholder,
    updateAssistantMessage,
    addToolMessage,
    setAssistantError,
    setGenerating,
    updateVerificationStage,
    setLastRequest,
    setLastResponse,
    setPerformanceMetrics
  ]);

  const sendMessage = useCallback(async (content: string, attachments: MessageAttachment[] = []) => {
    if (!apiKey) {
      showNotification('Please configure an API key first.');
      return;
    }

    if (!selectedProvider) {
      showNotification('Please select an AI provider.');
      return;
    }

    const adapter = ProviderRegistry.resolveAdapter(selectedProvider);
    const targetModel = await resolveRuntimeTargetModel(adapter);

    // 1. Add user message
    addUserMessage(content, attachments);

    // 2. Add assistant placeholder
    const assistantMsgId = addAssistantPlaceholder();

    // 3. Run generation turn
    await runGeneration(targetModel, assistantMsgId);
  }, [
    apiKey,
    selectedProvider,
    resolveRuntimeTargetModel,
    addUserMessage,
    addAssistantPlaceholder,
    runGeneration,
    showNotification
  ]);

  const regenerate = useCallback(async () => {
    if (!apiKey) {
      showNotification('Please configure an API key first.');
      return;
    }

    if (!selectedProvider) {
      showNotification('Please select an AI provider.');
      return;
    }

    if (isGenerating) return;

    const currentMessages = useAppStore.getState().messages;
    if (currentMessages.length === 0) return;

    // Find latest user message index
    const lastUserIndex = currentMessages.map(m => m.role).lastIndexOf('user');
    if (lastUserIndex === -1) return;

    // Remove any trailing assistant/tool messages back to the last user message
    useAppStore.setState({
      messages: currentMessages.slice(0, lastUserIndex + 1)
    });

    const adapter = ProviderRegistry.resolveAdapter(selectedProvider);
    const targetModel = await resolveRuntimeTargetModel(adapter);

    // Add assistant placeholder for the regenerated turn WITHOUT re-adding user message
    const assistantMsgId = addAssistantPlaceholder();

    // Run generation
    await runGeneration(targetModel, assistantMsgId);
  }, [
    apiKey,
    selectedProvider,
    isGenerating,
    resolveRuntimeTargetModel,
    addAssistantPlaceholder,
    runGeneration,
    showNotification
  ]);

  return {
    sendMessage,
    regenerate,
    stopGeneration,
    isGenerating
  };
}
