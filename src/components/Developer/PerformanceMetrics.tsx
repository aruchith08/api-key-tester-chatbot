import React from 'react';
import type { PerformanceMetricsData } from '../../types/capabilities';
import { Timer, Zap, Cpu, Layers } from 'lucide-react';

interface PerformanceMetricsProps {
  metrics: PerformanceMetricsData | null;
}

export const PerformanceMetrics: React.FC<PerformanceMetricsProps> = ({ metrics }) => {
  if (!metrics) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-[#a2aba6] text-xs text-center">
        <span>No performance metrics recorded yet.</span>
        <span className="text-[#7b8580] mt-1">Send a message to measure latency, TTFT, and token usage.</span>
      </div>
    );
  }

  const items = [
    {
      label: 'Time to First Token (TTFT)',
      value: metrics.timeToFirstTokenMs !== undefined ? `${Math.round(metrics.timeToFirstTokenMs)} ms` : 'Not Available',
      icon: <Zap className="w-4 h-4 text-[#58e6a9]" />,
      desc: 'Time from request dispatch until first streaming token arrived'
    },
    {
      label: 'Total Response Duration',
      value: metrics.totalResponseTimeMs !== undefined ? `${Math.round(metrics.totalResponseTimeMs)} ms` : 'Not Available',
      icon: <Timer className="w-4 h-4 text-[#58e6a9]" />,
      desc: 'Total elapsed time from request to stream completion'
    },
    {
      label: 'Prompt Tokens',
      value: metrics.promptTokens !== undefined ? metrics.promptTokens.toLocaleString() : 'Not Available',
      icon: <Layers className="w-4 h-4 text-[#e8bc5d]" />,
      desc: 'Tokens consumed by input messages and system instructions'
    },
    {
      label: 'Completion Tokens',
      value: metrics.completionTokens !== undefined ? metrics.completionTokens.toLocaleString() : 'Not Available',
      icon: <Cpu className="w-4 h-4 text-[#e8bc5d]" />,
      desc: 'Tokens generated in the model response'
    },
    {
      label: 'Total Tokens',
      value: metrics.totalTokens !== undefined ? metrics.totalTokens.toLocaleString() : 'Not Available',
      icon: <Cpu className="w-4 h-4 text-[#58e6a9]" />,
      desc: 'Combined input and output token count'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      {items.map((it, idx) => (
        <div key={idx} className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-[#a2aba6] font-medium">
            {it.icon}
            <span>{it.label}</span>
          </div>
          <div className="font-mono text-base font-semibold text-[#f2f4f1] mt-1 tabular-nums">
            {it.value}
          </div>
          <div className="text-[11px] text-[#7b8580] leading-snug">
            {it.desc}
          </div>
        </div>
      ))}
    </div>
  );
};
