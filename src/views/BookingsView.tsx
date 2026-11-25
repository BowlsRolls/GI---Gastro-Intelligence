import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { BookingType, MasterItem } from '../types';
import {
  Search,
  FileDown,
  AlertTriangle,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatGermanDateTime, formatGermanNumber, downloadCSV } from '../utils/formatters';

export const BookingsView: React.FC = () => {
  const { bookings, items, addStockBooking, settings, canPerform } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [bookingTypeFilter, setBookingTypeFilter] = useState<'all' | BookingType>('all');
  const [selectedItemId, setSelectedItemId] = useState<string>('all');

  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [targetItem, setTargetItem] = useState<MasterItem | null>(null);
  const [newStockInput, setNewStockInput] = useState('');
  const [correctionReason, setCorrectionReason] = useState('Manuelle Korrektur nach Sichtprüfung');
  const [correctionError, setCorrectionError] = useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    if (bookingTypeFilter !== 'all' && b.bookingType !== bookingTypeFilter) return false;
    if (selectedItemId !== 'all' && b.itemId !== selectedItemId) return false;
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      const matchName = b.itemName.toLowerCase().includes(q);
      const matchSource = b.source.toLowerCase().includes(q);
      const matchOp = b.user.toLowerCase().includes(q);
      if (!matchName && !matchSource && !matchOp) return false;
    }
    return true;
  });

  const handleSaveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetItem) return;
    const parsedStock = parseFloat(newStockInput.replace(',', '.'));
    if (isNaN(parsedStock) || parsedStock < 0) {
      setCorrectionError('Bitte einen gültigen Bestand eingeben.');
      return;
    }

    const delta = parsedStock - targetItem.currentStock;

    const res = addStockBooking({
      itemId: targetItem.id,
      itemName: targetItem.name,
      amount: delta,
      unit: targetItem.baseUnit,
      bookingType: 'korrektur',
      source: 'Manuelle Stichtagskorrektur',
      reason: correctionReason,
    });

    if (!res.success) {
      setCorrectionError(res.error || 'Fehler beim Buchen');
      return;
    }

    setCorrectionError(null);
    setShowCorrectionModal(false);
    setTargetItem(null);
    setNewStockInput('');
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Bestandskonto – Buchungsprotokoll', settings.businessName],
      ['Stichtagsstand', new Date().toISOString()],
      [],
      ['Buchungs-ID', 'Zeitstempel', 'Artikel', 'Buchungsart', 'Menge Vorher', 'Veränderung', 'Menge Nachher', 'Einheit', 'Quelle / Beleg', 'Erfasser', 'Begründung'],
    ];

    filteredBookings.forEach((b) => {
      rows.push([
        b.id,
        formatGermanDateTime(b.timestamp),
        b.itemName,
        b.bookingType,
        b.beforeStock !== undefined ? formatGermanNumber(b.beforeStock, 2) : '–',
        `${b.amount > 0 ? '+' : ''}${formatGermanNumber(b.amount, 2)}`,
        b.afterStock !== undefined ? formatGermanNumber(b.afterStock, 2) : '–',
        b.unit,
        b.source,
        b.user,
        b.reason || '',
      ]);
    });

    downloadCSV(`Bestandskonto_${settings.businessName.replace(/\s+/g, '_')}.csv`, rows);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-blue-400 mb-1.5">
            Audit-Journal · {bookings.length} Buchungssätze
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            Bestandskonto
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Lückenlose Dokumentation aller Zu- und Abgänge aus Inventuren, TYW-Verderb und Beleg-Scans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPerform('write_stock') && (
            <button
              type="button"
              onClick={() => {
                setTargetItem(items[0] || null);
                setNewStockInput(items[0]?.currentStock.toString() || '0');
                setCorrectionError(null);
                setShowCorrectionModal(true);
              }}
              className="flex items-center gap-1.5 rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Manuelle Korrekturbuchung</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 py-2 text-xs font-semibold text-[rgba(242,239,235,0.85)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>CSV Export</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-4 flex flex-col sm:flex-row items-center gap-3 text-xs">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[rgba(242,239,235,0.4)]" />
          <input
            type="text"
            placeholder="Suche nach Artikel, Belegnummer oder Erfasser..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] pl-9 pr-3 py-2 text-xs font-medium text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#10b981] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={bookingTypeFilter}
            onChange={(e) => setBookingTypeFilter(e.target.value as any)}
            className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-2 text-xs text-[#f2efeb]"
          >
            <option value="all">Alle Buchungsarten</option>
            <option value="lieferschein_rechnung">Zugang (Beleg-Scan)</option>
            <option value="tyw_rohabfall">Abgang (TYW Rohabfall)</option>
            <option value="tyw_fertigabfall">Abgang (TYW Fertigabfall)</option>
            <option value="inventur">Inventurabgleich</option>
            <option value="korrektur">Manuelle Korrektur</option>
          </select>

          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-2 text-xs text-[#f2efeb] max-w-xs truncate"
          >
            <option value="all">Alle Artikel ({items.length})</option>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111113]/60 border-b border-[rgba(242,239,235,0.1)] font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.55)]">
              <tr>
                <th className="py-3 px-4 font-semibold">Zeitpunkt</th>
                <th className="py-3 px-4 font-semibold">Buchungsart</th>
                <th className="py-3 px-4 font-semibold">Artikel</th>
                <th className="py-3 px-4 font-semibold text-right">Vorher</th>
                <th className="py-3 px-4 font-semibold text-center">Veränderung</th>
                <th className="py-3 px-4 font-semibold text-right">Nachher</th>
                <th className="py-3 px-4 font-semibold">Quelle / Beleg</th>
                <th className="py-3 px-4 font-semibold">Erfasser</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-[rgba(242,239,235,0.45)]">
                    Keine Buchungssätze für die aktuelle Auswahl vorhanden.
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => {
                  const isPositive = b.amount > 0;
                  const isZero = b.amount === 0;

                  return (
                    <tr key={b.id} className="hover:bg-[rgba(242,239,235,0.03)] transition-colors">
                      <td className="py-3 px-4 font-mono text-[rgba(242,239,235,0.55)] tabular-nums whitespace-nowrap">
                        {formatGermanDateTime(b.timestamp)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-bold ${
                            b.bookingType === 'lieferschein_rechnung'
                              ? 'bg-[#10b981]/15 text-[#10b981]'
                              : b.bookingType === 'tyw_rohabfall' || b.bookingType === 'tyw_fertigabfall'
                                ? 'bg-[#dc2626]/15 text-red-400'
                                : b.bookingType === 'inventur'
                                  ? 'bg-blue-500/15 text-blue-400'
                                  : 'bg-[rgba(242,239,235,0.08)] text-[rgba(242,239,235,0.8)]'
                          }`}
                        >
                          {b.bookingType === 'lieferschein_rechnung' && <TrendingUp className="h-3 w-3" />}
                          {(b.bookingType === 'tyw_rohabfall' || b.bookingType === 'tyw_fertigabfall') && (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {b.bookingType === 'lieferschein_rechnung'
                            ? 'Zugang Beleg'
                            : b.bookingType === 'tyw_rohabfall'
                              ? 'Bruch (TYW)'
                              : b.bookingType === 'tyw_fertigabfall'
                                ? 'Rezeptur-Abgang'
                                : b.bookingType === 'inventur'
                                  ? 'Inventurabgleich'
                                  : 'Manuelle Korrektur'}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-bold text-[#f2efeb]">{b.itemName}</td>

                      <td className="py-3 px-4 text-right font-mono text-[rgba(242,239,235,0.55)] tabular-nums">
                        {b.beforeStock !== undefined ? `${formatGermanNumber(b.beforeStock, 2)} ${b.unit}` : '–'}
                      </td>

                      <td className="py-3 px-4 text-center font-mono font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-[4px] text-xs ${
                            isPositive
                              ? 'text-[#10b981] bg-[#10b981]/10'
                              : isZero
                                ? 'text-[rgba(242,239,235,0.45)]'
                                : 'text-red-400 bg-[#dc2626]/15'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {formatGermanNumber(b.amount, 2)} {b.unit}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-[#f2efeb] tabular-nums">
                        {b.afterStock !== undefined ? `${formatGermanNumber(b.afterStock, 2)} ${b.unit}` : '–'}
                      </td>

                      <td className="py-3 px-4 text-[rgba(242,239,235,0.75)] font-medium">
                        {b.source}
                        {b.reason && (
                          <span className="block text-[10px] text-[rgba(242,239,235,0.45)]">{b.reason}</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-[rgba(242,239,235,0.8)] whitespace-nowrap">{b.user}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Correction Modal */}
      {showCorrectionModal && targetItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveCorrection}
            className="w-full max-w-md rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] space-y-4 text-xs"
          >
            <div>
              <div className="flex items-center gap-1.5 text-amber-400 font-mono font-bold text-[11px] uppercase tracking-wider mb-1">
                <AlertTriangle className="h-4 w-4" />
                <span>Manuelle Stichtagskorrektur</span>
              </div>
              <h2 className="font-display text-base font-extrabold text-[#f2efeb]">Bestandskorrektur buchen</h2>
              <p className="text-[11px] text-[rgba(242,239,235,0.55)] mt-0.5">
                Korrekturbuchungen werden manipulationssicher mit Name und Begründung protokolliert.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Artikel auswählen</label>
              <select
                value={targetItem.id}
                onChange={(e) => {
                  const it = items.find((i) => i.id === e.target.value) || null;
                  setTargetItem(it);
                  if (it) setNewStockInput(it.currentStock.toString());
                }}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 font-semibold text-[#f2efeb]"
              >
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} (Aktuell: {formatGermanNumber(it.currentStock, 2)} {it.baseUnit})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
              <div>
                <span className="text-[rgba(242,239,235,0.5)] text-[11px] block">Bisheriger Bestand:</span>
                <span className="font-mono font-bold text-[#f2efeb] text-sm tabular-nums mt-0.5 block">
                  {formatGermanNumber(targetItem.currentStock, 2)} {targetItem.baseUnit}
                </span>
              </div>

              <div>
                <label className="text-[rgba(242,239,235,0.75)] text-[11px] font-bold block">Neuer Ist-Bestand:</label>
                <div className="flex items-center gap-1.5 mt-1">
                  <input
                    type="number"
                    step="any"
                    required
                    value={newStockInput}
                    onChange={(e) => setNewStockInput(e.target.value)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.2)] bg-[#18181b] p-1 font-mono font-bold text-sm text-[#f2efeb]"
                  />
                  <span className="text-[rgba(242,239,235,0.55)] font-mono">{targetItem.baseUnit}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Pflicht-Begründung für die Korrektur *
              </label>
              <input
                type="text"
                required
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="z. B. Nachzählung Kühlhaus / Wareneingang nicht erfasst..."
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
              />
            </div>

            {correctionError && (
              <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {correctionError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2 pt-3 border-t border-[rgba(242,239,235,0.1)]">
              <button
                type="button"
                onClick={() => setShowCorrectionModal(false)}
                className="rounded-[4px] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
              >
                Korrektur jetzt verbuchen
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
