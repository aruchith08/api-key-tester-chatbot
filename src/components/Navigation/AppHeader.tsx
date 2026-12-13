import React from 'react';
import { ARHLogo } from '../Home/ARHLogo';
import { ChatModeToggle } from './ChatModeToggle';
import { useAppStore } from '../../store/appStore';
import { KeyRound, Database, Info, Terminal } from 'lucide-react';

export const AppHeader: React.FC = () => {
  const {
    activeChatTab,
    setActiveChatTab,
    clearChat,
    setApiKeyModalOpen,
    setKeyVaultOpen,
    storedKeys,
    setDeveloperModeOpen,
    setAboutModalOpen,
    isDualShortcutsOpen,
    setDualShortcutsOpen,
    apiKey,
    selectedProvider,
  } = useAppStore();

  const isConnected = Boolean(apiKey);
  const isDual = activeChatTab === 'dual';

  const handleLogoClick = () => {
    if (isDual) {
      setActiveChatTab('chat');
    } else {
      clearChat();
    }
  };

  return (
    <header className="relative z-50 shrink-0 w-full h-14 sm:h-[60px] bg-[#101413] border-b border-[#343c39] px-4 sm:px-6 flex items-center justify-between gap-3 pointer-events-auto select-none">
      {/* Left: ARH Logo + Separator + Brand Title (Common on both pages) */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 z-10">
        <button
          type="button"
          onClick={handleLogoClick}
          className="flex items-center cursor-pointer transition-opacity hover:opacity-90 shrink-0"
          title="ARH · AI API Testing Ground"
        >
          <ARHLogo size="xs" />
        </button>

        <div className="h-[22px] w-px bg-[#3d4542] hidden md:block shrink-0" aria-hidden="true" />

        <span className="hidden lg:inline text-[13px] xl:text-[14px] text-[#f2f4f1] font-normal tracking-normal whitespace-nowrap truncate">
          ARH · AI API Testing Ground
        </span>
      </div>

      {/* Center: Segmented Pill Switcher [ Chat | Dual ] (Common on both pages) */}
      <div className="hidden md:flex items-center justify-center absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-20">
        <ChatModeToggle />
      </div>

      {/* Right: Page-specific action + Common Stored Keys & About */}
      <div className="flex items-center gap-2 shrink-0 z-10">
        {isDual ? (
          <button
            type="button"
            onClick={() => setDualShortcutsOpen(!isDualShortcutsOpen)}
            aria-expanded={isDualShortcutsOpen}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts"
            className={`flex items-center justify-center w-9 h-9 rounded-[11px] border text-[16px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.97] ${
              isDualShortcutsOpen
                ? 'bg-[#18382b] border-[#45896a] text-[#f2f4f1]'
                : 'bg-[#151918] hover:bg-[#1d2321] border-[#363e3b] hover:border-[#4b5651] text-[#a2aba6] hover:text-[#f2f4f1]'
            }`}
          >
            ?
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setApiKeyModalOpen(true)}
              className="group flex items-center justify-center h-9 px-3 sm:px-3.5 bg-[#14352a] hover:bg-[#1a4436] text-[#f2f4f1] border border-[#45896a] hover:border-[#58e6a9]/70 rounded-[10px] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] shrink-0"
              title={isConnected ? `Connected: ${selectedProvider?.name || 'API Key Connected'}` : 'Connect API Key'}
            >
              <KeyRound className="w-3.5 h-3.5 text-[#58e6a9] shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap ml-2">
                {isConnected ? (selectedProvider?.name || 'Connected') : 'Add API Key'}
              </span>
              {isConnected && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#58e6a9] animate-pulse ml-2 shrink-0" />
              )}
            </button>

            {isConnected && (
              <button
                type="button"
                onClick={() => setDeveloperModeOpen(true)}
                className="flex items-center justify-center h-9 px-3 bg-[#151918] hover:bg-[#1d2321] text-[#a2aba6] hover:text-[#f2f4f1] border border-[#363e3b] hover:border-[#4b5651] rounded-[11px] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] shrink-0"
                title="Open Developer Inspector"
              >
                <Terminal className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline whitespace-nowrap ml-1.5">Dev Mode</span>
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setKeyVaultOpen(true)}
          className="group relative flex items-center justify-center h-9 px-3 sm:px-3.5 bg-[#151918] hover:bg-[#1d2321] text-[#f2f4f1] border border-[#363e3b] hover:border-[#4b5651] rounded-[11px] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] shrink-0"
          title="Open Stored API Keys Vault"
        >
          <Database className="w-3.5 h-3.5 text-[#a2aba6] group-hover:text-[#58e6a9] transition-colors shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap ml-2">
            Stored Keys ({storedKeys.length})
          </span>
          {storedKeys.length > 0 && (
            <span className="sm:hidden absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold bg-[#18382b] text-[#f2f4f1] border border-[#45896a] flex items-center justify-center">
              {storedKeys.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAboutModalOpen(true)}
          className="group flex items-center justify-center h-9 px-3 sm:px-3.5 bg-[#151918] hover:bg-[#1d2321] text-[#f2f4f1] border border-[#363e3b] hover:border-[#4b5651] rounded-[11px] text-[13px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] shrink-0"
          title="About ARH Application"
        >
          <Info className="w-3.5 h-3.5 text-[#a2aba6] group-hover:text-[#f2f4f1] transition-colors shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap ml-1.5">About</span>
        </button>
      </div>
    </header>
  );
};
