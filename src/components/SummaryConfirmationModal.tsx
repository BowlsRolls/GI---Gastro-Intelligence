import React from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, CheckCircle2, User, Clock, ArrowRight, Sparkles, X } from 'lucide-react';
import { formatGermanDateTime } from '../utils/formatters';

export interface SummaryItemChange {
  name: string;
  before: string | number;
  after: string | number;
  unit?: string;
  diff?: string;
}

interface Props {
  isOpen: boolean;
  title: string;
  actionType: 'inventur' | 'beleg' | 'bruch' | 'korrektur' | 'artikel';
  source: string;
  quotaType?: 'stockSync' | 'invoiceReconcile' | 'priceAlert';
  itemsSummary: SummaryItemChange[];
  notes?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const SummaryConfirmationModal: React.FC<Props> = ({
  isOpen,
  title,
  source,
  quotaType,
  itemsSummary,
  notes,
  onConfirm,
  onCancel,
}) => {
  const { currentUser, freeQuotas } = useApp();

  if (!isOpen) return null;

  let quotaRemainingText = '';
  if (quotaType) {
    if (freeQuotas.isPremiumActive) {
      quotaRemainingText = 'Premium aktiv: Unbegrenzte Nutzung ohne Kontingentabzug.';
    } else {
      const remaining =
        quotaType === 'stockSync'
          ? freeQuotas.stockSyncsRemaining
          : quotaType === 'invoiceReconcile'
            ? freeQuotas.invoiceReconcilesRemaining
            : freeQuotas.priceAlertsRemaining;

      quotaRemainingText = `Free-Kontingent: Noch ${remaining} von 3 freien Abgleichen verfügbar. Nach Bestätigung verbleiben ${Math.max(0, remaining - 1)}.`;
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.16)] max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[rgba(242,239,235,0.1)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-amber-500/15 text-amber-400">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#f2efeb]">{title}</h2>
              <p className="text-xs text-[rgba(242,239,235,0.55)]">
                Verbindliche Zusammenfassung vor dauerhafter Buchung
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-[4px] p-2 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Audit Meta Information */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-[4px] bg-[#111113] p-3.5 text-xs border border-[rgba(242,239,235,0.1)]">
          <div>
            <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">
              Herkunft / Quelle
            </span>
            <span className="font-semibold text-[#f2efeb] mt-0.5 block">{source}</span>
          </div>
          <div>
            <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">
              Verantwortlich
            </span>
            <span className="font-semibold text-[#f2efeb] flex items-center gap-1 mt-0.5">
              <User className="h-3 w-3 text-[#10b981]" />
              {currentUser.name}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">
              Zeitstempel
            </span>
            <span className="font-mono text-[rgba(242,239,235,0.8)] flex items-center gap-1 mt-0.5 tabular-nums">
              <Clock className="h-3 w-3 text-[#10b981]" />
              {formatGermanDateTime(new Date().toISOString())}
            </span>
          </div>
        </div>

        {/* Changes Table */}
        <div className="mt-4 flex-1 overflow-y-auto">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[rgba(242,239,235,0.55)] mb-2">
            Zu übernehmende Werte ({itemsSummary.length} Positionen):
          </div>
          <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#111113] border-b border-[rgba(242,239,235,0.1)] font-mono text-[10px] uppercase text-[rgba(242,239,235,0.55)]">
                <tr>
                  <th className="py-2 px-3 font-semibold">Artikel / Position</th>
                  <th className="py-2 px-3 font-semibold">Vorher</th>
                  <th className="py-2 px-3 font-semibold text-center">Änderung</th>
                  <th className="py-2 px-3 font-semibold text-right">Neu / Verbindlich</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
                {itemsSummary.map((item, idx) => (
                  <tr key={idx} className="hover:bg-[rgba(242,239,235,0.03)]">
                    <td className="py-2 px-3 font-medium text-[#f2efeb]">{item.name}</td>
                    <td className="py-2 px-3 text-[rgba(242,239,235,0.55)] font-mono tabular-nums">
                      {item.before} {item.unit || ''}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[rgba(242,239,235,0.8)] bg-[#111113] px-1.5 py-0.5 rounded-[4px] tabular-nums">
                        <ArrowRight className="h-3 w-3 text-[#10b981]" />
                        {item.diff || ''}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-bold font-mono text-[#10b981] tabular-nums">
                      {item.after} {item.unit || ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {notes && (
          <div className="mt-3 text-xs bg-amber-500/10 text-amber-200 p-3 rounded-[4px] border border-amber-500/25">
            <strong className="text-amber-300">Hinweis / Begründung:</strong> {notes}
          </div>
        )}

        {quotaType && (
          <div className="mt-3 flex items-start gap-2 rounded-[4px] bg-[#111113] p-3 text-xs text-[rgba(242,239,235,0.75)] border border-[rgba(242,239,235,0.1)]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#10b981] mt-0.5" />
            <div>
              <span className="font-semibold text-[#f2efeb]">Kontingent-Prüfung:</span> {quotaRemainingText}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 pt-3 border-t border-[rgba(242,239,235,0.1)] flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-[4px] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.65)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
          >
            Abbrechen / Weiter prüfen
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex items-center gap-2 rounded-[4px] bg-[#10b981] px-5 py-2.5 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Verbindlich bestätigen &amp; buchen</span>
          </button>
        </div>
      </div>
    </div>
  );
};
