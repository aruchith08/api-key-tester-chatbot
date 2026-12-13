import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Sliders, Info } from 'lucide-react';

interface AdvancedSetupProps {
  baseUrl: string;
  chatEndpoint: string;
  authHeader: string;
  customHeaders: string;
  manualModelId: string;
  onChange: (fields: {
    baseUrl?: string;
    chatEndpoint?: string;
    authHeader?: string;
    customHeaders?: string;
    manualModelId?: string;
  }) => void;
}

export const AdvancedSetup: React.FC<AdvancedSetupProps> = ({
  baseUrl,
  chatEndpoint,
  authHeader,
  customHeaders,
  manualModelId,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="w-full border-t border-[#2c3230] pt-3">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 text-xs text-[#a2aba6] hover:text-[#f2f4f1] transition-colors w-full text-left py-1 cursor-pointer"
      >
        {isOpen ? (
          <ChevronDown className="w-3.5 h-3.5 text-[#7b8580]" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-[#7b8580]" />
        )}
        <Sliders className="w-3.5 h-3.5 text-[#7b8580]" />
        <span className="font-medium">Advanced Setup</span>
        <span className="text-[10px] text-[#7b8580] ml-auto">
          (Custom endpoints, self-hosted, Ollama)
        </span>
      </button>

      {isOpen && (
        <div className="flex flex-col gap-3 mt-3 p-3.5 bg-[#101211] border border-[#2f3533] rounded-[12px] text-xs animate-fade-in">
          {/* Base URL */}
          <div className="flex flex-col gap-1">
            <label className="text-[#a2aba6] font-medium flex items-center justify-between">
              <span>Base URL</span>
              <span className="text-[10px] text-[#7b8580]">e.g. http://localhost:11434/v1</span>
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => onChange({ baseUrl: e.target.value })}
              placeholder="https://api.example.com/v1"
              className="bg-[#151817] border border-[#2f3533] rounded-[8px] px-3 py-1.5 text-[#f2f4f1] placeholder-[#7b8580] outline-none focus:border-[#45896a] font-mono text-[11px]"
            />
          </div>

          {/* Chat Endpoint & Auth Header */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[#a2aba6] font-medium">Chat Endpoint</label>
              <input
                type="text"
                value={chatEndpoint}
                onChange={(e) => onChange({ chatEndpoint: e.target.value })}
                placeholder="/chat/completions"
                className="bg-[#151817] border border-[#2f3533] rounded-[8px] px-3 py-1.5 text-[#f2f4f1] placeholder-[#7b8580] outline-none focus:border-[#45896a] font-mono text-[11px]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[#a2aba6] font-medium">Auth Header</label>
              <input
                type="text"
                value={authHeader}
                onChange={(e) => onChange({ authHeader: e.target.value })}
                placeholder="Authorization"
                className="bg-[#151817] border border-[#2f3533] rounded-[8px] px-3 py-1.5 text-[#f2f4f1] placeholder-[#7b8580] outline-none focus:border-[#45896a] font-mono text-[11px]"
              />
            </div>
          </div>

          {/* Manual Model ID */}
          <div className="flex flex-col gap-1">
            <label className="text-[#a2aba6] font-medium flex items-center justify-between">
              <span>Manual Model ID</span>
              <span className="text-[10px] text-[#7b8580]">Useful if model listing fails</span>
            </label>
            <input
              type="text"
              value={manualModelId}
              onChange={(e) => onChange({ manualModelId: e.target.value })}
              placeholder="e.g. llama3, mistral, custom-fine-tuned-model"
              className="bg-[#151817] border border-[#2f3533] rounded-[8px] px-3 py-1.5 text-[#f2f4f1] placeholder-[#7b8580] outline-none focus:border-[#45896a] font-mono text-[11px]"
            />
          </div>

          {/* Additional Headers */}
          <div className="flex flex-col gap-1">
            <label className="text-[#a2aba6] font-medium flex items-center justify-between">
              <span>Custom Headers (JSON)</span>
            </label>
            <textarea
              value={customHeaders}
              onChange={(e) => onChange({ customHeaders: e.target.value })}
              placeholder='{ "HTTP-Referer": "https://mysite.com" }'
              rows={2}
              className="bg-[#151817] border border-[#2f3533] rounded-[8px] px-3 py-1.5 text-[#f2f4f1] placeholder-[#7b8580] outline-none focus:border-[#45896a] font-mono text-[11px] resize-none"
            />
          </div>
        </div>
      )}
    </div>
  );
};
