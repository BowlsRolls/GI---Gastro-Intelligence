import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { Navigation, Sidebar, NavTab } from './components/Navigation';
import { RoleSwitcherModal } from './components/RoleSwitcherModal';
import { QuotaModal } from './components/QuotaModal';
import { GastroChatbotModal } from './components/GastroChatbotModal';
import { UniversalImportModal, ImportCategory } from './components/UniversalImportModal';

import { OverviewView } from './views/OverviewView';
import { InventoryView } from './views/InventoryView';
import { WasteView } from './views/WasteView';
import { DeliveryView } from './views/DeliveryView';
import { ScanView } from './views/ScanView';
import { ItemMasterView } from './views/ItemMasterView';
import { HirnArticlesView } from './views/HirnArticlesView';
import { BookingsView } from './views/BookingsView';
import { BusinessProfileView } from './views/BusinessProfileView';
import { SettingsView } from './views/SettingsView';
import { HaccpView } from './views/HaccpView';

import {
  Bot,
  Loader2,
  AlertTriangle,
  RefreshCw,
  X,
  ClipboardList,
  Trash2,
  ScanLine,
  ShieldCheck,
  LogOut,
} from 'lucide-react';

function MainApp() {
  const { workspaceError, dismissWorkspaceError, reloadWorkspace } = useApp();
  const [currentTab, setCurrentTab] = useState<NavTab>('uebersicht');
  const [legacyItems, setLegacyItems] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showQuotaModal, setShowQuotaModal] = useState(false);
  const [isLandscapeSimulation, setIsLandscapeSimulation] = useState(false);

  // Chatbot & Import Modals
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatHint, setChatHint] = useState<string | undefined>(undefined);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCategory, setImportCategory] = useState<ImportCategory>('items');

  const handleToggleLandscape = () => {
    setIsLandscapeSimulation(prev => !prev);
  };

  const handleOpenChat = (hint?: string) => {
    setChatHint(hint);
    setShowChatModal(true);
  };

  const handleOpenImport = (cat?: ImportCategory) => {
    if (cat) setImportCategory(cat);
    setShowImportModal(true);
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#111113] text-[#f2efeb] grid grid-cols-1 lg:grid-cols-[280px_1fr] grid-rows-[64px_1fr] relative">
      {/* Left Fixed Sidebar (Desktop) */}
      <Sidebar
        activeTab={currentTab}
        onTabChange={setCurrentTab}
        onOpenImportModal={handleOpenImport}
        onOpenChatModal={handleOpenChat}
      />

      {/* Top 64px Header */}
      <Navigation
        activeTab={currentTab}
        onTabChange={setCurrentTab}
        onOpenRoleModal={() => setShowRoleModal(true)}
        onOpenQuotaModal={() => setShowQuotaModal(true)}
        onOpenChatModal={handleOpenChat}
        onOpenImportModal={handleOpenImport}
        isLandscapeSimulation={isLandscapeSimulation}
        onToggleLandscape={handleToggleLandscape}
      />

      {/* Main Content Viewport */}
      <main
        className="lg:col-start-2 overflow-y-auto relative"
        style={{
          background: 'radial-gradient(circle at top left, rgba(16, 185, 129, 0.055), transparent 55%)',
        }}
      >
        <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-10 pb-28">
          {workspaceError && (
            <div className="mb-6 rounded-[8px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm no-print">
              <div className="flex items-center gap-2.5 text-[#fbbf24]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{workspaceError}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={reloadWorkspace}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[rgba(242,239,235,0.1)] hover:bg-[rgba(242,239,235,0.16)] px-2.5 py-1 text-xs font-semibold text-[#f2efeb] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Erneut laden</span>
                </button>
                <button
                  type="button"
                  onClick={dismissWorkspaceError}
                  aria-label="Hinweis schließen"
                  className="p-1 rounded-[4px] text-[rgba(242,239,235,0.6)] hover:text-[#f2efeb] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {currentTab === 'uebersicht' && (
            <OverviewView
              onNavigate={setCurrentTab}
              onOpenQuotaModal={() => setShowQuotaModal(true)}
            />
          )}

          {currentTab === 'inventur' && (
            <InventoryView
              onOpenImport={handleOpenImport}
              onOpenChat={handleOpenChat}
            />
          )}

          {currentTab === 'tyw' && (
            <WasteView
              isSimulatedLandscape={isLandscapeSimulation}
              onToggleLandscape={handleToggleLandscape}
              onOpenChat={handleOpenChat}
            />
          )}

          {currentTab === 'wareneingang' && <DeliveryView />}

          {currentTab === 'scan' && (
            <ScanView
              onOpenImport={handleOpenImport}
              onOpenChat={handleOpenChat}
            />
          )}

          {currentTab === 'haccp' && (
            <HaccpView onOpenChat={handleOpenChat} />
          )}

          {currentTab === 'artikel' && !legacyItems && (
            <HirnArticlesView onOpenLegacy={() => setLegacyItems(true)} />
          )}

          {/* Alte Liste bleibt erreichbar, solange GI-Inventur und Scan-Tool noch auf ihr aufbauen */}
          {currentTab === 'artikel' && legacyItems && (
            <>
              <button type="button" onClick={() => setLegacyItems(false)} className="mb-6 text-sm underline cursor-pointer">
                Zurück zum Artikelstamm im Hirn
              </button>
              <ItemMasterView onOpenImport={handleOpenImport} onOpenChat={handleOpenChat} />
            </>
          )}

          {currentTab === 'bestand' && <BookingsView />}

          {currentTab === 'betrieb' && <BusinessProfileView />}

          {currentTab === 'auswertungen' && (
            <OverviewView
              onNavigate={setCurrentTab}
              onOpenQuotaModal={() => setShowQuotaModal(true)}
            />
          )}

          {currentTab === 'einstellungen' && <SettingsView />}
        </div>
      </main>

      {/* Floating Gastro-Copilot FAB (Variation 2 Light-Ink Pill Action) */}
      {!isLandscapeSimulation && currentTab !== 'wareneingang' && (
        <button
          type="button"
          onClick={() => handleOpenChat('Schnellzugriff')}
          title="GI Gastro-Copilot öffnen (Fragen zu Artikeln, Beständen, Lieferzeiten, HACCP)"
          className="fixed bottom-6 right-6 lg:bottom-8 lg:right-8 z-40 bg-[#f2efeb] text-[#111113] px-5 py-3.5 rounded-[12px] flex items-center gap-3 font-extrabold text-[13px] tracking-wide shadow-[0_20px_40px_rgba(0,0,0,0.45)] hover:scale-[1.03] active:scale-[0.98] transition-transform duration-150 cursor-pointer no-print"
        >
          <span className="w-6 h-6 bg-[#10b981] text-[#111113] rounded-[6px] flex items-center justify-center shrink-0">
            <Bot className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
          <span className="font-display font-extrabold">GI COPILOT</span>
        </button>
      )}

      {/* AI Gastro Chatbot Modal */}
      <GastroChatbotModal
        isOpen={showChatModal}
        onClose={() => setShowChatModal(false)}
        contextHint={chatHint}
      />

      {/* Universal Data & CSV Import Modal */}
      <UniversalImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        defaultCategory={importCategory}
      />

      {/* Role & User Profile Switcher Modal */}
      <RoleSwitcherModal
        isOpen={showRoleModal}
        onClose={() => setShowRoleModal(false)}
      />

      {/* Freemium Quota Information Modal */}
      <QuotaModal
        isOpen={showQuotaModal}
        onClose={() => setShowQuotaModal(false)}
      />
    </div>
  );
}

function SignInView() {
  const { signInWithGoogle, authError } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#111113] text-[#f2efeb] flex items-center justify-center p-6"
      style={{
        background: 'radial-gradient(circle at top left, rgba(16, 185, 129, 0.08), transparent 55%), #111113',
      }}
    >
      <div className="w-full max-w-md bg-[#18181b] border border-[rgba(242,239,235,0.12)] rounded-[12px] p-8 shadow-2xl space-y-8">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-[#10b981] text-[#111113] flex items-center justify-center font-display font-extrabold text-lg rounded-[6px] shrink-0">
            GI
          </div>
          <div>
            <div className="font-display font-extrabold text-2xl tracking-[-0.03em] text-[#f2efeb] leading-none">
              ToolBox
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[rgba(242,239,235,0.5)] mt-1">
              Gastro Operations Suite
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h1 className="font-display font-extrabold text-2xl tracking-tight text-[#f2efeb]">
            Betriebs-Workspace öffnen
          </h1>
          <p className="text-sm text-[rgba(242,239,235,0.68)] leading-relaxed">
            Melden Sie sich mit Ihrem Google-Konto an, um Artikelstamm, Inventur, TYW-Protokolle und tägliche HACCP-Checklisten betriebsübergreifend zu synchronisieren.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-[6px] border border-[rgba(242,239,235,0.08)] bg-[#111113]/70 p-3 flex items-center gap-2.5">
            <ClipboardList className="w-4 h-4 text-[#10b981] shrink-0" />
            <span className="font-semibold text-[rgba(242,239,235,0.85)]">Inventur & Bestand</span>
          </div>
          <div className="rounded-[6px] border border-[rgba(242,239,235,0.08)] bg-[#111113]/70 p-3 flex items-center gap-2.5">
            <Trash2 className="w-4 h-4 text-[#10b981] shrink-0" />
            <span className="font-semibold text-[rgba(242,239,235,0.85)]">TYW Waste-Tracking</span>
          </div>
          <div className="rounded-[6px] border border-[rgba(242,239,235,0.08)] bg-[#111113]/70 p-3 flex items-center gap-2.5">
            <ScanLine className="w-4 h-4 text-[#10b981] shrink-0" />
            <span className="font-semibold text-[rgba(242,239,235,0.85)]">Beleg-Scanner</span>
          </div>
          <div className="rounded-[6px] border border-[rgba(242,239,235,0.08)] bg-[#111113]/70 p-3 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0" />
            <span className="font-semibold text-[rgba(242,239,235,0.85)]">HACCP-Checkliste</span>
          </div>
        </div>

        {authError && (
          <div className="rounded-[6px] border border-[#dc2626]/40 bg-[#dc2626]/10 px-3.5 py-2.5 text-xs text-red-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#ef4444]" />
            <span>{authError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogin}
          disabled={submitting}
          className="w-full bg-[#f2efeb] hover:bg-white text-[#111113] font-bold text-sm py-3.5 px-5 rounded-[8px] flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
          )}
          <span>{submitting ? 'Anmeldung läuft...' : 'Mit Google anmelden'}</span>
        </button>
      </div>
    </div>
  );
}

function AuthenticatedApp() {
  const { logout } = useAuth();
  const { isWorkspaceLoading, workspaceError, reloadWorkspace, items } = useApp();

  if (isWorkspaceLoading) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#f2efeb] flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-11 h-11 bg-[#10b981] text-[#111113] flex items-center justify-center font-display font-extrabold text-lg rounded-[6px]">
          GI
        </div>
        <div className="flex items-center gap-2.5 text-sm text-[rgba(242,239,235,0.75)]">
          <Loader2 className="w-4 h-4 animate-spin text-[#10b981]" />
          <span>Betriebsdaten werden geladen...</span>
        </div>
      </div>
    );
  }

  if (workspaceError && items.length === 0) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#f2efeb] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#18181b] border border-[rgba(242,239,235,0.12)] rounded-[12px] p-7 space-y-5">
          <div className="flex items-center gap-3 text-[#fbbf24]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="font-display font-bold text-lg text-[#f2efeb]">
              Betriebsdaten konnten nicht geladen werden
            </h2>
          </div>
          <p className="text-sm text-[rgba(242,239,235,0.7)]">{workspaceError}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={reloadWorkspace}
              className="flex-1 bg-[#10b981] hover:bg-[#059669] text-[#111113] font-bold text-xs py-2.5 px-4 rounded-[6px] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Erneut laden</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="border border-[rgba(242,239,235,0.18)] hover:bg-[rgba(242,239,235,0.08)] text-[#f2efeb] font-semibold text-xs py-2.5 px-4 rounded-[6px] flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Abmelden</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <MainApp />;
}

function AppGate() {
  const { firebaseUser, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#f2efeb] flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-11 h-11 bg-[#10b981] text-[#111113] flex items-center justify-center font-display font-extrabold text-lg rounded-[6px]">
          GI
        </div>
        <div className="flex items-center gap-2.5 text-sm text-[rgba(242,239,235,0.75)]">
          <Loader2 className="w-4 h-4 animate-spin text-[#10b981]" />
          <span>Anmeldestatus wird geprüft...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <SignInView />;
  }

  return (
    <AppProvider>
      <AuthenticatedApp />
    </AppProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
