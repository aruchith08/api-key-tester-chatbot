import React, { useState, useRef, useEffect } from 'react';
import { Square, Pause, Play, X, Paperclip } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { DualSettingsPopover } from './DualSettingsPopover';
import type { MessageAttachment } from '../../types/chat';

interface DualComposerProps {
  onSendAI1: (text: string, attachments?: MessageAttachment[]) => void;
  onSendBoth: (text: string, attachments?: MessageAttachment[]) => void;
  onSendAI2: (text: string, attachments?: MessageAttachment[]) => void;
  onStartTalk: (starterPrompt?: string) => void;
  onRunPipeline: (text: string, attachments?: MessageAttachment[]) => void;
  onPauseAuto: () => void;
  onResumeAuto: () => void;
  onStopAuto: () => void;
  onStop: () => void;
  isGenerating: boolean;
  disabled?: boolean;
}

export const DualComposer: React.FC<DualComposerProps> = ({
  onSendAI1,
  onSendBoth,
  onSendAI2,
  onStartTalk,
  onRunPipeline,
  onPauseAuto,
  onResumeAuto,
  onStopAuto,
  onStop,
  isGenerating,
  disabled = false,
}) => {
  const {
    dualInteractionMode,
    autoChatState,
    dualAwaitingApproval,
  } = useAppStore();

  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const heldArrowRef = useRef<'ArrowLeft' | 'ArrowRight' | null>(null);

  // Auto-resize textarea height only when user enters text
  useEffect(() => {
    if (textareaRef.current) {
      if (!text) {
        textareaRef.current.style.height = '24px';
        return;
      }
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [text]);

  const clearComposer = () => {
    setText('');
    setAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handlePrimaryAction = () => {
    if (isGenerating || disabled) return;
    const trimmed = text.trim();

    if (dualInteractionMode === 'conversation') {
      onStartTalk(trimmed || undefined);
      if (trimmed) clearComposer();
      return;
    }

    if (dualInteractionMode === 'pipeline') {
      if (!trimmed && attachments.length === 0) return;
      onRunPipeline(trimmed, attachments);
      clearComposer();
      return;
    }

    // Compare mode: send to both
    if (!trimmed && attachments.length === 0) return;
    onSendBoth(trimmed, attachments);
    clearComposer();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      heldArrowRef.current = e.key;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0 && dualInteractionMode !== 'conversation') {
        return;
      }

      if (heldArrowRef.current === 'ArrowLeft' && trimmed) {
        onSendAI1(trimmed, attachments);
        clearComposer();
        return;
      }

      if (heldArrowRef.current === 'ArrowRight' && trimmed) {
        onSendAI2(trimmed, attachments);
        clearComposer();
        return;
      }

      handlePrimaryAction();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === heldArrowRef.current) {
      heldArrowRef.current = null;
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const reader = new FileReader();
    reader.onload = () => {
      const nextAtt: MessageAttachment = {
        type: isImage ? 'image' : 'file',
        name: file.name,
        url: reader.result as string,
        mimeType: file.type,
        size: file.size,
      };
      setAttachments((prev) => [...prev, nextAtt]);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const primaryLabel =
    dualInteractionMode === 'conversation'
      ? 'Start Talk'
      : dualInteractionMode === 'pipeline'
        ? 'Run Pipeline'
        : 'Send to Both';

  const placeholderText =
    dualInteractionMode === 'conversation'
      ? 'Start the conversation… (e.g., “Design a scalable railway route planner…”)'
      : dualInteractionMode === 'pipeline'
        ? 'Enter a prompt for Pipeline (A → B → A)…'
        : 'Enter a prompt to compare AI 1 and AI 2 side-by-side…';

  return (
    <div className="relative w-full max-w-[960px] mx-auto">
      {/* Anchored Conversation Settings Popover */}
      <DualSettingsPopover
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Composer Bar */}
      <div className="w-full bg-[#151817] border border-[#4d5551] focus-within:border-[#6a7570] rounded-[11px] shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all">
        {/* Attached files preview row */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-2 pb-1.5 border-b border-[#2d3230]">
            {attachments.map((att, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#101211] border border-[#343c39] text-xs text-[#f2f4f1]"
              >
                <Paperclip className="w-3 h-3 text-[#58e6a9]" />
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(idx)}
                  className="text-[#a2aba6] hover:text-[#f2f4f1] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 min-h-[44px] px-2 py-1">
          {/* Left: Attach files button */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.txt,.md,.json,.pdf,.csv,.py,.js,.ts"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            title="Attach file"
            aria-label="Attach file"
            className="flex items-center justify-center w-[32px] h-[32px] rounded-full bg-[#252b28] hover:bg-[#2f3833] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <img
              src="/assets/figma/icon-paperclip.svg"
              alt=""
              width={22}
              height={22}
              className="pointer-events-none scale-[0.78]"
            />
          </button>

          {/* Center: Prompt textarea */}
          <div className="flex-1 flex items-center min-w-0">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyUp}
              onBlur={() => {
                heldArrowRef.current = null;
              }}
              placeholder={placeholderText}
              rows={1}
              disabled={disabled}
              className="w-full bg-transparent text-[13px] sm:text-[14px] text-[#f2f4f1] placeholder-[#a2aba6] placeholder:truncate focus:outline-none resize-none max-h-[140px] leading-snug py-0.5"
              style={{ scrollbarWidth: 'none' }}
            />
          </div>

          {/* Right: Conversation settings + Primary / Running Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-dual-settings-trigger="true"
              onClick={() => setIsSettingsOpen((prev) => !prev)}
              aria-expanded={isSettingsOpen}
              title="Conversation settings"
              aria-label="Conversation settings"
              className={`flex items-center justify-center w-[34px] h-[34px] rounded-[9px] border transition-all cursor-pointer ${
                isSettingsOpen
                  ? 'bg-[#202624] border-[#4d5551]'
                  : 'bg-transparent border-transparent hover:bg-[#1e2422] hover:border-[#363e3b]'
              }`}
            >
              <img
                src="/assets/figma/icon-sliders.svg"
                alt=""
                width={22}
                height={22}
                className="pointer-events-none scale-[0.8]"
              />
            </button>

            {autoChatState === 'running' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onPauseAuto}
                  className="flex items-center gap-1.5 h-[34px] px-3 rounded-[10px] bg-[#282218] hover:bg-[#352d20] border border-[#8d723f] text-[#f2f4f1] text-[12.5px] font-semibold transition-all cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5 text-[#e8bc5d]" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={onStopAuto}
                  className="flex items-center gap-1.5 h-[34px] px-3 rounded-[10px] bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-red-200 text-[12.5px] font-semibold transition-all cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            ) : autoChatState === 'paused' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onResumeAuto}
                  className="flex items-center gap-1.5 h-[34px] px-3.5 rounded-[10px] bg-[#14352a] hover:bg-[#1a4436] border border-[#45896a] text-[#f2f4f1] text-[12.5px] font-semibold transition-all cursor-pointer"
                >
                  <Play className="w-3 h-3 text-[#58e6a9]" />
                  <span>{dualAwaitingApproval ? 'Next Turn' : 'Resume'}</span>
                </button>
                <button
                  type="button"
                  onClick={onStopAuto}
                  className="flex items-center gap-1.5 h-[34px] px-3 rounded-[10px] bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-red-200 text-[12.5px] font-semibold transition-all cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            ) : isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                className="flex items-center justify-center gap-1.5 h-[34px] px-4 rounded-[10px] bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-red-200 text-[13px] font-semibold transition-all cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={disabled}
                className="flex items-center justify-center gap-1.5 h-[34px] px-4 rounded-[10px] bg-[#14352a] hover:bg-[#1a4536] border border-[#45896a] hover:border-[#58e6a9]/70 text-[#f2f4f1] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] shrink-0"
              >
                <Play className="w-3 h-3 text-[#f2f4f1]" />
                <span>{primaryLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

