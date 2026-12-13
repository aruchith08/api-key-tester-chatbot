import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage } from '../../types/chat';
import { useAppStore } from '../../store/appStore';
import { CodeBlock } from './CodeBlock';
import { ThinkingBlock } from './ThinkingBlock';
import { ArtifactFileCard } from './ArtifactFileCard';
import { ExecutionLogsDrawer } from './ExecutionLogsDrawer';
import { sandboxRunner } from '../../sandbox/sandboxRunner';
import { parseThinking } from '../../utils/thinkingParser';
import { Copy, Check, AlertCircle, FileText, ChevronDown } from 'lucide-react';

interface ChatMessageProps {
  message: ChatMessage;
  onRegenerate?: () => void;
  isLatest?: boolean;
}

export const ChatMessageItem: React.FC<ChatMessageProps> = ({
  message,
  onRegenerate,
  isLatest = false,
}) => {
  const { setModelSelectorOpen, setMessageExecution } = useAppStore();
  const [copied, setCopied] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const isUser = message.role === 'user';

  // Parse thinking and output separately
  const { thinking, content, isThinking } = parseThinking(message.content, message.thinking);

  const handleRunPythonCode = async (codeToRun: string) => {
    setMessageExecution(message.id, {
      status: 'running',
      statusMessage: '⚡ Initializing Python sandbox...',
      code: codeToRun
    });

    const result = await sandboxRunner.runPython(
      codeToRun,
      (statusMessage) => {
        setMessageExecution(message.id, {
          status: 'running',
          statusMessage,
          code: codeToRun
        });
      }
    );

    setMessageExecution(message.id, {
      status: result.success ? 'success' : 'error',
      statusMessage: result.success ? 'Execution complete' : 'Execution failed',
      code: codeToRun,
      stdout: result.stdout,
      stderr: result.stderr,
      durationMs: result.durationMs,
      files: result.files,
      error: result.error
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content || message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // Ignore
    }
  };

  if (message.role === 'tool') {
    return (
      <div className="w-full max-w-3xl mx-auto py-1 px-3 sm:px-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#151817] border border-[#2f3533] text-[11px] text-[#a2aba6] font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-[#58e6a9]"></span>
          <span>Tool Result ({message.tool_call_id || 'call'}): Processed by sandbox</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-3xl mx-auto py-3 sm:py-4 px-3 sm:px-6 flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      {/* User Message */}
      {isUser && (
        <div className="flex flex-col items-end max-w-[85%] sm:max-w-[75%] gap-2">
          {/* Attachments preview */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att, idx) => (
                <div key={idx} className="rounded-xl overflow-hidden border border-[#2f3533] bg-[#151817] p-1">
                  {att.type === 'image' ? (
                    <img src={att.url} alt={att.name} className="max-w-[200px] max-h-[160px] object-cover rounded-lg" />
                  ) : (
                    <div className="flex items-center gap-1.5 p-2 text-xs text-[#f2f4f1]">
                      <FileText className="w-4 h-4 text-[#a2aba6]" />
                      <span className="truncate max-w-[140px]">{att.name}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* User Text Bubble */}
          <div className="bg-[#151817] text-[#f2f4f1] px-4 py-2.5 rounded-2xl rounded-tr-xs border border-[#343c39] text-sm sm:text-base leading-relaxed break-words shadow-sm">
            {message.content}
          </div>
        </div>
      )}

      {/* Assistant Message */}
      {!isUser && (
        <div className="flex flex-col items-start w-full gap-2">
          {/* Error Message if any */}
          {message.error ? (
            <div className="flex items-start gap-2.5 p-3.5 bg-[#241315] border border-[#7a343b] rounded-xl text-xs text-[#f29ca3] w-full">
              <AlertCircle className="w-4 h-4 text-[#f29ca3] shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-semibold text-[#f29ca3]">Error Generating Response</div>
                <div className="mt-0.5 text-[#f2f4f1]/90">{message.error}</div>

                {message.errorDiagnostic && (
                  <div className="mt-2 pt-2 border-t border-[#7a343b]/60">
                    <button
                      type="button"
                      onClick={() => setShowDiagnostics(!showDiagnostics)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#f29ca3] hover:text-[#f2f4f1] font-mono transition-colors cursor-pointer"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDiagnostics ? 'rotate-180' : ''}`} />
                      <span>Diagnostics ({message.errorDiagnostic.provider || 'Provider'}{message.errorDiagnostic.statusCode ? ` · HTTP ${message.errorDiagnostic.statusCode}` : ''})</span>
                    </button>
                    {showDiagnostics && (
                      <div className="mt-2 p-2.5 rounded-lg bg-[#101211] border border-[#7a343b]/50 text-[11px] font-mono text-[#a2aba6] space-y-1 overflow-x-auto tabular-nums">
                        {message.errorDiagnostic.provider && (
                          <div><span className="text-[#7b8580]">Provider:</span> <span className="text-[#f2f4f1]">{message.errorDiagnostic.provider}</span></div>
                        )}
                        {message.errorDiagnostic.model && (
                          <div><span className="text-[#7b8580]">Model:</span> <span className="text-[#58e6a9]">{message.errorDiagnostic.model}</span></div>
                        )}
                        {message.errorDiagnostic.statusCode && (
                          <div><span className="text-[#7b8580]">Status Code:</span> <span className="text-[#f29ca3]">{message.errorDiagnostic.statusCode}</span></div>
                        )}
                        {message.errorDiagnostic.code && (
                          <div><span className="text-[#7b8580]">Error Code:</span> <span className="text-[#e8bc5d]">{message.errorDiagnostic.code}</span></div>
                        )}
                        {message.errorDiagnostic.requestId && (
                          <div><span className="text-[#7b8580]">Request ID:</span> <span className="text-[#a2aba6]">{message.errorDiagnostic.requestId}</span></div>
                        )}
                        {message.errorDiagnostic.providerMessage && message.errorDiagnostic.providerMessage !== message.error && (
                          <div><span className="text-[#7b8580]">Provider Message:</span> <span className="text-[#f2f4f1]/90">{message.errorDiagnostic.providerMessage}</span></div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 mt-2.5">
                  {onRegenerate && (
                    <button
                      type="button"
                      onClick={onRegenerate}
                      className="px-2.5 py-1 bg-[#3a1b1f] hover:bg-[#4a2328] border border-[#7a343b] text-[#f2f4f1] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      Retry Request
                    </button>
                  )}
                  {message.error.toLowerCase().includes('model') && (
                    <button
                      type="button"
                      onClick={() => setModelSelectorOpen(true)}
                      className="px-2.5 py-1 bg-[#151918] hover:bg-[#1d2321] border border-[#363e3b] text-[#f2f4f1] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      Switch Model
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="relative group w-full text-[#f2f4f1] text-sm sm:text-base leading-relaxed">
              {/* Separate Thinking Section */}
              <ThinkingBlock
                thinking={thinking}
                isThinking={isThinking}
                isStreaming={message.isStreaming}
              />

              {/* Tool Calls Badge */}
              {message.tool_calls && message.tool_calls.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {message.tool_calls.map((tc, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#151817] border border-[#45896a]/60 text-xs text-[#f2f4f1] font-mono shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#58e6a9]"></span>
                      <span className="text-[#58e6a9] font-medium">{tc.function.name}</span>
                      <span className="text-[#7b8580] text-[10px]">tool</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Markdown Rendered Content */}
              {content ? (
                <div className="prose prose-invert max-w-none prose-p:my-2 prose-pre:my-0 prose-pre:bg-transparent prose-pre:p-0 prose-headings:font-normal prose-headings:text-[#f2f4f1] prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-blockquote:border-l-[#343c39] prose-blockquote:text-[#a2aba6]">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      code({ className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        const isInline = !match && !String(children).includes('\n');
                        if (isInline) {
                          return (
                            <code className="bg-[#151817] border border-[#2f3533] text-[#58e6a9] px-1.5 py-0.5 rounded text-[13px] font-mono" {...props}>
                              {children}
                            </code>
                          );
                        }
                        return (
                          <CodeBlock
                            language={match ? match[1] : 'text'}
                            code={String(children).replace(/\n$/, '')}
                            onRunCode={handleRunPythonCode}
                            isRunning={message.execution?.status === 'running'}
                          />
                        );
                      },
                      a({ href, children }) {
                        return (
                          <a 
                            href={href} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-[#58e6a9] hover:text-[#a9f3d3] underline underline-offset-2"
                          >
                            {children}
                          </a>
                        );
                      }
                    }}
                  >
                    {content}
                  </ReactMarkdown>

                  {/* Streaming cursor pill */}
                  {message.isStreaming && !isThinking && (
                    <span className="inline-block w-2 h-4 ml-1 bg-[#58e6a9] animate-pulse rounded-xs align-middle" />
                  )}
                </div>
              ) : (
                message.isStreaming && !thinking && (
                  <span className="inline-block w-2 h-4 bg-[#58e6a9] animate-pulse rounded-xs align-middle" />
                )
              )}

              {/* Active Sandbox Execution Status Banner */}
              {message.execution?.status === 'running' && (
                <div className="my-3 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#14352a] border border-[#45896a] text-xs text-[#f2f4f1]">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#58e6a9] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#58e6a9]"></span>
                  </span>
                  <span className="font-medium font-mono">
                    {message.execution.statusMessage || 'Running code in sandbox...'}
                  </span>
                </div>
              )}

              {/* Generated Artifacts / Downloadable Files */}
              {message.execution?.files && message.execution.files.length > 0 && (
                <div className="my-3">
                  <div className="text-[11px] font-semibold text-[#a2aba6] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <span>Generated Artifacts</span>
                    <span className="text-[#58e6a9] font-mono tabular-nums">({message.execution.files.length})</span>
                  </div>
                  {message.execution.files.map((file, idx) => (
                    <ArtifactFileCard key={idx} file={file} />
                  ))}
                </div>
              )}

              {/* Execution Logs Drawer */}
              {message.execution && message.execution.status !== 'running' && (
                <ExecutionLogsDrawer execution={message.execution} />
              )}

              {/* Message Footer Controls: Copy, Metrics */}
              {!message.isStreaming && (content || thinking) && (
                <div className="flex items-center gap-3 mt-2 pt-1 text-xs text-[#7b8580] opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1 hover:text-[#f2f4f1] transition-colors cursor-pointer"
                    title="Copy full message"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#58e6a9]" />
                        <span className="text-[#58e6a9]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  {/* Latency & Token indicators */}
                  {message.metrics?.totalResponseTimeMs && (
                    <span className="font-mono text-[11px] text-[#7b8580] tabular-nums">
                      {Math.round(message.metrics.totalResponseTimeMs)}ms
                    </span>
                  )}
                  {message.metrics?.totalTokens && (
                    <span className="font-mono text-[11px] text-[#7b8580] tabular-nums">
                      {message.metrics.totalTokens} tokens
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
