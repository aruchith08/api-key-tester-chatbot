import React, { useEffect } from 'react';
import { ChatPage } from './pages/ChatPage';
import { DualPage } from './pages/DualPage';
import { AddApiKeyModal } from './components/API/AddApiKeyModal';
import { StoredKeysModal } from './components/API/StoredKeysModal';
import { ModelSelector } from './components/Chat/ModelSelector';
import { DeveloperMode } from './components/Developer/DeveloperMode';
import { AboutModal } from './components/About/AboutModal';
import { FilePreviewDrawer } from './components/Chat/FilePreviewDrawer';
import { AppHeader } from './components/Navigation/AppHeader';
import { useAppStore } from './store/appStore';
import { AlertCircle, X } from 'lucide-react';

export function App() {
  const { activeChatTab, setActiveChatTab, notification, clearNotification } = useAppStore();

  useEffect(() => {
    const handlePopState = () => {
      const isDual = typeof window !== 'undefined' && window.location.pathname.startsWith('/dual');
      setActiveChatTab(isDual ? 'dual' : 'chat');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setActiveChatTab]);

  return (
    <div className="relative flex flex-col min-h-screen bg-[#111312] text-[#f2f4f1] font-sans antialiased overflow-x-hidden">
      {/* Toast Notification (Positioned cleanly below header and capsule to prevent overlap) */}
      {notification && (
        <div 
          onClick={clearNotification}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2.5 px-4 py-2.5 bg-[#151b18]/95 backdrop-blur-md text-[#f2f4f1] border border-[#35443c] hover:border-[#45896a] rounded-2xl shadow-2xl shadow-black/80 text-xs sm:text-sm cursor-pointer transition-all animate-fade-in max-w-[92vw] sm:max-w-md pointer-events-auto"
        >
          <AlertCircle className="w-4 h-4 text-[#58e6a9] shrink-0" />
          <span className="truncate">{notification}</span>
          <X className="w-3.5 h-3.5 text-[#a2aba6] hover:text-[#f2f4f1] shrink-0 ml-1" />
        </div>
      )}

      {/* Common Persistent Header across Chat & Dual */}
      <AppHeader />

      {/* Dedicated Page Router: ChatPage (/) vs DualPage (/dual) */}
      <div className="flex-1 flex flex-col w-full">
        {activeChatTab === 'dual' ? <DualPage /> : <ChatPage />}
      </div>

      {/* Modals & Drawers */}
      <AddApiKeyModal />
      <StoredKeysModal />
      <ModelSelector />
      <DeveloperMode />
      <AboutModal />
      <FilePreviewDrawer />
    </div>
  );
}

export default App;
