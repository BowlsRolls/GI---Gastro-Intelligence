import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { 
  Boxes, 
  ClipboardList, 
  Trash2, 
  ScanLine, 
  PackageCheck,
  Database, 
  History, 
  BarChart3, 
  Settings, 
  Shield, 
  RotateCw, 
  Menu, 
  X,
  Smartphone,
  Bot,
  Upload,
  Building2,
  ShieldCheck,
  LogOut
} from 'lucide-react';
import { ImportCategory } from './UniversalImportModal';

export type NavTab = 
  | 'uebersicht' 
  | 'inventur' 
  | 'tyw' 
  | 'wareneingang'
  | 'scan' 
  | 'haccp'
  | 'artikel' 
  | 'bestand' 
  | 'betrieb'
  | 'auswertungen' 
  | 'einstellungen';

interface Props {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenRoleModal: () => void;
  onOpenQuotaModal: () => void;
  onOpenChatModal: (hint?: string) => void;
  onOpenImportModal: (category?: ImportCategory) => void;
  isLandscapeSimulation: boolean;
  onToggleLandscape: () => void;
}

export const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'uebersicht', label: 'Übersicht', icon: Boxes },
  { id: 'inventur', label: 'Inventur', icon: ClipboardList },
  { id: 'tyw', label: 'TYW (Waste)', icon: Trash2 },
  { id: 'wareneingang', label: 'Wareneingang', icon: PackageCheck },
  { id: 'scan', label: 'Scan-Tool', icon: ScanLine },
  { id: 'haccp', label: 'HACCP-Checkliste', icon: ShieldCheck },
  { id: 'artikel', label: 'Artikelstamm', icon: Database },
  { id: 'bestand', label: 'Bestandskonto', icon: History },
  { id: 'betrieb', label: 'Betriebsprofil', icon: Building2 },
  { id: 'auswertungen', label: 'Auswertungen', icon: BarChart3 },
  { id: 'einstellungen', label: 'Einstellungen', icon: Settings },
];

export const Sidebar: React.FC<{
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenImportModal: (category?: ImportCategory) => void;
  onOpenChatModal: (hint?: string) => void;
}> = ({ activeTab, onTabChange, onOpenImportModal }) => {
  const { businessProfile, resetToDemoData } = useApp();
  const { firebaseUser, logout } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <aside className="hidden lg:flex lg:row-span-2 flex-col bg-[#18181b] border-r border-[rgba(242,239,235,0.1)] p-6 select-none no-print overflow-y-auto">
      {/* Brand Lockup */}
      <button
        type="button"
        onClick={() => onTabChange('uebersicht')}
        className="flex items-center gap-3 mb-10 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981] rounded-[4px]"
      >
        <div className="w-10 h-10 bg-[#10b981] text-[#111113] flex items-center justify-center font-display font-extrabold text-base rounded-[4px] shrink-0 transition-transform duration-150 group-hover:scale-[1.03]">
          GI
        </div>
        <div className="font-display font-extrabold text-xl tracking-[-0.03em] text-[#f2efeb] whitespace-nowrap">
          ToolBox
        </div>
      </button>

      {/* Primary Vertical Nav List */}
      <nav aria-label="Hauptnavigation" className="flex flex-col gap-1.5 flex-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex items-center gap-3 px-4 py-2.5 text-[13.5px] font-semibold rounded-[4px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer text-left ${
                isActive
                  ? 'bg-[rgba(242,239,235,0.1)] text-[#f2efeb]'
                  : 'text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.06)] hover:text-[#f2efeb]'
              }`}
            >
              <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#10b981]' : 'opacity-70'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-4 mt-2 border-t border-[rgba(242,239,235,0.08)]">
          <button
            type="button"
            onClick={() => onOpenImportModal('items')}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-[13px] font-semibold text-[rgba(242,239,235,0.7)] hover:bg-[rgba(242,239,235,0.06)] hover:text-[#f2efeb] rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-[17px] h-[17px] text-[#10b981] shrink-0" />
            <span>CSV / Daten importieren</span>
          </button>
        </div>
      </nav>

      {/* Bottom Business Context & Demo Reset */}
      <div className="mt-6 pt-4 border-t border-[rgba(242,239,235,0.1)] space-y-3">
        <div>
          <div className="font-mono text-[10px] tracking-[0.1em] uppercase text-[rgba(242,239,235,0.5)] mb-1">
            Betrieb
          </div>
          <div className="font-bold text-[13.5px] text-[#f2efeb] truncate">
            {businessProfile.businessName}
          </div>
          <div className="text-[11px] text-[rgba(242,239,235,0.45)] truncate mt-0.5">
            {businessProfile.city} · {businessProfile.legalForm}
          </div>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-2 text-[11px] font-mono text-[rgba(242,239,235,0.45)] hover:text-[#f2efeb] transition-colors cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            <span>Demo-Stand zurücksetzen</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                resetToDemoData();
                setConfirmReset(false);
              }}
              className="px-2 py-1 rounded-[4px] bg-[#dc2626] text-white font-semibold hover:bg-red-700 cursor-pointer"
            >
              Bestätigen
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-2 py-1 rounded-[4px] bg-[rgba(242,239,235,0.1)] text-[#f2efeb] hover:bg-[rgba(242,239,235,0.16)] cursor-pointer"
            >
              Abbrechen
            </button>
          </div>
        )}

        {firebaseUser && (
          <div className="pt-3 border-t border-[rgba(242,239,235,0.08)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono text-[10px] tracking-[0.08em] uppercase text-[rgba(242,239,235,0.45)]">
                Konto
              </div>
              <div className="text-[11px] font-medium text-[rgba(242,239,235,0.8)] truncate">
                {firebaseUser.email || firebaseUser.displayName || 'Angemeldet'}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Abmelden"
              className="p-1.5 rounded-[4px] bg-[rgba(242,239,235,0.06)] hover:bg-[rgba(242,239,235,0.14)] text-[rgba(242,239,235,0.7)] hover:text-[#f2efeb] transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export const Navigation: React.FC<Props> = ({
  activeTab,
  onTabChange,
  onOpenRoleModal,
  onOpenQuotaModal,
  onOpenChatModal,
  onOpenImportModal,
  isLandscapeSimulation,
  onToggleLandscape,
}) => {
  const { currentUser, freeQuotas, businessProfile } = useApp();
  const { firebaseUser, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab);

  return (
    <header className="lg:col-start-2 h-16 border-b border-[rgba(242,239,235,0.1)] bg-[#111113]/95 backdrop-blur-xs flex items-center justify-between px-4 sm:px-6 lg:px-10 gap-4 no-print relative z-30">
      {/* Left Zone: Mobile brand + Contextual Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onTabChange('uebersicht')}
          className="lg:hidden flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <div className="w-8 h-8 bg-[#10b981] text-[#111113] flex items-center justify-center font-display font-extrabold text-xs rounded-[4px]">
            GI
          </div>
          <span className="font-display font-extrabold text-base tracking-tight text-[#f2efeb] whitespace-nowrap">
            ToolBox
          </span>
        </button>

        <div className="hidden lg:flex items-center gap-2 text-xs font-mono text-[rgba(242,239,235,0.5)] whitespace-nowrap truncate">
          <span>{businessProfile.businessName}</span>
          <span aria-hidden="true">/</span>
          <span className="text-[#f2efeb] font-bold">{activeNav?.label || 'Übersicht'}</span>
        </div>
      </div>

      {/* Right Zone: Operational Controls (Single-Line) */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Quick TYW Landscape Blitz Mode Toggle */}
        <button
          type="button"
          onClick={() => {
            onToggleLandscape();
            if (activeTab !== 'tyw') onTabChange('tyw');
          }}
          title="TYW Querformat-Blitzmodus aktivieren"
          className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-[4px] text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isLandscapeSimulation
              ? 'bg-[#dc2626] border-[#dc2626] text-white'
              : 'bg-[rgba(242,239,235,0.06)] border-[rgba(242,239,235,0.12)] text-[rgba(242,239,235,0.85)] hover:bg-[rgba(242,239,235,0.12)]'
          }`}
        >
          <Smartphone className={`w-3.5 h-3.5 ${isLandscapeSimulation ? 'rotate-90' : ''}`} />
          <span>Querformat</span>
        </button>

        {/* User Profile & Role Switcher */}
        <button
          type="button"
          onClick={onOpenRoleModal}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[rgba(242,239,235,0.08)] hover:bg-[rgba(242,239,235,0.14)] border border-[rgba(242,239,235,0.1)] text-xs font-semibold text-[#f2efeb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Shield className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
          <span>
            {currentUser.name.split(' ')[0]} · {currentUser.roleLabel.split(' ')[0]}
          </span>
        </button>

        {/* License / Quota Button */}
        <button
          type="button"
          onClick={onOpenQuotaModal}
          className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] border border-[#10b981]/60 bg-[#10b981]/10 hover:bg-[#10b981]/20 text-xs font-mono font-bold text-[#10b981] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
        >
          <span>
            {freeQuotas.isPremiumActive ? 'PRO Aktiv' : `${freeQuotas.stockSyncsRemaining}/3 Lizenzen`}
          </span>
        </button>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Menü umschalten"
          className="lg:hidden p-2 rounded-[4px] bg-[rgba(242,239,235,0.08)] text-[#f2efeb] hover:bg-[rgba(242,239,235,0.14)] cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden absolute top-16 left-0 right-0 bg-[#18181b] border-b border-[rgba(242,239,235,0.15)] p-4 space-y-1.5 shadow-2xl z-50 max-h-[80vh] overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-[4px] transition-colors ${
                  isActive
                    ? 'bg-[rgba(242,239,235,0.1)] text-[#f2efeb]'
                    : 'text-[rgba(242,239,235,0.65)] hover:bg-[rgba(242,239,235,0.06)] hover:text-[#f2efeb]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#10b981]' : 'opacity-70'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-2 border-t border-[rgba(242,239,235,0.1)] grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenImportModal('items');
                setMobileMenuOpen(false);
              }}
              className="flex items-center justify-center gap-2 rounded-[4px] border border-[rgba(242,239,235,0.15)] bg-[#111113] py-2 text-xs font-semibold text-[#f2efeb]"
            >
              <Upload className="w-3.5 h-3.5 text-[#10b981]" />
              <span>CSV-Import</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenChatModal('Schnellzugriff');
                setMobileMenuOpen(false);
              }}
              className="flex items-center justify-center gap-2 rounded-[4px] bg-[#10b981] py-2 text-xs font-bold text-[#111113]"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>GI Copilot</span>
            </button>
          </div>

          {firebaseUser && (
            <div className="pt-2.5 mt-2 border-t border-[rgba(242,239,235,0.1)] flex items-center justify-between gap-2">
              <span className="text-[11px] text-[rgba(242,239,235,0.65)] truncate">
                {firebaseUser.email || firebaseUser.displayName}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="flex items-center gap-1.5 rounded-[4px] border border-[rgba(242,239,235,0.15)] bg-[#111113] px-3 py-1.5 text-xs font-semibold text-[#f2efeb] shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Abmelden</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
