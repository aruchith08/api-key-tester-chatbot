import React, { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import Prism from 'prismjs';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-sql';

interface CodeBlockProps {
  language?: string;
  code: string;
  onRunCode?: (code: string) => void;
  isRunning?: boolean;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ 
  language = 'text', 
  code,
  onRunCode,
  isRunning = false
}) => {
  const [copied, setCopied] = useState(false);

  const cleanLang = language.toLowerCase().replace(/^language-/, '');
  const grammar = Object.hasOwn(Prism.languages, cleanLang) ? Prism.languages[cleanLang] : undefined;

  // Never pass raw provider text to an HTML sink, including on Prism failure.
  // Large blocks use React's escaped text path rather than expensive highlighting.
  let highlighted: string | null = null;
  try {
    if (grammar && code.length <= 100_000) {
      highlighted = Prism.highlight(code, grammar, cleanLang);
    }
  } catch {
    highlighted = null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // Ignore
    }
  };

  return (
    <div className="relative group my-3 rounded-xl overflow-hidden border border-[#2f3533] bg-[#101211] text-xs font-mono">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#151817] border-b border-[#2c3230] text-[#a2aba6]">
        <span className="text-[11px] font-medium text-[#a2aba6] select-none">
          {cleanLang || 'code'}
        </span>
        <div className="flex items-center gap-2">
          {['python', 'py', 'python3'].includes(cleanLang) && onRunCode && (
            <button
              type="button"
              onClick={() => onRunCode(code)}
              disabled={isRunning}
              className="flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium text-[#58e6a9] hover:text-[#a9f3d3] bg-[#14352a] hover:bg-[#1a4436] border border-[#45896a] rounded transition-colors disabled:opacity-40 cursor-pointer"
              title="Execute Python script in Pyodide sandbox"
            >
              <Play className="w-3 h-3 fill-[#58e6a9]" />
              <span>{isRunning ? 'Running...' : 'Run in Sandbox'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2 py-1 text-[11px] hover:text-[#f2f4f1] rounded transition-colors cursor-pointer"
            title="Copy code"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#58e6a9]" />
                <span className="text-[#58e6a9]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#a2aba6]" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code Content */}
      <div className="p-3.5 overflow-x-auto leading-relaxed text-[#f2f4f1]">
        <pre className="!bg-transparent !p-0 !m-0">
          {highlighted === null
            ? <code className={`language-${cleanLang}`}>{code}</code>
            : <code className={`language-${cleanLang}`} dangerouslySetInnerHTML={{ __html: highlighted }} />}
        </pre>
      </div>
    </div>
  );
};
