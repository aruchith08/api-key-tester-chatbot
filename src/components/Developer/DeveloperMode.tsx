import React, { useState } from 'react';
import { useAppStore } from '../../store/appStore';
import { RequestInspector } from './RequestInspector';
import { ResponseInspector } from './ResponseInspector';
import { PerformanceMetrics } from './PerformanceMetrics';
import { CapabilityPanel } from './CapabilityPanel';
import { SessionVerificationPanel } from './SessionVerificationPanel';
import { X, Terminal, ArrowUpRight, ArrowDownLeft, Gauge, Sparkles, ShieldCheck } from 'lucide-react';

export const DeveloperMode: React.FC = () => {
  const {
    isDeveloperModeOpen,
    setDeveloperModeOpen,
    lastRequest,
    lastResponse,
    performanceMetrics,
    selectedProvider,
    selectedModel,
    modelSource,
    resolvedStrategy,
    sessionVerification
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'request' | 'response' | 'metrics' | 'capabilities' | 'verification'>('verification');

  if (!isDeveloperModeOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0d0c]/80 backdrop-blur-sm animate-fade-in"
      onClick={() => setDeveloperModeOpen(false)}
    >
      <div 
        className="relative w-full max-w-2xl bg-[#151817] border border-[#343c39] rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#2c3230]">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[#58e6a9]" />
            <div>
              <h3 className="text-sm font-semibold text-[#f2f4f1]">Developer Mode</h3>
              <p className="text-[11px] text-[#a2aba6]">
                Inspect live API transactions, latency metrics, and model capabilities
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeveloperModeOpen(false)}
            className="p-1.5 text-[#7b8580] hover:text-[#f2f4f1] rounded-lg hover:bg-[#1a1f1d] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Connection & Model Source Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 my-2 bg-[#101211] border border-[#2c3230] rounded-xl text-xs">
          <div className="flex items-center gap-2 text-[11px] truncate">
            <span className="text-[#7b8580]">Provider:</span>
            <span className="text-[#f2f4f1] font-medium">{selectedProvider?.name || 'None'}</span>
            <span className="text-[#4d5551]">•</span>
            <span className="text-[#7b8580]">Model:</span>
            <span className="text-[#a2aba6] font-mono">{selectedModel?.id || 'None'}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {resolvedStrategy && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                resolvedStrategy.badge.color === 'emerald'
                  ? 'bg-[#14352a] text-[#58e6a9] border-[#45896a]'
                  : resolvedStrategy.badge.color === 'amber' || resolvedStrategy.badge.color === 'purple'
                  ? 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]'
                  : 'bg-[#151817] text-[#a2aba6] border-[#2c3230]'
              }`}>
                {resolvedStrategy.badge.text}
              </span>
            )}

            <div className="flex items-center gap-1.5">
              <span className="text-[#7b8580] text-[10px] uppercase font-mono tracking-wider">Catalog:</span>
              {modelSource === 'live' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#14352a] text-[#58e6a9] border border-[#45896a]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#58e6a9]" />
                  <span>Live API</span>
                </span>
              ) : modelSource === 'fallback' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#282218] text-[#e8bc5d] border border-[#8d723f]">
                  Fallback
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#151817] text-[#a2aba6] border border-[#2c3230]">
                  Unspecified
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1.5 py-2.5 border-b border-[#2c3230] overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('verification')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'verification'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] font-medium'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] border border-transparent'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#58e6a9]" />
            <span>Verification</span>
            {sessionVerification && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#58e6a9] animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'request'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] font-medium'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] border border-transparent'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-[#58e6a9]" />
            <span>Request</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('response')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'response'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] font-medium'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] border border-transparent'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-[#e8bc5d]" />
            <span>Response</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('metrics')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'metrics'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] font-medium'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] border border-transparent'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 text-[#58e6a9]" />
            <span>Performance</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('capabilities')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'capabilities'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] font-medium'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] border border-transparent'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#e8bc5d]" />
            <span>Capabilities</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto py-4 pr-1" style={{ scrollbarWidth: 'thin' }}>
          {activeTab === 'verification' && <SessionVerificationPanel />}
          {activeTab === 'request' && <RequestInspector data={lastRequest} />}
          {activeTab === 'response' && <ResponseInspector data={lastResponse} />}
          {activeTab === 'metrics' && <PerformanceMetrics metrics={performanceMetrics} />}
          {activeTab === 'capabilities' && <CapabilityPanel />}
        </div>
      </div>
    </div>
  );
};
