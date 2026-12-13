import React, { useState, useMemo } from 'react';
import { useAppStore } from '../../store/appStore';
import { ProviderRegistry } from '../../providers/registry';
import { ProviderDetector } from '../../providers/detection';
import { ApiKeyStorage } from '../../services/apiKeyStorage';
import type { StoredApiKey } from '../../types/storage';
import { 
  KeyRound, 
  Database, 

  X, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,

  Zap,
  Sliders
} from 'lucide-react';

interface DualApiKeyModalProps {
  slot: 'A' | 'B' | null;
  onClose: () => void;
  onOpenModelModal?: () => void;
}

export const DualApiKeyModal: React.FC<DualApiKeyModalProps> = ({
  slot,
  onClose,
  onOpenModelModal
}) => {
  const {
    storedKeys,
    refreshStoredKeys,
    showNotification,
    dualApiKeyA,
    dualApiKeyB,
    dualProviderA,
    dualProviderB,
    dualModelA,
    dualModelB,
    setDualApiKeyA,
    setDualApiKeyB,
    setDualProviderA,
    setDualProviderB,
    setDualModelA,
    setDualModelB,
    setDualModelsA,
    setDualModelsB,
    setDualNameA,
    setDualNameB
  } = useAppStore();

  const isSlotA = slot === 'A';
  const slotName = isSlotA ? 'AI 1' : 'AI 2';
  const currentProvider = isSlotA ? dualProviderA : dualProviderB;
  const currentModel = isSlotA ? dualModelA : dualModelB;
  const currentKey = isSlotA ? dualApiKeyA : dualApiKeyB;

  const [inputKey, setInputKey] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-detect provider from inputKey
  const detectedResolution = useMemo(() => {
    if (!inputKey.trim()) return null;
    return ProviderDetector.detect(inputKey.trim());
  }, [inputKey]);

  // Provider to use: manually selected override or detected provider
  const effectiveProvider = useMemo(() => {
    if (selectedProviderId) {
      return ProviderRegistry.getById(selectedProviderId) || null;
    }
    return detectedResolution?.provider || null;
  }, [selectedProviderId, detectedResolution]);

  if (!slot) return null;

  // 1-Click Connect a Key from Key Vault
  const handleConnectStoredKey = async (item: StoredApiKey) => {
    setIsLoading(true);
    setError(null);
    try {
      const provider = ProviderRegistry.getById(item.providerId);
      if (!provider) throw new Error(`Provider "${item.providerId}" not found in registry.`);

      // Discover models dynamically or fallback to provider catalog
      let models: any[] = [];
      try {
        const adapter = ProviderRegistry.resolveAdapter(provider);
        models = await adapter.getModels(item.apiKey);
      } catch {
        // Fallback if offline or network error
      }

      if (!models || models.length === 0) {
        models = provider.fallbackModels && provider.fallbackModels.length > 0
          ? provider.fallbackModels
          : ProviderRegistry.getCuratedModels(provider.id);
      }

      const chosenModel = models.find(m => m.id === provider.defaultModelId || m.isDefault) || models[0] || {
        id: provider.defaultModelId || 'default',
        name: provider.defaultModelId || `${provider.name} Default`,
        provider: provider.name
      };

      if (isSlotA) {
        setDualApiKeyA(item.apiKey);
        setDualProviderA(provider);
        setDualModelsA(models);
        setDualModelA(chosenModel, provider);
        setDualNameA(provider.name);
      } else {
        setDualApiKeyB(item.apiKey);
        setDualProviderB(provider);
        setDualModelsB(models);
        setDualModelB(chosenModel, provider);
        setDualNameB(provider.name);
      }

      ApiKeyStorage.update(item.id, { lastUsedAt: Date.now() });
      refreshStoredKeys();
      showNotification(`Connected ${slotName} to ${provider.name} (${chosenModel.name || chosenModel.id} · ${models.length} models)!`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to connect stored key.');
    } finally {
      setIsLoading(false);
    }
  };

  // Connect a New API Key pasted by the user
  const handleConnectNewKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawKey = inputKey.trim();
    if (!rawKey) {
      setError('Please enter or paste an API key.');
      return;
    }

    const provider = effectiveProvider || ProviderRegistry.getAll()[0];
    setIsLoading(true);
    setError(null);

    try {
      // Validate key connection via provider adapter
      const adapter = ProviderRegistry.resolveAdapter(provider);
      const result = await adapter.validateConnection(rawKey);

      if (!result.success) {
        throw new Error(result.error?.message || `Authentication rejected by ${provider.name}. Check your key.`);
      }

      // Discover models dynamically or fallback to provider catalog
      let models = result.models || [];
      if (models.length === 0) {
        try {
          models = await adapter.getModels(rawKey);
        } catch {
          // Fallback if dynamic discovery throws
        }
      }

      if (!models || models.length === 0) {
        models = provider.fallbackModels && provider.fallbackModels.length > 0
          ? provider.fallbackModels
          : ProviderRegistry.getCuratedModels(provider.id);
      }

      const chosenModel = models.find(m => m.id === provider.defaultModelId || m.isDefault) || models[0] || {
        id: provider.defaultModelId || 'default',
        name: provider.defaultModelId || `${provider.name} Default`,
        provider: provider.name
      };

      // Save key into storage vault
      ApiKeyStorage.save({
        providerId: provider.id,
        apiKey: rawKey,
        name: `${provider.name} (${slotName})`,
        providerName: provider.name,
        storageTarget: 'localStorage',
        lastStatus: 'valid',
        lastLatencyMs: result.latencyMs
      });
      refreshStoredKeys();

      // Configure Dual Slot
      if (isSlotA) {
        setDualApiKeyA(rawKey);
        setDualProviderA(provider);
        setDualModelsA(models);
        setDualModelA(chosenModel, provider);
        setDualNameA(provider.name);
      } else {
        setDualApiKeyB(rawKey);
        setDualProviderB(provider);
        setDualModelsB(models);
        setDualModelB(chosenModel, provider);
        setDualNameB(provider.name);
      }

      showNotification(`Connected ${slotName} to ${provider.name} (${chosenModel.name || chosenModel.id} · ${models.length} models)!`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to authenticate key.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-lg bg-[#151817] border border-[#343c39] rounded-[18px] shadow-2xl flex flex-col overflow-hidden max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2c3230] bg-[#101211]">
          <div className="flex items-center gap-2.5">
            <span className={`w-3 h-3 rounded-full ${
              isSlotA 
                ? 'bg-[#58e6a9] shadow-[0_0_10px_rgba(88,230,169,0.7)]' 
                : 'bg-[#e8bc5d] shadow-[0_0_10px_rgba(232,188,93,0.7)]'
            }`} />
            <div>
              <h2 className="text-base font-semibold text-[#f2f4f1] flex items-center gap-2">
                <span>Connect API Key for {slotName}</span>
                <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono uppercase font-bold border ${
                  isSlotA 
                    ? 'bg-[#18382b] text-[#58e6a9] border-[#45896a]/60' 
                    : 'bg-[#32291b] text-[#e8bc5d] border-[#8d723f]/60'
                }`}>
                  Slot {slot}
                </span>
              </h2>
              <p className="text-xs text-[#a2aba6] mt-0.5">
                Simply pick a stored key or paste a key to start talking.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/50 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto scrollbar-thin">
          {/* Error Banner */}
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Currently Connected Info (if any) */}
          {currentProvider && (
            <div className={`p-3.5 rounded-xl border flex items-center justify-between ${
              isSlotA 
                ? 'bg-[#11211a] border-[#367d61] text-[#f2f4f1]' 
                : 'bg-[#282218] border-[#8d723f] text-[#f2f4f1]'
            }`}>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className={`w-4 h-4 ${isSlotA ? 'text-[#58e6a9]' : 'text-[#e8bc5d]'}`} />
                <div>
                  <div className="text-xs font-semibold text-[#f2f4f1]">
                    Currently: {currentProvider.name}
                  </div>
                  <div className="text-[11px] text-[#a2aba6]">
                    Model: {currentModel?.name || currentModel?.id || 'Default'}
                  </div>
                </div>
              </div>

              {onOpenModelModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenModelModal();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#151918] hover:bg-[#1e2422] border border-[#363e3b] text-[#f2f4f1] text-xs font-medium transition-colors cursor-pointer"
                >
                  <Sliders className="w-3 h-3" />
                  <span>Select Model</span>
                </button>
              )}
            </div>
          )}

          {/* Option A: 1-Click Connect Stored Keys */}
          {storedKeys.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <Database className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Saved Keys ({storedKeys.length})</span>
                </label>
                <span className="text-[10px] text-neutral-500 font-mono">1-Click Connect</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {storedKeys.map((item) => {
                  const prov = ProviderRegistry.getById(item.providerId);
                  const isCurrent = currentKey === item.apiKey;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleConnectStoredKey(item)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                        isCurrent
                          ? isSlotA 
                            ? 'bg-[#18382b] border-[#57e5a8] text-[#f2f4f1] shadow-sm' 
                            : 'bg-[#282218] border-[#8d723f] text-[#f2f4f1] shadow-sm'
                          : 'bg-[#101613] hover:bg-[#1a221e] border-[#35443c] hover:border-[#45896a] text-[#f2f4f1]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-xs font-medium truncate flex items-center gap-1.5">
                          <span>{prov?.name || item.providerId}</span>
                          {isCurrent && <span className="text-[10px] text-emerald-400 font-bold">Active</span>}
                        </div>
                        <div className="text-[10px] text-neutral-400 truncate font-mono">
                          {item.name || item.maskedKey}
                        </div>
                      </div>

                      <ArrowRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Divider */}
          {storedKeys.length > 0 && (
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#222228]" />
              </div>
              <span className="relative px-3 bg-[#151817] text-[10px] uppercase font-mono tracking-widest text-[#a2aba6]">
                Or Add New Key
              </span>
            </div>
          )}

          {/* Option B: Paste API Key */}
          <form onSubmit={handleConnectNewKey} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5">
                Paste API Key
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={inputKey}
                  onChange={(e) => setInputKey(e.target.value)}
                  placeholder="Paste your API key (e.g. gsk_..., sk-ant-..., AIza...)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#15151A] border border-[#262630] focus:border-neutral-400 text-xs text-white placeholder-neutral-500 outline-none transition-all pr-10 font-mono"
                  disabled={isLoading}
                  autoComplete="off"
                />
                <KeyRound className="w-4 h-4 text-neutral-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Provider detection or manual override */}
            <div className="flex items-center justify-between text-xs pt-0.5">
              <div className="flex items-center gap-1.5 text-neutral-400">
                <span className="text-[11px]">Provider:</span>
                {effectiveProvider ? (
                  <span className="text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {effectiveProvider.name}
                  </span>
                ) : (
                  <span className="text-neutral-500 italic">Auto-detecting...</span>
                )}
              </div>

              {/* Manual Provider Selector Fallback */}
              <select
                value={selectedProviderId}
                onChange={(e) => setSelectedProviderId(e.target.value)}
                disabled={isLoading}
                className="bg-[#181820] text-neutral-300 border border-[#272733] rounded-lg px-2 py-1 text-[11px] focus:outline-none cursor-pointer"
              >
                <option value="">Auto-Detect Provider</option>
                {ProviderRegistry.getAll().map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || !inputKey.trim()}
              className={`w-full py-2.5 px-4 rounded-[13px] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 ${
                isSlotA
                  ? 'bg-[#143629] hover:bg-[#1a4635] border border-[#57e5a8] text-[#f2f4f1]'
                  : 'bg-[#282218] hover:bg-[#352d20] border border-[#8d723f] text-[#f2f4f1]'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting & Testing Key...</span>
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>Connect API Key for {slotName}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default DualApiKeyModal;
