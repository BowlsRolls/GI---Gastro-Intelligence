import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { S } from '../hirn/shared';
import { Call } from './shared';

export interface Hit { id: number; name: string; base_unit: string }

/** Artikel im Hirn suchen und antippen */
export const ArticlePicker: React.FC<{ call: Call; label: string; onPick: (a: Hit) => void }> = ({ call, label, onPick }) => {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHits(null); setError(null);
    if (query.trim().length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      call<Hit[]>(`/articles?${new URLSearchParams({ search: query.trim(), kind: 'stock', limit: '6' })}`)
        .then((r) => live && setHits(r)).catch((e) => live && setError(e.message));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [query, call]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-3 top-3.5 h-4 w-4 text-[rgba(242,239,235,0.5)]" />
        <input type="search" aria-label={label} placeholder={label} className={`${S.input} !pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {hits?.length === 0 && <p className={`text-sm ${S.muted}`}>Kein Artikel gefunden. Neue Artikel legt der Inhaber unter „Artikelstamm“ an.</p>}
      {!!hits?.length && (
        <ul className="rounded-[6px] border border-[rgba(242,239,235,0.14)] divide-y divide-[rgba(242,239,235,0.08)]">
          {hits.map((a) => (
            <li key={a.id}>
              <button type="button" className="w-full min-h-[44px] px-3 text-left text-sm font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.07)] cursor-pointer"
                onClick={() => { onPick(a); setQuery(''); }}>{a.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
