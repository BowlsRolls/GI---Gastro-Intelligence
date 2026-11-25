import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ScannedDocument, ScannedLineItem } from '../types';
import {
  Upload,
  Camera,
  AlertTriangle,
  FileText,
  Sparkles,
  Eye,
  Receipt,
  FileCheck,
  Bot,
} from 'lucide-react';
import {
  formatGermanCurrency,
  formatGermanDate,
  formatGermanNumber,
} from '../utils/formatters';
import { SummaryConfirmationModal, SummaryItemChange } from '../components/SummaryConfirmationModal';

interface ScanViewProps {
  onOpenImport?: (cat?: 'items') => void;
  onOpenChat?: (hint?: string) => void;
}

export const ScanView: React.FC<ScanViewProps> = ({ onOpenImport, onOpenChat }) => {
  const {
    items,
    documents,
    addDocument,
    updateDocument,
    confirmDocumentTakeover,
    settings,
    canPerform,
  } = useApp();

  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [showTakeoverConfirm, setShowTakeoverConfirm] = useState(false);

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;

  const samplePresets = [
    {
      label: 'EDEKA Foodservice (Preiswarnung & Neuer Entwurf)',
      docNumber: 'ED-50119',
      supplier: 'EDEKA Foodservice',
      type: 'Lieferschein' as const,
      totalNet: 45.1,
      totalGross: 48.26,
      items: [
        { rawName: 'Salatgurken Kl. I', amount: 20, unit: 'Stück', unitPrice: 1.15, vatRate: 7 },
        { rawName: 'Bio Ingwer Fresh (Peru)', amount: 2.5, unit: 'kg', unitPrice: 4.8, vatRate: 7 },
      ],
    },
    {
      label: 'Transgourmet Frische (Zugang bekannter Artikel)',
      docNumber: 'TG-98210',
      supplier: 'Transgourmet Deutschland',
      type: 'Rechnung' as const,
      totalNet: 145.5,
      totalGross: 155.69,
      items: [
        { rawName: 'Sushi-Reis Shinode', amount: 20, unit: 'kg', unitPrice: 2.8, vatRate: 7 },
        { rawName: 'Lachsfilet Fresh Superior', amount: 5, unit: 'kg', unitPrice: 22.5, vatRate: 7 },
      ],
    },
    {
      label: 'Metro Deutschland (Verpackung & Gastro-Bedarf)',
      docNumber: 'MET-44910',
      supplier: 'Metro Deutschland',
      type: 'Rechnung' as const,
      totalNet: 105.0,
      totalGross: 124.95,
      items: [{ rawName: 'Bio Kraft Bowl-Schale 1000ml', amount: 300, unit: 'Stück', unitPrice: 0.35, vatRate: 19 }],
    },
  ];

  const handleLoadPreset = (preset: (typeof samplePresets)[0]) => {
    setScanError(null);
    const duplicate = documents.find(
      (d) => d.supplier.toLowerCase() === preset.supplier.toLowerCase() && d.documentNumber === preset.docNumber
    );

    const lineItems: ScannedLineItem[] = preset.items.map((it, idx) => {
      const matched = items.find(
        (m) =>
          m.name.toLowerCase().includes(it.rawName.toLowerCase()) ||
          it.rawName.toLowerCase().includes(m.name.toLowerCase()) ||
          m.aliases.some((a) => it.rawName.toLowerCase().includes(a.toLowerCase()))
      );

      const previousPrice = matched?.lastPurchasePrice;
      let priceDiffPercent: number | undefined = undefined;
      let priceWarning = false;

      if (previousPrice && previousPrice > 0) {
        priceDiffPercent = Math.round(((it.unitPrice - previousPrice) / previousPrice) * 1000) / 10;
        if (priceDiffPercent > settings.priceWarningThresholdPercent) {
          priceWarning = true;
        }
      }

      return {
        id: `li-${Date.now()}-${idx}`,
        rawName: it.rawName,
        matchedItemId: matched ? matched.id : undefined,
        matchedItemName: matched ? matched.name : undefined,
        isNewItemDraft: !matched,
        amount: it.amount,
        unit: it.unit,
        unitPrice: it.unitPrice,
        totalPrice: Math.round(it.amount * it.unitPrice * 100) / 100,
        vatRate: it.vatRate,
        previousPrice,
        priceDifferencePercent: priceDiffPercent,
        priceWarning,
      };
    });

    const newDoc: ScannedDocument = {
      id: `doc-${Date.now()}`,
      fileName: `${preset.supplier.replace(/\s+/g, '_')}_${preset.docNumber}.pdf`,
      uploadDate: new Date().toISOString(),
      status: 'in_pruefung',
      ocrMode: 'demo_extraction_fields',
      isLiveOcr: false,
      supplier: preset.supplier,
      recipient: settings.businessName,
      documentType: preset.type,
      documentNumber: preset.docNumber,
      documentDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      totalNet: preset.totalNet,
      totalGross: preset.totalGross,
      items: lineItems,
      duplicateWarning: duplicate
        ? `Mögliche Belegdublette erkannt: Ein Beleg mit Nummer "${preset.docNumber}" von "${preset.supplier}" existiert bereits im Archiv!`
        : undefined,
    };

    addDocument(newDoc);
    setActiveDocId(newDoc.id);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanError(null);
    setIsScanning(true);
    setScanMessage('Beleg wird analysiert & extrahiert...');

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;

      try {
        const response = await fetch('/api/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type || 'image/jpeg',
            fileName: file.name,
          }),
        });

        const data = await response.json();
        const extracted = data.extractedData || {};

        const lineItems: ScannedLineItem[] = (extracted.positionen || []).map((pos: any, idx: number) => {
          const rawName = pos.artikelName || 'Unbekannte Position';
          const matched = items.find(
            (m) =>
              m.name.toLowerCase().includes(rawName.toLowerCase()) ||
              rawName.toLowerCase().includes(m.name.toLowerCase()) ||
              m.aliases.some((a) => rawName.toLowerCase().includes(a.toLowerCase()))
          );

          const unitPrice = pos.einzelpreis || 0;
          const previousPrice = matched?.lastPurchasePrice;
          let priceDiffPercent: number | undefined = undefined;
          let priceWarning = false;

          if (previousPrice && previousPrice > 0 && unitPrice > 0) {
            priceDiffPercent = Math.round(((unitPrice - previousPrice) / previousPrice) * 1000) / 10;
            if (priceDiffPercent > settings.priceWarningThresholdPercent) {
              priceWarning = true;
            }
          }

          return {
            id: `li-${Date.now()}-${idx}`,
            rawName,
            matchedItemId: matched ? matched.id : undefined,
            matchedItemName: matched ? matched.name : undefined,
            isNewItemDraft: !matched,
            amount: pos.menge || 1,
            unit: pos.einheit || 'Stück',
            unitPrice,
            totalPrice: pos.gesamtpreis || unitPrice * (pos.menge || 1),
            vatRate: pos.mwstSatz || 7,
            previousPrice,
            priceDifferencePercent: priceDiffPercent,
            priceWarning,
          };
        });

        const duplicate = documents.find(
          (d) =>
            d.supplier.toLowerCase() === (extracted.lieferant || '').toLowerCase() &&
            d.documentNumber === extracted.belegNummer
        );

        const newDoc: ScannedDocument = {
          id: `doc-${Date.now()}`,
          fileName: file.name,
          uploadDate: new Date().toISOString(),
          status: 'in_pruefung',
          ocrMode: data.ocrMode || 'demo_extraction_fields',
          isLiveOcr: Boolean(data.isLiveOcr),
          supplier: extracted.lieferant || 'Lieferant unbekannt',
          recipient: extracted.empfaenger || settings.businessName,
          documentType: extracted.belegTyp === 'Lieferschein' ? 'Lieferschein' : 'Rechnung',
          documentNumber: extracted.belegNummer || `BELEG-${Math.floor(Math.random() * 10000)}`,
          documentDate: extracted.belegDatum || new Date().toISOString().split('T')[0],
          dueDate: extracted.faelligkeitsDatum || '',
          totalNet: extracted.gesamtNetto || 0,
          totalGross: extracted.gesamtBrutto || 0,
          items: lineItems,
          duplicateWarning: duplicate
            ? `Mögliche Belegdublette erkannt: Ein Beleg mit Nummer "${extracted.belegNummer}" von "${extracted.lieferant}" existiert bereits im Archiv!`
            : undefined,
        };

        addDocument(newDoc);
        setActiveDocId(newDoc.id);
      } catch (err: any) {
        console.error('Scan error:', err);
        setScanError('Fehler bei der Belegübertragung. Bitte Test-Beleg wählen oder erneut versuchen.');
      } finally {
        setIsScanning(false);
        setScanMessage(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateLineItem = (itemId: string, updates: Partial<ScannedLineItem>) => {
    if (!activeDoc) return;
    const updatedItems = activeDoc.items.map((it) => {
      if (it.id !== itemId) return it;
      const merged = { ...it, ...updates };

      if (merged.previousPrice && merged.previousPrice > 0) {
        merged.priceDifferencePercent =
          Math.round(((merged.unitPrice - merged.previousPrice) / merged.previousPrice) * 1000) / 10;
        merged.priceWarning = merged.priceDifferencePercent > settings.priceWarningThresholdPercent;
      }
      return merged;
    });

    updateDocument(activeDoc.id, { items: updatedItems });
  };

  const summaryChanges: SummaryItemChange[] = activeDoc
    ? activeDoc.items.map((li) => {
        const existing = items.find((i) => i.id === li.matchedItemId);
        const beforeStock = existing ? existing.currentStock : 0;
        const afterStock = beforeStock + li.amount;

        return {
          name: `${li.rawName} (${li.isNewItemDraft ? 'Neuer Entwurf' : 'Zugang'})`,
          before: `${formatGermanNumber(beforeStock, 2)}`,
          after: `${formatGermanNumber(afterStock, 2)}`,
          unit: li.unit,
          diff: `+${formatGermanNumber(li.amount, 2)} (EK: ${formatGermanCurrency(li.unitPrice)})`,
        };
      })
    : [];

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-[#10b981] mb-1.5">
            App 3 · Wareneingang &amp; Preisprüfung
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            Scan-Tool für Belege
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Rechnungen und Lieferscheine digital prüfen, Artikel abgleichen, Bestände buchen und Preisabweichungen überwachen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat('Belegprüfung & EKs')}
              className="rounded-[4px] border border-[#10b981]/40 bg-[#10b981]/10 px-3 py-2 text-xs font-bold text-[#10b981] hover:bg-[#10b981]/20 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Beleg-Assistent</span>
            </button>
          )}

          {onOpenImport && (
            <button
              type="button"
              onClick={() => onOpenImport('items')}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 py-2 text-xs font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#10b981]" />
              <span>Preisliste importieren</span>
            </button>
          )}

          <label className="cursor-pointer rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white flex items-center gap-1.5 whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" />
            <span>Belegdatei hochladen</span>
            <input type="file" accept="image/*,.pdf" onChange={handleFileUpload} className="hidden" />
          </label>

          <label className="cursor-pointer rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] px-3 py-2 text-xs font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] flex items-center gap-1.5 whitespace-nowrap">
            <Camera className="h-3.5 w-3.5 text-[#10b981]" />
            <span>Kamera</span>
            <input type="file" accept="image/*" capture="environment" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>
      </div>

      {scanError && (
        <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
          {scanError}
        </div>
      )}

      {/* Loading State */}
      {isScanning && (
        <div className="rounded-[8px] border border-[#10b981]/40 bg-[#10b981]/10 p-6 text-center">
          <Sparkles className="h-7 w-7 text-[#10b981] mx-auto mb-2 animate-spin" />
          <h3 className="text-sm font-bold text-[#f2efeb]">{scanMessage}</h3>
          <p className="text-xs text-[rgba(242,239,235,0.65)] mt-1">
            Positionen, Lieferant, MwSt und Summen werden strukturiert erfasst.
          </p>
        </div>
      )}

      {/* Quick Test Presets Bar */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-bold text-[rgba(242,239,235,0.85)]">
          <Receipt className="h-4 w-4 text-[#10b981] shrink-0" />
          <span>Test-Belege zum sofortigen Ausprobieren:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {samplePresets.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleLoadPreset(preset)}
              className="rounded-[4px] bg-[#111113] border border-[rgba(242,239,235,0.15)] px-3 py-1.5 text-[11px] font-semibold text-[#f2efeb] hover:border-[#10b981]/60 cursor-pointer"
            >
              + {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Review Workspace */}
      {activeDoc && (
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[rgba(242,239,235,0.1)] bg-[#111113]/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-display font-extrabold text-[#f2efeb] text-base">
                  Prüfmaske: {activeDoc.supplier} – {activeDoc.documentType} {activeDoc.documentNumber}
                </span>
                <span
                  className={`rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    activeDoc.status === 'uebernommen'
                      ? 'bg-[#10b981]/15 text-[#10b981]'
                      : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  {activeDoc.status === 'uebernommen' ? 'Übernommen & Verbucht' : 'In Prüfung'}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[rgba(242,239,235,0.5)]">
                <span>
                  {activeDoc.isLiveOcr ? 'Gemini Live-OCR' : 'Prüfmodus mit editierbaren Extraktionsfeldern'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Alle Felder editierbar</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDocId(null)}
                className="rounded-[4px] px-3 py-1.5 text-xs font-semibold text-[rgba(242,239,235,0.65)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
              >
                Zurück zur Liste
              </button>

              {activeDoc.status !== 'uebernommen' && (
                <button
                  type="button"
                  onClick={() => setShowTakeoverConfirm(true)}
                  className="rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck className="h-4 w-4" />
                  <span>In Artikelstamm &amp; Bestand übernehmen</span>
                </button>
              )}
            </div>
          </div>

          {activeDoc.duplicateWarning && (
            <div className="p-3.5 bg-amber-500/10 border-b border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-300">Dublettenwarnung:</strong> {activeDoc.duplicateWarning}
                <p className="text-[11px] text-amber-300/75 mt-0.5">
                  Der Beleg wird nicht automatisch gelöscht. Bitte prüfen Sie vor der Übernahme, ob es sich um denselben Vorgang handelt.
                </p>
              </div>
            </div>
          )}

          {/* Editable Header Fields Grid */}
          <div className="p-4 border-b border-[rgba(242,239,235,0.08)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block font-mono uppercase text-[10px] text-[rgba(242,239,235,0.5)] mb-1">
                Lieferant
              </label>
              <input
                type="text"
                disabled={activeDoc.status === 'uebernommen'}
                value={activeDoc.supplier}
                onChange={(e) => updateDocument(activeDoc.id, { supplier: e.target.value })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 font-medium text-[#f2efeb] disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block font-mono uppercase text-[10px] text-[rgba(242,239,235,0.5)] mb-1">
                Empfänger
              </label>
              <input
                type="text"
                disabled={activeDoc.status === 'uebernommen'}
                value={activeDoc.recipient}
                onChange={(e) => updateDocument(activeDoc.id, { recipient: e.target.value })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 font-medium text-[#f2efeb] disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block font-mono uppercase text-[10px] text-[rgba(242,239,235,0.5)] mb-1">
                Belegtyp
              </label>
              <select
                disabled={activeDoc.status === 'uebernommen'}
                value={activeDoc.documentType}
                onChange={(e) => updateDocument(activeDoc.id, { documentType: e.target.value as any })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 text-[#f2efeb] disabled:opacity-55"
              >
                <option value="Lieferschein">Lieferschein</option>
                <option value="Rechnung">Rechnung</option>
              </select>
            </div>

            <div>
              <label className="block font-mono uppercase text-[10px] text-[rgba(242,239,235,0.5)] mb-1">
                Belegnummer
              </label>
              <input
                type="text"
                disabled={activeDoc.status === 'uebernommen'}
                value={activeDoc.documentNumber}
                onChange={(e) => updateDocument(activeDoc.id, { documentNumber: e.target.value })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 font-mono font-medium text-[#f2efeb] disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block font-mono uppercase text-[10px] text-[rgba(242,239,235,0.5)] mb-1">
                Belegdatum
              </label>
              <input
                type="date"
                disabled={activeDoc.status === 'uebernommen'}
                value={activeDoc.documentDate}
                onChange={(e) => updateDocument(activeDoc.id, { documentDate: e.target.value })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 font-mono text-[#f2efeb] disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block font-mono uppercase text-[10px] text-[rgba(242,239,235,0.5)] mb-1">
                Summe Brutto
              </label>
              <input
                type="number"
                step="any"
                disabled={activeDoc.status === 'uebernommen'}
                value={activeDoc.totalGross}
                onChange={(e) => updateDocument(activeDoc.id, { totalGross: parseFloat(e.target.value) || 0 })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 font-mono font-bold text-[#10b981] tabular-nums disabled:opacity-55"
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[rgba(242,239,235,0.6)]">
                Extrahierte Belegpositionen ({activeDoc.items.length})
              </h3>
              <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">
                Preiswarnung ab <strong className="text-[#f2efeb]">+{settings.priceWarningThresholdPercent}%</strong>
              </span>
            </div>

            <div className="rounded-[6px] border border-[rgba(242,239,235,0.1)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#111113]/60 border-b border-[rgba(242,239,235,0.1)] font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.55)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Gescannte Bezeichnung</th>
                      <th className="py-2.5 px-3 font-semibold">Zuordnung Artikelstamm</th>
                      <th className="py-2.5 px-3 font-semibold text-center w-24">Menge</th>
                      <th className="py-2.5 px-3 font-semibold text-center w-20">Einheit</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Einzelpreis</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Letzter EK</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Preisdifferenz</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Gesamt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
                    {activeDoc.items.map((li) => (
                      <tr
                        key={li.id}
                        className={`hover:bg-[rgba(242,239,235,0.03)] transition-colors ${
                          li.priceWarning ? 'bg-red-500/[0.06]' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 font-medium text-[#f2efeb]">
                          <input
                            type="text"
                            disabled={activeDoc.status === 'uebernommen'}
                            value={li.rawName}
                            onChange={(e) => handleUpdateLineItem(li.id, { rawName: e.target.value })}
                            className="w-full rounded-[4px] border border-transparent hover:border-[rgba(242,239,235,0.18)] bg-transparent p-1 text-xs font-semibold text-[#f2efeb] focus:border-[#10b981] focus:bg-[#111113] focus:outline-none disabled:opacity-75"
                          />
                        </td>

                        <td className="py-2.5 px-3">
                          <select
                            disabled={activeDoc.status === 'uebernommen'}
                            value={li.isNewItemDraft ? 'new_draft' : li.matchedItemId || 'none'}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'new_draft') {
                                handleUpdateLineItem(li.id, {
                                  isNewItemDraft: true,
                                  matchedItemId: undefined,
                                  matchedItemName: undefined,
                                  previousPrice: undefined,
                                  priceDifferencePercent: undefined,
                                  priceWarning: false,
                                });
                              } else {
                                const found = items.find((it) => it.id === val);
                                handleUpdateLineItem(li.id, {
                                  isNewItemDraft: false,
                                  matchedItemId: found?.id,
                                  matchedItemName: found?.name,
                                  previousPrice: found?.lastPurchasePrice,
                                });
                              }
                            }}
                            className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1 text-xs text-[#f2efeb] focus:outline-none disabled:opacity-55"
                          >
                            <option value="new_draft">+ Neuer Artikel als Entwurf anlegen</option>
                            <optgroup label="Bekannte Artikel im Stamm:">
                              {items.map((it) => (
                                <option key={it.id} value={it.id}>
                                  {it.name} ({it.category} · {it.baseUnit})
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="number"
                            step="any"
                            disabled={activeDoc.status === 'uebernommen'}
                            value={li.amount}
                            onChange={(e) =>
                              handleUpdateLineItem(li.id, {
                                amount: parseFloat(e.target.value) || 0,
                                totalPrice: (parseFloat(e.target.value) || 0) * li.unitPrice,
                              })
                            }
                            className="w-20 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1 text-center font-mono font-bold tabular-nums text-[#f2efeb] disabled:opacity-55"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="text"
                            disabled={activeDoc.status === 'uebernommen'}
                            value={li.unit}
                            onChange={(e) => handleUpdateLineItem(li.id, { unit: e.target.value })}
                            className="w-16 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1 text-center font-mono text-[#f2efeb] disabled:opacity-55"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            disabled={activeDoc.status === 'uebernommen'}
                            value={li.unitPrice}
                            onChange={(e) => {
                              const newPrice = parseFloat(e.target.value) || 0;
                              handleUpdateLineItem(li.id, {
                                unitPrice: newPrice,
                                totalPrice: li.amount * newPrice,
                              });
                            }}
                            className="w-20 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1 text-right font-mono font-bold tabular-nums text-[#f2efeb] disabled:opacity-55"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono text-[rgba(242,239,235,0.5)] tabular-nums">
                          {li.previousPrice ? formatGermanCurrency(li.previousPrice) : '–'}
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          {li.priceDifferencePercent !== undefined ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                                li.priceWarning
                                  ? 'bg-[#dc2626]/20 text-red-300 border border-[#dc2626]/40'
                                  : li.priceDifferencePercent > 0
                                    ? 'bg-[rgba(242,239,235,0.08)] text-[rgba(242,239,235,0.8)]'
                                    : 'bg-[#10b981]/15 text-[#10b981]'
                              }`}
                            >
                              {li.priceDifferencePercent > 0 ? '+' : ''}
                              {li.priceDifferencePercent}%
                              {li.priceWarning && ' !'}
                            </span>
                          ) : (
                            <span className="text-[rgba(242,239,235,0.4)] font-mono text-[11px]">Erstpreis</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#f2efeb] tabular-nums">
                          {formatGermanCurrency(li.totalPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Document Archive */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
        <div className="p-4 border-b border-[rgba(242,239,235,0.08)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#f2efeb]">Rechnungs- und Lieferscheinarchiv</h2>
            <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">
              · {documents.length} Dokumente
            </span>
          </div>
        </div>

        <div className="divide-y divide-[rgba(242,239,235,0.07)]">
          {documents.length === 0 ? (
            <div className="p-10 text-center text-xs text-[rgba(242,239,235,0.45)]">
              Noch keine Dokumente hochgeladen oder archiviert.
            </div>
          ) : (
            documents.map((doc) => {
              const isTakenOver = doc.status === 'uebernommen';
              const hasWarning = doc.items.some((i) => i.priceWarning);

              return (
                <div
                  key={doc.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[rgba(242,239,235,0.03)] transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] ${
                        isTakenOver ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-blue-500/15 text-blue-400'
                      }`}
                    >
                      <FileText className="h-5 w-5" />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#f2efeb] text-sm">{doc.supplier}</span>
                        <span className="font-mono text-[11px] text-[rgba(242,239,235,0.6)]">
                          · {doc.documentType} {doc.documentNumber}
                        </span>
                        <span
                          className={`rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            isTakenOver ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {isTakenOver ? 'Übernommen' : 'In Prüfung'}
                        </span>
                        {hasWarning && (
                          <span className="rounded-[4px] bg-[#dc2626]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-red-300 flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Preiswarnung
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-mono text-[rgba(242,239,235,0.5)] mt-1 tabular-nums">
                        Datum: {formatGermanDate(doc.documentDate)} · Summe:{' '}
                        <strong className="text-[#f2efeb]">{formatGermanCurrency(doc.totalGross)}</strong> · Positionen:{' '}
                        {doc.items.length}
                        {doc.reviewedBy && ` · Geprüft: ${doc.reviewedBy}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveDocId(doc.id)}
                      className="rounded-[4px] bg-[#f2efeb] px-3.5 py-1.5 text-xs font-extrabold text-[#111113] hover:bg-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{isTakenOver ? 'Beleg einsehen' : 'Prüfen & Übernehmen'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {activeDoc && (
        <SummaryConfirmationModal
          isOpen={showTakeoverConfirm}
          title={`Beleg ${activeDoc.documentType} ${activeDoc.documentNumber} übernehmen`}
          actionType="beleg"
          source={`${activeDoc.documentType} von ${activeDoc.supplier} (${activeDoc.documentNumber})`}
          quotaType="invoiceReconcile"
          itemsSummary={summaryChanges}
          notes="Neue Artikel werden als Entwurf angelegt, bestehende Einkaufspreise aktualisiert und die Mengen als Zugang im Bestandskonto verbucht."
          onCancel={() => setShowTakeoverConfirm(false)}
          onConfirm={() => {
            if (!canPerform('write_stock')) {
              setScanError('Fehlende Berechtigung: Nur Schichtleitung, Manager oder Admin dürfen Bestände übernehmen.');
              setShowTakeoverConfirm(false);
              return;
            }
            const res = confirmDocumentTakeover(activeDoc.id);
            if (!res.success) {
              setScanError(res.error || 'Fehler bei der Übernahme');
            }
            setShowTakeoverConfirm(false);
          }}
        />
      )}
    </div>
  );
};
