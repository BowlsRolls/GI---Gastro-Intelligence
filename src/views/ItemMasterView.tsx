import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { MasterItem, ItemType, ItemStatus } from '../types';
import {
  Search,
  Plus,
  TrendingUp,
  FileDown,
  BookOpen,
  Upload,
  Bot,
} from 'lucide-react';
import { formatGermanCurrency, formatGermanDate, formatGermanNumber, downloadCSV } from '../utils/formatters';

interface ItemMasterViewProps {
  onOpenImport?: (cat?: 'items') => void;
  onOpenChat?: (hint?: string) => void;
}

export const ItemMasterView: React.FC<ItemMasterViewProps> = ({ onOpenImport, onOpenChat }) => {
  const { items, addItem, updateItem, settings, canPerform } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ItemStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ItemType>('all');

  const [selectedItem, setSelectedItem] = useState<MasterItem | null>(null);

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftType, setDraftType] = useState<ItemType>('rohware');
  const [draftUnit, setDraftUnit] = useState('kg');
  const [draftCategory, setDraftCategory] = useState('Gemüse & Obst');
  const [draftLocation, setDraftLocation] = useState('Kühlung');
  const [draftSupplier, setDraftSupplier] = useState('');
  const [draftAliases, setDraftAliases] = useState('');

  const isSearchActive = searchQuery.trim().length >= 3;

  const filteredItems = items.filter((item) => {
    if (isSearchActive) {
      const q = searchQuery.trim().toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchAlias = item.aliases.some((a) => a.toLowerCase().includes(q));
      const matchCat = item.category.toLowerCase().includes(q);
      const matchSupp = item.supplier?.toLowerCase().includes(q);
      if (!matchName && !matchAlias && !matchCat && !matchSupp) return false;
    }

    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (locationFilter !== 'all' && item.storageLocation !== locationFilter) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;

    return true;
  });

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;

    const aliases = draftAliases
      .split(',')
      .map((a) => a.trim())
      .filter((a) => a.length > 0);

    const created = addItem({
      name: draftName.trim(),
      aliases,
      itemType: draftType,
      baseUnit: draftUnit,
      category: draftCategory,
      storageLocation: draftLocation,
      supplier: draftSupplier.trim() || undefined,
      origin: 'manuell',
      status: 'entwurf',
    });

    setDraftName('');
    setDraftAliases('');
    setShowQuickAdd(false);
    setSelectedItem(created);
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Artikelstamm', settings.businessName],
      ['Standzeitpunkt', new Date().toISOString()],
      [],
      ['ID', 'Artikelname', 'Suchbegriffe', 'Artikelart', 'Kategorie', 'Lagerort', 'Einheit', 'Aktueller Bestand', 'Letzter Einkaufspreis', 'Herkunft', 'Status'],
    ];

    filteredItems.forEach((it) => {
      rows.push([
        it.id,
        it.name,
        it.aliases.join(', '),
        it.itemType,
        it.category,
        it.storageLocation,
        it.baseUnit,
        formatGermanNumber(it.currentStock, 2),
        it.lastPurchasePrice ? formatGermanNumber(it.lastPurchasePrice, 2) : '–',
        it.origin,
        it.status,
      ]);
    });

    downloadCSV(`Artikelstamm_${settings.businessName.replace(/\s+/g, '_')}.csv`, rows);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-[#10b981] mb-1.5">
            Stammdaten · {items.length} Artikel registriert
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            Gemeinsamer Artikelstamm
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Zentraler Stamm für Inventur, TYW und Beleg-Scan. Bestände werden über das Buchungskonto geführt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat('Artikelstamm & Gebinde')}
              className="rounded-[4px] border border-[#10b981]/40 bg-[#10b981]/10 px-3 py-2 text-xs font-bold text-[#10b981] hover:bg-[#10b981]/20 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Artikel-Assistent</span>
            </button>
          )}

          {onOpenImport && (
            <button
              type="button"
              onClick={() => onOpenImport('items')}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 py-2 text-xs font-bold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#10b981]" />
              <span>CSV Importieren</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowQuickAdd(true)}
            className="flex items-center gap-1.5 rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Neuer Artikel (Entwurf)</span>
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

      {/* Filter & Search Bar */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[rgba(242,239,235,0.4)]" />
            <input
              type="text"
              placeholder="Suche ab 3 Zeichen (z. B. Gurke, Reis, Lachs, Fritz)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] pl-9 pr-4 py-2 text-xs font-medium text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#10b981] focus:outline-none"
            />
            {searchQuery.length > 0 && searchQuery.length < 3 && (
              <span className="absolute right-3 top-2.5 font-mono text-[10px] text-amber-400">
                Noch {3 - searchQuery.length} Zeichen
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto text-xs">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-2 text-xs text-[#f2efeb]"
            >
              <option value="all">Alle Kategorien</option>
              {settings.defaultCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-2 text-xs text-[#f2efeb]"
            >
              <option value="all">Alle Lagerorte</option>
              {settings.defaultStorageLocations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-2 text-xs text-[#f2efeb]"
            >
              <option value="all">Alle Status</option>
              <option value="aktiv">Aktiv</option>
              <option value="entwurf">Entwurf</option>
              <option value="archiviert">Archiviert</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-2.5 py-2 text-xs text-[#f2efeb]"
            >
              <option value="all">Alle Artikelarten</option>
              <option value="rohware">Rohware</option>
              <option value="handelsware">Handelsware</option>
              <option value="verbrauchsmaterial">Verbrauchsmaterial</option>
              <option value="rezeptur">Rezeptur</option>
            </select>
          </div>
        </div>

        {isSearchActive && filteredItems.length === 0 && (
          <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)] flex items-center justify-between text-xs">
            <span className="text-[rgba(242,239,235,0.7)]">
              Kein Treffer für <strong className="text-[#f2efeb]">"{searchQuery}"</strong> gefunden.
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftName(searchQuery);
                setShowQuickAdd(true);
              }}
              className="rounded-[4px] bg-[#10b981] px-3 py-1.5 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
            >
              + "{searchQuery}" als Entwurf anlegen
            </button>
          </div>
        )}
      </div>

      {/* Items Table */}
      <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111113]/60 border-b border-[rgba(242,239,235,0.1)] font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.55)]">
              <tr>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Artikelname &amp; Suchbegriffe</th>
                <th className="py-3 px-4 font-semibold">Art</th>
                <th className="py-3 px-4 font-semibold">Kategorie / Lagerort</th>
                <th className="py-3 px-4 font-semibold text-right">Aktueller Bestand</th>
                <th className="py-3 px-4 font-semibold text-right">Letzter EK</th>
                <th className="py-3 px-4 font-semibold">Herkunft</th>
                <th className="py-3 px-4 font-semibold text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className="hover:bg-[rgba(242,239,235,0.03)] cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        item.status === 'aktiv'
                          ? 'bg-[#10b981]/15 text-[#10b981]'
                          : item.status === 'entwurf'
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-[rgba(242,239,235,0.08)] text-[rgba(242,239,235,0.5)]'
                      }`}
                    >
                      {item.status === 'aktiv' ? 'Aktiv' : item.status === 'entwurf' ? 'Entwurf' : 'Archiviert'}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <span className="font-bold text-[#f2efeb] block">{item.name}</span>
                    {item.aliases.length > 0 && (
                      <span className="text-[11px] text-[rgba(242,239,235,0.45)]">
                        Synonyme: {item.aliases.join(', ')}
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] text-[rgba(242,239,235,0.75)] capitalize">
                      {item.itemType}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <span className="text-[#f2efeb] font-medium block">{item.category}</span>
                    <span className="text-[11px] text-[rgba(242,239,235,0.5)]">{item.storageLocation}</span>
                  </td>

                  <td className="py-3 px-4 text-right font-mono font-bold text-[#f2efeb] tabular-nums">
                    {formatGermanNumber(item.currentStock, 2)} {item.baseUnit}
                  </td>

                  <td className="py-3 px-4 text-right font-mono text-[rgba(242,239,235,0.75)] tabular-nums">
                    {item.lastPurchasePrice ? formatGermanCurrency(item.lastPurchasePrice) : '–'}
                  </td>

                  <td className="py-3 px-4 text-[rgba(242,239,235,0.5)] font-mono text-[11px]">{item.origin}</td>

                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItem(item);
                      }}
                      className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-2.5 py-1 text-[rgba(242,239,235,0.85)] hover:bg-[rgba(242,239,235,0.08)] text-[11px] font-semibold cursor-pointer"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(242,239,235,0.1)]">
              <div>
                <span className="text-[10px] text-[rgba(242,239,235,0.45)] font-mono">ID: {selectedItem.id}</span>
                <h2 className="font-display text-lg font-extrabold text-[#f2efeb]">{selectedItem.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-[4px] p-2 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">Artikelart</span>
                <span className="font-bold text-[#f2efeb] capitalize mt-0.5 block">{selectedItem.itemType}</span>
              </div>

              <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">Einheit</span>
                <span className="font-bold text-[#f2efeb] mt-0.5 block">{selectedItem.baseUnit}</span>
              </div>

              <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">Bestand</span>
                <span className="font-bold font-mono tabular-nums text-[#10b981] mt-0.5 block">
                  {formatGermanNumber(selectedItem.currentStock, 2)} {selectedItem.baseUnit}
                </span>
              </div>

              <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">Kategorie</span>
                <span className="font-semibold text-[#f2efeb] mt-0.5 block">{selectedItem.category}</span>
              </div>

              <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">Lagerort</span>
                <span className="font-semibold text-[#f2efeb] mt-0.5 block">{selectedItem.storageLocation}</span>
              </div>

              <div className="p-3 bg-[#111113] rounded-[4px] border border-[rgba(242,239,235,0.1)]">
                <span className="text-[rgba(242,239,235,0.45)] block text-[10px] font-mono uppercase">Status</span>
                <span
                  className={`inline-block font-mono font-bold rounded-[4px] px-1.5 py-0.5 text-[10px] mt-0.5 uppercase ${
                    selectedItem.status === 'aktiv' ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  {selectedItem.status}
                </span>
              </div>
            </div>

            {selectedItem.recipeIngredients && selectedItem.recipeIngredients.length > 0 && (
              <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] p-4 bg-[#111113]">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[rgba(242,239,235,0.7)] mb-2.5 flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-[#10b981]" />
                  Hinterlegte Rezeptur (Zutaten pro {selectedItem.baseUnit})
                </h3>
                <div className="space-y-1.5 text-xs">
                  {selectedItem.recipeIngredients.map((ing, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-[#18181b] rounded-[4px] border border-[rgba(242,239,235,0.08)]"
                    >
                      <span className="font-medium text-[#f2efeb]">{ing.itemName}</span>
                      <span className="font-mono font-bold text-[#10b981] tabular-nums">
                        {formatGermanNumber(ing.amount, 2)} {ing.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[rgba(242,239,235,0.55)] mb-2.5 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[#10b981]" />
                Einkaufspreis-Verlauf ({selectedItem.priceHistory.length} Einträge)
              </h3>
              {selectedItem.priceHistory.length === 0 ? (
                <p className="text-xs text-[rgba(242,239,235,0.45)] italic">Noch kein Preisverlauf dokumentiert.</p>
              ) : (
                <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#111113] border-b border-[rgba(242,239,235,0.1)] font-mono text-[10px] uppercase text-[rgba(242,239,235,0.5)]">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Datum</th>
                        <th className="py-2 px-3 font-semibold">Preis / {selectedItem.baseUnit}</th>
                        <th className="py-2 px-3 font-semibold">Quelle / Beleg</th>
                        <th className="py-2 px-3 font-semibold">Lieferant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
                      {selectedItem.priceHistory.map((ph) => (
                        <tr key={ph.id} className="hover:bg-[rgba(242,239,235,0.03)]">
                          <td className="py-2 px-3 font-mono text-[rgba(242,239,235,0.55)] tabular-nums">
                            {formatGermanDate(ph.date)}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-[#f2efeb] tabular-nums">
                            {formatGermanCurrency(ph.price)}
                          </td>
                          <td className="py-2 px-3 text-[rgba(242,239,235,0.75)]">{ph.source}</td>
                          <td className="py-2 px-3 text-[rgba(242,239,235,0.5)]">{ph.supplier || '–'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {canPerform('write_prices') && (
              <div className="flex items-center justify-between pt-3 border-t border-[rgba(242,239,235,0.1)]">
                <div className="flex items-center gap-2">
                  {selectedItem.status === 'entwurf' && (
                    <button
                      type="button"
                      onClick={() => {
                        updateItem(selectedItem.id, { status: 'aktiv' });
                        setSelectedItem({ ...selectedItem, status: 'aktiv' });
                      }}
                      className="rounded-[4px] bg-[#10b981] px-3 py-1.5 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                    >
                      Als Aktiv freigeben
                    </button>
                  )}
                  {selectedItem.status === 'aktiv' && (
                    <button
                      type="button"
                      onClick={() => {
                        updateItem(selectedItem.id, { status: 'archiviert' });
                        setSelectedItem({ ...selectedItem, status: 'archiviert' });
                      }}
                      className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-3 py-1.5 text-xs font-semibold text-[rgba(242,239,235,0.7)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                    >
                      Archivieren
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="rounded-[4px] bg-[#f2efeb] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer"
                >
                  Schließen
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Add Draft Modal */}
      {showQuickAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveDraft}
            className="w-full max-w-md rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] space-y-4 text-xs"
          >
            <div>
              <h2 className="font-display text-base font-extrabold text-[#f2efeb]">
                Neuen Artikel als Entwurf anlegen
              </h2>
              <p className="text-[11px] text-[rgba(242,239,235,0.55)] mt-0.5">
                Nur die nötigsten Angaben erforderlich: Name, Art und Standard-Einheit.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Artikelname *</label>
              <input
                type="text"
                required
                placeholder="z. B. Sojasauce Kikkoman"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 font-medium text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Artikelart *</label>
                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value as any)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                >
                  <option value="rohware">Rohware</option>
                  <option value="handelsware">Handelsware</option>
                  <option value="verbrauchsmaterial">Verbrauchsmaterial</option>
                  <option value="rezeptur">Rezeptur</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Standard-Einheit *</label>
                <select
                  value={draftUnit}
                  onChange={(e) => setDraftUnit(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="Stück">Stück</option>
                  <option value="Liter">Liter</option>
                  <option value="Portion">Portion</option>
                  <option value="Packung">Packung</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Kategorie</label>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                >
                  {settings.defaultCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Lagerort</label>
                <select
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
                >
                  {settings.defaultStorageLocations.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Lieferant (optional)</label>
              <input
                type="text"
                placeholder="z. B. Transgourmet Deutschland"
                value={draftSupplier}
                onChange={(e) => setDraftSupplier(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 font-medium text-[#f2efeb]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Alternative Suchbegriffe / Synonyme
              </label>
              <input
                type="text"
                placeholder="Kommagetrennt, z. B. Sojasosse, Shoyu"
                value={draftAliases}
                onChange={(e) => setDraftAliases(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2 text-[#f2efeb]"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2 pt-3 border-t border-[rgba(242,239,235,0.1)]">
              <button
                type="button"
                onClick={() => setShowQuickAdd(false)}
                className="rounded-[4px] px-4 py-2 text-xs font-semibold text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={!draftName.trim()}
                className="rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                Als Entwurf anlegen
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
