import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { Trash2, Search, Check, Smartphone, AlertCircle, FileDown, Utensils, Bot, Delete, RefreshCw, X } from 'lucide-react';
import { formatGermanDateTime, formatGermanNumber, formatGermanCurrency, downloadCSV } from '../utils/formatters';

interface Props {
  isSimulatedLandscape: boolean;
  onToggleLandscape: () => void;
  onOpenChat?: (hint?: string) => void;
}

// Antworten des ERP-Hirns (über /api/erp/*)
type ReportType = 'waste' | 'staff_consumption';
interface Unit { code: string; name: string; dimension: string }
interface Catalog { locations: { code: string; name: string }[]; units: Unit[]; waste_reasons: { code: string; label_de: string }[] }
interface Article { id: number; name: string; kind: 'stock' | 'prepared'; base_unit: string; category: string }
interface Report {
  id: number; occurred_at: string; report_type: ReportType; article_id: number; article_name: string;
  qty: number | string; unit: string; reason_code: string | null; reason_label: string | null;
  reported_by: string | null; total_value: number | string | null;
  reversed?: boolean; // Hirn: mind. eine Bewegung der Meldung wurde storniert
}

const LOC_KEY = 'tyw.location';
// crypto.randomUUID fehlt in Safari < 15.4 und auf http-Seiten; getRandomValues gibt es überall
const newIdemKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
const C = {
  card: 'rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b]',
  muted: 'text-[rgba(242,239,235,0.6)]',
  label: 'block font-mono text-[11px] uppercase tracking-[0.08em] text-[rgba(242,239,235,0.65)] mb-2',
  chip: 'min-h-[48px] rounded-[6px] border px-4 text-sm font-bold transition-all cursor-pointer active:scale-[0.97]',
  chipOff: 'border-[rgba(242,239,235,0.14)] bg-[#111113] text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.06)]',
};

export const WasteView: React.FC<Props> = ({ isSimulatedLandscape, onToggleLandscape, onOpenChat }) => {
  const { authFetch, settings, currentUser } = useApp();

  // --- Querformat-Erkennung (unverändert) ---
  const [isDeviceLandscape, setIsDeviceLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' && !!window.matchMedia
      ? window.matchMedia('(orientation: landscape)').matches && window.innerWidth < 1024
      : false);
  useEffect(() => {
    const onResize = () =>
      setIsDeviceLandscape(window.matchMedia('(orientation: landscape)').matches && window.innerWidth < 1024);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  const isLandscapeMode = isDeviceLandscape || isSimulatedLandscape;

  // --- Stammdaten & Protokoll aus dem Hirn ---
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [location, setLocation] = useState<string>(() => localStorage.getItem(LOC_KEY) || '');
  const [reports, setReports] = useState<Report[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async (loc: string) => {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    setReports(await authFetch(`/api/erp/waste?${new URLSearchParams({ location: loc, since, limit: '200' })}`));
  }, [authFetch]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const cat: Catalog = await authFetch('/api/erp/catalog');
      setCatalog(cat);
      const loc = cat.locations.some((l) => l.code === location) ? location : cat.locations[0]?.code || '';
      setLocation(loc);
      if (loc) await loadReports(loc);
    } catch (e: any) {
      setLoadError(e?.message || 'ERP-Hirn nicht erreichbar');
    } finally {
      setLoading(false);
    }
  }, [authFetch, location, loadReports]);

  useEffect(() => { loadAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (location) localStorage.setItem(LOC_KEY, location); }, [location]);

  // --- Erfassung ---
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reportType, setReportType] = useState<ReportType>('waste');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Article[]>([]);
  const [article, setArticle] = useState<Article | null>(null);
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('');
  const [reason, setReason] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ title: string; value: number | null } | null>(null);
  const idemKey = useRef<string>(newIdemKey());

  useEffect(() => {
    if (article || query.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      authFetch(`/api/erp/articles?${new URLSearchParams({ search: query.trim(), limit: '12' })}`)
        .then(setResults)
        .catch((e) => setFormError(e?.message || 'Suche fehlgeschlagen'));
    }, 250);
    return () => clearTimeout(t);
  }, [query, article, authFetch]);

  // Schnellwahl: zuletzt gemeldete Artikel (eindeutig, max. 8)
  const quickPicks = reports
    .filter((r, i, all) => all.findIndex((x) => x.article_id === r.article_id) === i)
    .slice(0, 8);

  const baseDim = catalog?.units.find((u) => u.code === article?.base_unit)?.dimension;
  const unitChoices = (catalog?.units || []).filter((u) => u.dimension === baseDim || u.code === 'stk');

  const pickArticle = (a: Pick<Article, 'id' | 'name' | 'base_unit'> & Partial<Article>) => {
    setArticle({ kind: 'stock', category: '', ...a } as Article);
    setQuery(a.name);
    setUnit(a.base_unit);
    setFormError(null);
  };

  const resetForm = () => {
    setArticle(null); setQuery(''); setAmount(''); setReason(null); setFormError(null);
    idemKey.current = newIdemKey();
  };

  const pressKey = (k: string) => {
    setFormError(null);
    setAmount((a) => {
      if (k === '⌫') return a.slice(0, -1);
      if (k === ',') return a.includes(',') ? a : (a || '0') + ',';
      if (a.replace(',', '').length >= 7) return a;
      return a === '0' ? k : a + k;
    });
  };

  const qty = Number(amount.replace(',', '.'));
  const canSave = !!article && qty > 0 && !!unit && (reportType === 'staff_consumption' || !!reason) && !!location && !saving;

  const save = async () => {
    if (!canSave || !article) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await authFetch('/api/erp/waste', {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey.current },
        body: JSON.stringify({
          location, article_id: article.id, qty, unit, report_type: reportType,
          reason_code: reportType === 'waste' ? reason : null,
        }),
      });
      setFlash({ title: `${amount} ${unit} ${article.name}`, value: num(res.total_value) });
      resetForm();
      loadReports(location).catch(() => undefined);
      setTimeout(() => setFlash(null), 1800);
    } catch (e: any) {
      setFormError(e?.message || 'Buchung fehlgeschlagen');
    } finally {
      setSaving(false);
    }
  };

  // --- Kennzahlen ---
  const todayStr = new Date().toDateString();
  const sumOf = (rs: Report[]) => rs.reduce((s, r) => s + (num(r.total_value) || 0), 0);
  const today = reports.filter((r) => new Date(r.occurred_at).toDateString() === todayStr);
  const topReason = Object.entries(
    reports.filter((r) => r.reason_label).reduce<Record<string, number>>((acc, r) => {
      acc[r.reason_label!] = (acc[r.reason_label!] || 0) + (num(r.total_value) || 0);
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1])[0];

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['TYW – Track Your Waste', 'Bruch & Personalverbrauch (letzte 7 Tage, ERP-Hirn)'],
      ['Betrieb', settings.businessName],
      ['Standort', location],
      [],
      ['Zeitpunkt', 'Art', 'Artikel', 'Menge', 'Einheit', 'Grund', 'Erfasser', 'Wert EUR'],
      ...reports.map((r) => [
        formatGermanDateTime(r.occurred_at),
        (r.report_type === 'waste' ? 'Bruch' : 'Personal') + (r.reversed ? ' (storniert)' : ''),
        r.article_name,
        formatGermanNumber(num(r.qty), 3),
        r.unit,
        r.reason_label || '',
        r.reported_by || '',
        r.total_value === null ? 'unbewertet' : formatGermanNumber(num(r.total_value), 2),
      ]),
    ];
    downloadCSV(`TYW_${settings.businessName.replace(/\s+/g, '_')}.csv`, rows);
  };

  // ============ Erfassungs-Sheet (Hoch- und Querformat) ============
  const step = !article ? 1 : !(qty > 0) ? 2 : 3;
  const sheet = (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 sm:p-4" role="dialog" aria-modal="true" aria-label="Bruch erfassen">
      <div className="w-full sm:max-w-xl max-h-[96vh] overflow-y-auto rounded-t-[16px] sm:rounded-[12px] bg-[#18181b] border border-[rgba(242,239,235,0.15)] shadow-2xl">
        {/* Kopf mit Schrittanzeige */}
        <div className="sticky top-0 z-10 bg-[#18181b] px-5 pt-4 pb-3 border-b border-[rgba(242,239,235,0.08)]">
          <div className="flex items-center justify-between">
            <div className="grid grid-cols-2 gap-1 rounded-[8px] bg-[#111113] p-1" role="radiogroup" aria-label="Art der Meldung">
              {(['waste', 'staff_consumption'] as ReportType[]).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={reportType === t}
                  onClick={() => { setReportType(t); setFormError(null); }}
                  className={`min-h-[40px] rounded-[6px] px-4 text-xs font-extrabold uppercase tracking-wide cursor-pointer transition-colors ${
                    reportType === t ? (t === 'waste' ? 'bg-[#dc2626] text-white' : 'bg-amber-500 text-[#111113]') : C.muted}`}>
                  {t === 'waste' ? 'Bruch' : 'Personalessen'}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Schließen" onClick={() => { setSheetOpen(false); resetForm(); }}
              className="h-10 w-10 grid place-items-center rounded-[6px] text-[rgba(242,239,235,0.6)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-3 flex gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${s <= step ? 'bg-[#dc2626]' : 'bg-[rgba(242,239,235,0.1)]'}`} />
            ))}
          </div>
        </div>

        <div className="p-5 space-y-6">
          {/* 1. Was? */}
          <section>
            <label htmlFor="tyw-search" className={C.label}>1 · Was?</label>
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-[rgba(242,239,235,0.4)]" />
              <input id="tyw-search" autoFocus type="search" autoComplete="off" placeholder="Artikel oder Gericht suchen …"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setArticle(null); }}
                className="w-full min-h-[52px] rounded-[8px] border border-[rgba(242,239,235,0.16)] bg-[#111113] pl-11 pr-3 text-base text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#dc2626] focus:outline-none" />
            </div>
            {results.length > 0 && (
              <ul className="mt-2 max-h-56 overflow-y-auto rounded-[8px] border border-[rgba(242,239,235,0.14)] bg-[#111113] divide-y divide-[rgba(242,239,235,0.06)]">
                {results.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => pickArticle(a)}
                      className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[rgba(242,239,235,0.06)] cursor-pointer">
                      <span className="font-bold text-sm text-[#f2efeb]">{a.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-[rgba(242,239,235,0.5)]">
                        {a.kind === 'prepared' ? 'Zubereitung' : a.category} · {a.base_unit}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!article && query.trim().length < 2 && quickPicks.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {quickPicks.map((r) => (
                  <button key={r.article_id} type="button"
                    onClick={() => pickArticle({ id: r.article_id, name: r.article_name, base_unit: r.unit })}
                    className={`${C.chip} ${C.chipOff} text-left truncate`}>
                    {r.article_name}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 2. Wie viel? */}
          {article && (
            <section>
              <span className={C.label}>2 · Wie viel?</span>
              <div className="flex items-baseline justify-end gap-2 rounded-[8px] bg-[#111113] border border-[rgba(242,239,235,0.12)] px-4 py-3" aria-live="polite">
                <span className="font-mono tabular-nums text-4xl font-extrabold text-[#f2efeb]">{amount || '0'}</span>
                <span className="font-mono text-lg text-[rgba(242,239,235,0.6)]">{unit}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {unitChoices.map((u) => (
                  <button key={u.code} type="button" aria-pressed={unit === u.code} onClick={() => setUnit(u.code)}
                    className={`${C.chip} ${unit === u.code ? 'border-[#f2efeb] bg-[#f2efeb] text-[#111113]' : C.chipOff}`}>
                    {u.code}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {KEYS.map((k) => (
                  <button key={k} type="button" onClick={() => pressKey(k)} aria-label={k === '⌫' ? 'Löschen' : k}
                    className="min-h-[56px] rounded-[8px] bg-[#232327] text-2xl font-bold text-[#f2efeb] hover:bg-[#2c2c31] active:bg-[#34343a] cursor-pointer grid place-items-center">
                    {k === '⌫' ? <Delete className="h-6 w-6" /> : k}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3. Warum? (nur Bruch) */}
          {article && qty > 0 && reportType === 'waste' && (
            <section>
              <span className={C.label}>3 · Warum?</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Bruchgrund">
                {(catalog?.waste_reasons || []).map((r) => (
                  <button key={r.code} type="button" role="radio" aria-checked={reason === r.code} onClick={() => setReason(r.code)}
                    className={`${C.chip} ${reason === r.code ? 'border-[#dc2626] bg-[#dc2626]/20 text-red-200' : C.chipOff}`}>
                    {r.label_de}
                  </button>
                ))}
              </div>
            </section>
          )}

          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-[8px] border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /><span>{formError}</span>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-[#18181b] p-4 border-t border-[rgba(242,239,235,0.08)]">
          <button type="button" disabled={!canSave} onClick={save}
            className="w-full min-h-[56px] rounded-[10px] bg-[#dc2626] text-base font-extrabold uppercase tracking-wide text-white hover:bg-red-500 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors">
            {saving ? 'Bucht …' : reportType === 'waste' ? 'Bruch buchen' : 'Personalessen buchen'}
          </button>
        </div>
      </div>
    </div>
  );

  const flashView = flash && (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-6 bg-[#062e22] text-[#f2efeb]" role="status">
      <div className="flex h-20 w-20 items-center justify-center rounded-[14px] bg-[#10b981] text-[#111113] mb-5 shadow-2xl">
        <Check className="h-12 w-12 stroke-[3]" />
      </div>
      {flash.value !== null && (
        <p className="font-display text-6xl font-extrabold tabular-nums tracking-tight text-red-300">−{formatGermanCurrency(Math.abs(flash.value))}</p>
      )}
      <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-center">{flash.title}</h2>
      <p className="mt-2 font-mono text-xs text-emerald-200">Im Bestand des Hirns gebucht</p>
    </div>
  );

  const errorBanner = loadError && (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-[8px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{loadError}</span>
      <button type="button" onClick={loadAll} className="flex items-center gap-1.5 font-bold underline cursor-pointer">
        <RefreshCw className="h-3.5 w-3.5" />Erneut versuchen
      </button>
    </div>
  );

  // ============ Querformat: Blitzmodus ============
  if (isLandscapeMode) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#000000] text-[#f2efeb] select-none">
        <div className="h-12 bg-[#111113] border-b border-[#222226] flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#10b981] font-bold">Aktiv</span>
            <span className="font-bold text-xs truncate">TYW Blitzmodus · {location || '–'}</span>
            <span className={`text-xs hidden sm:inline truncate ${C.muted}`}>Bediener: {currentUser.name}</span>
          </div>
          <button type="button" onClick={onToggleLandscape}
            className="font-mono text-[11px] text-[rgba(242,239,235,0.6)] hover:text-[#f2efeb] cursor-pointer">
            ANSICHT VERLASSEN
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6" style={{ background: 'radial-gradient(circle, #1a0a0a 0%, #000000 100%)' }}>
          {errorBanner}
          <button type="button" disabled={!!loadError || loading} onClick={() => setSheetOpen(true)}
            className="w-full max-w-[500px] h-[240px] bg-[#dc2626] hover:bg-red-500 disabled:opacity-40 border-2 border-[rgba(220,38,38,0.35)] rounded-[12px] flex flex-col items-center justify-center cursor-pointer shadow-[0_0_80px_rgba(220,38,38,0.25)] active:scale-[0.98] transition-all">
            <Trash2 className="w-16 h-16 mb-5 text-white" strokeWidth={1.5} />
            <span className="font-display text-5xl font-extrabold uppercase tracking-[-0.05em] text-white">Erfassen</span>
            <span className="font-mono text-xs mt-3 text-white/80">Heute: {today.length} Meldungen · {formatGermanCurrency(sumOf(today))}</span>
          </button>
        </div>
        {sheetOpen && sheet}
        {flashView}
      </div>
    );
  }

  // ============ Hochformat: Übersicht, Protokoll, Export ============
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-red-400 mb-1.5">App 2 · Bruch &amp; Personalverbrauch</p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">TYW – Track Your Waste</h1>
          <p className={`text-xs sm:text-sm mt-1.5 ${C.muted}`}>In drei Tipps erfasst, sofort im Bestand gebucht und in Euro bewertet.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {catalog && catalog.locations.length > 1 && (
            <select aria-label="Standort" value={location}
              onChange={(e) => { setLocation(e.target.value); loadReports(e.target.value).catch((err) => setLoadError(err?.message)); }}
              className="min-h-[40px] rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 text-xs text-[#f2efeb]">
              {catalog.locations.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          )}
          {onOpenChat && (
            <button type="button" onClick={() => onOpenChat('TYW Bruch & Verderb')}
              className="min-h-[40px] rounded-[4px] border border-[#10b981]/40 bg-[#10b981]/10 px-3 text-xs font-bold text-[#10b981] hover:bg-[#10b981]/20 flex items-center gap-1.5 cursor-pointer">
              <Bot className="h-3.5 w-3.5" />TYW-Assistent
            </button>
          )}
          <button type="button" onClick={onToggleLandscape}
            className="min-h-[40px] flex items-center gap-2 rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 text-xs font-semibold text-[rgba(242,239,235,0.85)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer">
            <Smartphone className="h-4 w-4 rotate-90" />Blitzmodus
          </button>
          <button type="button" onClick={handleExportCsv} disabled={!reports.length}
            className="min-h-[40px] flex items-center gap-1.5 rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 text-xs font-semibold text-[rgba(242,239,235,0.85)] hover:bg-[rgba(242,239,235,0.08)] disabled:opacity-40 cursor-pointer">
            <FileDown className="h-3.5 w-3.5" />CSV
          </button>
        </div>
      </div>

      {errorBanner}

      {/* Großer Erfassen-Knopf + Kennzahlen */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <button type="button" disabled={!!loadError || loading} onClick={() => setSheetOpen(true)}
          className="md:col-span-1 min-h-[112px] rounded-[8px] bg-[#dc2626] hover:bg-red-500 disabled:opacity-40 flex flex-col items-center justify-center gap-2 text-white shadow-[0_0_40px_rgba(220,38,38,0.2)] active:scale-[0.98] transition-all cursor-pointer">
          <Trash2 className="h-8 w-8" strokeWidth={1.75} />
          <span className="font-display text-xl font-extrabold uppercase tracking-tight">Erfassen</span>
        </button>
        {[
          { label: 'Heute', value: formatGermanCurrency(sumOf(today)), sub: `${today.length} Meldungen` },
          { label: 'Letzte 7 Tage', value: formatGermanCurrency(sumOf(reports)), sub: `${reports.length} Meldungen` },
          { label: 'Teuerster Grund (7 T.)', value: topReason ? topReason[0] : '–', sub: topReason ? formatGermanCurrency(topReason[1]) : 'noch keine Daten' },
        ].map((k) => (
          <div key={k.label} className={`${C.card} p-4`}>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.5)]">{k.label}</p>
            <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-[#f2efeb] truncate">{k.value}</p>
            <p className={`text-xs mt-0.5 ${C.muted}`}>{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Protokoll */}
      <div className={`${C.card} overflow-hidden`}>
        <div className="p-4 border-b border-[rgba(242,239,235,0.08)] flex items-center gap-2.5">
          <h2 className="text-sm font-bold text-[#f2efeb]">Protokoll · letzte 7 Tage</h2>
          <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">· {reports.length} Einträge</span>
          {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[rgba(242,239,235,0.5)]" aria-label="Lädt" />}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111113]/60 border-b border-[rgba(242,239,235,0.1)] font-mono text-[11px] uppercase tracking-wider text-[rgba(242,239,235,0.55)]">
              <tr>
                <th className="py-3 px-4 font-semibold">Zeitpunkt</th>
                <th className="py-3 px-4 font-semibold">Art</th>
                <th className="py-3 px-4 font-semibold">Artikel</th>
                <th className="py-3 px-4 font-semibold text-right">Menge</th>
                <th className="py-3 px-4 font-semibold">Grund</th>
                <th className="py-3 px-4 font-semibold">Erfasser</th>
                <th className="py-3 px-4 font-semibold text-right">Wert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(242,239,235,0.06)]">
              {reports.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-xs text-[rgba(242,239,235,0.45)]">
                  {loading ? 'Lädt …' : 'Keine Meldungen in den letzten 7 Tagen.'}
                </td></tr>
              ) : reports.map((r) => {
                const isWaste = r.report_type === 'waste';
                const v = num(r.total_value);
                return (
                  <tr key={r.id} className={`hover:bg-[rgba(242,239,235,0.03)] ${r.reversed ? 'opacity-50' : ''}`}>
                    <td className="py-3 px-4 font-mono text-[rgba(242,239,235,0.55)] tabular-nums whitespace-nowrap">{formatGermanDateTime(r.occurred_at)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-mono font-bold ${isWaste ? 'bg-red-500/15 text-red-300' : 'bg-amber-500/15 text-amber-400'}`}>
                        {isWaste ? <Trash2 className="h-3 w-3" /> : <Utensils className="h-3 w-3" />}{isWaste ? 'Bruch' : 'Personal'}
                      </span>
                      {r.reversed && <span className="ml-1 inline-flex rounded-[4px] px-2 py-0.5 text-[10px] font-mono font-bold bg-[rgba(242,239,235,0.1)] text-[rgba(242,239,235,0.8)]">Storniert</span>}
                    </td>
                    <td className={`py-3 px-4 font-bold text-[#f2efeb] ${r.reversed ? 'line-through' : ''}`}>{r.article_name}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-red-400 tabular-nums whitespace-nowrap">−{formatGermanNumber(num(r.qty), 3)} {r.unit}</td>
                    <td className="py-3 px-4 text-[rgba(242,239,235,0.7)]">{r.reason_label || '–'}</td>
                    <td className="py-3 px-4 text-[rgba(242,239,235,0.8)]">{r.reported_by || '–'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {v === null ? <span className="text-amber-400">unbewertet</span> : <span className="text-[#f2efeb]">{formatGermanCurrency(v)}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {sheetOpen && sheet}
      {flashView}
    </div>
  );
};
