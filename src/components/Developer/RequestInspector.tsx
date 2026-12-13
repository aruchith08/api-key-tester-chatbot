import React, { useState } from 'react';
import type { InspectorRequestData } from '../../types/capabilities';
import { sanitizeHeaders, sanitizeUrl } from '../../utils/maskApiKey';
import { useAppStore } from '../../store/appStore';
import { getRuntimeModelId } from '../../types/provider';
import { Copy, Check, Radio } from 'lucide-react';

interface RequestInspectorProps {
  data: InspectorRequestData | null;
}

export const RequestInspector: React.FC<RequestInspectorProps> = ({ data }) => {
  const { selectedProvider, selectedModel, modelSource } = useAppStore();
  const [copied, setCopied] = useState(false);

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-[#a2aba6] text-xs text-center">
        <span>No request sent yet in this session.</span>
        <span className="text-[#7b8580] mt-1">Send a message in chat to inspect live HTTP traffic.</span>
      </div>
    );
  }

  const sanitizedUrl = sanitizeUrl(data.url);
  const sanitizedHeaders = sanitizeHeaders(data.headers);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({
        method: data.method,
        url: sanitizedUrl,
        headers: sanitizedHeaders,
        body: data.body
      }, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // Ignore
    }
  };

  return (
    <div className="flex flex-col gap-3 text-xs font-mono">
      {/* Provider & Model Source Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#101211] border border-[#2c3230] rounded-xl font-sans text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[#7b8580]">Provider:</span>
          <span className="text-[#f2f4f1] font-medium">{selectedProvider?.name || 'Unknown'}</span>
          <span className="text-[#4d5551]">•</span>
          <span className="text-[#7b8580]">Model:</span>
          <span className="text-[#a2aba6] font-mono text-[11px]">{getRuntimeModelId(selectedModel, 'default')}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[#7b8580] text-[11px]">Model Source:</span>
          {modelSource === 'live' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#14352a] text-[#58e6a9] border border-[#45896a]">
              <Radio className="w-2.5 h-2.5 animate-pulse text-[#58e6a9]" />
              Live Provider API
            </span>
          ) : modelSource === 'fallback' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#282218] text-[#e8bc5d] border border-[#8d723f]">
              Fallback Catalog
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#151817] text-[#a2aba6] border border-[#2c3230]">
              Default
            </span>
          )}
        </div>
      </div>

      {/* Method & Sanitized URL */}
      <div className="flex items-center justify-between gap-2 p-2.5 bg-[#101211] border border-[#2c3230] rounded-xl">
        <div className="flex items-center gap-2 truncate">
          <span className="px-2 py-0.5 bg-[#14352a] text-[#58e6a9] border border-[#45896a] font-bold rounded text-[11px]">
            {data.method}
          </span>
          <span className="text-[#f2f4f1] truncate text-[11px] font-mono">{sanitizedUrl}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-[11px] text-[#a2aba6] hover:text-[#f2f4f1] px-2 py-1 rounded bg-[#151817] hover:bg-[#1a1f1d] border border-[#2c3230] transition-colors shrink-0 font-sans cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-[#58e6a9]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {/* Sanitized Headers */}
      <div className="flex flex-col gap-1">
        <span className="text-[#a2aba6] text-[11px] font-semibold uppercase tracking-wider">
          Headers (Sanitized)
        </span>
        <div className="p-3 bg-[#0b0d0c] border border-[#2c3230] rounded-xl overflow-x-auto text-[11px] leading-relaxed text-[#f2f4f1]">
          {Object.entries(sanitizedHeaders).map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <span className="text-[#7b8580] select-none">{k}:</span>
              <span className="text-[#f2f4f1] break-all">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Request Body JSON */}
      <div className="flex flex-col gap-1">
        <span className="text-[#a2aba6] text-[11px] font-semibold uppercase tracking-wider">
          Request Body
        </span>
        <pre className="p-3 bg-[#0b0d0c] border border-[#2c3230] rounded-xl overflow-x-auto text-[11px] leading-relaxed text-[#58e6a9] max-h-[220px]">
          <code>{JSON.stringify(data.body, null, 2)}</code>
        </pre>
      </div>
    </div>
  );
};
