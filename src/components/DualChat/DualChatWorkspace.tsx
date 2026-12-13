import React, { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import { ARHLogo } from '../Home/ARHLogo';
import { ChatModeToggle } from '../Navigation/ChatModeToggle';
import { DualComposer } from './DualComposer';
import { DualMessageItem } from './DualMessageItem';
import { DualApiKeyModal } from './DualApiKeyModal';
import { DualModelModal } from './DualModelModal';
import { DualShortcutsOverlay } from './DualShortcutsOverlay';
import { useDualChat } from '../../hooks/useDualChat';
import { ProviderRegistry } from '../../providers/registry';
import { ApiKeyStorage } from '../../services/apiKeyStorage';
import type { StoredApiKey } from '../../types/storage';
import { KeyRound, Trash2, ArrowLeftRight, Sliders } from 'lucide-react';

export const DualChatWorkspace: React.FC = () => {
  const {
    apiKey,
    selectedProvider,
    dualMessages,
    isDualGenerating,
    clearDualChat,
    storedKeys,
    refreshStoredKeys,
    dualProviderA,
    dualModelA,
    dualApiKeyA,
    dualProviderB,
    dualModelB,
    dualApiKeyB,
    setDualApiKeyA,
    setDualApiKeyB,
    setDualProviderA,
    setDualProviderB,
    setDualModelA,
    setDualModelB,
    setDualModelsA,
    setDualModelsB,
    setDualNameA,
    setDualNameB,
    dualInteractionMode,
    setDualInteractionMode,
    autoChatState,
    autoChatCurrentTurn,
    autoChatTurnLimit,
    isDualShortcutsOpen,
    setDualShortcutsOpen,
    showNotification,
  } = useAppStore();

  const {
    sendToAI1,
    sendToAI2,
    sendToBoth,
    runPipeline,
    startAutoConversation,
    pauseAutoConversation,
    resumeAutoConversation,
    stopAutoConversation,
    stopGeneration,
  } = useDualChat();

  const [activeKeyModalSlot, setActiveKeyModalSlot] = useState<'A' | 'B' | null>(null);
  const [activeModelModalSlot, setActiveModelModalSlot] = useState<'A' | 'B' | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [dualMessages, isDualGenerating]);

  // Check if Slot A has a key (explicit, stored, or active single-chat key)
  const isSlotAConnected = Boolean(
    dualProviderA && (
      dualApiKeyA ||
      storedKeys.some((k) => k.providerId === dualProviderA.id) ||
      (selectedProvider?.id === dualProviderA.id && apiKey)
    )
  );

  // Check if Slot B has a key (explicit, stored, or active single-chat key)
  const isSlotBConnected = Boolean(
    dualProviderB && (
      dualApiKeyB ||
      storedKeys.some((k) => k.providerId === dualProviderB.id) ||
      (selectedProvider?.id === dualProviderB.id && apiKey)
    )
  );

  // 1-Click quick connect a stored key to a slot
  const handleQuickConnect = async (slot: 'A' | 'B', item: StoredApiKey) => {
    const provider = ProviderRegistry.getById(item.providerId);
    if (!provider) return;

    const models =
      provider.fallbackModels && provider.fallbackModels.length > 0
        ? provider.fallbackModels
        : ProviderRegistry.getCuratedModels(provider.id);

    const chosenModel =
      models.find((m) => m.id === provider.defaultModelId || m.isDefault) ||
      models[0] || {
        id: provider.defaultModelId || 'default',
        name: provider.defaultModelId || `${provider.name} Default`,
        provider: provider.name,
      };

    if (slot === 'A') {
      setDualApiKeyA(item.apiKey);
      setDualProviderA(provider);
      setDualModelsA(models);
      setDualModelA(chosenModel, provider);
      setDualNameA(provider.name);
    } else {
      setDualApiKeyB(item.apiKey);
      setDualProviderB(provider);
      setDualModelsB(models);
      setDualModelB(chosenModel, provider);
      setDualNameB(provider.name);
    }

    ApiKeyStorage.update(item.id, { lastUsedAt: Date.now() });
    refreshStoredKeys();
    showNotification(
      `Connected AI ${slot === 'A' ? '1' : '2'} to ${provider.name} (${chosenModel.name || chosenModel.id})!`
    );

    try {
      const adapter = ProviderRegistry.resolveAdapter(provider);
      const liveModels = await adapter.getModels(item.apiKey);
      if (liveModels && liveModels.length > 0) {
        if (slot === 'A') setDualModelsA(liveModels);
        else setDualModelsB(liveModels);
      }
    } catch {
      // Fallback catalog already loaded
    }
  };

  const ensureBothConnected = () => {
    if (!isSlotAConnected) {
      setActiveKeyModalSlot('A');
      showNotification('Please add an API key for AI 1 first.');
      return false;
    }
    if (!isSlotBConnected) {
      setActiveKeyModalSlot('B');
      showNotification('Please add an API key for AI 2 first.');
      return false;
    }
    return true;
  };

  const handleSendAI1 = (text: string, atts?: any) => {
    if (!isSlotAConnected) {
      setActiveKeyModalSlot('A');
      showNotification('Please add an API key for AI 1 first.');
      return;
    }
    sendToAI1(text, atts);
  };

  const handleSendAI2 = (text: string, atts?: any) => {
    if (!isSlotBConnected) {
      setActiveKeyModalSlot('B');
      showNotification('Please add an API key for AI 2 first.');
      return;
    }
    sendToAI2(text, atts);
  };

  const handleSendBoth = (text: string, atts?: any) => {
    if (!ensureBothConnected()) return;
    sendToBoth(text, atts);
  };

  const handleStartTalk = (starterPrompt?: string) => {
    if (!ensureBothConnected()) return;
    startAutoConversation(starterPrompt);
  };

  const handleRunPipeline = (prompt: string, atts?: any) => {
    if (!ensureBothConnected()) return;
    runPipeline(prompt, atts);
  };

  return (
    <div className="relative flex flex-col h-[calc(100vh-56px)] sm:h-[calc(100vh-60px)] w-full bg-[#111312] text-[#f2f4f1] select-none overflow-hidden">
      {/* Black-Shaded Atmospheric Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 50% at 50% 42%, rgba(36, 40, 39, 0.48) 0%, rgba(19, 21, 20, 0.42) 55%, rgba(9, 10, 10, 0.1) 100%)',
          }}
        />
      </div>

      {/* Keyboard Shortcuts Overlay */}
      <DualShortcutsOverlay
        isOpen={isDualShortcutsOpen}
        onClose={() => setDualShortcutsOpen(false)}
      />

      {/* 2. Active Session Compact Participant Bar (only shown once conversation starts) */}
      {dualMessages.length > 0 && (
        <div className="relative z-30 shrink-0 px-4 sm:px-8 py-2.5 border-b border-[#272b29] bg-[#141615]/90 backdrop-blur-md">
          <div className="max-w-[1224px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveKeyModalSlot('A')}
                className="flex items-center gap-2 h-8 px-3 rounded-[10px] bg-[#151817] border border-[#343c39] hover:border-[#58e6a9]/70 text-xs font-semibold text-[#f2f4f1] transition-colors cursor-pointer"
              >
                <img src="/assets/figma/dot-emerald.svg" alt="" width={9} height={9} />
                <span>AI 1:</span>
                <span className="text-[#58e6a9]">{dualProviderA?.name || 'Disconnected'}</span>
                {dualModelA && (
                  <span className="text-[#a2aba6] font-normal hidden sm:inline">
                    · {dualModelA.name || dualModelA.id}
                  </span>
                )}
              </button>
              {isSlotAConnected && (
                <button
                  type="button"
                  onClick={() => setActiveModelModalSlot('A')}
                  className="h-8 w-8 flex items-center justify-center rounded-[10px] bg-[#151918] border border-[#363e3b] hover:border-[#45896a] text-[#58e6a9] cursor-pointer"
                  title="Change AI 1 Model"
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#a2aba6]">
              <span className="px-2.5 py-1 rounded-full bg-[#151817] border border-[#343c39] text-[#f2f4f1]">
                {dualInteractionMode === 'conversation'
                  ? 'A ↔ B Conversation'
                  : dualInteractionMode === 'pipeline'
                    ? 'Pipeline (A → B → A)'
                    : 'Compare (Side-by-Side)'}
              </span>
              {autoChatState !== 'idle' && (
                <span className="px-2.5 py-1 rounded-full bg-[#182822] border border-[#3a6b54] text-[#58e6a9] font-mono">
                  Turn {autoChatCurrentTurn} / {autoChatTurnLimit}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isSlotBConnected && (
                <button
                  type="button"
                  onClick={() => setActiveModelModalSlot('B')}
                  className="h-8 w-8 flex items-center justify-center rounded-[10px] bg-[#151918] border border-[#363e3b] hover:border-[#8d723f] text-[#e8bc5d] cursor-pointer"
                  title="Change AI 2 Model"
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveKeyModalSlot('B')}
                className="flex items-center gap-2 h-8 px-3 rounded-[10px] bg-[#151817] border border-[#5c4b2b] hover:border-[#e8bc5d]/80 text-xs font-semibold text-[#f2f4f1] transition-colors cursor-pointer"
              >
                <img src="/assets/figma/dot-amber.svg" alt="" width={9} height={9} />
                <span>AI 2:</span>
                <span className="text-[#e8bc5d]">{dualProviderB?.name || 'Disconnected'}</span>
                {dualModelB && (
                  <span className="text-[#a2aba6] font-normal hidden sm:inline">
                    · {dualModelB.name || dualModelB.id}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={clearDualChat}
                disabled={isDualGenerating}
                className="flex items-center justify-center h-8 px-2.5 bg-[#151918] hover:bg-red-950/40 border border-[#363e3b] hover:border-red-500/40 rounded-[10px] text-xs font-semibold text-[#a2aba6] hover:text-red-300 transition-colors disabled:opacity-30 cursor-pointer shrink-0"
                title="Clear dual conversation"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline ml-1.5">Clear</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {dualMessages.length === 0 ? (
            <div className="min-h-full flex flex-col items-center justify-center max-w-[920px] mx-auto py-2 select-none">
              {/* Mobile Mode Switcher */}
              <div className="md:hidden mb-4 flex justify-center w-full">
                <ChatModeToggle />
              </div>

              {/* Hero Logo centered inside subtle dark orbital rings */}
              <div className="relative flex items-center justify-center mb-0.5 animate-fade-in">
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center scale-[0.76]"
                  aria-hidden="true"
                >
                  <img src="/assets/figma/chat-ring-1.svg" alt="" width={240} height={240} className="absolute max-w-none opacity-80" />
                  <img src="/assets/figma/chat-ring-2.svg" alt="" width={327} height={327} className="absolute max-w-none opacity-80" />
                  <img src="/assets/figma/chat-ring-3.svg" alt="" width={414} height={414} className="absolute max-w-none opacity-80" />
                  <img src="/assets/figma/chat-ring-4.svg" alt="" width={501} height={501} className="absolute max-w-none opacity-80" />
                  <img src="/assets/figma/chat-ring-5.svg" alt="" width={588} height={588} className="absolute max-w-none opacity-80" />
                </div>
                <ARHLogo size="sm" />
              </div>

              {/* Editorial Title */}
              <h1 className="font-editorial text-[28px] sm:text-[36px] md:text-[40px] font-normal text-[#f2f4f1] tracking-normal text-center leading-[1.15]">
                Dual AI Workspace
              </h1>

              {/* Subtitle */}
              <p className="mt-1.5 text-[13px] sm:text-[14.5px] text-[#a2aba6] text-center max-w-[540px] leading-relaxed">
                Run a multi-turn conversation where two AI models talk to each other — challenge, critique, refine and build together.
              </p>

              {/* Two Black-Shaded Connection Cards (AI 1 & AI 2) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mt-6 sm:mt-8">
                {/* AI 1 Card */}
                <div
                  className="border border-[#2f4b3e] rounded-[16px] px-4 py-3.5 min-h-[112px] flex flex-col items-center justify-center text-center shadow-[0_10px_28px_rgba(0,0,0,0.35)]"
                  style={{
                    backgroundImage:
                      'linear-gradient(156deg, rgba(24, 52, 40, 0.34) 0%, rgba(21, 24, 23, 0.96) 36%, rgb(17, 19, 18) 100%)',
                  }}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <img
                      src="/assets/figma/dot-emerald.svg"
                      alt=""
                      width={13}
                      height={13}
                      className="shrink-0 pointer-events-none scale-[0.8]"
                    />
                    <span className="text-[15.5px] font-semibold text-[#f2f4f1] leading-tight">
                      AI 1
                    </span>
                  </div>

                  {isSlotAConnected ? (
                    <div className="mt-1.5 flex flex-col items-center gap-2 w-full">
                      <div className="inline-flex items-center gap-1.5 h-[24px] px-3 rounded-full bg-[#18382b] border border-[#45896a]/60 text-[11.5px] font-semibold text-[#58e6a9]">
                        <span>●</span>
                        <span className="truncate max-w-[240px]">
                          {dualProviderA?.name} · {dualModelA?.name || dualModelA?.id || 'Default'}
                        </span>
                      </div>
                      <div className="flex items-center justify-center gap-2 w-full max-w-[265px]">
                        <button
                          type="button"
                          onClick={() => setActiveModelModalSlot('A')}
                          className="flex-1 h-[34px] rounded-[10px] bg-[#143629] hover:bg-[#1a4635] border border-[#57e5a8] text-[#f2f4f1] text-[12.5px] font-semibold transition-all cursor-pointer"
                        >
                          Select Model
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveKeyModalSlot('A')}
                          className="h-[34px] px-3.5 rounded-[10px] bg-[#151918] hover:bg-[#1e2422] border border-[#363e3b] text-[#a2aba6] hover:text-[#f2f4f1] text-[12.5px] font-semibold transition-all cursor-pointer"
                        >
                          Change Key
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-col items-center gap-2.5 w-full">
                      <div className="inline-flex items-center justify-center gap-1.5 h-[24px] px-3 rounded-full bg-[#222825] text-[11.5px] font-semibold text-[#a2aba6]">
                        <span>○</span>
                        <span>Disconnected</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveKeyModalSlot('A')}
                        className="h-[35px] w-full max-w-[265px] rounded-[10px] bg-[#143629] hover:bg-[#1a4635] border border-[#57e5a8] text-[#f2f4f1] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]"
                      >
                        Add API Key for AI 1
                      </button>

                      {storedKeys.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="text-[10px] text-[#a2aba6]">Saved:</span>
                          {storedKeys.slice(0, 3).map((k) => (
                            <button
                              key={k.id}
                              type="button"
                              onClick={() => handleQuickConnect('A', k)}
                              className="px-2 py-0.5 rounded-full bg-[#18382b]/70 hover:bg-[#204534] text-[10px] text-[#f2f4f1] border border-[#367d61] transition-colors cursor-pointer"
                              title={`Connect ${k.name || k.providerId}`}
                            >
                              {k.name || k.providerId}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* AI 2 Card */}
                <div
                  className="border border-[#5c4b2b] rounded-[16px] px-4 py-3.5 min-h-[112px] flex flex-col items-center justify-center text-center shadow-[0_10px_28px_rgba(0,0,0,0.35)]"
                  style={{
                    backgroundImage:
                      'linear-gradient(156deg, rgba(56, 42, 22, 0.36) 0%, rgba(21, 24, 23, 0.96) 36%, rgb(17, 19, 18) 100%)',
                  }}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <img
                      src="/assets/figma/dot-amber.svg"
                      alt=""
                      width={13}
                      height={13}
                      className="shrink-0 pointer-events-none scale-[0.8]"
                    />
                    <span className="text-[15.5px] font-semibold text-[#f2f4f1] leading-tight">
                      AI 2
                    </span>
                  </div>

                  {isSlotBConnected ? (
                    <div className="mt-1.5 flex flex-col items-center gap-2 w-full">
                      <div className="inline-flex items-center gap-1.5 h-[24px] px-3 rounded-full bg-[#2a2216] border border-[#8d723f]/70 text-[11.5px] font-semibold text-[#e8bc5d]">
                        <span>●</span>
                        <span className="truncate max-w-[240px]">
                          {dualProviderB?.name} · {dualModelB?.name || dualModelB?.id || 'Default'}
                        </span>
                      </div>
                      <div className="flex items-center justify-center gap-2 w-full max-w-[265px]">
                        <button
                          type="button"
                          onClick={() => setActiveModelModalSlot('B')}
                          className="flex-1 h-[34px] rounded-full bg-[#282218] hover:bg-[#352d20] border border-[#8d723f] text-[#f2f4f1] text-[12.5px] font-semibold transition-all cursor-pointer"
                        >
                          Select Model
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveKeyModalSlot('B')}
                          className="h-[34px] px-3.5 rounded-full bg-[#151918] hover:bg-[#1e2422] border border-[#363e3b] text-[#a2aba6] hover:text-[#f2f4f1] text-[12.5px] font-semibold transition-all cursor-pointer"
                        >
                          Change Key
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-col items-center gap-2.5 w-full">
                      <div className="inline-flex items-center justify-center gap-1.5 h-[24px] px-3 rounded-full bg-[#222825] text-[11.5px] font-semibold text-[#a2aba6]">
                        <span>○</span>
                        <span>Disconnected</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveKeyModalSlot('B')}
                        className="flex items-center justify-center gap-1.5 h-[35px] w-full max-w-[265px] rounded-full bg-[#282218] hover:bg-[#352d20] border border-[#8d723f] text-[#f2f4f1] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#e8bc5d] shrink-0" />
                        <span>Add API Key for AI 2</span>
                      </button>

                      {storedKeys.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="text-[10px] text-[#a2aba6]">Saved:</span>
                          {storedKeys.slice(0, 3).map((k) => (
                            <button
                              key={k.id}
                              type="button"
                              onClick={() => handleQuickConnect('B', k)}
                              className="px-2 py-0.5 rounded-full bg-[#282218]/80 hover:bg-[#352d20] text-[10px] text-[#f2f4f1] border border-[#8d713f] transition-colors cursor-pointer"
                              title={`Connect ${k.name || k.providerId}`}
                            >
                              {k.name || k.providerId}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Interaction Modes Bar */}
              <div
                role="radiogroup"
                aria-label="Dual interaction mode"
                className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={dualInteractionMode === 'conversation'}
                  onClick={() => setDualInteractionMode('conversation')}
                  className={`flex items-center justify-center gap-1.5 h-[35px] px-4 rounded-[10px] text-[12.5px] sm:text-[13px] font-semibold transition-all cursor-pointer ${
                    dualInteractionMode === 'conversation'
                      ? 'bg-[#14352a] border border-[#45896a] text-[#f2f4f1]'
                      : 'border border-transparent text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#11211a]/60'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>A ↔ B (Conversation)</span>
                </button>

                <span className="hidden sm:inline text-[#343c39] text-[15px] select-none" aria-hidden="true">
                  │
                </span>

                <button
                  type="button"
                  role="radio"
                  aria-checked={dualInteractionMode === 'compare'}
                  onClick={() => setDualInteractionMode('compare')}
                  className={`flex items-center justify-center h-[35px] px-4 rounded-[10px] text-[12.5px] sm:text-[13px] font-semibold transition-all cursor-pointer ${
                    dualInteractionMode === 'compare'
                      ? 'bg-[#14352a] border border-[#45896a] text-[#f2f4f1]'
                      : 'border border-transparent text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#11211a]/60'
                  }`}
                >
                  Compare (Side-by-Side)
                </button>

                <span className="hidden sm:inline text-[#343c39] text-[15px] select-none" aria-hidden="true">
                  │
                </span>

                <button
                  type="button"
                  role="radio"
                  aria-checked={dualInteractionMode === 'pipeline'}
                  onClick={() => setDualInteractionMode('pipeline')}
                  className={`flex items-center justify-center h-[35px] px-4 rounded-[10px] text-[12.5px] sm:text-[13px] font-semibold transition-all cursor-pointer ${
                    dualInteractionMode === 'pipeline'
                      ? 'bg-[#14352a] border border-[#45896a] text-[#f2f4f1]'
                      : 'border border-transparent text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#11211a]/60'
                  }`}
                >
                  Pipeline (A → B → A)
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-[960px] mx-auto space-y-4 pb-6">
              {dualMessages.map((msg, idx) => (
                <DualMessageItem
                  key={msg.id}
                  message={msg}
                  isLatest={idx === dualMessages.length - 1}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Docked Dual Composer */}
        <footer className="relative z-40 shrink-0 px-4 sm:px-6 pb-4 sm:pb-6 pt-1">
          <DualComposer
            onSendAI1={handleSendAI1}
            onSendBoth={handleSendBoth}
            onSendAI2={handleSendAI2}
            onStartTalk={handleStartTalk}
            onRunPipeline={handleRunPipeline}
            onPauseAuto={pauseAutoConversation}
            onResumeAuto={resumeAutoConversation}
            onStopAuto={stopAutoConversation}
            onStop={stopGeneration}
            isGenerating={isDualGenerating}
          />
        </footer>
      </main>

      {/* Dual API Key Modal (Slot A or Slot B) */}
      {activeKeyModalSlot && (
        <DualApiKeyModal
          slot={activeKeyModalSlot}
          onClose={() => setActiveKeyModalSlot(null)}
          onOpenModelModal={() => setActiveModelModalSlot(activeKeyModalSlot)}
        />
      )}

      {/* Dual Model Selection Modal */}
      {activeModelModalSlot && (
        <DualModelModal
          slot={activeModelModalSlot}
          onClose={() => setActiveModelModalSlot(null)}
        />
      )}
    </div>
  );
};

export default DualChatWorkspace;
