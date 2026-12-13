import React, { useState } from 'react';
import { Eye, EyeOff, Clipboard, Check } from 'lucide-react';

interface ApiKeyInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const ApiKeyInput: React.FC<ApiKeyInputProps> = ({
  value,
  onChange,
  placeholder = 'Paste your API key...',
  disabled = false,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [pasted, setPasted] = useState(false);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onChange(text.trim());
        setPasted(true);
        setTimeout(() => setPasted(false), 2000);
      }
    } catch (err) {
      // Clipboard permissions denied or unavailable
    }
  };

  return (
    <div className="relative flex items-center w-full bg-[#101211] border border-[#2f3533] hover:border-[#4d5551] focus-within:border-[#45896a] rounded-[11px] transition-all duration-150">
      <input
        type={showKey ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        spellCheck="false"
        className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#f2f4f1] placeholder-[#7b8580] outline-none font-mono tracking-wide"
      />

      <div className="flex items-center gap-1 pr-2.5">
        {/* Paste helper button */}
        {!value && (
          <button
            type="button"
            onClick={handlePaste}
            disabled={disabled}
            className="flex items-center gap-1 px-2 py-1 text-xs text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1d2321] rounded-lg transition-colors cursor-pointer"
            title="Paste from clipboard"
          >
            {pasted ? (
              <Check className="w-3.5 h-3.5 text-[#58e6a9]" />
            ) : (
              <Clipboard className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Paste</span>
          </button>
        )}

        {/* Show/Hide key toggle */}
        {value && (
          <button
            type="button"
            onClick={() => setShowKey(!showKey)}
            disabled={disabled}
            className="p-1.5 text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1d2321] rounded-lg transition-colors cursor-pointer"
            title={showKey ? 'Hide key' : 'Show key'}
          >
            {showKey ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};
