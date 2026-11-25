import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { WasteType, MasterItem } from '../types';
import {
  Trash2,
  Search,
  Check,
  Smartphone,
  AlertCircle,
  FileDown,
  Utensils,
  Leaf,
  Bot,
  Upload,
} from 'lucide-react';
import { formatGermanDateTime, formatGermanNumber, downloadCSV } from '../utils/formatters';

interface Props {
  isSimulatedLandscape: boolean;
  onToggleLandscape: () => void;
  onOpenImport?: (cat?: 'waste') => void;
  onOpenChat?: (hint?: string) => void;
}

export const WasteView: React.FC<Props> = ({
  isSimulatedLandscape,
  onToggleLandscape,
  onOpenImport,
  onOpenChat,
}) => {
  const { items, wasteRecords, addWasteRecord, settings, currentUser } = useApp();

  const [isDeviceLandscape, setIsDeviceLandscape] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(orientation: landscape)').matches && window.innerWidth < 1024;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      const isLandscape = window.matchMedia('(orientation: landscape)').matches && window.innerWidth < 1024;
      setIsDeviceLandscape(isLandscape);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const isLandscapeMode = isDeviceLandscape || isSimulatedLandscape;

  const [captureState, setCaptureState] = useState<'idle' | 'modal' | 'success_flash'>('idle');
  const [flashMessage, setFlashMessage] = useState<{ title: string; subtitle: string; isPending: boolean }>({
    title: '',
    subtitle: '',
    isPending: false,
  });

  const [selectedWasteType, setSelectedWasteType] = useState<WasteType>('rohabfall');
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<MasterItem | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('kg');
  const [wasteReason, setWasteReason] = useState('Bruch / Verderb');
  const [formError, setFormError] = useState<string | null>(null);

  const [portraitWasteTypeFilter, setPortraitWasteTypeFilter] = useState<'all' | 'rohabfall' | 'fertigabfall'>('all');
  const [portraitSearch, setPortraitSearch] = useState('');

  const matchingItems =
    itemSearchQuery.trim().length >= 3
      ? items.filter((item) => {
          const query = itemSearchQuery.trim().toLowerCase();
          const matchesName = item.name.toLowerCase().includes(query);
          const matchesAlias = item.aliases.some((a) => a.toLowerCase().includes(query));
          const matchesType =
            selectedWasteType === 'rohabfall'
              ? item.itemType !== 'rezeptur'
              : item.itemType === 'rezeptur' || item.itemType === 'handelsware';
          return (matchesName || matchesAlias) && matchesType;
        })
      : [];

  const quickPickItems = items
    .filter((i) => {
      if (selectedWasteType === 'rohabfall') {
        return ['Gurke', 'Avocado', 'Lachs', 'Reis'].some((k) => i.name.includes(k));
      } else {
        return i.itemType === 'rezeptur' || i.name.includes('Bowl');
      }
    })
    .slice(0, 4);

  const handleSelectItem = (item: MasterItem) => {
    setSelectedItem(item);
    setItemSearchQuery(item.name);
    setSelectedUnit(item.baseUnit);
    setFormError(null);
  };

  const handleSaveWaste = () => {
    if (!selectedItem) return;
    const parsedAmount = parseFloat(amountInput.replace(',', '.'));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Bitte eine gültige Menge größer 0 eingeben.');
      return;
    }

    const res = addWasteRecord({
      wasteType: selectedWasteType,
      itemId: selectedItem.id,
      itemName: selectedItem.name,
      amount: parsedAmount,
      unit: selectedUnit,
      reason: wasteReason,
      shiftTime: 'Laufende Schicht',
    });

    if (res.success) {
      const isPending = res.record?.stockBookingStatus === 'ausstehend_rezeptur';
      setFlashMessage({
        title: `${parsedAmount} ${selectedUnit} ${selectedItem.name} erfasst`,
        subtitle: isPending
          ? 'Hinweis: Zutatenabgang ausstehend (keine freigegebene Rezeptur)'
          : 'Erfolgreich im Bestandskonto verbucht.',
        isPending,
      });

      setCaptureState('success_flash');
      setFormError(null);

      setTimeout(() => {
        setCaptureState('idle');
        setItemSearchQuery('');
        setSelectedItem(null);
        setAmountInput('');
      }, 1500);
    } else {
      setFormError(res.error || 'Fehler beim Erfassen');
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['TYW – Track Your Waste', 'Bruch- & Verderbprotokoll'],
      ['Betrieb', settings.businessName],
      ['Standzeitpunkt', new Date().toISOString()],
      ['Filter', portraitWasteTypeFilter],
      [],
      ['Zeitpunkt', 'Abfallart', 'Artikel / Gericht', 'Menge', 'Einheit', 'Grund', 'Erfasser', 'Buchungsstatus'],
    ];

    wasteRecords.forEach((w) => {
      rows.push([
        formatGermanDateTime(w.timestamp),
        w.wasteType === 'rohabfall' ? 'Rohabfall' : 'Fertigabfall',
        w.itemName,
        formatGermanNumber(w.amount, 2),
        w.unit,
        w.reason,
        w.operator,
        w.stockBookingStatus === 'verbucht' ? 'Im Bestand verbucht' : 'Ausstehend (Rezeptur fehlt)',
      ]);
    });

    downloadCSV(`TYW_Bruch_Verderb_${settings.businessName.replace(/\s+/g, '_')}.csv`, rows);
  };

  // ==========================================
  // VARIATION 2: LANDSCAPE / BLITZ MODE OVERLAY
  // ==========================================
  if (isLandscapeMode) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#000000] text-[#f2efeb] select-none">
        {/* Blitz Top Header */}
        <div className="h-12 bg-[#111113] border-b border-[#222226] flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#10b981] font-bold">
              Aktiv
            </span>
            <span className="font-bold text-xs text-[#f2efeb] truncate">
              TYW Querformat-Blitzmodus
            </span>
            <span className="opacity-30 hidden sm:inline">|</span>
            <span className="text-xs text-[rgba(242,239,235,0.6)] hidden sm:inline truncate">
              Bediener: {currentUser.name}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onOpenChat && (
              <button
                type="button"
                onClick={() => onOpenChat('TYW Blitz-Modus & Regeln')}
                className="font-mono text-[11px] font-bold text-[#10b981] border border-[#10b981] px-2.5 py-1 rounded-[4px] hover:bg-[#10b981]/10 transition-colors cursor-pointer"
              >
                CO-PILOT
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLandscape}
              className="font-mono text-[11px] text-[rgba(242,239,235,0.6)] hover:text-[#f2efeb] transition-colors cursor-pointer"
            >
              ANSICHT VERLASSEN
            </button>
          </div>
        </div>

        {/* State 1: IDLE - GIANT VARIATION 2 CAPTURE BUTTON */}
        {captureState === 'idle' && (
          <div
            className="flex-1 flex items-center justify-center p-6"
            style={{ background: 'radial-gradient(circle, #1a0a0a 0%, #000000 100%)' }}
          >
            <button
              type="button"
              onClick={() => setCaptureState('modal')}
              className="w-full max-w-[500px] h-[240px] sm:h-[260px] bg-[#dc2626] hover:bg-red-500 border-2 border-[rgba(220,38,38,0.35)] rounded-[12px] flex flex-col items-center justify-center cursor-pointer shadow-[0_0_80px_rgba(220,38,38,0.25)] active:scale-[0.98] transition-all px-6"
            >
              <Trash2 className="w-16 h-16 mb-5 text-white animate-pulse" strokeWidth={1.5} />
              <span className="font-display text-5xl sm:text-[4rem] font-extrabold uppercase tracking-[-0.05em] leading-none text-white">
                Erfassen
              </span>
              <span className="font-mono text-[11px] sm:text-xs mt-3 text-white/80 tracking-[0.05em]">
                Bruch &amp; Verderb in 3 Schritten dokumentieren
              </span>
            </button>
          </div>
        )}

        {/* State 2: MODAL - 3 INPUTS */}
        {captureState === 'modal' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
            <div className="w-full max-w-2xl rounded-[8px] bg-[#18181b] border border-[rgba(242,239,235,0.15)] p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3.5 border-b border-[rgba(242,239,235,0.1)]">
                <span className="font-display font-extrabold text-sm uppercase tracking-wider text-red-400">
                  Bruch &amp; Verderb erfassen
                </span>
                <button
                  type="button"
                  onClick={() => setCaptureState('idle')}
                  className="rounded-[4px] px-2 py-1 text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.1)] hover:text-[#f2efeb] cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="mt-5 space-y-5 text-xs">
                {/* 1. Abfallart */}
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[rgba(242,239,235,0.65)] mb-2">
                    1. Abfallart wählen
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWasteType('rohabfall');
                        setSelectedItem(null);
                        setItemSearchQuery('');
                      }}
                      className={`flex items-center justify-center gap-2 rounded-[4px] p-3 border font-bold text-sm transition-all cursor-pointer ${
                        selectedWasteType === 'rohabfall'
                          ? 'border-[#dc2626] bg-[#dc2626]/20 text-red-300'
                          : 'border-[rgba(242,239,235,0.12)] bg-[#111113] text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.06)]'
                      }`}
                    >
                      <Leaf className="h-4 w-4" />
                      <span>Rohabfall (Zutaten)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWasteType('fertigabfall');
                        setSelectedItem(null);
                        setItemSearchQuery('');
                      }}
                      className={`flex items-center justify-center gap-2 rounded-[4px] p-3 border font-bold text-sm transition-all cursor-pointer ${
                        selectedWasteType === 'fertigabfall'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                          : 'border-[rgba(242,239,235,0.12)] bg-[#111113] text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.06)]'
                      }`}
                    >
                      <Utensils className="h-4 w-4" />
                      <span>Fertigabfall (Gerichte)</span>
                    </button>
                  </div>
                  <span className="text-[11px] text-[rgba(242,239,235,0.5)] mt-1.5 block">
                    {selectedWasteType === 'rohabfall'
                      ? 'Zutaten & Rohwaren (z. B. Gurken, Reis, Lachs). Reduziert sofort den Lagerbestand.'
                      : 'Zubereitete Gerichte (z. B. Bowls). Verrechnet Zutaten bei freigegebener Rezeptur.'}
                  </span>
                </div>

                {/* 2. Artikel oder Gericht */}
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[rgba(242,239,235,0.65)] mb-2">
                    2. Artikel oder Gericht suchen (ab 3 Zeichen)
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-[rgba(242,239,235,0.4)]" />
                    <input
                      type="text"
                      placeholder={
                        selectedWasteType === 'rohabfall'
                          ? 'z. B. Gurke, Avocado, Reis...'
                          : 'z. B. Lachs Avocado Bowl...'
                      }
                      value={itemSearchQuery}
                      onChange={(e) => {
                        setItemSearchQuery(e.target.value);
                        setSelectedItem(null);
                      }}
                      className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] py-2.5 pl-9 pr-3 text-sm text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#dc2626] focus:outline-none"
                    />
                  </div>

                  {matchingItems.length > 0 && !selectedItem && (
                    <div className="mt-1.5 max-h-36 overflow-y-auto rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] divide-y divide-[rgba(242,239,235,0.08)]">
                      {matchingItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectItem(item)}
                          className="w-full p-2.5 hover:bg-[rgba(242,239,235,0.08)] cursor-pointer flex items-center justify-between text-xs text-left"
                        >
                          <span className="font-bold text-[#f2efeb]">{item.name}</span>
                          <span className="text-[rgba(242,239,235,0.5)] font-mono">
                            {item.storageLocation} · {item.baseUnit}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {itemSearchQuery.length < 3 && !selectedItem && quickPickItems.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2 items-center">
                      <span className="font-mono text-[10px] uppercase text-[rgba(242,239,235,0.45)] mr-1">
                        Häufig:
                      </span>
                      {quickPickItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectItem(item)}
                          className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-3 py-1.5 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedItem && (
                    <div className="mt-2.5 flex items-center justify-between rounded-[4px] bg-[#dc2626]/15 border border-[#dc2626]/40 px-3 py-2 text-xs text-red-200">
                      <span className="font-bold">Ausgewählt: {selectedItem.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItem(null);
                          setItemSearchQuery('');
                        }}
                        className="text-[11px] underline text-red-300 cursor-pointer"
                      >
                        Ändern
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. Menge und Einheit */}
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[rgba(242,239,235,0.65)] mb-2">
                    3. Menge, Einheit &amp; Grund
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      placeholder="z. B. 0.5"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        setFormError(null);
                      }}
                      className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-center text-base font-bold font-mono tabular-nums text-[#f2efeb] focus:border-[#dc2626] focus:outline-none"
                    />

                    <select
                      value={selectedUnit}
                      onChange={(e) => setSelectedUnit(e.target.value)}
                      className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-sm text-[#f2efeb] focus:border-[#dc2626] focus:outline-none"
                    >
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                      <option value="Stück">Stück</option>
                      <option value="Portion">Portion</option>
                      <option value="Liter">Liter</option>
                    </select>

                    <select
                      value={wasteReason}
                      onChange={(e) => setWasteReason(e.target.value)}
                      className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-xs text-[#f2efeb] focus:border-[#dc2626] focus:outline-none"
                    >
                      <option value="Bruch / Verderb">Bruch / Verderb</option>
                      <option value="Überreif / Schimmel">Überreif / Schimmel</option>
                      <option value="Zubereitungsfehler">Zubereitungsfehler</option>
                      <option value="MHD abgelaufen">MHD abgelaufen</option>
                      <option value="Tagesreste unverkaufbar">Tagesreste</option>
                    </select>
                  </div>
                </div>

                {formError && (
                  <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {formError}
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-[rgba(242,239,235,0.1)] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCaptureState('idle')}
                  className="rounded-[4px] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.65)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  disabled={!selectedItem || !amountInput}
                  onClick={handleSaveWaste}
                  className="rounded-[4px] bg-[#dc2626] px-6 py-2.5 text-xs font-extrabold text-white hover:bg-red-500 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Speichern &amp; Buchen
                </button>
              </div>
            </div>
          </div>
        )}

        {/* State 3: SUCCESS FLASH */}
        {captureState === 'success_flash' && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#062e22] text-[#f2efeb]">
            <div className="flex h-20 w-20 items-center justify-center rounded-[12px] bg-[#10b981] text-[#111113] mb-5 shadow-2xl">
              <Check className="h-12 w-12 stroke-[3]" />
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-center">
              {flashMessage.title}
            </h2>
            <p className="mt-2 font-mono text-xs text-emerald-200 text-center">
              {flashMessage.subtitle}
            </p>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // PORTRAIT MODE (History, Logic, Export)
  // ==========================================
  const filteredRecords = wasteRecords.filter((r) => {
    const matchType = portraitWasteTypeFilter === 'all' || r.wasteType === portraitWasteTypeFilter;
    const matchSearch =
      r.itemName.toLowerCase().includes(portraitSearch.toLowerCase()) ||
      r.reason.toLowerCase().includes(portraitSearch.toLowerCase());
    return matchType && matchSearch;
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-red-400 mb-1.5">
            App 2 · Verlust- &amp; Bruchdokumentation
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            TYW – Track Your Waste
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Bruch und Verderb sekundenschnell dokumentieren. Im Querformat schaltet das Gerät automatisch in den Blitz-Modus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat('TYW Bruch & Verderb')}
              className="rounded-[4px] border border-[#10b981]/40 bg-[#10b981]/10 px-3 py-2 text-xs font-bold text-[#10b981] hover:bg-[#10b981]/20 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>TYW-Assistent</span>
            </button>
          )}

          {onOpenImport && (
            <button
              type="button"
              onClick={() => onOpenImport('waste')}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 py-2 text-xs font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#10b981]" />
              <span>Bruchliste importieren</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLandscape}
            className="flex items-center gap-2 rounded-[4px] bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white hover:bg-red-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Smartphone className="h-4 w-4 rotate-90" />
            <span>Querformat-Erfassung öffnen</span>
          </button>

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

      {/* Info Banner on Fachlogik */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#10b981]">
            <Leaf className="h-4 w-4" />
            <span>Rohabfall-Logik</span>
          </div>
          <p className="mt-2 text-xs text-[rgba(242,239,235,0.65)] leading-relaxed">
            Betrifft Rohwaren &amp; Zutaten (z. B. Gurken, Reis, Lachs, Avocados). Bestätigte Erfassungen erzeugen sofort eine Abgangsbuchung im Bestandskonto.
          </p>
        </div>

        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
            <Utensils className="h-4 w-4" />
            <span>Fertigabfall-Logik (Rezepturen)</span>
          </div>
          <p className="mt-2 text-xs text-[rgba(242,239,235,0.65)] leading-relaxed">
            Betrifft zubereitete Gerichte (z. B. Bowls). Liegt eine freigegebene Rezeptur vor, werden Zutatenbestände anteilig abgebucht. Ohne Rezeptur bleibt der Vorgang ausstehend.
          </p>
        </div>
      </div>

      {/* Filter and Waste History List */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
        <div className="p-4 border-b border-[rgba(242,239,235,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-[#f2efeb]">Protokoll der Brucherfassungen</h2>
            <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">
              · {filteredRecords.length} Einträge
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[rgba(242,239,235,0.4)]" />
              <input
                type="text"
                placeholder="Filtern..."
                value={portraitSearch}
                onChange={(e) => setPortraitSearch(e.target.value)}
                className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] pl-8 pr-3 py-1.5 text-xs text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#10b981] focus:outline-none"
              />
            </div>

            <select
              value={portraitWasteTypeFilter}
              onChange={(e) => setPortraitWasteTypeFilter(e.target.value as any)}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-1.5 text-xs text-[#f2efeb]"
            >
              <option value="all">Alle Abfallarten</option>
              <option value="rohabfall">Nur Rohabfall</option>
              <option value="fertigabfall">Nur Fertigabfall</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111113]/60 border-b border-[rgba(242,239,235,0.1)] font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.55)]">
              <tr>
                <th className="py-3 px-4 font-semibold">Zeitpunkt</th>
                <th className="py-3 px-4 font-semibold">Typ</th>
                <th className="py-3 px-4 font-semibold">Artikel / Gericht</th>
                <th className="py-3 px-4 font-semibold text-right">Menge</th>
                <th className="py-3 px-4 font-semibold">Grund</th>
                <th className="py-3 px-4 font-semibold">Erfasser</th>
                <th className="py-3 px-4 font-semibold text-right">Bestandsstatus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[rgba(242,239,235,0.45)]">
                    Keine Brucheinträge vorhanden.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const isRaw = rec.wasteType === 'rohabfall';
                  const isBooked = rec.stockBookingStatus === 'verbucht';

                  return (
                    <tr key={rec.id} className="hover:bg-[rgba(242,239,235,0.03)] transition-colors">
                      <td className="py-3 px-4 font-mono text-[rgba(242,239,235,0.55)] tabular-nums whitespace-nowrap">
                        {formatGermanDateTime(rec.timestamp)}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded-[4px] px-2 py-0.5 text-[10px] font-mono font-bold ${
                            isRaw ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {isRaw ? 'Rohabfall' : 'Fertigabfall'}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-bold text-[#f2efeb]">{rec.itemName}</td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-red-400 tabular-nums whitespace-nowrap">
                        -{formatGermanNumber(rec.amount, 2)} {rec.unit}
                      </td>

                      <td className="py-3 px-4 text-[rgba(242,239,235,0.7)]">{rec.reason}</td>

                      <td className="py-3 px-4 text-[rgba(242,239,235,0.8)] font-medium">{rec.operator}</td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isBooked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#10b981] font-semibold">
                            <Check className="h-3 w-3" />
                            Bestand gebucht
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-semibold">
                            <AlertCircle className="h-3 w-3" />
                            Zutatenabgang ausstehend
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
