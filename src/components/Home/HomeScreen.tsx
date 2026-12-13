import React from 'react';
import { ARHLogo } from './ARHLogo';
import { Greeting } from './Greeting';
import { ChatInput } from '../Chat/ChatInput';
import { ChatModeToggle } from '../Navigation/ChatModeToggle';
import { KeyRound } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import type { MessageAttachment } from '../../types/chat';

interface HomeScreenProps {
  onSendMessage?: (text: string, attachments?: MessageAttachment[]) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onSendMessage }) => {
  const {
    setApiKeyModalOpen,
    setModelSelectorOpen,
    setAboutModalOpen,
    apiKey,
    selectedProvider,
    selectedModel,
  } = useAppStore();

  const isConnected = Boolean(apiKey);

  return (
    <div className="relative flex-1 w-full bg-[#111312] flex flex-col justify-between overflow-hidden select-none">
      {/* Atmospheric Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 50% at 50% 42%, rgba(37, 48, 42, 0.55) 0%, rgba(20, 22, 21, 0.45) 55%, rgba(8, 12, 11, 0.1) 100%)',
          }}
        />
      </div>

      {/* Main Centered Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-[780px] mx-auto px-4 sm:px-6 py-4 sm:py-6 pointer-events-auto">
        <div className="w-full flex flex-col items-center">
          {/* ARH Hero Logo centered inside concentric orbital rings */}
          <div className="relative flex items-center justify-center mb-1 animate-fade-in">
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center scale-[0.76]"
              aria-hidden="true"
            >
              <img
                src="/assets/figma/chat-ring-1.svg"
                alt=""
                width={240}
                height={240}
                className="absolute max-w-none opacity-90"
              />
              <img
                src="/assets/figma/chat-ring-2.svg"
                alt=""
                width={327}
                height={327}
                className="absolute max-w-none opacity-90"
              />
              <img
                src="/assets/figma/chat-ring-3.svg"
                alt=""
                width={414}
                height={414}
                className="absolute max-w-none opacity-90"
              />
              <img
                src="/assets/figma/chat-ring-4.svg"
                alt=""
                width={501}
                height={501}
                className="absolute max-w-none opacity-90"
              />
              <img
                src="/assets/figma/chat-ring-5.svg"
                alt=""
                width={588}
                height={588}
                className="absolute max-w-none opacity-90"
              />
            </div>
            <ARHLogo size="md" />
          </div>

          {/* Dynamic Editorial Greeting */}
          <div className="text-center px-2">
            <Greeting />
          </div>

          {/* Subtitle */}
          <p className="mt-1.5 sm:mt-2 text-[13px] sm:text-[14.5px] md:text-[15.5px] text-[#a2aba6] font-normal text-center max-w-2xl leading-relaxed">
            Test AI models through your own API keys in a focused developer workbench.
          </p>

          {/* Mobile Mode Switcher */}
          <div className="md:hidden mt-4 flex justify-center w-full animate-fade-in">
            <ChatModeToggle />
          </div>

          {/* Centered Chat Composer Card */}
          <div className="w-full mt-6 sm:mt-7">
            <ChatInput onSend={onSendMessage} />
          </div>

          {/* Primary Connect CTA + Connection Status */}
          <div className="mt-5 sm:mt-6 flex flex-col items-center gap-2.5 w-full">
            {!isConnected ? (
              <button
                type="button"
                onClick={() => setApiKeyModalOpen(true)}
                className="flex items-center justify-center gap-2 h-[38px] w-full max-w-[220px] bg-[#14352a] hover:bg-[#1a4436] border border-[#45896a] hover:border-[#58e6a9]/70 rounded-[11px] text-[#f2f4f1] text-[13px] sm:text-[13.5px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] shadow-[0_6px_20px_rgba(0,0,0,0.35)]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#58e6a9] shrink-0" />
                <span>Connect a Provider</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModelSelectorOpen(true)}
                className="flex items-center justify-center gap-2 h-[38px] px-5 bg-[#14352a] hover:bg-[#1a4436] border border-[#45896a] hover:border-[#58e6a9]/70 rounded-[11px] text-[#f2f4f1] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98]"
              >
                <span className="w-2 h-2 rounded-full bg-[#58e6a9] shrink-0" />
                <span>
                  {selectedProvider?.name || 'Connected'} · {selectedModel?.name || selectedModel?.id || 'Select Model'}
                </span>
              </button>
            )}

            <div className="flex items-center justify-center gap-2 text-[12px] sm:text-[13px] text-[#a2aba6]">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isConnected ? 'bg-[#58e6a9]' : 'bg-[#a2aba6]'
                }`}
              />
              <span>
                {isConnected
                  ? `Ready on ${selectedProvider?.name || 'provider'}${selectedModel ? ` (${selectedModel.name || selectedModel.id})` : ''}.`
                  : 'No model connected.'}
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer with Flanking Hairlines */}
      <footer className="relative z-10 w-full max-w-[840px] mx-auto px-4 sm:px-6 pb-4 pt-2 flex items-center justify-center gap-4 sm:gap-5 select-none">
        <div className="hidden sm:block flex-1 max-w-[240px] h-px bg-[#343c39]" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setAboutModalOpen(true)}
          className="inline-flex items-center gap-2 text-[#a2aba6] hover:text-[#f2f4f1] transition-colors cursor-pointer text-[12px] sm:text-[13px] whitespace-nowrap"
          title="About ARH"
        >
          <span>ARH</span>
          <span className="text-[#4d5551]">·</span>
          <span>AI API Testing Ground</span>
          <span className="text-[#4d5551]">·</span>
          <span className="hover:underline underline-offset-4">About</span>
        </button>
        <div className="hidden sm:block flex-1 max-w-[240px] h-px bg-[#343c39]" aria-hidden="true" />
      </footer>
    </div>
  );
};
