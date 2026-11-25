import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { InventorySession, InventoryCountItem, MasterItem } from '../types';
import {
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Upload,
  Layers,
  Check,
  FileDown,
  Bot,
} from 'lucide-react';
import { formatGermanDate, formatGermanNumber, downloadCSV } from '../utils/formatters';
import { SummaryConfirmationModal, SummaryItemChange } from '../components/SummaryConfirmationModal';

interface InventoryViewProps {
  onOpenImport?: (cat?: 'inventory_counts' | 'items') => void;
  onOpenChat?: (hint?: string) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({ onOpenImport, onOpenChat }) => {
  const {
    items,
    inventories,
    createInventory,
    updateInventory,
    finalizeInventory,
    addItem,
    settings,
    canPerform,
  } = useApp();

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    const draft = inventories.find((i) => i.status === 'entwurf');
    return draft ? draft.id : null;
  });

  const [viewMode, setViewMode] = useState<'counting' | 'history' | 'new_wizard'>(() => {
    return currentSessionId ? 'counting' : 'history';
  });

  const [, setWizardStep] = useState<1 | 2 | 3>(1);
  const [wizardName, setWizardName] = useState(`Inventur ${new Date().toLocaleDateString('de-DE')}`);
  const [wizardDate, setWizardDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>(['Kühlung', 'Trockenlager', 'Bar']);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['Gemüse & Obst', 'Fisch & Fleisch', 'Trockenware']);
  const [customLocationInput, setCustomLocationInput] = useState('');
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'counted'>('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemType, setNewItemType] = useState<MasterItem['itemType']>('rohware');
  const [newItemUnit, setNewItemUnit] = useState('kg');
  const [newItemCategory, setNewItemCategory] = useState('Gemüse & Obst');
  const [newItemLocation, setNewItemLocation] = useState('Kühlung');
  const [newItemCounted, setNewItemCounted] = useState('1');

  const [showConfirmFinalize, setShowConfirmFinalize] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);

  const activeSession = inventories.find((i) => i.id === currentSessionId);

  const defaultLocationSuggestions = ['Kühlung', 'Tiefkühlung', 'Trockenlager', 'Bar', 'Küche', 'Verpackungslager'];
  const defaultCategorySuggestions = ['Gemüse & Obst', 'Fisch & Fleisch', 'Trockenware', 'Verpackung', 'Getränke', 'Zubereitung / Rezeptur'];

  const handleStartFromMasterItems = () => {
    const activeItems = items.filter((i) => i.status !== 'archiviert');
    const countItems: InventoryCountItem[] = activeItems.map((item) => ({
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      storageLocation: item.storageLocation,
      unit: item.baseUnit,
      systemStock: item.currentStock,
      countedAmount: undefined,
      isCounted: false,
    }));

    const session = createInventory({
      name: `Stichtagsinventur ${formatGermanDate(new Date().toISOString())}`,
      effectiveDate: new Date().toISOString().split('T')[0],
      status: 'entwurf',
      storageLocations: Array.from(new Set(activeItems.map((i) => i.storageLocation))),
      categories: Array.from(new Set(activeItems.map((i) => i.category))),
      items: countItems,
    });

    setCurrentSessionId(session.id);
    setViewMode('counting');
  };

  const handleFinishWizard = () => {
    const matchedItems = items.filter(
      (i) => selectedLocations.includes(i.storageLocation) && selectedCategories.includes(i.category)
    );

    const countItems: InventoryCountItem[] = matchedItems.map((item) => ({
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      storageLocation: item.storageLocation,
      unit: item.baseUnit,
      systemStock: item.currentStock,
      countedAmount: undefined,
      isCounted: false,
    }));

    const session = createInventory({
      name: wizardName,
      effectiveDate: wizardDate,
      status: 'entwurf',
      storageLocations: selectedLocations,
      categories: selectedCategories,
      items: countItems,
    });

    setCurrentSessionId(session.id);
    setViewMode('counting');
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const startIdx = lines[0].toLowerCase().includes('artikel') || lines[0].toLowerCase().includes('name') ? 1 : 0;

      const newCountItems: InventoryCountItem[] = [];
      for (let i = startIdx; i < lines.length; i++) {
        const parts = lines[i].split(/[;,]/);
        if (parts.length >= 2) {
          const name = parts[0].replace(/"/g, '').trim();
          const unit = parts[1]?.replace(/"/g, '').trim() || 'Stück';
          const loc = parts[2]?.replace(/"/g, '').trim() || 'Trockenlager';
          const cat = parts[3]?.replace(/"/g, '').trim() || 'Trockenware';

          let existing = items.find((it) => it.name.toLowerCase() === name.toLowerCase());
          if (!existing) {
            existing = addItem({
              name,
              itemType: 'rohware',
              baseUnit: unit,
              category: cat,
              storageLocation: loc,
              origin: 'inventur',
              status: 'entwurf',
            });
          }

          newCountItems.push({
            itemId: existing.id,
            itemName: existing.name,
            category: existing.category,
            storageLocation: existing.storageLocation,
            unit: existing.baseUnit,
            systemStock: existing.currentStock,
            countedAmount: undefined,
            isCounted: false,
          });
        }
      }

      if (newCountItems.length > 0) {
        const session = createInventory({
          name: `CSV-Import Inventur (${file.name})`,
          effectiveDate: new Date().toISOString().split('T')[0],
          status: 'entwurf',
          storageLocations: Array.from(new Set(newCountItems.map((i) => i.storageLocation))),
          categories: Array.from(new Set(newCountItems.map((i) => i.category))),
          items: newCountItems,
        });
        setCurrentSessionId(session.id);
        setViewMode('counting');
      }
    };
    reader.readAsText(file);
  };

  const handleUpdateItemCount = (itemId: string, countedVal: number | undefined) => {
    if (!activeSession) return;

    const updatedItems = activeSession.items.map((ci) => {
      if (ci.itemId === itemId) {
        return {
          ...ci,
          countedAmount: countedVal,
          isCounted: countedVal !== undefined && !isNaN(countedVal),
          countedAt: new Date().toISOString(),
        };
      }
      return ci;
    });

    updateInventory(activeSession.id, { items: updatedItems });
  };

  const handleSaveQuickItem = () => {
    if (!newItemName.trim() || !activeSession) return;

    const createdItem = addItem({
      name: newItemName.trim(),
      itemType: newItemType,
      baseUnit: newItemUnit,
      category: newItemCategory,
      storageLocation: newItemLocation,
      origin: 'inventur',
      status: 'entwurf',
    });

    const parsedCount = parseFloat(newItemCounted);
    const newCountItem: InventoryCountItem = {
      itemId: createdItem.id,
      itemName: createdItem.name,
      category: createdItem.category,
      storageLocation: createdItem.storageLocation,
      unit: createdItem.baseUnit,
      systemStock: 0,
      countedAmount: !isNaN(parsedCount) ? parsedCount : undefined,
      isCounted: !isNaN(parsedCount),
      countedAt: new Date().toISOString(),
    };

    updateInventory(activeSession.id, {
      items: [newCountItem, ...activeSession.items],
    });

    setNewItemName('');
    setShowAddModal(false);
  };

  const handleExportCsv = (session: InventorySession) => {
    const sessionTitle = session.title || session.name || 'Inventur';
    const rows: string[][] = [
      ['Inventur', sessionTitle],
      ['Stichtag', session.effectiveDate],
      ['Status', session.status === 'abgeschlossen' ? 'Abgeschlossen' : 'Entwurf'],
      ['Betrieb', settings.businessName],
      ['Exportiert am', new Date().toISOString()],
      [],
      ['Artikel', 'Kategorie', 'Lagerort', 'Einheit', 'Buchbestand', 'Gezählter Bestand', 'Differenz', 'Gezählt?'],
    ];

    session.items.forEach((it) => {
      const sys = it.systemStock ?? it.expectedStock ?? 0;
      const diff = it.countedAmount !== undefined ? it.countedAmount - sys : '';
      rows.push([
        it.itemName,
        it.category,
        it.storageLocation,
        it.unit,
        formatGermanNumber(sys, 2),
        it.countedAmount !== undefined ? formatGermanNumber(it.countedAmount, 2) : '–',
        diff !== '' ? formatGermanNumber(diff as number, 2) : '–',
        it.isCounted ? 'Ja' : 'Nein',
      ]);
    });

    downloadCSV(`Inventur_${sessionTitle.replace(/\s+/g, '_')}_${session.effectiveDate}.csv`, rows);
  };

  const filteredCountItems = activeSession
    ? activeSession.items.filter((it) => {
        const matchSearch = it.itemName.toLowerCase().includes(searchQuery.toLowerCase());
        const matchLoc = locationFilter === 'all' || it.storageLocation === locationFilter;
        const matchCat = categoryFilter === 'all' || it.category === categoryFilter;
        const matchStatus = statusFilter === 'all' ? true : statusFilter === 'open' ? !it.isCounted : it.isCounted;
        return matchSearch && matchLoc && matchCat && matchStatus;
      })
    : [];

  const countedCount = activeSession?.items.filter((i) => i.isCounted).length || 0;
  const totalCount = activeSession?.items.length || 0;
  const progressPercent = totalCount > 0 ? Math.round((countedCount / totalCount) * 100) : 0;

  const summaryChanges: SummaryItemChange[] = activeSession
    ? activeSession.items
        .filter((i) => i.isCounted && i.countedAmount !== undefined)
        .map((i) => {
          const sys = i.systemStock ?? i.expectedStock ?? 0;
          return {
            name: i.itemName,
            before: formatGermanNumber(sys, 2),
            after: formatGermanNumber(i.countedAmount!, 2),
            unit: i.unit,
            diff: `${i.countedAmount! - sys >= 0 ? '+' : ''}${formatGermanNumber(i.countedAmount! - sys, 2)}`,
          };
        })
    : [];

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-blue-400 mb-1.5">
            App 1 · Stichtagszählung &amp; Bestandsabgleich
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            Inventur-Generator
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Zählungen stichtagsgenau erfassen, Differenzen analysieren und mit dem Bestandskonto synchronisieren.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat('Inventur & Zählung')}
              className="rounded-[4px] border border-[#10b981]/40 bg-[#10b981]/10 px-3 py-2 text-xs font-bold text-[#10b981] hover:bg-[#10b981]/20 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Inventur-Assistent</span>
            </button>
          )}

          {onOpenImport && (
            <button
              type="button"
              onClick={() => onOpenImport('inventory_counts')}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 py-2 text-xs font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#10b981]" />
              <span>Zählliste importieren</span>
            </button>
          )}

          {activeSession && viewMode !== 'counting' && (
            <button
              type="button"
              onClick={() => setViewMode('counting')}
              className="rounded-[4px] bg-blue-500/15 px-3 py-2 text-xs font-bold text-blue-300 hover:bg-blue-500/25 flex items-center gap-1.5 border border-blue-500/30 cursor-pointer whitespace-nowrap tabular-nums"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Aktive Zählung ({countedCount}/{totalCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setViewMode('new_wizard')}
            className="rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Neue Inventur starten</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`rounded-[4px] px-3 py-2 text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
              viewMode === 'history'
                ? 'bg-[rgba(242,239,235,0.12)] text-[#f2efeb] border-[rgba(242,239,235,0.25)]'
                : 'bg-[#18181b] text-[rgba(242,239,235,0.65)] border-[rgba(242,239,235,0.1)] hover:text-[#f2efeb]'
            }`}
          >
            Vergangene Inventuren
          </button>
        </div>
      </div>

      {/* VIEW: New Wizard */}
      {viewMode === 'new_wizard' && (
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.12)] bg-[#18181b] p-6 max-w-4xl mx-auto space-y-6">
          <div className="border-b border-[rgba(242,239,235,0.1)] pb-4">
            <h2 className="font-display text-lg font-extrabold text-[#f2efeb]">Wie möchten Sie starten?</h2>
            <p className="text-xs text-[rgba(242,239,235,0.55)] mt-1">
              Wählen Sie den gewünschten Einstieg für Ihre Zählung.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="cursor-pointer rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#111113] p-4 hover:border-blue-400/50 transition-colors flex flex-col justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-blue-500/15 text-blue-400 mb-3">
                  <Upload className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#f2efeb]">1. Artikelliste hochladen</h3>
                <p className="text-xs text-[rgba(242,239,235,0.55)] mt-1">
                  Vorhandene CSV- oder Excel-Zählliste importieren.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[rgba(242,239,235,0.08)]">
                <span className="font-mono text-[11px] font-bold text-blue-400">CSV auswählen →</span>
                <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
              </div>
            </label>

            <button
              type="button"
              onClick={() => setWizardStep(1)}
              className="text-left cursor-pointer rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#111113] p-4 hover:border-[#10b981]/50 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#10b981]/15 text-[#10b981] mb-3">
                  <Plus className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#f2efeb]">2. Mit leerer Vorlage starten</h3>
                <p className="text-xs text-[rgba(242,239,235,0.55)] mt-1">
                  Geführter Assistent für Lagerorte, Kategorien &amp; Einheiten.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[rgba(242,239,235,0.08)]">
                <span className="font-mono text-[11px] font-bold text-[#10b981]">Assistent unten nutzen ↓</span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleStartFromMasterItems}
              className="text-left cursor-pointer rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#111113] p-4 hover:border-amber-400/50 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-amber-500/15 text-amber-400 mb-3">
                  <Layers className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#f2efeb]">3. Artikelstamm nutzen</h3>
                <p className="text-xs text-[rgba(242,239,235,0.55)] mt-1">
                  Übernimmt direkt alle {items.length} aktiven Artikel des Betriebs.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[rgba(242,239,235,0.08)]">
                <span className="font-mono text-[11px] font-bold text-amber-400">Sofort zählen →</span>
              </div>
            </button>
          </div>

          {/* Empty Template Wizard */}
          <div className="mt-6 pt-6 border-t border-[rgba(242,239,235,0.1)] space-y-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[rgba(242,239,235,0.75)]">
              Assistent für leere Zählliste
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Bezeichnung der Zählung
                </label>
                <input
                  type="text"
                  value={wizardName}
                  onChange={(e) => setWizardName(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-xs font-medium text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Stichtagsdatum
                </label>
                <input
                  type="date"
                  value={wizardDate}
                  onChange={(e) => setWizardDate(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-xs font-mono text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[rgba(242,239,235,0.75)]">
                Zu zählende Lagerorte
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {defaultLocationSuggestions.map((loc) => {
                  const isSelected = selectedLocations.includes(loc);
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => {
                        setSelectedLocations((prev) =>
                          isSelected ? prev.filter((l) => l !== loc) : [...prev, loc]
                        );
                      }}
                      className={`rounded-[4px] px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#f2efeb] text-[#111113] border-[#f2efeb]'
                          : 'bg-[#111113] text-[rgba(242,239,235,0.65)] border-[rgba(242,239,235,0.14)] hover:text-[#f2efeb]'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '} {loc}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  placeholder="Eigener Lagerort..."
                  value={customLocationInput}
                  onChange={(e) => setCustomLocationInput(e.target.value)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] px-2.5 py-1 text-xs text-[#f2efeb] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customLocationInput.trim() && !selectedLocations.includes(customLocationInput.trim())) {
                      setSelectedLocations((prev) => [...prev, customLocationInput.trim()]);
                      setCustomLocationInput('');
                    }
                  }}
                  className="rounded-[4px] bg-[rgba(242,239,235,0.1)] px-3 py-1 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.18)] cursor-pointer"
                >
                  Hinzufügen
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[rgba(242,239,235,0.75)]">
                Zu zählende Kategorien
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {defaultCategorySuggestions.map((cat) => {
                  const isSelected = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategories((prev) =>
                          isSelected ? prev.filter((c) => c !== cat) : [...prev, cat]
                        );
                      }}
                      className={`rounded-[4px] px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#10b981] text-[#111113] border-[#10b981]'
                          : 'bg-[#111113] text-[rgba(242,239,235,0.65)] border-[rgba(242,239,235,0.14)] hover:text-[#f2efeb]'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '} {cat}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  placeholder="Eigene Kategorie..."
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] px-2.5 py-1 text-xs text-[#f2efeb] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customCategoryInput.trim() && !selectedCategories.includes(customCategoryInput.trim())) {
                      setSelectedCategories((prev) => [...prev, customCategoryInput.trim()]);
                      setCustomCategoryInput('');
                    }
                  }}
                  className="rounded-[4px] bg-[rgba(242,239,235,0.1)] px-3 py-1 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.18)] cursor-pointer"
                >
                  Hinzufügen
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 pt-4 border-t border-[rgba(242,239,235,0.1)]">
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className="rounded-[4px] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={handleFinishWizard}
                className="rounded-[4px] bg-[#10b981] px-5 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
              >
                Zählliste initialisieren &amp; starten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: Active Counting Interface */}
      {viewMode === 'counting' && activeSession && (
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="font-display text-lg font-extrabold text-[#f2efeb]">{activeSession.name}</h2>
                  <span
                    className={`rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      activeSession.status === 'abgeschlossen'
                        ? 'bg-[#10b981]/15 text-[#10b981]'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {activeSession.status === 'abgeschlossen' ? 'Abgeschlossen' : 'Offener Entwurf'}
                  </span>
                </div>
                <p className="text-xs font-mono text-[rgba(242,239,235,0.55)] mt-1">
                  Stichtag: {formatGermanDate(activeSession.effectiveDate)} · Betrieb: {settings.businessName}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <div className="text-xs font-mono font-bold text-[#f2efeb] tabular-nums">
                    {countedCount} / {totalCount} gezählt ({progressPercent}%)
                  </div>
                  <div className="mt-1.5 h-1.5 w-36 rounded-[2px] bg-[rgba(242,239,235,0.1)] overflow-hidden">
                    <div
                      className="h-full bg-[#10b981] transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.15)] bg-[#111113] px-3 py-2 text-xs font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#10b981]" />
                  <span>Neuer Artikel</span>
                </button>

                {activeSession.status !== 'abgeschlossen' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFinalizeError(null);
                      setShowConfirmFinalize(true);
                    }}
                    className="rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Inventur abschließen</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleExportCsv(activeSession)}
                    className="rounded-[4px] bg-[#f2efeb] px-3 py-2 text-xs font-extrabold text-[#111113] hover:bg-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileDown className="h-4 w-4" />
                    <span>CSV Export</span>
                  </button>
                )}
              </div>
            </div>

            {finalizeError && (
              <div className="mt-3 rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {finalizeError}
              </div>
            )}

            {/* Filter Bar */}
            <div className="mt-4 pt-4 border-t border-[rgba(242,239,235,0.08)] flex flex-wrap items-center gap-2 text-xs">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[rgba(242,239,235,0.4)]" />
                <input
                  type="text"
                  placeholder="Artikel suchen..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] pl-8 pr-3 py-1.5 text-xs text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-1.5 text-xs text-[#f2efeb]"
              >
                <option value="all">Alle Lagerorte</option>
                {activeSession.storageLocations?.map((loc: string) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-1.5 text-xs text-[#f2efeb]"
              >
                <option value="all">Alle Kategorien</option>
                {activeSession.categories?.map((cat: string) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="flex rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] p-0.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`rounded-[3px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    statusFilter === 'all' ? 'bg-[rgba(242,239,235,0.14)] text-[#f2efeb]' : 'text-[rgba(242,239,235,0.5)]'
                  }`}
                >
                  Alle ({totalCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('open')}
                  className={`rounded-[3px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    statusFilter === 'open' ? 'bg-[rgba(242,239,235,0.14)] text-[#f2efeb]' : 'text-[rgba(242,239,235,0.5)]'
                  }`}
                >
                  Offen ({totalCount - countedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('counted')}
                  className={`rounded-[3px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    statusFilter === 'counted' ? 'bg-[rgba(242,239,235,0.14)] text-[#f2efeb]' : 'text-[rgba(242,239,235,0.5)]'
                  }`}
                >
                  Gezählt ({countedCount})
                </button>
              </div>
            </div>
          </div>

          {/* Counting Table */}
          <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#111113]/60 border-b border-[rgba(242,239,235,0.1)] font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.55)]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Artikel</th>
                    <th className="py-3 px-4 font-semibold">Lagerort / Kategorie</th>
                    <th className="py-3 px-4 font-semibold text-right">Buchbestand</th>
                    <th className="py-3 px-4 font-semibold text-center w-56">Zählmenge</th>
                    <th className="py-3 px-4 font-semibold text-right">Differenz</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
                  {filteredCountItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-[rgba(242,239,235,0.45)]">
                        Keine Artikel für diesen Filter gefunden.
                      </td>
                    </tr>
                  ) : (
                    filteredCountItems.map((ci) => {
                      const isCounted = ci.isCounted;
                      const sysStock = ci.systemStock ?? ci.expectedStock ?? 0;
                      const diff = ci.countedAmount !== undefined ? ci.countedAmount - sysStock : null;

                      return (
                        <tr
                          key={ci.itemId}
                          className={`hover:bg-[rgba(242,239,235,0.03)] transition-colors ${
                            isCounted ? 'bg-[#10b981]/[0.03]' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            {isCounted ? (
                              <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#10b981]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#10b981]">
                                <Check className="h-3 w-3" />
                                Gezählt
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-[4px] bg-[rgba(242,239,235,0.06)] px-2 py-0.5 font-mono text-[10px] font-medium text-[rgba(242,239,235,0.5)]">
                                <Circle className="h-3 w-3" />
                                Offen
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-bold text-[#f2efeb] block">{ci.itemName}</span>
                            <span className="text-[10px] text-[rgba(242,239,235,0.4)] font-mono">
                              ID: {ci.itemId}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-medium text-[#f2efeb] block">{ci.storageLocation}</span>
                            <span className="text-[11px] text-[rgba(242,239,235,0.5)]">{ci.category}</span>
                          </td>

                          <td className="py-3 px-4 text-right font-mono font-medium text-[rgba(242,239,235,0.75)] tabular-nums">
                            {formatGermanNumber(sysStock, 2)} {ci.unit}
                          </td>

                          <td className="py-2 px-4">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={activeSession.status === 'abgeschlossen'}
                                onClick={() => {
                                  const cur = ci.countedAmount !== undefined ? ci.countedAmount : sysStock;
                                  handleUpdateItemCount(ci.itemId, Math.max(0, cur - 1));
                                }}
                                className="h-7 w-7 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] text-[#f2efeb] font-bold hover:bg-[rgba(242,239,235,0.1)] disabled:opacity-35 cursor-pointer"
                              >
                                -
                              </button>

                              <div className="flex items-center">
                                <input
                                  type="number"
                                  step="any"
                                  disabled={activeSession.status === 'abgeschlossen'}
                                  placeholder="0.00"
                                  value={ci.countedAmount !== undefined ? ci.countedAmount : ''}
                                  onChange={(e) => {
                                    const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                                    handleUpdateItemCount(ci.itemId, val);
                                  }}
                                  className="w-20 rounded-[4px] border border-[rgba(242,239,235,0.2)] bg-[#111113] py-1 px-2 text-center text-xs font-bold font-mono tabular-nums text-[#f2efeb] focus:border-[#10b981] focus:outline-none disabled:opacity-50"
                                />
                                <span className="text-[10px] font-mono text-[rgba(242,239,235,0.45)] ml-1.5">
                                  {ci.unit}
                                </span>
                              </div>

                              <button
                                type="button"
                                disabled={activeSession.status === 'abgeschlossen'}
                                onClick={() => {
                                  const cur = ci.countedAmount !== undefined ? ci.countedAmount : sysStock;
                                  handleUpdateItemCount(ci.itemId, cur + 1);
                                }}
                                className="h-7 w-7 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] text-[#f2efeb] font-bold hover:bg-[rgba(242,239,235,0.1)] disabled:opacity-35 cursor-pointer"
                              >
                                +
                              </button>

                              {ci.countedAmount === undefined && (
                                <button
                                  type="button"
                                  disabled={activeSession.status === 'abgeschlossen'}
                                  onClick={() => handleUpdateItemCount(ci.itemId, sysStock)}
                                  title="Buchbestand übernehmen"
                                  className="rounded-[4px] bg-[rgba(242,239,235,0.1)] px-2 py-1 text-[10px] font-mono font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.18)] disabled:opacity-35 cursor-pointer whitespace-nowrap"
                                >
                                  = Buch
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                            {diff !== null ? (
                              <span
                                className={`font-bold ${
                                  diff === 0
                                    ? 'text-[rgba(242,239,235,0.5)]'
                                    : diff > 0
                                      ? 'text-[#10b981]'
                                      : 'text-red-400'
                                }`}
                              >
                                {diff > 0 ? '+' : ''}
                                {formatGermanNumber(diff, 2)} {ci.unit}
                              </span>
                            ) : (
                              <span className="text-[rgba(242,239,235,0.25)]">–</span>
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
      )}

      {/* VIEW: History of Inventories */}
      {viewMode === 'history' && (
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
          <div className="p-4 border-b border-[rgba(242,239,235,0.08)] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#f2efeb]">Alle Inventurvorgänge</h2>
            <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">
              {inventories.length} Zählungen protokolliert
            </span>
          </div>

          <div className="divide-y divide-[rgba(242,239,235,0.07)]">
            {inventories.map((inv) => {
              const cCount = inv.items.filter((i) => i.isCounted).length;
              const tCount = inv.items.length;

              return (
                <div
                  key={inv.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[rgba(242,239,235,0.03)] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-[#f2efeb] text-sm">{inv.name}</span>
                      <span
                        className={`rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          inv.status === 'abgeschlossen'
                            ? 'bg-[#10b981]/15 text-[#10b981]'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {inv.status === 'abgeschlossen' ? 'Abgeschlossen' : 'Entwurf'}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[rgba(242,239,235,0.5)] mt-1 tabular-nums">
                      Stichtag: {formatGermanDate(inv.effectiveDate)} · Positionen: {cCount}/{tCount} gezählt · Erstellt:{' '}
                      {formatGermanDate(inv.createdAt)}
                      {inv.completedBy && ` · Abschluss: ${inv.completedBy}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentSessionId(inv.id);
                        setViewMode('counting');
                      }}
                      className="rounded-[4px] bg-[#f2efeb] px-3.5 py-1.5 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer whitespace-nowrap"
                    >
                      {inv.status === 'abgeschlossen' ? 'Zählung einsehen' : 'Zählung fortsetzen'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportCsv(inv)}
                      title="Als CSV herunterladen"
                      className="rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-1.5 text-[rgba(242,239,235,0.8)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                    >
                      <FileDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Add Item Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] space-y-4">
            <h3 className="font-display text-base font-extrabold text-[#f2efeb]">
              Neuen Artikel während der Zählung erfassen
            </h3>
            <p className="text-xs text-[rgba(242,239,235,0.55)]">
              Artikel wird als Entwurf im Artikelstamm angelegt und direkt in die laufende Zählung aufgenommen.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Artikelname *</label>
                <input
                  type="text"
                  placeholder="z. B. Sojasauce Kikkoman"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Artikelart</label>
                  <select
                    value={newItemType}
                    onChange={(e) => setNewItemType(e.target.value as any)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                  >
                    <option value="rohware">Rohware</option>
                    <option value="handelsware">Handelsware</option>
                    <option value="verbrauchsmaterial">Verbrauchsmaterial</option>
                    <option value="rezeptur">Rezeptur</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Einheit</label>
                  <select
                    value={newItemUnit}
                    onChange={(e) => setNewItemUnit(e.target.value)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="Stück">Stück</option>
                    <option value="Liter">Liter</option>
                    <option value="Packung">Packung</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Lagerort</label>
                  <select
                    value={newItemLocation}
                    onChange={(e) => setNewItemLocation(e.target.value)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                  >
                    {defaultLocationSuggestions.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Kategorie</label>
                  <select
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                  >
                    {defaultCategorySuggestions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Gezählte Menge jetzt</label>
                <input
                  type="number"
                  step="any"
                  value={newItemCounted}
                  onChange={(e) => setNewItemCounted(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 font-mono font-bold text-[#f2efeb]"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 pt-3 border-t border-[rgba(242,239,235,0.1)]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-[4px] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={!newItemName.trim()}
                onClick={handleSaveQuickItem}
                className="rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                Artikel anlegen &amp; erfassen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Summary Modal */}
      {activeSession && (
        <SummaryConfirmationModal
          isOpen={showConfirmFinalize}
          title={`Inventur verbindlich abschließen: ${activeSession.name}`}
          actionType="inventur"
          source={`Stichtagsabschluss zum ${formatGermanDate(activeSession.effectiveDate)}`}
          quotaType="stockSync"
          itemsSummary={summaryChanges}
          notes="Durch den verbindlichen Abschluss wird für jeden gezählten Artikel eine Bestandsbuchung erzeugt und der Stichtagsbestand verbindlich festgeschrieben."
          onCancel={() => setShowConfirmFinalize(false)}
          onConfirm={() => {
            if (!canPerform('write_stock')) {
              setFinalizeError('Fehlende Berechtigung: Nur Schichtleitung, Manager oder Admin dürfen Inventuren verbindlich buchen.');
              setShowConfirmFinalize(false);
              return;
            }
            const res = finalizeInventory(activeSession.id, activeSession.effectiveDate);
            if (!res.success) {
              setFinalizeError(res.error || 'Fehler beim Abschluss');
              setShowConfirmFinalize(false);
            } else {
              setShowConfirmFinalize(false);
              setViewMode('history');
            }
          }}
        />
      )}
    </div>
  );
};
