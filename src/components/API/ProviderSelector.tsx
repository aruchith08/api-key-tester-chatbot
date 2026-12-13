import React, { useState, useMemo } from 'react';
import { ProviderRegistry } from '../../providers/registry';
import type { ProviderDefinition } from '../../providers/types';
import { Search, ChevronRight, Check } from 'lucide-react';

interface ProviderSelectorProps {
  selectedProvider: ProviderDefinition | null;
  onSelect: (provider: ProviderDefinition) => void;
  onClose?: () => void;
}

export const ProviderSelector: React.FC<ProviderSelectorProps> = ({
  selectedProvider,
  onSelect,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return ProviderRegistry.search(searchQuery);
  }, [searchQuery]);

  const tier1 = useMemo(() => filtered.filter(p => p.tier === 1), [filtered]);
  const tier2 = useMemo(() => filtered.filter(p => p.tier === 2), [filtered]);

  return (
    <div className="flex flex-col gap-3 w-full animate-fade-in">
      {/* Search Input */}
      <div className="relative flex items-center w-full bg-[#101211] border border-[#2f3533] focus-within:border-[#45896a] rounded-[10px] px-3 py-2 text-xs">
        <Search className="w-3.5 h-3.5 text-[#7b8580] mr-2 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search AI providers (OpenAI, Groq, Gemini...)"
          className="w-full bg-transparent text-[#f2f4f1] placeholder-[#7b8580] outline-none text-xs"
          autoFocus
        />
      </div>

      {/* Provider List */}
      <div className="flex flex-col gap-3 max-h-[260px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
        {/* Tier 1 Section */}
        {tier1.length > 0 && (
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#7b8580] px-1.5 mb-1.5">
              Popular Providers
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {tier1.map((p) => {
                const isSelected = selectedProvider?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelect(p)}
                    className={`flex items-center justify-between px-3 py-2 rounded-[10px] text-left transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#14352a] text-[#f2f4f1] border-[#45896a] font-medium'
                        : 'bg-[#101211] hover:bg-[#1d2321] text-[#f2f4f1] border-[#2c3230] hover:border-[#3d4642]'
                    }`}
                  >
                    <div className="truncate mr-2">
                      <div className="text-xs font-medium truncate">{p.name}</div>
                      {p.description && (
                        <div className={`text-[10px] truncate ${isSelected ? 'text-[#a2aba6]' : 'text-[#7b8580]'}`}>
                          {p.description}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#58e6a9] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tier 2 Section */}
        {tier2.length > 0 && (
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#7b8580] px-1.5 mb-1.5 mt-1">
              More Providers & Custom
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {tier2.map((p) => {
                const isSelected = selectedProvider?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelect(p)}
                    className={`flex items-center justify-between px-3 py-2 rounded-[10px] text-left transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#14352a] text-[#f2f4f1] border-[#45896a] font-medium'
                        : 'bg-[#101211] hover:bg-[#1d2321] text-[#a2aba6] hover:text-[#f2f4f1] border-[#2c3230] hover:border-[#3d4642]'
                    }`}
                  >
                    <div className="truncate mr-2">
                      <div className="text-xs font-medium truncate">{p.name}</div>
                      {p.description && (
                        <div className={`text-[10px] truncate ${isSelected ? 'text-[#a2aba6]' : 'text-[#7b8580]'}`}>
                          {p.description}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#58e6a9] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {filtered.length === 0 && (
          <div className="text-center py-6 text-xs text-[#7b8580]">
            No providers found matching "{searchQuery}"
          </div>
        )}
      </div>
    </div>
  );
};
