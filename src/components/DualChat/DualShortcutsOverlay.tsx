import React, { useEffect, useRef } from 'react';

interface DualShortcutsOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DualShortcutsOverlay: React.FC<DualShortcutsOverlayProps> = ({ isOpen, onClose }) => {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target as Node)) {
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
      ref={overlayRef}
      role="dialog"
      aria-label="Keyboard shortcuts"
      className="fixed top-[66px] right-4 sm:right-6 lg:right-[110px] z-[70] w-[calc(100vw-2rem)] sm:w-[348px] bg-[#151817] border border-[#343c39] rounded-[15px] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.6)] flex flex-col gap-2.5 animate-fade-in select-none"
    >
      {/* Header */}
      <div className="flex items-center gap-2 h-[26px]">
        <img
          src="/assets/figma/icon-keyboard.svg"
          alt=""
          width={24}
          height={24}
          className="shrink-0 pointer-events-none scale-[0.82]"
        />
        <h3 className="flex-1 text-[16px] font-semibold text-[#f2f4f1] leading-none">
          Keyboard shortcuts
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close shortcuts"
          className="flex items-center justify-center w-[24px] h-[24px] rounded-[6px] hover:bg-[#222b26] transition-colors cursor-pointer"
        >
          <img
            src="/assets/figma/icon-close.svg"
            alt=""
            width={18}
            height={18}
            className="pointer-events-none scale-[0.85]"
          />
        </button>
      </div>

      {/* Description */}
      <p className="text-[12px] text-[#a2aba6] leading-[1.35]">
        Choose which AI receives your prompt using these shortcuts.
      </p>

      <div className="h-px bg-[#2c3230] w-full" aria-hidden="true" />

      {/* Row 1: Send to AI 1 */}
      <div className="flex items-center gap-2.5 h-[34px]">
        <div className="w-[30px] h-[30px] rounded-[8px] bg-[#18382b] flex items-center justify-center shrink-0">
          <img
            src="/assets/figma/icon-left-emerald.svg"
            alt=""
            width={20}
            height={20}
            className="pointer-events-none scale-[0.82]"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[12.5px] font-semibold text-[#58e6a9] leading-tight">
            Send to AI 1
          </div>
          <div className="text-[11px] text-[#a2aba6] leading-tight">
            Left AI only
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <kbd className="w-[26px] h-[25px] rounded-[5px] bg-[#1f2322] border border-[#343a38] flex items-center justify-center">
            <img
              src="/assets/figma/icon-left-key.svg"
              alt="Left Arrow"
              width={16}
              height={16}
              className="pointer-events-none scale-[0.82]"
            />
          </kbd>
          <span className="text-[11px] text-[#a2aba6] w-[10px] text-center">+</span>
          <kbd className="w-[62px] h-[25px] rounded-[5px] bg-[#1f2322] border border-[#343a38] flex items-center justify-center text-[11.5px] font-normal text-[#f2f4f1]">
            Enter ↵
          </kbd>
        </div>
      </div>

      <div className="h-px bg-[#242927] w-full" aria-hidden="true" />

      {/* Row 2: Send to AI 2 */}
      <div className="flex items-center gap-2.5 h-[34px]">
        <div className="w-[30px] h-[30px] rounded-[8px] bg-[#32291b] flex items-center justify-center shrink-0">
          <img
            src="/assets/figma/icon-right-amber.svg"
            alt=""
            width={20}
            height={20}
            className="pointer-events-none scale-[0.82]"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[12.5px] font-semibold text-[#e8bc5d] leading-tight">
            Send to AI 2
          </div>
          <div className="text-[11px] text-[#a2aba6] leading-tight">
            Right AI only
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <kbd className="w-[26px] h-[25px] rounded-[5px] bg-[#1f2322] border border-[#343a38] flex items-center justify-center">
            <img
              src="/assets/figma/icon-right-key.svg"
              alt="Right Arrow"
              width={16}
              height={16}
              className="pointer-events-none scale-[0.82]"
            />
          </kbd>
          <span className="text-[11px] text-[#a2aba6] w-[10px] text-center">+</span>
          <kbd className="w-[62px] h-[25px] rounded-[5px] bg-[#1f2322] border border-[#343a38] flex items-center justify-center text-[11.5px] font-normal text-[#f2f4f1]">
            Enter ↵
          </kbd>
        </div>
      </div>

      <div className="h-px bg-[#242927] w-full" aria-hidden="true" />

      {/* Row 3: Send to both */}
      <div className="flex items-center gap-2.5 h-[34px]">
        <div className="w-[30px] h-[30px] rounded-[8px] bg-[#242d28] flex items-center justify-center shrink-0">
          <img
            src="/assets/figma/icon-up.svg"
            alt=""
            width={20}
            height={20}
            className="pointer-events-none scale-[0.82]"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[12.5px] font-semibold text-[#f2f4f1] leading-tight">
            Send to both
          </div>
          <div className="text-[11px] text-[#a2aba6] leading-tight">
            AI 1 and AI 2
          </div>
        </div>
        <div className="flex items-center justify-end shrink-0">
          <kbd className="w-[62px] h-[25px] rounded-[5px] bg-[#1f2322] border border-[#343a38] flex items-center justify-center text-[11.5px] font-normal text-[#f2f4f1]">
            Enter ↵
          </kbd>
        </div>
      </div>

      <div className="h-px bg-[#2c3230] w-full" aria-hidden="true" />

      {/* Usage Note */}
      <div className="flex items-center gap-2 h-[20px]">
        <img
          src="/assets/figma/icon-info.svg"
          alt=""
          width={16}
          height={16}
          className="shrink-0 pointer-events-none scale-[0.85]"
        />
        <span className="text-[11px] text-[#a2aba6]">
          Shortcuts work while typing in the prompt box.
        </span>
      </div>
    </div>
  );
};
