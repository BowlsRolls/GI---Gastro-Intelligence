import React, { useState } from 'react';
import { useApp, ImportResult } from '../context/AppContext';
import {
  Upload,
  Check,
  AlertCircle,
  X,
  RefreshCw,
  Layers,
  Package,
  Clipboard,
  Trash2,
} from 'lucide-react';

export type ImportCategory = 'items' | 'waste' | 'inventory_counts';

interface UniversalImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategory?: ImportCategory;
  inventoryId?: string;
}

export const UniversalImportModal: React.FC<UniversalImportModalProps> = ({
  isOpen,
  onClose,
  defaultCategory = 'items',
  inventoryId,
}) => {
  const { importItemsFromCsv, importWasteFromCsv, importInventoryCountsFromCsv, inventories } = useApp();

  const [category, setCategory] = useState<ImportCategory>(defaultCategory);
  const [selectedInventoryId, setSelectedInventoryId] = useState<string>(inventoryId || inventories[0]?.id || '');
  const [inputText, setInputText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  if (!isOpen) return null;

  const templates = {
    items: `Artikelname;Kategorie;Lagerort;Basiseinheit;Bestand;Einkaufspreis;Artikeltyp;Lieferant
Lachsfilet Fresh Superior;Fisch & Fleisch;Kühlhaus 2;kg;12.5;22.50;rohware;Transgourmet
Sushi-Reis Shinode;Trockenware;Trockenlager;kg;50.0;2.80;rohware;Transgourmet
Salatgurken Kl. I;Gemüse & Obst;Kühlhaus 1;Stück;24;0.85;rohware;EDEKA Foodservice
Avocado Hass;Gemüse & Obst;Kühlhaus 1;kg;15.0;6.90;rohware;EDEKA Foodservice
Bio Salatbox 1000ml Kraft;Verpackung;Trockenlager;Stück;250;0.34;verbrauchsmaterial;Metro Deutschland`,

    waste: `Artikel;Menge;Einheit;Grund;Art
Salatgurken Kl. I;3;Stück;Druckstellen / matschig;rohabfall
Avocado Hass;1.5;kg;Überreif / braune Stellen;rohabfall
Sushi-Reis Shinode;2.2;kg;Schichtrest nach 4h Standzeit;rohabfall
Lachs Avocado Bowl;2;Portion;Nicht abgeholte Vorbestellung;fertigabfall`,

    inventory_counts: `Artikel;Gezählt
Lachsfilet Fresh Superior;11.8
Sushi-Reis Shinode;48.5
Salatgurken Kl. I;20
Avocado Hass;14.2
Kikkoman Sojasauce;8.0`,
  };

  const handleApplyTemplate = (type: ImportCategory) => {
    setInputText(templates[type]);
    setFileName(`Muster_Import_${type}.csv`);
    setResult(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setInputText(content || '');
      setResult(null);
    };
    reader.readAsText(file);
  };

  const handleExecuteImport = () => {
    if (!inputText.trim()) return;
    setIsProcessing(true);

    setTimeout(() => {
      let res: ImportResult;

      if (category === 'items') {
        res = importItemsFromCsv(inputText);
      } else if (category === 'waste') {
        res = importWasteFromCsv(inputText);
      } else {
        const invId = selectedInventoryId || inventoryId || inventories[0]?.id || '';
        res = importInventoryCountsFromCsv(invId, inputText);
      }

      setResult(res);
      setIsProcessing(false);
    }, 250);
  };

  const handleReset = () => {
    setInputText('');
    setFileName(null);
    setResult(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6">
      <div className="flex flex-col h-full max-h-[90vh] w-full max-w-2xl rounded-[8px] bg-[#18181b] border border-[rgba(242,239,235,0.16)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] bg-[#111113] px-5 py-4 text-[#f2efeb]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#10b981]/15 text-[#10b981]">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold tracking-tight">
                Universeller Daten- &amp; CSV-Import
              </h3>
              <p className="text-xs text-[rgba(242,239,235,0.55)]">
                Artikelstamm, Zähllisten oder TYW-Abschreibungen schnell importieren
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1.5 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[rgba(242,239,235,0.75)] mb-2">
              Was möchten Sie importieren?
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCategory('items');
                  setResult(null);
                }}
                className={`flex flex-col items-center gap-1.5 rounded-[4px] border p-3 text-xs font-bold transition-colors cursor-pointer ${
                  category === 'items'
                    ? 'border-[#10b981] bg-[#10b981]/15 text-[#10b981]'
                    : 'border-[rgba(242,239,235,0.12)] bg-[#111113] text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
                }`}
              >
                <Package className="h-4 w-4" />
                <span>1. Artikelstamm &amp; EKs</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCategory('waste');
                  setResult(null);
                }}
                className={`flex flex-col items-center gap-1.5 rounded-[4px] border p-3 text-xs font-bold transition-colors cursor-pointer ${
                  category === 'waste'
                    ? 'border-[#10b981] bg-[#10b981]/15 text-[#10b981]'
                    : 'border-[rgba(242,239,235,0.12)] bg-[#111113] text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
                }`}
              >
                <RefreshCw className="h-4 w-4" />
                <span>2. TYW Bruch/Verderb</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCategory('inventory_counts');
                  setResult(null);
                }}
                className={`flex flex-col items-center gap-1.5 rounded-[4px] border p-3 text-xs font-bold transition-colors cursor-pointer ${
                  category === 'inventory_counts'
                    ? 'border-[#10b981] bg-[#10b981]/15 text-[#10b981]'
                    : 'border-[rgba(242,239,235,0.12)] bg-[#111113] text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
                }`}
              >
                <Layers className="h-4 w-4" />
                <span>3. Inventur Zählwerte</span>
              </button>
            </div>
          </div>

          {category === 'inventory_counts' && (
            <div className="rounded-[4px] border border-[rgba(242,239,235,0.12)] p-3 bg-[#111113] text-xs">
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Ziel-Inventursitzung auswählen:
              </label>
              <select
                value={selectedInventoryId}
                onChange={(e) => setSelectedInventoryId(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] p-2 font-semibold text-[#f2efeb]"
              >
                {inventories.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.title || inv.name} ({inv.effectiveDate}) – Status: {inv.status}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[rgba(242,239,235,0.85)]">
                CSV-Datei hochladen oder Text einfügen:
              </span>
              <button
                type="button"
                onClick={() => handleApplyTemplate(category)}
                className="flex items-center gap-1 text-[11px] font-bold text-[#10b981] hover:underline cursor-pointer"
              >
                <Clipboard className="h-3.5 w-3.5" />
                <span>Musterdaten einfügen</span>
              </button>
            </div>

            <div className="relative flex flex-col items-center justify-center rounded-[6px] border-2 border-dashed border-[rgba(242,239,235,0.18)] bg-[#111113] p-6 text-center hover:border-[#10b981]/50 transition-colors">
              <input
                type="file"
                accept=".csv,.txt,.tsv"
                onChange={handleFileUpload}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <Upload className="h-7 w-7 text-[#10b981] mb-2" />
              <p className="text-xs font-bold text-[#f2efeb]">
                {fileName ? fileName : 'CSV-Datei hierher ziehen oder klicken zum Auswählen'}
              </p>
              <p className="text-[11px] text-[rgba(242,239,235,0.5)] mt-0.5">
                Unterstützt CSV, TXT (Semikolon- oder Komma-getrennt)
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-[rgba(242,239,235,0.75)]">Datenvorschau / CSV-Inhalt:</label>
              {inputText && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-[11px] font-semibold text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Zurücksetzen</span>
                </button>
              )}
            </div>
            <textarea
              rows={6}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                setResult(null);
              }}
              placeholder="Fügen Sie hier CSV-Text mit Kopfzeile ein..."
              className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-3 font-mono text-[11px] text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#10b981] focus:outline-none"
            />
          </div>

          {result && (
            <div
              className={`rounded-[6px] border p-4 text-xs ${
                result.errors.length > 0 && result.importedCount === 0 && result.updatedCount === 0
                  ? 'border-[#dc2626]/40 bg-[#dc2626]/10 text-red-200'
                  : 'border-[#10b981]/40 bg-[#10b981]/10 text-emerald-100'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                {result.errors.length > 0 && result.importedCount === 0 && result.updatedCount === 0 ? (
                  <AlertCircle className="h-4 w-4 text-red-400" />
                ) : (
                  <Check className="h-4 w-4 text-[#10b981]" />
                )}
                <span>Import-Ergebnis:</span>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-2 font-mono text-center tabular-nums">
                <div className="bg-[#111113] p-2.5 rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                  <span className="block text-lg font-extrabold text-[#10b981]">{result.importedCount}</span>
                  <span className="text-[10px] text-[rgba(242,239,235,0.55)] uppercase">Neu angelegt</span>
                </div>
                <div className="bg-[#111113] p-2.5 rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                  <span className="block text-lg font-extrabold text-blue-400">{result.updatedCount}</span>
                  <span className="text-[10px] text-[rgba(242,239,235,0.55)] uppercase">Aktualisiert</span>
                </div>
                <div className="bg-[#111113] p-2.5 rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                  <span className="block text-lg font-extrabold text-[rgba(242,239,235,0.75)]">
                    {result.skippedCount}
                  </span>
                  <span className="text-[10px] text-[rgba(242,239,235,0.55)] uppercase">Übersprungen</span>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="mt-3 text-[11px] text-red-300 space-y-0.5 border-t border-red-500/20 pt-2">
                  <span className="font-bold block">Hinweise / Fehler:</span>
                  {result.errors.map((err, i) => (
                    <div key={i}>· {err}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[rgba(242,239,235,0.1)] bg-[#111113] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
          >
            Schließen
          </button>

          <button
            type="button"
            onClick={handleExecuteImport}
            disabled={!inputText.trim() || isProcessing}
            className="flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-5 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{isProcessing ? 'Verarbeite Daten...' : 'Import jetzt ausführen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
