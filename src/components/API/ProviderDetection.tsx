import type { ProviderResolution, ProviderDefinition } from '../../providers/types';
import { Sparkles, HelpCircle, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ProviderDetectionProps {
  detection: ProviderResolution;
  selectedProvider: ProviderDefinition | null;
  onSelectProvider: (provider: ProviderDefinition) => void;
  onOpenSelector: () => void;
}

export const ProviderDetection: React.FC<ProviderDetectionProps> = ({
  detection,
  selectedProvider,
  onSelectProvider,
  onOpenSelector
}) => {
  const { confidence, candidates, rationale, reason } = detection;
  const rationaleText = rationale || reason;
  // High confidence automatic detection overrides any stale selectedProvider
  const active = (confidence === 'high' && !detection.isManualSelection && detection.provider) 
    ? detection.provider 
    : (selectedProvider || detection.provider);

  if (!detection.provider && candidates.length === 0) {
    return null;
  }

  const confidenceBadges = {
    high: 'bg-[#14352a] text-[#58e6a9] border-[#45896a]',
    medium: 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]',
    low: 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]',
    unknown: 'bg-[#1f2322] text-[#a2aba6] border-[#343c39]'
  };

  const confidenceIcons = {
    high: <CheckCircle2 className="w-3.5 h-3.5 text-[#58e6a9] shrink-0" />,
    medium: <Sparkles className="w-3.5 h-3.5 text-[#e8bc5d] shrink-0" />,
    low: <AlertTriangle className="w-3.5 h-3.5 text-[#e8bc5d] shrink-0" />,
    unknown: <HelpCircle className="w-3.5 h-3.5 text-[#a2aba6] shrink-0" />
  };

  return (
    <div className="flex flex-col gap-2.5 p-3.5 bg-[#101211] border border-[#2f3533] rounded-[12px] animate-fade-in">
      {/* Detection status row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {confidenceIcons[confidence]}
          <span className="text-xs text-[#a2aba6] font-medium">
            {active ? (
              <>
                Provider: <span className="text-[#f2f4f1] font-semibold">{active.name}</span>
              </>
            ) : (
              'Provider not detected'
            )}
          </span>
        </div>

        {/* Confidence pill */}
        <span className={`px-2 py-0.5 text-[11px] font-medium border rounded-full capitalize ${confidenceBadges[confidence]}`}>
          {confidence} confidence
        </span>
      </div>

      {/* Rationale explanation */}
      <p className="text-[12px] text-[#a2aba6] leading-relaxed">
        {rationaleText}
      </p>

      {/* If ambiguous or multiple candidates */}
      {candidates.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#262b29]">
          <span className="text-[11px] text-[#a2aba6] mr-1">Candidates:</span>
          {candidates.map((cand) => (
            <button
              key={cand.id}
              type="button"
              onClick={() => onSelectProvider(cand)}
              className={`px-2.5 py-0.5 rounded-lg text-xs transition-all cursor-pointer border ${
                active?.id === cand.id
                  ? 'bg-[#204534] text-[#f2f4f1] border-[#45896a] font-semibold'
                  : 'bg-[#151817] text-[#a2aba6] hover:text-[#f2f4f1] border-[#2f3533] hover:bg-[#1d2321]'
              }`}
            >
              {cand.name}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenSelector}
            className="text-[11px] text-[#58e6a9] hover:underline ml-auto cursor-pointer"
          >
            Choose other...
          </button>
        </div>
      )}

      {/* If unknown, prompt user to select provider */}
      {confidence === 'unknown' && candidates.length <= 1 && (
        <button
          type="button"
          onClick={onOpenSelector}
          className="text-xs text-[#58e6a9] hover:underline self-start pt-1 cursor-pointer"
        >
          Select provider manually →
        </button>
      )}
    </div>
  );
};
