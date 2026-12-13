import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/appStore';

interface DualSettingsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ToggleSwitchProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ id, label, checked, onChange }) => (
  <label
    htmlFor={id}
    className="flex items-center justify-between gap-3 h-[26px] cursor-pointer select-none"
  >
    <span className="text-[13px] text-[#f2f4f1] font-normal">{label}</span>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex items-center w-[38px] h-[22px] rounded-full transition-colors duration-150 cursor-pointer shrink-0 border ${
        checked
          ? 'bg-[#204534] border-[#45896a]'
          : 'bg-[#1f2322] border-[#343a38]'
      }`}
    >
      <span
        className={`inline-block w-[16px] h-[16px] rounded-full transition-transform duration-150 ${
          checked
            ? 'translate-x-[18px] bg-[#58e6a9]'
            : 'translate-x-[3px] bg-[#a2aba6]'
        }`}
      />
    </button>
  </label>
);

export const DualSettingsPopover: React.FC<DualSettingsPopoverProps> = ({ isOpen, onClose }) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const {
    dualStartingModel,
    setDualStartingModel,
    autoChatTurnLimit,
    setAutoChatTurnLimit,
    dualResponseDelayMs,
    setDualResponseDelayMs,
    dualSystemPromptA,
    setDualSystemPromptA,
    dualSystemPromptB,
    setDualSystemPromptB,
    dualShareContext,
    setDualShareContext,
    dualStopOnError,
    setDualStopOnError,
    dualManualApproval,
    setDualManualApproval,
    resetDualSettings,
    autoChatState,
  } = useAppStore();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-dual-settings-trigger="true"]')) return;
      if (popoverRef.current && !popoverRef.current.contains(target)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const timer = window.setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Conversation settings"
      className="absolute bottom-full right-0 mb-2.5 z-[60] w-[calc(100vw-2rem)] sm:w-[372px] max-h-[76vh] overflow-y-auto bg-[#151817] border border-[#343c39] rounded-[15px] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.6)] flex flex-col gap-2.5 animate-fade-in select-none"
    >
      {/* Heading */}
      <div className="flex flex-col gap-0.5">
        <h3 className="text-[17px] font-semibold text-[#f2f4f1] leading-tight">
          Conversation settings
        </h3>
        <p className="text-[12px] text-[#a2aba6]">
          Configure how the two models exchange responses.
        </p>
      </div>

      <div className="h-px bg-[#2c3230] w-full shrink-0" aria-hidden="true" />

      {/* Starting model */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#f2f4f1]">
          Starting model
        </span>
        <div className="bg-[#101211] border border-[#2f3533] rounded-[9px] p-[3px] grid grid-cols-2 gap-1 h-[34px]">
          <button
            type="button"
            onClick={() => setDualStartingModel('A')}
            className={`flex items-center justify-center gap-1.5 h-[26px] rounded-[6px] text-[12.5px] font-semibold transition-all cursor-pointer ${
              dualStartingModel === 'A'
                ? 'bg-[#18382b] border border-[#45896a] text-[#f2f4f1]'
                : 'border border-transparent text-[#a2aba6] hover:text-[#f2f4f1]'
            }`}
          >
            <span className="w-[7px] h-[7px] rounded-full bg-[#58e6a9] shrink-0" />
            <span>AI 1</span>
          </button>
          <button
            type="button"
            onClick={() => setDualStartingModel('B')}
            className={`flex items-center justify-center gap-1.5 h-[26px] rounded-[6px] text-[12.5px] font-semibold transition-all cursor-pointer ${
              dualStartingModel === 'B'
                ? 'bg-[#2a2216] border border-[#8d723f] text-[#f2f4f1]'
                : 'border border-transparent text-[#a2aba6] hover:text-[#f2f4f1]'
            }`}
          >
            <span className="w-[7px] h-[7px] rounded-full bg-[#e8bc5d] shrink-0" />
            <span>AI 2</span>
          </button>
        </div>
      </div>

      {/* Conversation timing */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1">
          <label htmlFor="dual-max-turns" className="text-[12px] font-semibold text-[#f2f4f1]">
            Maximum turns
          </label>
          <div className="relative">
            <select
              id="dual-max-turns"
              value={autoChatTurnLimit}
              onChange={(e) => setAutoChatTurnLimit(Number(e.target.value))}
              disabled={autoChatState === 'running'}
              className="w-full appearance-none bg-[#101211] border border-[#2f3533] focus:border-[#45896a] rounded-[8px] h-[34px] pl-2.5 pr-7 text-[12.5px] text-[#f2f4f1] outline-none cursor-pointer disabled:opacity-50"
            >
              <option value={5} className="bg-[#151817] text-[#f2f4f1]">5 turns</option>
              <option value={10} className="bg-[#151817] text-[#f2f4f1]">10 turns</option>
              <option value={15} className="bg-[#151817] text-[#f2f4f1]">15 turns</option>
              <option value={20} className="bg-[#151817] text-[#f2f4f1]">20 turns</option>
              <option value={30} className="bg-[#151817] text-[#f2f4f1]">30 turns</option>
            </select>
            <img
              src="/assets/figma/icon-chevron-down-sm.svg"
              alt=""
              width={16}
              height={16}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 scale-[0.85]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="dual-response-delay" className="text-[12px] font-semibold text-[#f2f4f1]">
            Response delay
          </label>
          <div className="relative">
            <select
              id="dual-response-delay"
              value={dualResponseDelayMs}
              onChange={(e) => setDualResponseDelayMs(Number(e.target.value))}
              disabled={autoChatState === 'running'}
              className="w-full appearance-none bg-[#101211] border border-[#2f3533] focus:border-[#45896a] rounded-[8px] h-[34px] pl-2.5 pr-7 text-[12.5px] text-[#f2f4f1] outline-none cursor-pointer disabled:opacity-50"
            >
              <option value={0} className="bg-[#151817] text-[#f2f4f1]">No delay</option>
              <option value={500} className="bg-[#151817] text-[#f2f4f1]">0.5 seconds</option>
              <option value={1000} className="bg-[#151817] text-[#f2f4f1]">1 second</option>
              <option value={2000} className="bg-[#151817] text-[#f2f4f1]">2 seconds</option>
              <option value={3000} className="bg-[#151817] text-[#f2f4f1]">3 seconds</option>
            </select>
            <img
              src="/assets/figma/icon-chevron-down-sm.svg"
              alt=""
              width={16}
              height={16}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 scale-[0.85]"
            />
          </div>
        </div>
      </div>

      <div className="h-px bg-[#2c3230] w-full shrink-0" aria-hidden="true" />

      {/* Model instructions */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-[#f2f4f1]">
          Model instructions
        </span>

        <div className="flex flex-col gap-1">
          <label htmlFor="dual-role-a" className="flex items-center gap-1.5 text-[12px] font-semibold text-[#58e6a9]">
            <span className="w-[6px] h-[6px] rounded-full bg-[#58e6a9]" />
            <span>AI 1</span>
          </label>
          <input
            id="dual-role-a"
            type="text"
            value={dualSystemPromptA}
            onChange={(e) => setDualSystemPromptA(e.target.value)}
            placeholder="Define AI 1’s role or behavior…"
            className="w-full h-[38px] bg-[#101211] border border-[#2f3533] focus:border-[#45896a] rounded-[8px] px-2.5 text-[12px] text-[#f2f4f1] placeholder-[#a2aba6] outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="dual-role-b" className="flex items-center gap-1.5 text-[12px] font-semibold text-[#e8bc5d]">
            <span className="w-[6px] h-[6px] rounded-full bg-[#e8bc5d]" />
            <span>AI 2</span>
          </label>
          <input
            id="dual-role-b"
            type="text"
            value={dualSystemPromptB}
            onChange={(e) => setDualSystemPromptB(e.target.value)}
            placeholder="Define AI 2’s role or behavior…"
            className="w-full h-[38px] bg-[#101211] border border-[#2f3533] focus:border-[#8d723f] rounded-[8px] px-2.5 text-[12px] text-[#f2f4f1] placeholder-[#a2aba6] outline-none"
          />
        </div>
      </div>

      <div className="h-px bg-[#2c3230] w-full shrink-0" aria-hidden="true" />

      {/* Conversation behavior */}
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold text-[#f2f4f1]">
          Conversation behavior
        </span>
        <ToggleSwitch
          id="toggle-share-context"
          label="Share previous conversation context"
          checked={dualShareContext}
          onChange={setDualShareContext}
        />
        <ToggleSwitch
          id="toggle-stop-on-error"
          label="Stop conversation on API error"
          checked={dualStopOnError}
          onChange={setDualStopOnError}
        />
        <ToggleSwitch
          id="toggle-manual-approval"
          label="Require manual approval between turns"
          checked={dualManualApproval}
          onChange={setDualManualApproval}
        />
      </div>

      <div className="h-px bg-[#2c3230] w-full shrink-0" aria-hidden="true" />

      {/* Settings actions */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={resetDualSettings}
          className="flex-1 h-[34px] bg-[#151918] hover:bg-[#1d2321] border border-[#363e3b] hover:border-[#4b5651] rounded-[11px] text-[13px] font-semibold text-[#f2f4f1] transition-all cursor-pointer active:scale-[0.98]"
        >
          Reset defaults
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex-[1.45] h-[34px] bg-[#14352a] hover:bg-[#1a4436] border border-[#45896a] hover:border-[#58e6a9]/70 rounded-[10px] text-[13px] font-semibold text-[#f2f4f1] transition-all cursor-pointer active:scale-[0.98]"
        >
          Done
        </button>
      </div>
    </div>
  );
};
