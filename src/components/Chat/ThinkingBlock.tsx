import React, { useState, useEffect } from 'react';
import { Brain, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';

interface ThinkingBlockProps {
  thinking: string;
  isThinking?: boolean;
  isStreaming?: boolean;
}

export const ThinkingBlock: React.FC<ThinkingBlockProps> = ({
  thinking,
  isThinking = false,
  isStreaming = false
}) => {
  const [isExpanded, setIsExpanded] = useState(isThinking && isStreaming);

  // Auto-expand when thinking starts streaming
  useEffect(() => {
    if (isThinking && isStreaming) {
      setIsExpanded(true);
    }
  }, [isThinking, isStreaming]);

  if (!thinking && !isThinking) return null;

  const wordCount = thinking.trim() ? thinking.trim().split(/\s+/).length : 0;
  const isActive = isThinking && isStreaming;

  return (
    <div className="w-full mb-3 rounded-xl border border-[#2f3533] bg-[#151817] overflow-hidden transition-all duration-200">
      {/* Header bar */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-[#1a1f1d] text-left transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex items-center justify-center">
            <Brain className={`w-3.5 h-3.5 ${isActive ? 'text-[#58e6a9]' : 'text-[#a2aba6]'}`} />
            {isActive && (
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-[#58e6a9] rounded-full animate-ping" />
            )}
          </div>
          <span className="text-xs font-medium text-[#f2f4f1]">
            {isActive ? 'Thinking...' : 'Thought Process'}
          </span>
          {!isActive && wordCount > 0 && (
            <span className="text-[11px] text-[#a2aba6] font-mono bg-[#101211] border border-[#2c3230] px-1.5 py-0.5 rounded-md tabular-nums">
              {wordCount} words
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[#7b8580] hover:text-[#f2f4f1] text-[11px]">
          <span>{isExpanded ? 'Hide' : 'Show'}</span>
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </div>
      </button>

      {/* Collapsible Content */}
      {isExpanded && (
        <div className="border-t border-[#2c3230] px-4 py-3 bg-[#101211] max-h-80 overflow-y-auto font-mono text-xs text-[#a2aba6] leading-relaxed whitespace-pre-wrap selection:bg-[#204534]">
          {thinking}
          {isActive && (
            <span className="inline-block w-1.5 h-3.5 ml-1 bg-[#58e6a9] animate-pulse align-middle rounded-xs" />
          )}
        </div>
      )}
    </div>
  );
};
