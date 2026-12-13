import { MessagePrimitive, ThreadPrimitive } from '@assistant-ui/react';
import React, { useRef, useEffect, useState } from 'react';
import { useAppStore } from '../../store/appStore';
import { ChatMessageItem } from './ChatMessageItem';
import { ChatInput } from './ChatInput';
import { RotateCcw, Trash2, ArrowDown } from 'lucide-react';
import type { MessageAttachment } from '../../types/chat';

interface ChatConversationProps {
  onSendMessage: (text: string, attachments?: MessageAttachment[]) => void;
  onRegenerate: () => void;
}

export const ChatConversation: React.FC<ChatConversationProps> = ({
  onSendMessage,
  onRegenerate,
}) => {
  const {
    messages,
    isGenerating,
    selectedModel,
    setModelSelectorOpen,
    clearChat,
  } = useAppStore();

  const byId = React.useMemo(() => new Map(messages.map(m => [m.id, m])), [messages]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  const prevMessagesCountRef = useRef(messages.length);
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    // User is considered scrolled up if more than 120px from bottom
    const scrolledUp = scrollHeight - scrollTop - clientHeight > 120;
    setIsUserScrolledUp(scrolledUp);
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    setIsUserScrolledUp(false);
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    const isNewUserMessage =
      messages.length > prevMessagesCountRef.current &&
      messages[messages.length - 1]?.role === 'user';

    if (isNewUserMessage) {
      scrollToBottom('smooth');
    } else if (!isUserScrolledUp) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }

    prevMessagesCountRef.current = messages.length;
  }, [messages, isGenerating, isUserScrolledUp]);

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] sm:h-[calc(100vh-60px)] w-full bg-[#111312] text-[#f2f4f1] select-none overflow-hidden">
      {/* Compact Session Controls Sub-bar */}
      <div className="shrink-0 px-4 sm:px-6 py-2 border-b border-[#242b28] bg-[#101413]/80 backdrop-blur-md z-30">
        <div className="max-w-[920px] mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setModelSelectorOpen(true)}
            className="flex items-center gap-1.5 h-8 px-3 bg-[#151918] hover:bg-[#1d2321] border border-[#363e3b] rounded-[10px] text-xs text-[#f2f4f1] transition-colors cursor-pointer"
          >
            <img src="/assets/figma/icon-layers.svg" alt="" width={16} height={16} className="shrink-0" />
            <span className="font-medium truncate max-w-[140px] sm:max-w-[240px]">
              {selectedModel?.name || selectedModel?.id || 'No Model'}
            </span>
          </button>

          <span role="status" className="hidden sm:flex items-center gap-2 text-xs text-[#a2aba6]">
            <span className={isGenerating ? 'size-1.5 rounded-full bg-[#58e6a9] motion-safe:animate-pulse' : 'size-1.5 rounded-full bg-[#69746e]'} />
            {isGenerating ? 'Generating…' : messages.length + (messages.length === 1 ? ' message' : ' messages')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isGenerating || messages.length === 0}
              className="flex items-center justify-center h-8 px-2.5 sm:px-3 bg-[#151918] hover:bg-[#1d2321] border border-[#363e3b] text-xs font-semibold text-[#a2aba6] hover:text-[#f2f4f1] rounded-[10px] transition-colors disabled:opacity-30 cursor-pointer"
              title="Regenerate latest AI response"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline ml-1.5">Regenerate</span>
            </button>
            <button
              type="button"
              onClick={clearChat}
              className="flex items-center justify-center h-8 px-2.5 sm:px-3 bg-[#151918] hover:bg-red-950/40 border border-[#363e3b] hover:border-red-500/40 text-xs font-semibold text-[#a2aba6] hover:text-red-300 rounded-[10px] transition-colors cursor-pointer"
              title="Clear temporary session"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline ml-1.5">Clear</span>
            </button>
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <main
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-2 sm:px-4 py-4 select-text relative"
        style={{ scrollbarWidth: 'thin' }}
      >
        <div className="flex flex-col gap-2 pb-6">
          <ThreadPrimitive.Messages>
            {({ message }) => {
              const original = byId.get(message.id);
              if (!original) return null;
              return (
                <MessagePrimitive.Root data-arh-message={original.role}>
                  <ChatMessageItem
                    message={original}
                    onRegenerate={onRegenerate}
                    isLatest={original === messages.at(-1)}
                  />
                </MessagePrimitive.Root>
              );
            }}
          </ThreadPrimitive.Messages>
          <div ref={messagesEndRef} />
        </div>

        {/* Floating Jump to Latest Button */}
        {isUserScrolledUp && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="sticky bottom-4 left-1/2 -translate-x-1/2 mx-auto z-20 flex items-center gap-1.5 px-3.5 py-1.5 bg-[#151b18]/95 hover:bg-[#1d2621] border border-[#35443c] rounded-full text-xs text-[#f2f4f1] shadow-xl backdrop-blur-md transition-all cursor-pointer hover:border-[#45896a]"
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#58e6a9]" />
            <span>Jump to latest</span>
          </button>
        )}
      </main>

      {/* Bottom Sticky Input Container */}
      <footer className="shrink-0 pb-4 sm:pb-6 pt-2 bg-gradient-to-t from-[#111312] via-[#111312]/95 to-transparent z-10">
        <ChatInput onSend={onSendMessage} compact={true} />
      </footer>
    </div>
  );
};
