import React, { useState, useMemo } from 'react';
import { useAppStore } from '../../store/appStore';
import { ProviderRegistry } from '../../providers/registry';
import type { Model } from '../../types/provider';
import { 
  Search, 
  Zap, 
  Check, 
  X, 
  ShieldCheck, 
  RefreshCw, 
  Plus, 
  Brain, 
  Eye, 
  MessageSquare 
} from 'lucide-react';
import { isNvidiaChatCompatible, invalidateNvidiaCache } from '../../providers/nvidia/nvidiaBuildCatalog';
import { invalidateModelCache, getCachedModels } from '../../providers/modelCache';

interface DualModelModalProps {
  slot: 'A' | 'B' | null;
  onClose: () => void;
}

export const DualModelModal: React.FC<DualModelModalProps> = ({ slot, onClose }) => {
  const {
    selectedProvider,
    apiKey,
    dualModelA,
    dualModelB,
    dualModelsA,
    dualModelsB,
    dualProviderA,
    dualProviderB,
    dualApiKeyA,
    dualApiKeyB,
    setDualModelA,
    setDualModelB,
    setDualModelsA,
    setDualModelsB,
    dualNameA,
    dualNameB,
    setDualNameA,
    setDualNameB,
    storedKeys,
    showNotification
  } = useAppStore();

  const isSlotA = slot === 'A';
  const accentText = isSlotA ? 'text-[#58e6a9]' : 'text-[#e8bc5d]';
  const accentBorder = isSlotA ? 'border-[#57e5a8]/70' : 'border-[#8d723f]';
  const accentBg = isSlotA ? 'bg-[#143629]' : 'bg-[#282218]';
  const badgeClass = isSlotA 
    ? 'bg-[#18382b] text-[#58e6a9] border-[#45896a]/60' 
    : 'bg-[#32291b] text-[#e8bc5d] border-[#8d723f]/60';

  const slotKey = isSlotA ? dualApiKeyA : dualApiKeyB;
  const slotProvider = isSlotA ? dualProviderA : dualProviderB;
  const slotModels = isSlotA ? dualModelsA : dualModelsB;

  const initialProviderId = slot === 'A'
    ? (dualProviderA?.id || selectedProvider?.id || 'groq')
    : (dualProviderB?.id || selectedProvider?.id || 'groq');

  const [search, setSearch] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState<string>(initialProviderId);
  const [activeCategory, setActiveCategory] = useState<string>('chat');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customModelInput, setCustomModelInput] = useState('');

  const activeProvider = useMemo(() => {
    return ProviderRegistry.getById(selectedProviderId) || ProviderRegistry.getAll()[0];
  }, [selectedProviderId]);

  const isNvidia = activeProvider.id === 'nvidia' || activeProvider.id === 'nvidia-nim';

  // Effective API key for the active provider in this slot
  const effectiveKeyForActiveProvider = useMemo(() => {
    if (slotProvider?.id === activeProvider.id && slotKey) {
      return slotKey;
    }
    const stored = storedKeys.find(k => k.providerId === activeProvider.id);
    if (stored?.apiKey) return stored.apiKey;
    if (selectedProvider?.id === activeProvider.id && apiKey) return apiKey;
    return '';
  }, [slotProvider, slotKey, activeProvider, storedKeys, selectedProvider, apiKey]);

  // Compute available models for the selected provider in this slot
  const availableModels = useMemo<Model[]>(() => {
    if (slotProvider?.id === activeProvider.id && slotModels && slotModels.length > 0) {
      return slotModels;
    }
    const cached = getCachedModels(activeProvider.id, effectiveKeyForActiveProvider);
    if (cached && cached.length > 0) {
      return cached;
    }
    if (activeProvider.fallbackModels && activeProvider.fallbackModels.length > 0) {
      return activeProvider.fallbackModels;
    }
    return ProviderRegistry.getCuratedModels(activeProvider.id);
  }, [slotProvider, activeProvider, slotModels, effectiveKeyForActiveProvider]);

  // Dynamic category tabs based on models present
  const categories = useMemo(() => {
    if (isNvidia) {
      return [
        { id: 'chat', label: 'Chat' },
        { id: 'vision', label: 'Vision' },
        { id: 'reasoning', label: 'Reasoning' },
        { id: 'embedding', label: 'Embeddings' },
        { id: 'audio', label: 'Audio' },
        { id: 'translation', label: 'Translation' },
        { id: 'safety', label: 'Safety' },
        { id: 'all', label: 'All Models' }
      ];
    }

    const cats: { id: string; label: string }[] = [{ id: 'chat', label: 'Chat' }];
    const hasVision = availableModels.some(m => m.supportsVision || m.capabilities?.vision || m.category === 'vision');
    if (hasVision) cats.push({ id: 'vision', label: 'Vision' });

    const hasReasoning = availableModels.some(m => m.supportsReasoning || m.category === 'reasoning');
    if (hasReasoning) cats.push({ id: 'reasoning', label: 'Reasoning' });

    const hasFree = availableModels.some(m => m.freeEndpoint);
    if (hasFree) cats.push({ id: 'free', label: 'Free Models' });

    const hasEmbedding = availableModels.some(m => m.category === 'embedding');
    if (hasEmbedding) cats.push({ id: 'embedding', label: 'Embeddings' });

    const hasAudio = availableModels.some(m => m.category === 'audio');
    if (hasAudio) cats.push({ id: 'audio', label: 'Audio' });

    if (cats.length > 1) {
      cats.push({ id: 'all', label: 'All Models' });
    }

    return cats;
  }, [availableModels, isNvidia]);

  // Filtered models by category and search term
  const filteredModels = useMemo(() => {
    let list = availableModels;

    if (activeCategory === 'chat') {
      if (isNvidia) {
        list = list.filter(m => isNvidiaChatCompatible(m));
      } else {
        list = list.filter(m => m.supportsChat !== false && m.category !== 'embedding' && m.category !== 'audio' && m.category !== 'safety');
      }
    } else if (activeCategory === 'vision') {
      list = list.filter(m => m.supportsVision || m.capabilities?.vision || m.category === 'vision');
    } else if (activeCategory === 'reasoning') {
      list = list.filter(m => m.supportsReasoning || m.category === 'reasoning');
    } else if (activeCategory === 'free') {
      list = list.filter(m => m.freeEndpoint);
    } else if (activeCategory === 'embedding') {
      list = list.filter(m => m.category === 'embedding');
    } else if (activeCategory === 'audio') {
      list = list.filter(m => m.category === 'audio');
    } else if (activeCategory === 'translation') {
      list = list.filter(m => m.category === 'translation');
    } else if (activeCategory === 'safety') {
      list = list.filter(m => m.category === 'safety');
    }

    const q = search.toLowerCase().trim();
    if (!q) return list;
    return list.filter(m =>
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      (m.publisher && m.publisher.toLowerCase().includes(q)) ||
      (m.description && m.description.toLowerCase().includes(q))
    );
  }, [availableModels, search, isNvidia, activeCategory]);

  if (!slot) return null;

  const currentSelectedModel = slot === 'A' ? dualModelA : dualModelB;

  const handleSelectModel = (model: Model) => {
    if (slot === 'A') {
      setDualModelA(model, activeProvider);
      if (!dualNameA || dualNameA === 'AI 1') {
        setDualNameA(model.name || model.id);
      }
    } else {
      setDualModelB(model, activeProvider);
      if (!dualNameB || dualNameB === 'AI 2') {
        setDualNameB(model.name || model.id);
      }
    }
    onClose();
  };

  // Live Refresh Action Button
  const handleRefreshModels = async () => {
    if (!effectiveKeyForActiveProvider) {
      showNotification(`Connect an API key for ${activeProvider.name} to refresh live models.`);
      return;
    }

    setIsRefreshing(true);
    try {
      invalidateModelCache(activeProvider.id, effectiveKeyForActiveProvider);
      if (isNvidia) {
        invalidateNvidiaCache();
      }
      const adapter = ProviderRegistry.resolveAdapter(activeProvider);
      const freshModels = await adapter.getModels(effectiveKeyForActiveProvider);
      
      if (isSlotA) {
        setDualModelsA(freshModels);
      } else {
        setDualModelsB(freshModels);
      }
      showNotification(`Refreshed ${freshModels.length} models for AI ${isSlotA ? '1' : '2'} (${activeProvider.name}).`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to refresh models from API.');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Custom Model ID Entry
  const handleAddCustomModel = () => {
    const trimmed = customModelInput.trim();
    if (!trimmed) return;

    const newModel: Model = {
      id: trimmed,
      apiModelId: trimmed,
      name: trimmed,
      displayName: trimmed,
      provider: activeProvider.name,
      isDefault: true,
      supportsChat: true,
      capabilities: { text: true, streaming: true }
    };

    handleSelectModel(newModel);
    setShowCustomInput(false);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0b0d0c]/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-xl bg-[#151817] border border-[#343c39] rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#2c3230]">
          <div className="flex items-center gap-2">
            <Zap className={`w-4 h-4 ${accentText}`} />
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#f2f4f1] flex items-center gap-2">
                <span>Select Model for AI {slot === 'A' ? '1' : '2'}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-medium border ${badgeClass}`}>
                  Slot {slot === 'A' ? '1' : '2'}
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Refresh Button */}
            <button
              type="button"
              onClick={handleRefreshModels}
              disabled={isRefreshing}
              className="flex items-center gap-1 px-2.5 py-1 text-[11px] bg-[#101211] hover:bg-[#1a1f1d] text-[#a2aba6] hover:text-[#f2f4f1] border border-[#2f3533] rounded-lg transition-colors cursor-pointer"
              title="Refresh models dynamically from API"
            >
              <RefreshCw className={`w-3 h-3 ${accentText} ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden xs:inline">{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 text-[#7b8580] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Provider Selector Strip */}
        <div className="px-5 py-2.5 border-b border-[#2c3230] bg-[#101211]">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[10px] font-medium text-[#a2aba6] uppercase tracking-wider">
              Choose Provider
            </label>
            <span className="text-[10px] text-[#7b8580] font-mono tabular-nums">
              {ProviderRegistry.getAll().length} Available
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {ProviderRegistry.getAll().map((prov) => {
              const hasStoredKey = storedKeys.some(k => k.providerId === prov.id);
              const isCurrent = prov.id === selectedProviderId;
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => setSelectedProviderId(prov.id)}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isCurrent
                      ? `bg-[#1d2321] text-[#f2f4f1] border ${accentBorder} shadow-sm`
                      : 'bg-[#151817] text-[#a2aba6] hover:text-[#f2f4f1] border border-[#2c3230]'
                  }`}
                >
                  <span>{prov.name}</span>
                  {hasStoredKey && (
                    <span title="Key stored in vault"><ShieldCheck className="w-3 h-3 text-[#58e6a9] shrink-0" aria-label="Key stored in vault" /></span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter Tabs */}
        {categories.length > 1 && (
          <div className="flex items-center gap-1 overflow-x-auto px-5 py-2 border-b border-[#2c3230] bg-[#111312] no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  activeCategory === cat.id
                    ? isSlotA
                      ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a]'
                      : 'bg-[#282218] text-[#e8bc5d] border border-[#8d723f]'
                    : 'bg-[#151817] text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] border border-[#2c3230]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}

        {/* Search Bar */}
        <div className="px-5 py-2 border-b border-[#2c3230] bg-[#111312]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7b8580] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeProvider.name} models...`}
              className="w-full bg-[#101211] text-xs text-[#f2f4f1] placeholder-[#7b8580] pl-8.5 pr-3 py-1.5 rounded-xl border border-[#2f3533] focus:outline-none focus:border-[#45896a] transition-colors"
              autoFocus
            />
          </div>
        </div>

        {/* Model List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 max-h-[380px] bg-[#101211]" style={{ scrollbarWidth: 'thin' }}>
          {filteredModels.length === 0 ? (
            <div className="text-center py-10 text-[#7b8580] text-xs sm:text-sm">
              No models found matching "{search}".
            </div>
          ) : (
            filteredModels.map((m) => {
              const isSelected = 
                (currentSelectedModel?.id === m.id || currentSelectedModel?.apiModelId === m.id) &&
                (activeProvider.id === slotProvider?.id);
              const isVision = Boolean(m.supportsVision || m.capabilities?.vision);
              const isReasoning = Boolean(m.supportsReasoning);
              const isFreeEndpoint = Boolean(m.freeEndpoint || isNvidia);

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectModel(m)}
                  className={`w-full flex items-start justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? isSlotA
                        ? 'bg-[#204534]/75 text-[#f2f4f1] border-[#45896a] shadow-sm'
                        : 'bg-[#282218] text-[#f2f4f1] border-[#8d723f] shadow-sm'
                      : 'bg-[#151817] hover:bg-[#1a1f1d] text-[#f2f4f1] border-[#2c3230] hover:border-[#363e3b]'
                  }`}
                >
                  <div className="min-w-0 pr-3 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-xs sm:text-sm truncate">
                        {m.displayName || m.name || m.id}
                      </span>
                      {m.publisher && (
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                          isSelected ? 'bg-[#101211]/70 text-[#f2f4f1] border border-[#343c39]' : 'bg-[#101211] text-[#a2aba6] border border-[#2c3230]'
                        }`}>
                          {m.publisher}{m.parameterSize ? ` · ${m.parameterSize}` : ''}
                        </span>
                      )}
                      {m.contextWindow && (
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono tabular-nums ${
                          isSelected ? 'bg-[#101211]/70 text-[#f2f4f1]' : 'bg-[#101211] text-[#a2aba6]'
                        }`}>
                          {Math.round(m.contextWindow / 1000)}k ctx
                        </span>
                      )}
                    </div>

                    <div className={`text-[11px] font-mono truncate mt-0.5 ${isSelected ? 'text-[#a2aba6]' : 'text-[#7b8580]'}`}>
                      {m.apiModelId || m.id}
                    </div>

                    {/* Capability Badges */}
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {isFreeEndpoint && (
                        <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded font-medium bg-[#14352a] text-[#58e6a9] border border-[#45896a]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#58e6a9]" />
                          <span>Free Endpoint · Rate limited</span>
                        </span>
                      )}

                      {isReasoning && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 bg-[#282218] text-[#e8bc5d] border border-[#8d723f]/70">
                          <Brain className="w-2.5 h-2.5" />
                          <span>Reasoning</span>
                        </span>
                      )}

                      {isVision && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 bg-[#14352a] text-[#58e6a9] border border-[#45896a]/70">
                          <Eye className="w-2.5 h-2.5" />
                          <span>Vision</span>
                        </span>
                      )}

                      {m.supportsChat && !isVision && !isReasoning && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 bg-[#101211] text-[#a2aba6] border border-[#2c3230]">
                          <MessageSquare className="w-2.5 h-2.5" />
                          <span>Chat</span>
                        </span>
                      )}

                      {m.description && m.description.includes('availability not verified') && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#282218] text-[#e8bc5d] border border-[#8d723f]/70">
                          Unverified catalog
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 mt-0.5">
                    {isSelected && (
                      <Check className={`w-4 h-4 shrink-0 ${isSlotA ? 'text-[#58e6a9]' : 'text-[#e8bc5d]'}`} />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Custom Model ID Entry */}
        <div className="px-5 py-3 border-t border-[#2c3230] bg-[#151817]">
          {!showCustomInput ? (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowCustomInput(true)}
                className={`flex items-center gap-1.5 text-xs ${accentText} hover:opacity-80 transition-opacity cursor-pointer`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enter custom model ID</span>
              </button>
              <span className="text-[11px] text-[#7b8580] font-mono tabular-nums">
                {filteredModels.length} models for {activeProvider.name}
              </span>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                value={customModelInput}
                onChange={(e) => setCustomModelInput(e.target.value)}
                placeholder="e.g. meta-llama/llama-3.3-70b-instruct or custom-model-id"
                className="flex-1 bg-[#101211] border border-[#2f3533] focus:border-[#45896a] rounded-xl px-3 py-1.5 text-xs text-[#f2f4f1] placeholder-[#7b8580] outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={handleAddCustomModel}
                disabled={!customModelInput.trim()}
                className={`px-3 py-1.5 ${accentBg} text-[#f2f4f1] text-xs font-medium rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer`}
              >
                Use
              </button>
              <button
                type="button"
                onClick={() => setShowCustomInput(false)}
                className="px-2.5 py-1.5 bg-[#101211] border border-[#2f3533] text-[#a2aba6] hover:text-[#f2f4f1] text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
