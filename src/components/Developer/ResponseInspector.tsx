import React, { useState } from 'react';
import type { InspectorResponseData } from '../../types/capabilities';
import { Copy, Check } from 'lucide-react';

interface ResponseInspectorProps {
  data: InspectorResponseData | null;
}

export const ResponseInspector: React.FC<ResponseInspectorProps> = ({ data }) => {
  const [copied, setCopied] = useState(false);

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-[#a2aba6] text-xs text-center">
        <span>No response received yet in this session.</span>
        <span className="text-[#7b8580] mt-1">Provider responses and raw payloads will appear here.</span>
      </div>
    );
  }

  const isSuccess = data.status >= 200 && data.status < 300;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data.body, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // Ignore
    }
  };

  return (
    <div className="flex flex-col gap-3 text-xs font-mono">
      {/* HTTP Status Bar */}
      <div className="flex items-center justify-between p-2.5 bg-[#101211] border border-[#2c3230] rounded-xl">
        <div className="flex items-center gap-2">
          <span 
            className={`px-2 py-0.5 font-bold rounded text-[11px] tabular-nums border ${
              isSuccess
                ? 'bg-[#14352a] text-[#58e6a9] border-[#45896a]'
                : 'bg-[#241315] text-[#f29ca3] border-[#7a343b]'
            }`}
          >
            HTTP {data.status}
          </span>
          <span className="text-[#f2f4f1] text-[11px]">{data.statusText || (isSuccess ? 'OK' : 'Error')}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-[11px] text-[#a2aba6] hover:text-[#f2f4f1] px-2 py-1 rounded bg-[#151817] hover:bg-[#1a1f1d] border border-[#2c3230] transition-colors shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-[#58e6a9]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {/* Response Body JSON / Text */}
      <div className="flex flex-col gap-1">
        <span className="text-[#a2aba6] text-[11px] font-semibold uppercase tracking-wider">
          Parsed Response Payload
        </span>
        <pre className="p-3 bg-[#0b0d0c] border border-[#2c3230] rounded-xl overflow-x-auto text-[11px] leading-relaxed text-[#f2f4f1] max-h-[260px]">
          <code>{typeof data.body === 'string' ? data.body : JSON.stringify(data.body, null, 2)}</code>
        </pre>
      </div>
    </div>
  );
};
