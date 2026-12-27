import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, Search } from 'lucide-react';
import { AuthFetch, RECIPES, RecipeRow, S } from './shared';

const FILTERS = [['all', 'Alle'], ['dish', 'Gerichte'], ['preparation', 'Zubereitungen'], ['todo', 'Noch offen']] as const;
type Filter = (typeof FILTERS)[number][0];
/** Kann nicht buchen oder ein Entwurf wartet */
const isTodo = (r: RecipeRow) => r.status !== 'approved' || r.has_draft || r.problems.length > 0;

/** Liste aller Gerichte und Zubereitungen im ERP-Hirn */
export const RecipesPanel: React.FC<{ authFetch: AuthFetch; onOpen: (id: number) => void }> = ({ authFetch, onOpen }) => {
  const [rows, setRows] = useState<RecipeRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(() => {
    setError(null);
    authFetch(RECIPES).then(setRows).catch((e) => setError(e?.message || 'Rezepte konnten nicht geladen werden'));
  }, [authFetch]);
  useEffect(() => { load(); }, [load]);

  const active = useMemo(() => (rows || []).filter((r) => r.is_active), [rows]);
  const matches = (r: RecipeRow, f: Filter) => f === 'all' || (f === 'todo' ? isTodo(r) : r.type === f);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = active.filter((r) => matches(r, filter) && words.every((w) => r.name.toLowerCase().includes(w)));

  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
        <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span>
        <button type="button" className={S.ghost} onClick={load}><RefreshCw className="h-4 w-4" />Erneut versuchen</button>
      </div>
    );
  }
  if (!rows) return <p className={`flex items-center gap-2 text-sm ${S.muted}`}><Loader2 className="h-4 w-4 animate-spin" />Rezepte werden geladen</p>;
  return (
    <>
      <div className="relative">
        <Search className="absolute left-3 top-3.5 h-4 w-4 text-[rgba(242,239,235,0.5)]" />
        <input type="search" aria-label="Rezept suchen" placeholder="Gericht oder Zubereitung" className={`${S.input} !pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([f, label]) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`${S.ghost} ${filter === f ? '!border-[#10b981] bg-[rgba(16,185,129,0.12)]' : ''}`}>{label} ({active.filter((r) => matches(r, f)).length})</button>
        ))}
      </div>
      {visible.length === 0 ? <p className={`text-sm ${S.muted}`}>{active.length ? 'Kein Rezept gefunden.' : 'Noch keine Rezepte. Mit „Neues Rezept“ geht es los.'}</p> : (
        <ul className={`${S.card} divide-y divide-[rgba(242,239,235,0.08)]`}>
          {visible.map((r) => (
            <li key={r.article_id}>
              <button type="button" onClick={() => onOpen(r.article_id)} className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[rgba(242,239,235,0.05)] cursor-pointer">
                <span className="min-w-0">
                  <span className="block font-semibold text-[#f2efeb] break-words">{r.name}</span>
                  <span className={`block text-xs ${S.muted}`}>
                    {[r.type === 'dish' ? 'Gericht' : 'Zubereitung', r.kind === 'stock' && 'eigener Bestand', r.is_estimate && 'teils geschätzt'].filter(Boolean).join(' · ')}
                  </span>
                  {r.problems.map((p) => <span key={p} className="block text-xs text-amber-300">{p}</span>)}
                </span>
                <span className={`shrink-0 text-sm font-semibold ${isTodo(r) ? 'text-amber-400' : 'text-[#34d399]'}`}>
                  {r.status === 'none' ? 'fehlt' : r.status === 'draft' ? 'Entwurf' : r.has_draft ? 'gültig, Entwurf offen' : 'gültig'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};
