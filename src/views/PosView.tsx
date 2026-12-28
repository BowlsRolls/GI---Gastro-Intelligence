import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Loader2, RefreshCw, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Named, Num, S, euro, showQty } from './hirn/shared';

const POS = '/api/erp/pos';
interface Status { first_day: string | null; last_day: string | null; days: number; days_posted: number; last_inventory_at: string | null }
interface Result {
  dry_run: boolean; period_from: string; period_to: string; days_new: number; days_known: number;
  revenue_gross_new: Num; last_inventory_at: string | null; days_posted: number; days_waiting: number; days_statistics_only: number;
  conflicts: { day: string; detail: string }[]; problems: { plu: string; name: string; problem: string }[]; hints: string[];
  consumption: { article_id: number; name: string; qty_base: Num; base_unit: string }[];
  unmapped: { plu: string; name: string; count: Num; revenue_gross: Num; last_sold: string }[];
}
interface Group {
  code: string; name: string;
  periods: {
    from: string; to: string | null; sold: Num; used: Num | null; difference: Num | null; not_counted: string[];
    buttons: { plu: string; name: string; count: Num }[];
    articles: { name: string; start: Num; received: Num; other: Num; end: Num; used: Num }[];
  }[];
}

const day = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const days = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
const amount = (v: Num) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Kassenexport hochladen, Verbrauch buchen, Softdrinks mit der Inventur vergleichen */
export const PosView: React.FC = () => {
  const { authFetch } = useApp();
  const [locations, setLocations] = useState<Named[]>([]);
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState<'check' | 'post' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      let loc = location;
      if (!loc) {
        const cat = await authFetch('/api/erp/catalog');
        setLocations(cat.locations);
        loc = cat.locations[0]?.code || '';
        if (loc) setLocation(loc);          // lädt über den Effekt erneut
        return;
      }
      const q = `location=${encodeURIComponent(loc)}`;
      const [st, gr] = await Promise.all([authFetch(`${POS}/status?${q}`), authFetch(`${POS}/groups?${q}`)]);
      setStatus(st); setGroups(gr);
    } catch (e: any) {
      setLoadError(e?.message || 'ERP-Hirn nicht erreichbar');
    }
  }, [authFetch, location]);
  useEffect(() => { load(); }, [load]);

  const send = async (dryRun: boolean) => {
    setBusy(dryRun ? 'check' : 'post'); setError(null);
    try {
      const body = new FormData();
      files.forEach((f) => body.append('files', f, f.name));
      if (password) body.append('password', password);
      setResult(await authFetch(`${POS}/exports?location=${encodeURIComponent(location)}&dry_run=${dryRun}`, { method: 'POST', body }));
      if (!dryRun) {
        setFiles([]); setPassword('');
        if (picker.current) picker.current.value = '';
        load();
      }
    } catch (e: any) {
      setResult(null);
      setError(e?.message || 'Das hat nicht geklappt.');
    } finally {
      setBusy(null);
    }
  };
  const reset = () => { setResult(null); setError(null); };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">Kasse</h1>
          <p className={`mt-1 text-sm ${S.muted}`}>Kassenexport einlesen: Verkäufe senken den Bestand.</p>
        </div>
        {locations.length > 1 && (
          <select aria-label="Standort" className={`${S.input} sm:!w-56`} value={location} disabled={!!busy} onChange={(e) => { reset(); setLocation(e.target.value); }}>
            {locations.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        )}
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{loadError}</span>
          <button type="button" className={S.ghost} onClick={load}><RefreshCw className="h-4 w-4" />Erneut versuchen</button>
        </div>
      )}

      {status && (
        <>
          <p className="text-sm text-[#f2efeb]">
            {status.days ? `Eingelesen: ${day(status.first_day!)} bis ${day(status.last_day!)}, davon ${days(status.days_posted)} vom Bestand abgebucht.` : 'Noch keine Kassendaten eingelesen.'}
            {!status.last_inventory_at && ' Abgebucht wird erst, wenn eine Inventur abgeschlossen ist.'}
          </p>

          <form className={`${S.card} p-4 sm:p-5 space-y-4 max-w-3xl`} onSubmit={(e) => { e.preventDefault(); send(true); }}>
            <div>
              <label htmlFor="pos-files" className={S.label}>ZIP-Datei aus der Kasse oder alle CSV-Dateien daraus</label>
              <input id="pos-files" ref={picker} type="file" multiple accept=".zip,.csv" disabled={!!busy}
                className={`${S.input} py-2 file:mr-3 file:rounded-[4px] file:border-0 file:bg-[rgba(242,239,235,0.14)] file:px-3 file:py-1.5 file:text-[#f2efeb]`}
                onChange={(e) => { reset(); setFiles(Array.from(e.target.files || [])); }} />
              <p className={`mt-1.5 text-xs ${S.muted}`}>Der Zeitraum darf sich mit früheren überschneiden. Bekannte Tage werden übersprungen.</p>
            </div>
            <div className="max-w-xs">
              <label htmlFor="pos-password" className={S.label}>Passwort der ZIP-Datei (falls nötig)</label>
              <input id="pos-password" type="password" autoComplete="off" className={S.input} value={password} disabled={!!busy} onChange={(e) => { reset(); setPassword(e.target.value); }} />
            </div>
            <button type="submit" className={result ? S.ghost : S.primary} disabled={!files.length || !!busy}>
              {busy === 'check' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Prüfen
            </button>
            {busy && <p role="status" className={`text-sm ${S.muted}`}>Das Hirn rechnet. Bei einem ganzen Jahr dauert das ein paar Minuten, bitte offen lassen.</p>}
            {error && <p role="alert" className="flex items-start gap-2 text-sm text-red-300"><AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />{error}</p>}
          </form>
        </>
      )}

      {result && <ResultCard r={result} busy={busy === 'post'} onPost={() => send(false)} />}
      {groups.map((g) => <GroupCard key={g.code} g={g} />)}
    </div>
  );
};

const ResultCard: React.FC<{ r: Result; busy: boolean; onPost: () => void }> = ({ r, busy, onPost }) => {
  const nothing = !r.days_new && !r.days_posted;
  const facts = [
    `${days(r.days_new)} neu${r.days_known ? `, ${days(r.days_known)} schon bekannt` : ''}`,
    r.days_new > 0 && `${euro(r.revenue_gross_new)} Umsatz in den neuen Tagen (vor Rabatten)`,
    r.days_posted > 0 && `${days(r.days_posted)} ${r.dry_run ? 'werden vom Bestand abgebucht' : 'vom Bestand abgebucht'}`,
    r.days_statistics_only > 0 && (r.last_inventory_at
      ? `${days(r.days_statistics_only)} vor der letzten Inventur: nur für die Auswertung`
      : `${days(r.days_statistics_only)} warten auf die erste abgeschlossene Inventur`),
    r.days_waiting > 0 && `${days(r.days_waiting)} warten, weil ein Rezept fehlt`,
  ].filter(Boolean) as string[];
  return (
    <section className={`${S.card} p-4 sm:p-5 space-y-4 max-w-3xl`} aria-live="polite">
      <h2 className="font-display text-lg font-bold text-[#f2efeb]">
        {r.dry_run ? 'Geprüft, noch nichts gespeichert' : 'Eingelesen'}
        <span className={`block text-sm font-normal ${S.muted}`}>{day(r.period_from)} bis {day(r.period_to)}</span>
      </h2>
      <ul className="space-y-1.5 text-sm text-[#f2efeb]">{facts.map((f) => <li key={f}>{f}</li>)}</ul>

      {(r.problems.length > 0 || r.conflicts.length > 0) && (
        <div className="rounded-[6px] border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 space-y-1">
          {r.problems.map((p) => <p key={p.plu}>Taste {p.plu} „{p.name}“: {p.problem}</p>)}
          {r.conflicts.map((c) => <p key={c.day}>{day(c.day)}: {c.detail}</p>)}
        </div>
      )}
      {r.dry_run && (nothing
        ? <p className={`text-sm ${S.muted}`}>Alles schon eingelesen, es gibt nichts zu tun.</p>
        : <button type="button" className={S.primary} disabled={busy} onClick={onPost}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Einlesen</button>)}

      {r.consumption.length > 0 && (
        <Details title={`Verbrauch (${r.consumption.length} Artikel)`}>
          {r.consumption.map((c) => <Row key={c.article_id} left={c.name} right={`${amount(c.qty_base)} ${c.base_unit}`} />)}
        </Details>
      )}
      {r.unmapped.length > 0 && (
        <Details title={`Tasten ohne Verbrauch (${r.unmapped.length})`} note="Bei diesen Tasten weiß das Hirn nicht, welche Ware weggeht.">
          {r.unmapped.map((u) => <Row key={u.plu} left={`${u.name} (${u.plu})`} right={`${amount(u.count)}× · ${euro(u.revenue_gross)}`} />)}
        </Details>
      )}
      {r.hints.length > 0 && <Details title={`Auffällige Bons (${r.hints.length})`}>{r.hints.map((h) => <Row key={h} left={h} />)}</Details>}
    </section>
  );
};

const GroupCard: React.FC<{ g: Group }> = ({ g }) => (
  <section className={`${S.card} p-4 sm:p-5 space-y-4 max-w-3xl`}>
    <div>
      <h2 className="font-display text-lg font-bold text-[#f2efeb]">{g.name}: Kasse gegen Inventur</h2>
      <p className={`text-sm ${S.muted}`}>Die Sorte an der Kasse stimmt oft nicht. Deshalb zählen alle Sorten zusammen.</p>
    </div>
    {g.periods.length === 0 && <p className={`text-sm ${S.muted}`}>Startet mit der ersten abgeschlossenen Inventur.</p>}
    {g.periods.map((p) => (
      <div key={p.from} className="space-y-2 border-t border-[rgba(242,239,235,0.08)] pt-4 text-sm">
        <h3 className="font-semibold text-[#f2efeb]">{day(p.from)} bis {p.to ? day(p.to) : 'heute'}</h3>
        <Row left="Laut Kasse verkauft" right={`${amount(p.sold)} Stück`} />
        {p.used === null
          ? <p className={S.muted}>Den Vergleich gibt es nach der nächsten Inventur.</p>
          : (
            <>
              <Row left="Laut Inventur weg (ohne Bruch und Personal)" right={`${amount(p.used)} Stück`} />
              <p className={`font-semibold ${Number(p.difference) < 0 ? 'text-amber-300' : 'text-[#f2efeb]'}`}>
                {Number(p.difference) === 0 ? 'Passt genau.' : Number(p.difference) < 0
                  ? `${amount(-Number(p.difference))} Stück mehr weg als verkauft`
                  : `${amount(p.difference!)} Stück mehr verkauft als weg`}
              </p>
            </>
          )}
        {p.not_counted.length > 0 && <p className="text-amber-300">Nicht in beiden Inventuren gezählt, fehlt im Vergleich: {p.not_counted.join(', ')}</p>}
        {(p.buttons.length > 0 || p.articles.length > 0) && (
          <Details title="Einzelheiten">
            {p.buttons.map((b) => <Row key={b.plu} left={`Taste ${b.name}`} right={`${amount(b.count)}×`} />)}
            {p.articles.map((a) => (
              <Row key={a.name} left={a.name}
                right={`${showQty(a.start)} da, ${showQty(a.received)} geliefert${Number(a.other) ? `, ${showQty(a.other)} Bruch/Sonstiges` : ''}, ${showQty(a.end)} übrig: ${showQty(a.used)} weg`} />
            ))}
          </Details>
        )}
      </div>
    ))}
  </section>
);

const Details: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({ title, note, children }) => (
  <details className="border-t border-[rgba(242,239,235,0.08)] pt-3">
    <summary className="min-h-[32px] cursor-pointer text-sm font-semibold text-[#f2efeb]">{title}</summary>
    {note && <p className={`text-sm ${S.muted}`}>{note}</p>}
    <div className="mt-2 space-y-1.5 text-sm">{children}</div>
  </details>
);

const Row: React.FC<{ left: string; right?: string }> = ({ left, right }) => (
  <p className="flex flex-wrap items-baseline justify-between gap-x-4">
    <span className="min-w-0 break-words text-[rgba(242,239,235,0.85)]">{left}</span>
    {right && <span className="tabular-nums text-[#f2efeb]">{right}</span>}
  </p>
);
