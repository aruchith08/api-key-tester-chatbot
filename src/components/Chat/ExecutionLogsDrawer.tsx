import React, { useState } from 'react';
import { Terminal, ChevronDown, ChevronRight, Copy, Check, CheckCircle2, XCircle } from 'lucide-react';
import type { CodeExecutionState } from '../../types/chat';

interface ExecutionLogsDrawerProps {
  execution: CodeExecutionState;
}

export const ExecutionLogsDrawer: React.FC<ExecutionLogsDrawerProps> = ({ execution }) => {
  const [isExpanded, setIsExpanded] = useState(execution.status === 'error');
  const [copied, setCopied] = useState(false);

  const isSuccess = execution.status === 'success';
  const durationSec = execution.durationMs ? (execution.durationMs / 1000).toFixed(2) : null;

  const handleCopyLogs = async () => {
    const fullLog = [
      execution.code ? `# Executed Code:\n${execution.code}\n` : '',
      execution.stdout ? `# STDOUT:\n${execution.stdout}\n` : '',
      execution.stderr ? `# STDERR:\n${execution.stderr}\n` : '',
      execution.error ? `# ERROR:\n${execution.error}\n` : ''
    ].filter(Boolean).join('\n');

    try {
      await navigator.clipboard.writeText(fullLog);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {}
  };

  return (
    <div className="w-full my-2.5 rounded-xl border border-[#2f3533] bg-[#101211] overflow-hidden text-xs transition-all">
      {/* Drawer Header */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3.5 py-2 bg-[#151817] hover:bg-[#1a1f1d] text-left transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-[#a2aba6]" />
          <span className="font-medium text-[#f2f4f1] text-xs">Execution Logs</span>

          {durationSec && (
            <span className="text-[11px] text-[#7b8580] font-mono tabular-nums">
              ({durationSec}s)
            </span>
          )}

          {isSuccess ? (
            <span className="flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#14352a] text-[#58e6a9] border border-[#45896a]">
              <CheckCircle2 className="w-3 h-3" />
              <span>Success</span>
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#241315] text-[#f29ca3] border border-[#7a343b]">
              <XCircle className="w-3 h-3" />
              <span>Failed</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[#7b8580] text-[11px]">
          <span>{isExpanded ? 'Hide' : 'Show'}</span>
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </div>
      </button>

      {/* Drawer Content */}
      {isExpanded && (
        <div className="p-3.5 bg-[#101211] border-t border-[#2c3230] font-mono text-xs space-y-3">
          {/* Output log */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#a2aba6] mb-1.5">
              <span className="text-[#7b8580] uppercase tracking-wider text-[10px]">Console Output</span>
              <button
                type="button"
                onClick={handleCopyLogs}
                className="flex items-center gap-1 text-[#a2aba6] hover:text-[#f2f4f1] transition-colors cursor-pointer"
                title="Copy full logs"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#58e6a9]" />
                    <span className="text-[#58e6a9]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-3 bg-[#0b0d0c] border border-[#2c3230] rounded-lg max-h-60 overflow-y-auto leading-relaxed whitespace-pre-wrap selection:bg-[#204534]">
              {execution.stdout && (
                <div className="text-[#58e6a9]">{execution.stdout}</div>
              )}
              {execution.stderr && (
                <div className="text-[#e8bc5d] mt-1">{execution.stderr}</div>
              )}
              {execution.error && (
                <div className="text-[#f29ca3] mt-1">{execution.error}</div>
              )}
              {!execution.stdout && !execution.stderr && !execution.error && (
                <div className="text-[#7b8580] italic">No console output produced.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
