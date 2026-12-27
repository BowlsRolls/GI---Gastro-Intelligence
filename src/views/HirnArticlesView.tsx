import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Loader2, Plus, RefreshCw, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { API, ArticleRow, Options, S, Suggestion, euro } from './hirn/shared';
import { ArticleEditor } from './hirn/ArticleEditor';
import { RecipeEditor } from './hirn/RecipeEditor';
import { RecipesPanel } from './hirn/RecipesPanel';
import { SuggestionCard } from './hirn/SuggestionCard';

/** Artikelstamm des ERP-Hirns: pflegen und offene Rechnungszeilen zuordnen */
export const HirnArticlesView: React.FC<{ onOpenLegacy: () => void }> = ({ onOpenLegacy }) => {
  const { authFetch } = useApp();
  const [options, setOptions] = useState<Options | null>(null);
  const [rows, setRows] = useState<ArticleRow[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'list' | 'recipes' | 'invoices'>('list');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [inactive, setInactive] = useState(false);
  const [open, setOpen] = useState<number | 'new' | null>(null);
  const [recipe, setRecipe] = useState<number | 'new' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const o: Options = await authFetch(`${API}/options`);
      const [list, sug] = await Promise.all([
        authFetch(`${API}?status=all`), o.can_edit ? authFetch(`${API}/suggestions`) : Promise.resolve([]),
      ]);
      setOptions(o); setRows(list); setSuggestions(sug);
    } catch (e: any) {
      setError(e?.message || 'ERP-Hirn nicht erreichbar');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(t);
  }, [message]);
  // Der Seitenbereich scrollt, nicht das Fenster: Artikel immer von oben zeigen
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0); }, [open, recipe, tab]);
  const done = (m: string) => { setMessage(m); load(); };

  const active = useMemo(() => rows.filter((r) => r.is_active).length, [rows]);
  const visible = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => r.is_active !== inactive && (!category || r.category === category)
      && words.every((w) => `${r.name} ${r.external_code || ''} ${r.product_group || ''}`.toLowerCase().includes(w)));
  }, [rows, search, category, inactive]);

  const toast = (
    <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md pointer-events-none">
      {message && <p className="flex items-start gap-2 rounded-[8px] bg-[#065f46] px-4 py-3 text-sm font-semibold text-white shadow-2xl"><Check className="h-4 w-4 mt-0.5 shrink-0" />{message}</p>}
    </div>
  );

  if (options && open !== null) {
    return <><ArticleEditor key={open} articleId={open === 'new' ? null : open} options={options} authFetch={authFetch} onClose={() => setOpen(null)} onSaved={done} />{toast}</>;
  }
  if (options && recipe !== null) {
    return <><RecipeEditor key={recipe} articleId={recipe === 'new' ? null : recipe} articles={rows} options={options} authFetch={authFetch} onClose={() => setRecipe(null)} onOpen={setRecipe} onSaved={done} />{toast}</>;
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">Artikelstamm</h1>
          <p className={`mt-1 text-sm ${S.muted}`}>Direkt aus dem ERP-Hirn. Grundlage für Bruch, Einkauf und die Zählliste.</p>
        </div>
        {options?.can_edit && (tab === 'recipes'
          ? <button type="button" className={S.primary} onClick={() => setRecipe('new')}><Plus className="h-4 w-4" />Neues Rezept</button>
          : <button type="button" className={S.primary} onClick={() => setOpen('new')}><Plus className="h-4 w-4" />Neuer Artikel</button>)}
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span>
          <button type="button" className={S.ghost} onClick={load}><RefreshCw className="h-4 w-4" />Erneut versuchen</button>
        </div>
      )}
      {loading && <p className={`flex items-center gap-2 text-sm ${S.muted}`}><Loader2 className="h-4 w-4 animate-spin" />Artikel werden geladen</p>}

      {options && (
        <>
          {!options.can_edit && <p className={`text-sm ${S.muted}`}>Dieses Konto darf Artikel und Rezepte ansehen, aber nicht ändern.</p>}
          <div className={`grid gap-1 rounded-[8px] bg-[#18181b] p-1 sm:max-w-xl ${options.can_edit ? 'grid-cols-3' : 'grid-cols-2'}`} role="tablist">
            {([['list', `Artikel (${active})`], ['recipes', 'Rezepte'], ['invoices', `Rechnungen (${suggestions.length})`]] as const)
              .filter(([t]) => t !== 'invoices' || options.can_edit).map(([t, label]) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={`min-h-[44px] rounded-[6px] px-2 text-sm font-bold cursor-pointer ${tab === t ? 'bg-[rgba(242,239,235,0.14)] text-[#f2efeb]' : S.muted}`}>{label}</button>
              ))}
          </div>

          {tab === 'list' && (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3.5 h-4 w-4 text-[rgba(242,239,235,0.5)]" />
                  <input type="search" aria-label="Artikel suchen" placeholder="Name oder Nummer" className={`${S.input} !pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <select aria-label="Kategorie" className={`${S.input} sm:!w-48`} value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Alle Kategorien</option>
                  {options.categories.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
                <label className="flex items-center gap-2 min-h-[44px] text-sm"><input type="checkbox" className="h-5 w-5 accent-[#10b981]" checked={inactive} onChange={(e) => setInactive(e.target.checked)} />Stillgelegte</label>
              </div>
              {visible.length === 0 ? <p className={`text-sm ${S.muted}`}>Kein Artikel gefunden.</p> : (
                <ul className={`${S.card} divide-y divide-[rgba(242,239,235,0.08)]`}>
                  {visible.map((r) => (
                    <li key={r.id}>
                      <button type="button" onClick={() => setOpen(r.id)} className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[rgba(242,239,235,0.05)] cursor-pointer">
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#f2efeb] break-words">{r.name}</span>
                          <span className={`block text-xs ${S.muted}`}>
                            {[r.external_code, options.storage_areas.find((a) => a.code === r.storage_area)?.name || 'ohne Lagerbereich', r.kind === 'prepared' && 'Zubereitung'].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-sm tabular-nums">
                          {r.last_price === null ? <span className="text-amber-400">kein Preis</span> : <>{euro(r.last_price)}<span className={S.muted}> / {r.base_unit}</span></>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {tab === 'recipes' && <RecipesPanel authFetch={authFetch} onOpen={setRecipe} />}
          {tab === 'invoices' && (suggestions.length === 0
            ? <p className={`text-sm ${S.muted}`}>Alles zugeordnet. Neue Rechnungen mit unbekannten Zeilen erscheinen hier.</p>
            : (
              <div className="max-w-3xl space-y-4">
                <p className={`text-sm ${S.muted}`}>Diese Rechnungszeilen kennt das Hirn noch nicht. Einmal zuordnen, beim nächsten Mal läuft es von allein.</p>
                {suggestions.map((s) => <SuggestionCard key={s.line_id} s={s} options={options} authFetch={authFetch} onDone={done} />)}
              </div>
            ))}
        </>
      )}
      <button type="button" onClick={onOpenLegacy} className={`text-sm underline cursor-pointer ${S.muted}`}>Bisherige GI-Artikelliste öffnen</button>
      {toast}
    </div>
  );
};
