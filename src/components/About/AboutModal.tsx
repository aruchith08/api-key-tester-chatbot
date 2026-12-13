import React, { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import { ARHLogo } from '../Home/ARHLogo';
import { PROVIDER_CATALOG } from '../../providers/catalog';
import { getCachedModels } from '../../providers/modelCache';
import { 
  X, 
  ShieldCheck, 
  Zap, 
  Radio, 
  Terminal, 
  Mic, 
  ExternalLink, 
  CheckCircle2,
  Lock,
  Globe,
  Cpu,
  Bot,
  Eye,
  Brain,
  FileCode,
  Layers,
  Sparkles,
  Database
} from 'lucide-react';

const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

type Tab = 'overview' | 'features' | 'architecture' | 'providers' | 'specs';

export const AboutModal: React.FC = () => {
  const { 
    isAboutModalOpen, 
    setAboutModalOpen, 
    selectedProvider, 
    connectionState, 
    models, 
    setApiKeyModalOpen, 
    setSelectedProvider 
  } = useAppStore();
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAboutModalOpen) {
        setAboutModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAboutModalOpen, setAboutModalOpen]);

  if (!isAboutModalOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0b0d0c]/80 backdrop-blur-sm transition-opacity animate-fade-in"
      onClick={() => setAboutModalOpen(false)}
    >
      <div 
        className="relative w-full sm:max-w-3xl bg-[#151817] border-t sm:border border-[#343c39] rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl shadow-black overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Title and Badges */}
        <div className="flex items-start justify-between pb-4 border-b border-[#2c3230]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#101211] border border-[#2f3533] flex items-center justify-center p-1.5 shrink-0">
              <ARHLogo size="sm" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-display font-medium text-[#f2f4f1] tracking-tight">ARH</h2>
                <span className="px-2 py-0.5 text-[10px] font-medium font-mono text-[#58e6a9] bg-[#14352a] border border-[#45896a] rounded-full">
                  v2.0.0
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono text-[#e8bc5d] bg-[#282218] border border-[#8d723f] rounded-full">
                  Dual AI Arena
                </span>
                <span className="hidden sm:inline px-2 py-0.5 text-[10px] font-mono text-[#58e6a9] bg-[#14352a]/70 border border-[#45896a]/60 rounded-full">
                  Pyodide Wasm Sandbox
                </span>
                <span className="hidden sm:inline px-2 py-0.5 text-[10px] font-mono text-[#a2aba6] bg-[#101211] border border-[#2c3230] rounded-full">
                  Zero Persistence
                </span>
              </div>
              <p className="text-xs text-[#a2aba6] mt-0.5">
                Universal Stateless AI Testing Ground, Dual AI Workspace, Autonomous Python Sandbox & File Previewer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAboutModalOpen(false)}
            className="p-1.5 text-[#7b8580] hover:text-[#f2f4f1] hover:bg-[#1a1f1d] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 mt-3 mb-2 p-1 bg-[#101211] border border-[#2c3230] rounded-xl text-xs overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex-1 min-w-[75px] py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] shadow-xs'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] border border-transparent'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('features')}
            className={`flex-1 min-w-[75px] py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'features'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] shadow-xs'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] border border-transparent'
            }`}
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('architecture')}
            className={`flex-1 min-w-[85px] py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'architecture'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] shadow-xs'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] border border-transparent'
            }`}
          >
            Architecture
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('providers')}
            className={`flex-1 min-w-[95px] py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'providers'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] shadow-xs'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] border border-transparent'
            }`}
          >
            Providers ({PROVIDER_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('specs')}
            className={`flex-1 min-w-[80px] py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'specs'
                ? 'bg-[#204534] text-[#f2f4f1] border border-[#45896a] shadow-xs'
                : 'text-[#a2aba6] hover:text-[#f2f4f1] border border-transparent'
            }`}
          >
            Tech Specs
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto py-2 pr-1 space-y-4 text-xs text-[#f2f4f1]" style={{ scrollbarWidth: 'none' }}>
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-3.5 bg-[#101211] border border-[#2f3533] rounded-xl leading-relaxed">
                <p className="text-sm font-medium text-[#f2f4f1] mb-1.5">What is ARH?</p>
                <p className="text-[#a2aba6] leading-normal">
                  <strong className="text-[#f2f4f1]">ARH (API Testing Ground & Agent Sandbox)</strong> is a developer-first AI playground built to test, benchmark, and chat with foundation models across {PROVIDER_CATALOG.length} AI providers instantly without managing multiple SDKs, backend databases, or complex configurations.
                </p>
                <p className="text-[#7b8580] text-[11px] mt-2 leading-relaxed">
                  Equipped with an in-browser WebAssembly Python sandbox, an autonomous ReAct tool-calling loop, an instant file preview drawer, reasoning stream parsing, and strict zero-persistence security.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-[#e8bc5d] font-medium">
                    <Sparkles className="w-4 h-4" />
                    <span>Dual AI Arena & Auto Conversations</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Benchmark two AIs side-by-side or run autonomous turn-based AI debates and collaborative discussions in a clean messenger layout with directional send controls.
                  </p>
                </div>

                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Zero-Persistence Security & Key Vault</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    100% ephemeral in-memory storage by default, or opt into the encrypted client-side Key Vault for 1-click connection across single and dual chat slots.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                    <Zap className="w-4 h-4" />
                    <span>Instant Pattern Detection</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Heuristic regex engine identifies API key prefixes (<code className="text-[#f2f4f1]">sk-nrouter-</code>, <code className="text-[#f2f4f1]">sk-bl-</code>, <code className="text-[#f2f4f1]">vk_live_</code>, <code className="text-[#f2f4f1]">xpl_</code>, <code className="text-[#f2f4f1]">gsk_</code>, <code className="text-[#f2f4f1]">nvapi-</code>, <code className="text-[#f2f4f1]">AIzaSy</code>, <code className="text-[#f2f4f1]">sk-ant-</code>) with deterministic high-confidence resolution.
                  </p>
                </div>

                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-[#e8bc5d] font-medium">
                    <Cpu className="w-4 h-4" />
                    <span>Pyodide Wasm Sandbox</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Client-side WebAssembly Python 3 worker with in-memory virtual filesystem (MEMFS) and automated binary file extraction (<code className="text-[#f2f4f1]">.docx</code>, <code className="text-[#f2f4f1]">.xlsx</code>, <code className="text-[#f2f4f1]">.pdf</code>, <code className="text-[#f2f4f1]">.png</code>).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                    <Eye className="w-4 h-4" />
                    <span>Right-Side Preview Drawer ("Sider")</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Instant, zero-software previewing of chat artifacts: Word docs (Mammoth.js), Excel sheets with multi-sheet tabs (SheetJS), PDFs, interactive HTML iframes, and zoomable images.
                  </p>
                </div>

                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-[#e8bc5d] font-medium">
                    <Brain className="w-4 h-4" />
                    <span>Reasoning & Thinking Streams</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Dedicated collapsible reasoning drawers for DeepSeek-R1, Cerebras, Nemotron, and OpenAI o-series models parsing <code className="text-[#f2f4f1]">&lt;think&gt;</code> tags and reasoning deltas.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FEATURES */}
          {activeTab === 'features' && (
            <div className="space-y-3 animate-fade-in">
              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#e8bc5d] font-medium">
                  <Sparkles className="w-4 h-4" />
                  <span className="text-xs text-[#f2f4f1]">Dual AI Workspace & Autonomous Conversations</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-relaxed">
                  Switch seamlessly between Single Chat and Dual AI Workspace using the header mode navigation:
                </p>
                <ul className="text-[11px] text-[#a2aba6] space-y-1 list-disc pl-4">
                  <li><strong className="text-[#f2f4f1]">Independent Slots</strong>: AI 1 (Emerald) and AI 2 (Amber) maintain separate providers, API keys, models, system instructions, and temperatures.</li>
                  <li><strong className="text-[#f2f4f1]">Three-Way Directed Composer</strong>: Send directly to AI 1, broadcast to both simultaneously with concurrent streams, or send to AI 2.</li>
                  <li><strong className="text-[#f2f4f1]">Auto AI-to-AI Talk</strong>: Automatic turn-based debate/collaboration engine with turn limit, pause, resume, and stop controls.</li>
                  <li><strong className="text-[#f2f4f1]">Conversational Messenger UI</strong>: Alternating AI 1 and AI 2 message bubbles with moderator prompts and approval checkpoints.</li>
                  <li><strong className="text-[#f2f4f1]">Dynamic Model Discovery</strong>: Live model discovery per slot with category filters (Chat, Vision, Reasoning, Free), live refresh, and custom model ID entry.</li>
                </ul>
              </div>

              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                  <Database className="w-4 h-4" />
                  <span className="text-xs text-[#f2f4f1]">Encrypted API Key Storage & Key Vault</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-relaxed">
                  Store and manage credentials across 22+ providers locally with options for ephemeral session storage or persistent local storage. Features 1-click quick-connection into Single Chat or Dual slots, masked key displays, latency history, and portable JSON backup/restore.
                </p>
              </div>

              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                  <Cpu className="w-4 h-4" />
                  <span className="text-xs text-[#f2f4f1]">Client-Side WebAssembly Python Sandbox</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-relaxed">
                  Executes Python 3 entirely within your browser using Pyodide compiled to WebAssembly. Includes an isolated Web Worker runner with lazy-loading, timeout protection (30s), stdout/stderr capture, and an in-memory virtual filesystem (MEMFS).
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {['python-docx', 'openpyxl', 'pandas', 'matplotlib', 'reportlab', 'sympy', 'pydantic'].map((pkg) => (
                    <span key={pkg} className="px-2 py-0.5 text-[10px] font-mono bg-[#151817] text-[#a2aba6] border border-[#2c3230] rounded">
                      {pkg}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                  <Eye className="w-4 h-4" />
                  <span className="text-xs text-[#f2f4f1]">Right-Side File Preview Drawer ("Sider")</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-relaxed">
                  Clicking any generated file or artifact opens the full-height slide-over drawer on the right side:
                </p>
                <ul className="text-[11px] text-[#a2aba6] space-y-1 list-disc pl-4">
                  <li><strong className="text-[#f2f4f1]">Word Documents (.docx)</strong>: Styled paper layout via Mammoth.js with tables, headings, and images.</li>
                  <li><strong className="text-[#f2f4f1]">Excel Spreadsheets (.xlsx, .csv)</strong>: Multi-sheet tabs (Sheet1, Sheet2), cell filtering, search, and gridlines.</li>
                  <li><strong className="text-[#f2f4f1]">PDF Documents (.pdf)</strong>: Embedded browser PDF viewer with zoom and page controls.</li>
                  <li><strong className="text-[#f2f4f1]">HTML (.html)</strong>: Dual view toggle between sandboxed visual iframe preview and syntax-highlighted source code.</li>
                  <li><strong className="text-[#f2f4f1]">Images (.png, .jpg, .svg)</strong>: Canvas view with Zoom In (+), Zoom Out (-), Reset, and download actions.</li>
                </ul>
              </div>

              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#e8bc5d] font-medium">
                  <Mic className="w-4 h-4" />
                  <span className="text-xs text-[#f2f4f1]">Voice Input & Speech-to-Text</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-relaxed">
                  Built-in Web Speech API microphone dictation with real-time audio pulsing visualization, interim streaming transcription, and automatic text concatenation.
                </p>
              </div>

              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#58e6a9] font-medium">
                  <Terminal className="w-4 h-4" />
                  <span className="text-xs text-[#f2f4f1]">Developer Mode & Live HTTP Inspector</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-relaxed">
                  Open <strong className="text-[#f2f4f1]">Developer Mode</strong> to inspect live raw HTTP request headers (secrets safely masked), JSON payloads, upstream response headers, token generation rates, and first-token latency timers.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: ARCHITECTURE */}
          {activeTab === 'architecture' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-3.5 bg-[#101211] border border-[#2f3533] rounded-xl space-y-2">
                <p className="text-sm font-medium text-[#f2f4f1]">Full Autonomous Architecture Flow</p>
                <p className="text-[#a2aba6] text-[11px] leading-relaxed">
                  ARH separates key detection, connection strategy resolution, autonomous tool calling, and sandbox execution into distinct decoupled layers:
                </p>
                <div className="p-2.5 bg-[#0b0d0c] border border-[#2c3230] rounded-lg font-mono text-[10px] text-[#a2aba6] overflow-x-auto">
                  <pre>{`User Pastes API Key
        ↓
Regex Heuristic Engine (Detects Provider & Confidence)
        ↓
Connection Strategy Resolver
   ├── CORS Supported  ──► Direct Browser Transport (Groq, OpenRouter, Cerebras, xAI)
   └── CORS Restricted ──► SSRF-Hardened Edge Proxy (NVIDIA NIM, OpenAI, DeepSeek)
        ↓
Dry Auth Probe & Live Model Discovery (/models)
        ↓
Real-Time SSE Streaming Chat
        ↓
Autonomous Tool Call / Code Detection (execute_python)
        ↓
Pyodide WebAssembly Virtual Worker (MEMFS)
        ↓
Binary File Extraction (Blob URLs) & ReAct Verification Loop
        ↓
Right-Side Interactive File Previewer (PDF, Word, Excel, HTML, Images)`}</pre>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#f2f4f1]">Transport & Execution Modes</p>
                
                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1">
                  <div className="flex items-center gap-2 text-[#58e6a9] font-medium text-xs">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Direct Browser Transport (Zero Proxy)</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    The browser initiates direct <code className="text-[#f2f4f1]">fetch()</code> calls to the provider’s cloud API. No intermediary server exists. Your key travels directly from your browser to the AI vendor.
                  </p>
                </div>

                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1">
                  <div className="flex items-center gap-2 text-[#e8bc5d] font-medium text-xs">
                    <Lock className="w-3.5 h-3.5" />
                    <span>SSRF-Hardened Edge Proxy Fallback</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Enterprise providers (like NVIDIA NIM and OpenAI) block direct browser requests using CORS. ARH automatically routes these calls through a hardened Edge proxy equipped with strict host allowlisting and internal private IP rejection.
                  </p>
                </div>

                <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl space-y-1">
                  <div className="flex items-center gap-2 text-[#58e6a9] font-medium text-xs">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>In-Browser Web Worker Sandbox</span>
                  </div>
                  <p className="text-[11px] text-[#a2aba6] leading-normal">
                    Code execution takes place inside a dedicated Web Worker running WebAssembly Python 3. The main UI thread remains responsive at 60 FPS while heavy computations or document generations run in the background.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PROVIDERS */}
          {activeTab === 'providers' && (
            <div className="space-y-3 animate-fade-in">
              <p className="text-xs text-[#a2aba6]">
                ARH includes standardized adapters and live model discovery for {PROVIDER_CATALOG.length} industry AI providers:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'none' }}>
                {PROVIDER_CATALOG.map((provider) => {
                  const isActive = (selectedProvider?.id === provider.id || (provider.id === 'nvidia-nim' && selectedProvider?.id === 'nvidia')) && connectionState === 'ready';
                  const cached = getCachedModels(provider.id);
                  const modelCount = (isActive && models.length > 0) ? models.length : (cached?.length || provider.fallbackModels?.length || 1);
                  const isLive = (isActive && models.length > 0) || Boolean(cached && cached.length > 0);

                  let badgeText = 'Direct';
                  let badgeStyle = 'bg-[#14352a] text-[#58e6a9] border-[#45896a]';
                  
                  if (provider.connectionMode === 'DIRECT_WITH_WARNING') {
                    badgeText = 'Direct*';
                    badgeStyle = 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]';
                  } else if (provider.connectionMode === 'RELAY_REQUIRED') {
                    badgeText = 'Proxy';
                    badgeStyle = 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]';
                  } else if (provider.connectionMode === 'UNKNOWN') {
                    badgeText = 'Direct / Proxy';
                    badgeStyle = 'bg-[#101211] text-[#a2aba6] border-[#2c3230]';
                  }

                  return (
                    <div 
                      key={provider.id}
                      onClick={() => {
                        if (!isActive) {
                          setSelectedProvider(provider);
                          setApiKeyModalOpen(true);
                          setAboutModalOpen(false);
                        }
                      }}
                      className={`p-2.5 rounded-xl transition-all space-y-1 cursor-pointer ${
                        isActive
                          ? 'bg-[#14352a]/55 border-2 border-[#45896a] shadow-sm'
                          : 'bg-[#101211] border border-[#2c3230] hover:border-[#4d5551] hover:bg-[#1a1f1d]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {isActive && (
                            <span className="w-2 h-2 rounded-full bg-[#58e6a9] animate-pulse shrink-0" />
                          )}
                          <span className="font-medium text-[#f2f4f1] text-xs">{provider.name}</span>
                          {isActive && (
                            <span className="text-[9px] px-1 py-0.2 rounded font-mono bg-[#14352a] text-[#58e6a9] font-semibold border border-[#45896a]">
                              Active
                            </span>
                          )}
                        </div>
                        <span className={`px-1.5 py-0.5 text-[9px] font-mono rounded border ${badgeStyle}`}>
                          {badgeText}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#a2aba6] line-clamp-1">
                        {provider.description || provider.name}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-[#7b8580] pt-0.5 tabular-nums">
                        <span className="truncate max-w-[150px]">
                          {modelCount} {isLive ? 'live' : 'catalog'} models
                        </span>
                        <span className="text-[#a2aba6] font-mono text-[9px]">{provider.adapterType}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: TECH SPECS */}
          {activeTab === 'specs' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-3.5 bg-[#101211] border border-[#2f3533] rounded-xl space-y-2.5">
                <p className="text-sm font-medium text-[#f2f4f1]">Technology Stack</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Framework</span>
                    <span className="text-[#f2f4f1] font-medium">React 19</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Language</span>
                    <span className="text-[#f2f4f1] font-medium">TypeScript 5.x</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Bundler</span>
                    <span className="text-[#f2f4f1] font-medium">Vite 8</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Sandbox Runtime</span>
                    <span className="text-[#f2f4f1] font-medium">Pyodide Wasm</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Document Parsers</span>
                    <span className="text-[#f2f4f1] font-medium">Mammoth & SheetJS</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Styling</span>
                    <span className="text-[#f2f4f1] font-medium">Tailwind CSS</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">State Store</span>
                    <span className="text-[#f2f4f1] font-medium">Zustand</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Deployment</span>
                    <span className="text-[#f2f4f1] font-medium">Vercel Edge</span>
                  </div>
                  <div className="p-2 bg-[#151817] border border-[#2c3230] rounded-lg">
                    <span className="text-[#7b8580] block text-[10px]">Speech Recognition</span>
                    <span className="text-[#f2f4f1] font-medium">Web Speech API</span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-[#101211] border border-[#2f3533] rounded-xl space-y-2">
                <p className="text-sm font-medium text-[#f2f4f1]">Testing & Reliability</p>
                <div className="flex items-center gap-2 text-[#58e6a9] text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>1,218 Automated Tests Passing (100%)</span>
                </div>
                <p className="text-[11px] text-[#a2aba6] leading-normal">
                  Comprehensive test suites covering Provider Detection Heuristics, DualChat Workspace & State Isolation, Key Vault & Storage, Error Normalization, SSE Stream & Thinking Parser, Transport Truth Model, Python Code Detector, and Autonomous ReAct Harness.
                </p>
              </div>

              <div className="p-3 bg-[#101211] border border-[#2c3230] rounded-xl flex items-center justify-between">
                <div>
                  <p className="font-medium text-[#f2f4f1] text-xs">Open Source Repository</p>
                  <p className="text-[11px] text-[#a2aba6]">Published on GitHub under the MIT License</p>
                </div>
                <a
                  href="https://github.com/aruchith08/api-key-tester-chatbot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#14352a] hover:bg-[#1a4436] text-[#f2f4f1] border border-[#45896a] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                >
                  <GitHubIcon className="w-3.5 h-3.5" />
                  <span>GitHub</span>
                  <ExternalLink className="w-3 h-3 text-[#58e6a9]" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="pt-3 mt-2 border-t border-[#2c3230] flex items-center justify-between text-[11px] text-[#7b8580]">
          <span>ARH · AI API Testing Ground & Sandbox</span>
          <span>Crafted by <strong className="text-[#a2aba6]">Ruchith</strong></span>
        </div>
      </div>
    </div>
  );
};
