import React, { useState, useRef, useEffect } from 'react';
import type { KeyboardEvent } from 'react';
import { Plus, MicOff, ArrowUp, Paperclip, Image as ImageIcon, X, Bot } from 'lucide-react';
import { SavedFiles } from './SavedFiles';
import { WorkbenchLink } from './WorkbenchLink';
import { CapabilityLab } from './CapabilityLab';
import { useAppStore } from '../../store/appStore';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import type { MessageAttachment } from '../../types/chat';

interface ChatInputProps {
  onSend?: (text: string, attachments?: MessageAttachment[]) => void;
  compact?: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({ onSend, compact = false }) => {
  const [text, setText] = useState('');
  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);

  const textPrefixRef = useRef('');

  // Close attachment dropdown when clicking outside
  useEffect(() => {
    if (!isAttachmentOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (attachmentMenuRef.current && !attachmentMenuRef.current.contains(e.target as Node)) {
        setIsAttachmentOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAttachmentOpen]);

  const {
    apiKey,
    selectedModel,
    selectedProvider,
    isGenerating,
    isAgentMode,
    setAgentMode,
    stopGeneration,
    setApiKeyModalOpen,
    setModelSelectorOpen,
    showNotification
  } = useAppStore();

  const { isListening, toggleListening, stopListening } = useVoiceInput({
    onTranscript: (transcript, isFinal) => {
      if (isFinal) {
        textPrefixRef.current = `${textPrefixRef.current}${transcript} `;
        setText(textPrefixRef.current.trim());
      } else {
        setText(`${textPrefixRef.current}${transcript}`);
      }
    },
    onError: (err) => {
      showNotification(err);
    }
  });

  const handleMicClick = () => {
    if (!isListening) {
      textPrefixRef.current = text ? `${text.trim()} ` : '';
    }
    toggleListening();
  };

  // Auto resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [text]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    if (isListening) {
      stopListening();
    }

    if (isGenerating) {
      stopGeneration();
      return;
    }

    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    if (!apiKey) {
      showNotification('Please add an API key first to start experimenting.');
      setApiKeyModalOpen(true);
      return;
    }

    if (onSend) {
      onSend(trimmed, attachments);
    }
    
    setText('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'file') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    
    // Check vision support if image
    if (type === 'image' && selectedProvider && !(selectedModel?.supportsVision ?? selectedModel?.capabilities.vision ?? selectedProvider.capabilities.vision)) {
      showNotification('The selected provider/model does not currently support image input.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const newAttachment: MessageAttachment = {
        type,
        name: file.name,
        url: reader.result as string,
        mimeType: file.type,
        size: file.size,
      };
      setAttachments((prev) => [...prev, newAttachment]);
      setIsAttachmentOpen(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const hasText = text.trim().length > 0 || attachments.length > 0;

  return (
    <div className={`w-full mx-auto transition-all duration-300 ${compact ? 'max-w-[710px] px-2 sm:px-4' : 'max-w-[710px]'}`}>
      <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-1 mb-1">
        <button type="button" aria-pressed={isAgentMode} onClick={() => {
          if (!isAgentMode && !window.confirm('Agent Mode may request Python execution on the dedicated runtime. Each Python run requires approval. Never include API keys in code. Continue?')) return;
          setAgentMode(!isAgentMode);
        }} className="inline-flex min-h-11 items-center gap-1.5 px-2 rounded-lg text-xs text-neutral-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400">
          <Bot className="w-4 h-4" aria-hidden="true" />
          {isAgentMode ? 'Agent on' : 'Agent off'}
        </button>
        <SavedFiles />
        <WorkbenchLink onDraft={prompt => {
          if (isListening) stopListening();
          setText(previous => previous ? previous + '\n' + prompt : prompt);
          textareaRef.current?.focus();
        }} />
        <CapabilityLab />
      </div>
      <div
        className={`relative bg-[#151817] border border-[#4d5551] hover:border-[#626d68] focus-within:border-[#58e6a9]/70 transition-all duration-200 shadow-[0_20px_50px_rgba(0,0,0,0.55)] ${
          compact ? 'rounded-[18px]' : 'rounded-[20px]'
        }`}
      >
        {/* Top attachment previews if any */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-5 pt-3 pb-2 border-b border-[#343c39]">
            {attachments.map((att, idx) => (
              <div
                key={idx}
                className="relative group flex items-center gap-2 bg-[#101613] border border-[#35443c] rounded-lg px-2.5 py-1 text-xs text-[#f2f4f1]"
              >
                {att.type === 'image' ? (
                  <img src={att.url} alt={att.name} className="w-4 h-4 rounded object-cover" />
                ) : (
                  <Paperclip className="w-3.5 h-3.5 text-[#58e6a9]" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(idx)}
                  className="text-[#a2aba6] hover:text-[#f2f4f1] ml-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Voice listening status indicator if active */}
        {isListening && (
          <div className="flex items-center gap-2 mx-4 mt-3 py-1.5 px-3 bg-red-500/10 border border-red-500/25 rounded-lg text-xs text-red-400 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-ping shrink-0" />
            <span className="font-medium">Listening... speak into your microphone (click mic to finish)</span>
          </div>
        )}

        {/* Top Prompt Input Area */}
        <div className={`flex items-start gap-2.5 ${compact ? 'px-4 pt-2.5 pb-2 min-h-[46px]' : 'px-4 sm:px-5 pt-3.5 pb-2.5 min-h-[60px]'}`}>
          {!text && !compact && (
            <span
              aria-hidden="true"
              className="mt-0.5 w-[2.5px] h-[22px] bg-[#58e6a9] rounded-[2px] shrink-0"
            />
          )}
          <textarea
            ref={textareaRef}
            aria-label="Chat message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? 'Listening... speak now' : 'How can I help you today?'}
            rows={1}
            className={`w-full bg-transparent text-[#f2f4f1] placeholder-[#8b9690] resize-none outline-none leading-snug max-h-[160px] ${
              compact ? 'text-[14px] sm:text-[15px] py-0.5' : 'text-[15px] sm:text-[16.5px] py-0.5'
            }`}
            style={{ scrollbarWidth: 'none' }}
          />
        </div>

        {/* Horizontal Divider */}
        <div className="h-px w-full bg-[#343c39]" aria-hidden="true" />

        {/* Bottom Controls Row: + Button on Left | Mic + Divider + Model Selector + Submit on Right */}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          {/* Left: Attachment & Agent Mode + Button */}
          <div ref={attachmentMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsAttachmentOpen(!isAttachmentOpen)}
              className={`flex items-center justify-center w-[38px] sm:w-[40px] h-[34px] rounded-[11px] border transition-all duration-150 cursor-pointer active:scale-[0.97] ${
                isAttachmentOpen
                  ? 'bg-[#18382b] border-[#45896a] text-[#f2f4f1]'
                  : 'bg-[#151918] hover:bg-[#1e2422] border-[#363e3b] hover:border-[#4b5651] text-[#f2f4f1]'
              }`}
              title="Add attachment or toggle agent mode"
              aria-label="Add attachment or toggle agent mode"
            >
              <Plus className="w-4 h-4" />
            </button>

            {/* Hidden native file inputs */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileUpload(e, 'image')}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.json,.pdf,.csv,.py,.js,.ts"
              className="hidden"
              onChange={(e) => handleFileUpload(e, 'file')}
            />

            {/* Attachment dropdown popover */}
            {isAttachmentOpen && (
              <div
                className="absolute bottom-full left-0 mb-2 w-56 bg-[#151b18] border border-[#35443c] rounded-[14px] shadow-[0_12px_32px_rgba(0,0,0,0.6)] py-1.5 z-50 backdrop-blur-md animate-fade-in"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    imageInputRef.current?.click();
                    setIsAttachmentOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs text-[#f2f4f1] hover:bg-[#1e2a24] transition-colors text-left cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#58e6a9]" />
                  <span>Upload Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fileInputRef.current?.click();
                    setIsAttachmentOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs text-[#f2f4f1] hover:bg-[#1e2a24] transition-colors text-left cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5 text-[#a2aba6]" />
                  <span>Upload File</span>
                </button>
                <div className="h-px bg-[#293831] my-1" />
                <button
                  type="button"
                  onClick={() => {
                    const next = !isAgentMode;
                    if (next && !window.confirm('Agent Mode may request Python execution on the dedicated runtime. Each Python run requires approval. Never include API keys in code. Continue?')) return;
                    setAgentMode(next);
                    showNotification(next ? '🤖 Agent Mode enabled' : '💬 Direct Mode enabled');
                    setIsAttachmentOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-[#f2f4f1] hover:bg-[#1e2a24] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Bot className={`w-3.5 h-3.5 ${isAgentMode ? 'text-[#58e6a9]' : 'text-[#a2aba6]'}`} />
                    <span>Agent Mode</span>
                  </div>
                  <span className={`w-2 h-2 rounded-full ${isAgentMode ? 'bg-[#58e6a9] animate-pulse' : 'bg-[#4d5551]'}`} />
                </button>
              </div>
            )}
          </div>

          {/* Right Controls: Microphone, Divider, Model Dropdown Pill, Submit Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Microphone Button */}
            <button
              type="button"
              onClick={handleMicClick}
              className={`flex items-center justify-center w-[34px] h-[34px] rounded-[10px] transition-all cursor-pointer ${
                isListening
                  ? 'text-red-400 bg-red-500/20 ring-1 ring-red-500/50 hover:bg-red-500/30 animate-pulse'
                  : 'text-[#c4ccc8] hover:text-[#f2f4f1] hover:bg-[#1e2422]'
              }`}
              title={isListening ? 'Listening... Click to stop' : 'Voice Input (Speech-to-Text)'}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            >
              {isListening ? (
                <MicOff className="w-[18px] h-[18px]" />
              ) : (
                <img
                  src="/assets/figma/icon-microphone.svg"
                  alt=""
                  width={22}
                  height={22}
                  className="pointer-events-none scale-[0.8]"
                />
              )}
            </button>

            {/* Vertical Divider */}
            <div className="h-[22px] w-px bg-[#343c39] hidden xs:block" aria-hidden="true" />

            {/* Model Indicator & Dropdown Pill */}
            <button
              type="button"
              onClick={() => {
                if (!apiKey) {
                  setApiKeyModalOpen(true);
                } else {
                  setModelSelectorOpen(true);
                }
              }}
              className="flex items-center justify-between gap-2 h-[34px] px-3 bg-[#151918] hover:bg-[#1e2422] border border-[#363e3b] hover:border-[#4b5651] rounded-[10px] text-[12.5px] sm:text-[13px] font-semibold text-[#f2f4f1] transition-all duration-150 cursor-pointer active:scale-[0.98] max-w-[140px] sm:max-w-[200px] shrink-0"
              title={selectedModel ? `Model: ${selectedModel.name || selectedModel.id}` : 'Select Model'}
            >
              <img
                src="/assets/figma/icon-layers.svg"
                alt=""
                width={22}
                height={22}
                className="shrink-0 pointer-events-none scale-[0.78]"
              />
              <span className="truncate">
                {selectedModel ? selectedModel.name || selectedModel.id : 'No Model'}
              </span>
              <img
                src="/assets/figma/icon-chevron-down.svg"
                alt=""
                width={18}
                height={18}
                className="shrink-0 pointer-events-none scale-[0.78]"
              />
            </button>

            {/* Send / Stop Button */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!hasText && !isGenerating}
              className={`flex items-center justify-center w-[36px] h-[34px] rounded-full text-[14px] font-semibold transition-all duration-150 shrink-0 ${
                isGenerating
                  ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/50 cursor-pointer'
                  : hasText
                    ? 'bg-[#204534] hover:bg-[#285641] text-[#f2f4f1] border border-[#45896a] shadow-md cursor-pointer active:scale-[0.96]'
                    : 'bg-[#252b28] text-[#a2aba6] cursor-not-allowed'
              }`}
              title={isGenerating ? 'Stop Generation' : 'Send message'}
              aria-label={isGenerating ? 'Stop Generation' : 'Send message'}
            >
              {isGenerating ? (
                <span className="w-2.5 h-2.5 rounded-xs bg-red-400" />
              ) : (
                <ArrowUp className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
