import React from 'react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../components/Navigation';
import {
  ClipboardList,
  Trash2,
  ScanLine,
  ArrowRight,
  Sparkles,
  Clock,
  FileEdit,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { formatGermanCurrency, formatGermanDate, formatGermanDateTime, formatGermanNumber } from '../utils/formatters';

interface Props {
  onNavigate: (tab: NavTab) => void;
  onOpenQuotaModal: () => void;
}

export const OverviewView: React.FC<Props> = ({ onNavigate, onOpenQuotaModal }) => {
  const { inventories, documents, wasteRecords, bookings, items, freeQuotas, settings, haccpTemplates, haccpLogs } = useApp();

  const todayIso = new Date().toISOString().split('T')[0];
  const activeHaccpTemplates = haccpTemplates.filter((t) => t.active);
  const activeHaccpCount = activeHaccpTemplates.length;
  const completedTemplateIdsToday = new Set(
    haccpLogs.filter((l) => l.date === todayIso).map((l) => l.templateId)
  );
  const completedHaccpToday = activeHaccpTemplates.filter((t) =>
    completedTemplateIdsToday.has(t.id)
  ).length;
  const remainingHaccpToday = Math.max(0, activeHaccpCount - completedHaccpToday);
  const haccpProgressPercent =
    activeHaccpCount > 0 ? Math.round((completedHaccpToday / activeHaccpCount) * 100) : 100;
  const tempTemplates = activeHaccpTemplates.filter((t) => t.requiresTemperature);
  const tempDoneToday = tempTemplates.filter((t) => completedTemplateIdsToday.has(t.id)).length;
  const cleanTemplates = activeHaccpTemplates.filter(
    (t) => t.category === 'reinigung' || t.category === 'hygiene'
  );
  const cleanDoneToday = cleanTemplates.filter((t) => completedTemplateIdsToday.has(t.id)).length;
  const openHaccpDeviations = haccpLogs.filter((l) => l.status === 'abweichung');

  const openInventories = inventories.filter((i) => i.status === 'entwurf');
  const pendingDocuments = documents.filter((d) => d.status === 'in_pruefung' || d.status === 'hochgeladen');
  const draftItems = items.filter((i) => i.status === 'entwurf');
  const pendingWaste = wasteRecords.filter((w) => w.stockBookingStatus === 'ausstehend_rezeptur');

  const totalDraftCount =
    openInventories.length +
    pendingDocuments.length +
    draftItems.length +
    pendingWaste.length +
    openHaccpDeviations.length +
    (remainingHaccpToday > 0 ? 1 : 0);

  const recentBookings = bookings.slice(0, 6);

  return (
    <div className="space-y-10">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-[#10b981] mb-2">
            Schaltzentrale · {settings.businessName}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#f2efeb] tracking-[-0.03em] text-balance">
            Willkommen bei GI ToolBox
          </h1>
          <p className="text-sm text-[rgba(242,239,235,0.6)] mt-2 max-w-2xl leading-relaxed">
            Modulare Gastronomie-Werkzeuge für schnelle Erfassung, auditierbare Bestände und lückenlose Kostenkontrolle.
          </p>
        </div>

        {/* Free Quota Quick Widget */}
        <button
          type="button"
          onClick={onOpenQuotaModal}
          className="text-left cursor-pointer flex items-center gap-3.5 rounded-[8px] border border-[rgba(242,239,235,0.12)] bg-[#18181b] px-4 py-3 hover:border-[#10b981]/50 transition-colors shrink-0"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#10b981]/15 text-[#10b981] shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="text-xs">
            <div className="flex items-center gap-2 font-bold text-[#f2efeb]">
              <span>{freeQuotas.isPremiumActive ? 'Premium Aktiv' : 'Start-Kontingent'}</span>
              <span className="font-mono text-[11px] text-[#10b981] tabular-nums">
                {freeQuotas.isPremiumActive ? '∞' : `${freeQuotas.stockSyncsRemaining}/3`}
              </span>
            </div>
            <p className="text-[11px] text-[rgba(242,239,235,0.55)] mt-0.5">
              {freeQuotas.isPremiumActive ? 'Unbegrenzte Abgleiche aktiv' : 'Freie Bestandsabgleiche verfügbar'}
            </p>
          </div>
        </button>
      </div>

      {/* 3 Core Tools */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] pb-2.5">
          <h2 className="font-mono text-[11px] tracking-[0.08em] uppercase text-[rgba(242,239,235,0.55)]">
            01. Hauptwerkzeuge für das Tagesgeschäft
          </h2>
          <span className="font-mono text-[11px] text-[rgba(242,239,235,0.45)] tabular-nums">
            {items.length} Artikel im Stamm
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Tool 1: Inventur-Generator */}
          <div className="flex flex-col justify-between rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-6 hover:border-[rgba(242,239,235,0.22)] transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-[4px] bg-blue-500/15 text-blue-400">
                  <ClipboardList className="h-5 w-5" />
                </div>
                {openInventories.length > 0 && (
                  <span className="font-mono text-[11px] font-bold text-blue-400 tabular-nums">
                    {openInventories.length} Entwurf offen
                  </span>
                )}
              </div>
              <h3 className="mt-5 font-display text-lg font-extrabold text-[#f2efeb] tracking-tight">
                Inventur-Generator
              </h3>
              <p className="mt-2 text-xs text-[rgba(242,239,235,0.62)] leading-relaxed">
                Stichtagszählung nach Lagerort und Kategorie. Assistent für leere Zähllisten, CSV-Upload oder Übernahme des Artikelstamms.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-mono text-[rgba(242,239,235,0.45)]">
                <span>Stichtag</span>
                <span aria-hidden="true">·</span>
                <span>Differenzen</span>
                <span aria-hidden="true">·</span>
                <span>Buchung</span>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[rgba(242,239,235,0.08)]">
              <button
                type="button"
                onClick={() => onNavigate('inventur')}
                className="w-full flex items-center justify-center gap-2 rounded-[4px] bg-[#f2efeb] py-2.5 px-4 text-xs font-extrabold text-[#111113] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Inventur starten</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Tool 2: TYW - Track Your Waste */}
          <div className="flex flex-col justify-between rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-6 hover:border-[rgba(220,38,38,0.45)] transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-[4px] bg-[#dc2626]/15 text-red-400">
                  <Trash2 className="h-5 w-5" />
                </div>
                <span className="font-mono text-[11px] font-bold text-red-400">
                  Blitz-Erfassung
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-extrabold text-[#f2efeb] tracking-tight">
                TYW – Track Your Waste
              </h3>
              <p className="mt-2 text-xs text-[rgba(242,239,235,0.62)] leading-relaxed">
                Bruch und Verderb in Sekunden erfassen. Rohabfall bucht sofort Zutatenabgänge, Fertigabfall greift auf Rezepturen zu.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-mono text-[rgba(242,239,235,0.45)]">
                <span>Querformat</span>
                <span aria-hidden="true">·</span>
                <span>Roh/Fertig</span>
                <span aria-hidden="true">·</span>
                <span>Rezeptur</span>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[rgba(242,239,235,0.08)]">
              <button
                type="button"
                onClick={() => onNavigate('tyw')}
                className="w-full flex items-center justify-center gap-2 rounded-[4px] bg-[#dc2626] py-2.5 px-4 text-xs font-extrabold text-white hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>TYW Erfassung öffnen</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Tool 3: Scan-Tool */}
          <div className="flex flex-col justify-between rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-6 hover:border-[#10b981]/45 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-[4px] bg-[#10b981]/15 text-[#10b981]">
                  <ScanLine className="h-5 w-5" />
                </div>
                {pendingDocuments.length > 0 && (
                  <span className="font-mono text-[11px] font-bold text-[#10b981] tabular-nums">
                    {pendingDocuments.length} Beleg in Prüfung
                  </span>
                )}
              </div>
              <h3 className="mt-5 font-display text-lg font-extrabold text-[#f2efeb] tracking-tight">
                Scan-Tool für Belege
              </h3>
              <p className="mt-2 text-xs text-[rgba(242,239,235,0.62)] leading-relaxed">
                Rechnungen und Lieferscheine digital prüfen. Dublettenerkennung, Artikelabgleich und Preiswarnung über {settings.priceWarningThresholdPercent}%.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-mono text-[rgba(242,239,235,0.45)]">
                <span>OCR-Prüfung</span>
                <span aria-hidden="true">·</span>
                <span>Preisalarm</span>
                <span aria-hidden="true">·</span>
                <span>Zugang</span>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[rgba(242,239,235,0.08)]">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="w-full flex items-center justify-center gap-2 rounded-[4px] bg-[#10b981] py-2.5 px-4 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Beleg scannen / prüfen</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Daily HACCP Summary Card */}
      <section aria-label="Tagesstatus HACCP-Checkliste">
        <div
          className={`rounded-[8px] border bg-[#18181b] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
            openHaccpDeviations.length > 0
              ? 'border-[#dc2626]/45'
              : remainingHaccpToday === 0
                ? 'border-[#10b981]/40'
                : 'border-[rgba(242,239,235,0.1)]'
          }`}
        >
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] ${
                openHaccpDeviations.length > 0
                  ? 'bg-[#dc2626]/15 text-red-400'
                  : remainingHaccpToday === 0
                    ? 'bg-[#10b981]/15 text-[#10b981]'
                    : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {openHaccpDeviations.length > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(242,239,235,0.5)]">
                <span>HACCP-Tagescheckliste</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatGermanDate(todayIso)}</span>
                {openHaccpDeviations.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-400 font-bold tabular-nums">
                      {openHaccpDeviations.length} Abweichung offen
                    </span>
                  </>
                )}
              </div>

              <h3 className="font-display text-lg font-extrabold text-[#f2efeb] tracking-tight">
                {openHaccpDeviations.length > 0
                  ? `Korrektur erforderlich · ${remainingHaccpToday === 0 ? 'Alle Tagespunkte geprüft' : `${remainingHaccpToday} ausstehend`}`
                  : remainingHaccpToday === 0
                    ? 'Alle Prüfungen erledigt'
                    : remainingHaccpToday === 1
                      ? '1 Prüfung ausstehend'
                      : `${remainingHaccpToday} Prüfungen ausstehend`}
              </h3>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[rgba(242,239,235,0.55)] font-mono tabular-nums">
                <span>
                  Temperaturen: {tempDoneToday}/{tempTemplates.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Reinigung &amp; Hygiene: {cleanDoneToday}/{cleanTemplates.length}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5 shrink-0">
            <div className="min-w-[180px] space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 font-mono text-xs tabular-nums">
                <span className="font-bold text-[#f2efeb]">
                  {completedHaccpToday} / {activeHaccpCount} erledigt
                </span>
                <span
                  className={`font-bold ${
                    openHaccpDeviations.length > 0
                      ? 'text-red-400'
                      : remainingHaccpToday === 0
                        ? 'text-[#10b981]'
                        : 'text-amber-400'
                  }`}
                >
                  {haccpProgressPercent} %
                </span>
              </div>
              <div className="h-1.5 w-full rounded-[2px] bg-[rgba(242,239,235,0.08)] overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    openHaccpDeviations.length > 0
                      ? 'bg-[#dc2626]'
                      : remainingHaccpToday === 0
                        ? 'bg-[#10b981]'
                        : 'bg-amber-400'
                  }`}
                  style={{ width: `${haccpProgressPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('haccp')}
              className={`flex items-center justify-center gap-2 rounded-[4px] px-4 py-2.5 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                openHaccpDeviations.length > 0
                  ? 'bg-[#dc2626] text-white hover:bg-red-700'
                  : 'bg-[#f2efeb] text-[#111113] hover:bg-white'
              }`}
            >
              <span>{remainingHaccpToday === 0 ? 'Protokoll ansehen' : 'HACCP prüfen'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Grid: Open Drafts & Recent Stock Changes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Offene Entwürfe */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] tracking-[0.08em] uppercase text-[rgba(242,239,235,0.55)] flex items-center gap-2">
              <FileEdit className="h-3.5 w-3.5 text-[#10b981]" />
              Offene Entwürfe & Prüffälle
            </h2>
            <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">
              {totalDraftCount} Vorgänge
            </span>
          </div>

          <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] divide-y divide-[rgba(242,239,235,0.07)]">
            {totalDraftCount === 0 ? (
              <div className="p-8 text-center text-xs text-[rgba(242,239,235,0.55)]">
                <CheckCircle2 className="h-8 w-8 text-[#10b981] mx-auto mb-2.5" />
                <p className="font-bold text-[#f2efeb]">Keine offenen Entwürfe</p>
                <p className="mt-1">Alle Zählungen, Belege und Artikel sind abgeschlossen.</p>
              </div>
            ) : (
              <>
                {openInventories.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => onNavigate('inventur')}
                    className="w-full text-left p-4 hover:bg-[rgba(242,239,235,0.04)] cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f2efeb] block truncate">{inv.name}</span>
                      <span className="text-[rgba(242,239,235,0.5)] text-[11px] font-mono">
                        Inventurentwurf · Stichtag: {formatGermanDate(inv.effectiveDate)}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-blue-400 shrink-0">
                      Fortsetzen →
                    </span>
                  </button>
                ))}

                {pendingDocuments.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => onNavigate('scan')}
                    className="w-full text-left p-4 hover:bg-[rgba(242,239,235,0.04)] cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f2efeb] block truncate">
                        {doc.supplier} ({doc.documentNumber})
                      </span>
                      <span className="text-[rgba(242,239,235,0.5)] text-[11px] font-mono tabular-nums">
                        {doc.documentType} · {formatGermanCurrency(doc.totalGross)} · In Prüfung
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#10b981] shrink-0">
                      Prüfen →
                    </span>
                  </button>
                ))}

                {draftItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate('artikel')}
                    className="w-full text-left p-4 hover:bg-[rgba(242,239,235,0.04)] cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f2efeb] block truncate">{item.name}</span>
                      <span className="text-[rgba(242,239,235,0.5)] text-[11px] font-mono">
                        Artikelentwurf · Herkunft: {item.origin}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-amber-400 shrink-0">
                      Prüfen →
                    </span>
                  </button>
                ))}

                {pendingWaste.map((waste) => (
                  <button
                    key={waste.id}
                    type="button"
                    onClick={() => onNavigate('tyw')}
                    className="w-full text-left p-4 hover:bg-[rgba(242,239,235,0.04)] cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f2efeb] block truncate">{waste.itemName}</span>
                      <span className="text-amber-400 text-[11px]">
                        Fertigabfall ohne Rezeptur (Abgang ausstehend)
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[rgba(242,239,235,0.75)] shrink-0">
                      Öffnen →
                    </span>
                  </button>
                ))}

                {openHaccpDeviations.map((dev) => (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => onNavigate('haccp')}
                    className="w-full text-left p-4 hover:bg-[rgba(242,239,235,0.04)] cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f2efeb] block truncate">{dev.title}</span>
                      <span className="text-red-400 text-[11px] font-mono tabular-nums">
                        HACCP-Abweichung · Korrekturmaßnahme offen
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-red-400 shrink-0">
                      Beheben →
                    </span>
                  </button>
                ))}

                {remainingHaccpToday > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('haccp')}
                    className="w-full text-left p-4 hover:bg-[rgba(242,239,235,0.04)] cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f2efeb] block truncate">
                        Tägliche HACCP-Checkliste ({completedHaccpToday}/{activeHaccpCount})
                      </span>
                      <span className="text-[rgba(242,239,235,0.5)] text-[11px] font-mono tabular-nums">
                        Noch {remainingHaccpToday} Hygiene- &amp; Temperaturchecks heute offen
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#10b981] shrink-0">
                      Prüfen →
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Column: Recent Stock Bookings Audit Trail */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] tracking-[0.08em] uppercase text-[rgba(242,239,235,0.55)] flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-[#10b981]" />
              Jüngste Buchungen im Bestandskonto
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('bestand')}
              className="font-mono text-[11px] font-bold text-[#10b981] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Vollständiges Journal</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
            <div className="divide-y divide-[rgba(242,239,235,0.07)]">
              {recentBookings.map((b) => {
                const isAddition = b.amount > 0;
                const isInventur = b.bookingType === 'inventur';
                const isWaste = b.bookingType.startsWith('tyw');

                return (
                  <div
                    key={b.id}
                    className="p-3.5 px-4 flex items-center justify-between gap-4 text-xs hover:bg-[rgba(242,239,235,0.03)] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] ${
                          isInventur
                            ? 'bg-blue-500/15 text-blue-400'
                            : isWaste
                              ? 'bg-[#dc2626]/15 text-red-400'
                              : 'bg-[#10b981]/15 text-[#10b981]'
                        }`}
                      >
                        {isInventur ? (
                          <ClipboardList className="h-4 w-4" />
                        ) : isWaste ? (
                          <TrendingDown className="h-4 w-4" />
                        ) : (
                          <TrendingUp className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#f2efeb] truncate">{b.itemName}</span>
                          <span className="text-[10px] text-[rgba(242,239,235,0.45)] font-mono">
                            · {b.bookingType}
                          </span>
                        </div>
                        <p className="text-[11px] text-[rgba(242,239,235,0.5)] mt-0.5 truncate">
                          {b.source} · <span className="text-[rgba(242,239,235,0.75)]">{b.user}</span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono font-bold text-sm block tabular-nums ${
                          isInventur
                            ? 'text-[#f2efeb]'
                            : isAddition
                              ? 'text-[#10b981]'
                              : 'text-red-400'
                        }`}
                      >
                        {isAddition && !isInventur ? '+' : ''}
                        {formatGermanNumber(b.amount, 2)} {b.unit}
                      </span>
                      <span className="text-[10px] text-[rgba(242,239,235,0.4)] font-mono tabular-nums">
                        {formatGermanDateTime(b.timestamp)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
