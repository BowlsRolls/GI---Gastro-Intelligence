import React from 'react';
import { useApp } from '../context/AppContext';
import { Sparkles, ShieldCheck, X, Clock } from 'lucide-react';
import { formatGermanDateTime } from '../utils/formatters';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const QuotaModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { freeQuotas, togglePremium } = useApp();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.16)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[rgba(242,239,235,0.1)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#10b981]/15 text-[#10b981]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold text-[#f2efeb]">
                  Transparente Free- &amp; Premium-Kontingente
                </h2>
                <span className="font-mono text-[11px] font-bold text-[#10b981]">
                  · {freeQuotas.isPremiumActive ? 'Premium Aktiv' : 'Start-Kontingent'}
                </span>
              </div>
              <p className="text-xs text-[rgba(242,239,235,0.55)]">
                Einmalige Kontingente pro Betrieb. Nur bestätigte Aktionen reduzieren das Guthaben.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-2 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Quota Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] bg-[#111113] p-4">
            <span className="text-xs font-semibold text-[rgba(242,239,235,0.65)]">Bestandsabgleiche</span>
            <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
              <span className="text-2xl font-extrabold text-[#10b981]">
                {freeQuotas.isPremiumActive ? '∞' : freeQuotas.stockSyncsRemaining}
              </span>
              <span className="text-xs text-[rgba(242,239,235,0.45)]">
                {freeQuotas.isPremiumActive ? 'Unbegrenzt' : 'von 3 Free'}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-[rgba(242,239,235,0.5)]">
              Vollständige Verrechnung von Inventuren &amp; Brucherfassungen mit dem Bestandskonto.
            </p>
          </div>

          <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] bg-[#111113] p-4">
            <span className="text-xs font-semibold text-[rgba(242,239,235,0.65)]">Belegabgleiche</span>
            <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
              <span className="text-2xl font-extrabold text-[#10b981]">
                {freeQuotas.isPremiumActive ? '∞' : freeQuotas.invoiceReconcilesRemaining}
              </span>
              <span className="text-xs text-[rgba(242,239,235,0.45)]">
                {freeQuotas.isPremiumActive ? 'Unbegrenzt' : 'von 3 Free'}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-[rgba(242,239,235,0.5)]">
              Automatische Aktualisierung des Artikelstamms aus geprüften Lieferscheinen/Rechnungen.
            </p>
          </div>

          <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] bg-[#111113] p-4">
            <span className="text-xs font-semibold text-[rgba(242,239,235,0.65)]">Preiswarnungen</span>
            <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
              <span className="text-2xl font-extrabold text-[#10b981]">
                {freeQuotas.isPremiumActive ? '∞' : freeQuotas.priceAlertsRemaining}
              </span>
              <span className="text-xs text-[rgba(242,239,235,0.45)]">
                {freeQuotas.isPremiumActive ? 'Unbegrenzt' : 'von 3 Free'}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-[rgba(242,239,235,0.5)]">
              Warnung und Analyse bei Einkaufspreisabweichungen über dem Schwellenwert.
            </p>
          </div>
        </div>

        {/* Forever free */}
        <div className="mt-5 rounded-[6px] border border-[#10b981]/30 bg-[#10b981]/10 p-4">
          <div className="flex items-center gap-2 text-[#10b981] font-bold text-sm">
            <ShieldCheck className="h-4 w-4" />
            <span>Dauerhaft und uneingeschränkt kostenlos:</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-[rgba(242,239,235,0.8)] list-disc list-inside">
            <li>Manuelles Erfassen von Inventur-Zählungen</li>
            <li>Blitz-Erfassung von Bruch und Verderb in TYW</li>
            <li>Manuelles Anlegen und Verwalten von Artikeln und Rezepturen</li>
            <li>Keine Verbrauchsreduktion bei Abbrüchen, verworfenen Vorschlägen oder OCR-Fehlern</li>
          </ul>
        </div>

        {/* History */}
        <div className="mt-6">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[rgba(242,239,235,0.55)] flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>Nutzungsprotokoll der Kontingente</span>
          </h3>
          {freeQuotas.history.length === 0 ? (
            <p className="mt-2 text-xs text-[rgba(242,239,235,0.45)] italic bg-[#111113] rounded-[4px] p-3 border border-[rgba(242,239,235,0.1)]">
              Noch keine kontingentpflichtigen Aktionen bestätigt. Alle 3 Kontingente stehen voll zur Verfügung.
            </p>
          ) : (
            <div className="mt-2 max-h-40 overflow-y-auto divide-y divide-[rgba(242,239,235,0.08)] rounded-[4px] border border-[rgba(242,239,235,0.1)] bg-[#111113]">
              {freeQuotas.history.map((entry) => (
                <div key={entry.id} className="p-2.5 text-xs flex items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold text-[#f2efeb]">{entry.feature}</span>
                    <p className="text-[rgba(242,239,235,0.5)] text-[11px]">{entry.description}</p>
                  </div>
                  <span className="text-[11px] text-[rgba(242,239,235,0.45)] shrink-0 font-mono tabular-nums">
                    {formatGermanDateTime(entry.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Toggle Premium */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-[6px] border border-[rgba(242,239,235,0.14)] bg-[#111113] p-4">
          <div>
            <span className="text-sm font-bold text-[#f2efeb]">Prototyp-Simulator: Premium-Status</span>
            <p className="text-xs text-[rgba(242,239,235,0.55)]">
              Schalten Sie für Testzwecke jederzeit zwischen Free-Kontingenten und unbegrenztem Premium um.
            </p>
          </div>
          <button
            type="button"
            onClick={() => togglePremium()}
            className={`shrink-0 rounded-[4px] px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              freeQuotas.isPremiumActive
                ? 'bg-[rgba(242,239,235,0.12)] text-[#f2efeb] hover:bg-[rgba(242,239,235,0.2)]'
                : 'bg-[#10b981] text-[#111113] hover:bg-emerald-400'
            }`}
          >
            {freeQuotas.isPremiumActive ? 'Auf Free zurücksetzen' : 'Premium freischalten (Demo)'}
          </button>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] bg-[#f2efeb] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
