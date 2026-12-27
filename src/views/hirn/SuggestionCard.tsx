import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { API, ArticleRow, AuthFetch, Options, S, Suggestion, euro, parseQty, showQty } from './shared';
import { formatGermanDate } from '../../utils/formatters';
import { ArticleFields, emptyForm, formBody } from './ArticleEditor';
import { useSave } from './useSave';

const NOT_GOODS = [
  ['deposit', 'Pfand oder Leergut'], ['freight', 'Fracht'], ['discount', 'Rabatt'], ['fee', 'Gebühr'], ['non_stock', 'Ware ohne Bestand'],
] as const;
interface Target { article_id: number; name: string; base_unit: string; last_price: number | string | null; factor: string }
type Mode = 'link' | 'create' | 'ignore';

/** Eine offene Rechnungszeile: vorhandener Artikel, neuer Artikel oder keine Ware */
export const SuggestionCard: React.FC<{
  s: Suggestion; options: Options; authFetch: AuthFetch; onDone: (message: string) => void;
}> = ({ s, options, authFetch, onDone }) => {
  const known: Target[] = s.candidates.map((c) => ({
    article_id: c.article_id, name: c.name, base_unit: c.base_unit, last_price: c.last_price,
    // Den gelesenen Inhalt nur übernehmen, wenn er zur Einheit des Artikels passt
    factor: showQty(c.base_qty_per_invoice_unit ?? (c.base_unit === s.new_article.base_unit ? s.new_article.base_qty_per_invoice_unit : null)),
  }));
  const [mode, setMode] = useState<Mode>(s.ignore_as ? 'ignore' : known.length ? 'link' : 'create');
  const [target, setTarget] = useState<Target | null>(known[0] || null);
  const [factor, setFactor] = useState(known[0]?.factor ?? '');
  const [form, setForm] = useState(() => emptyForm({ name: s.new_article.name, category: s.new_article.category, base_unit: s.new_article.base_unit }));
  const [newFactor, setNewFactor] = useState(showQty(s.new_article.base_qty_per_invoice_unit));
  const [lineType, setLineType] = useState(s.ignore_as || 'non_stock');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<ArticleRow[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const { saving, run, reset, notice } = useSave();
  const clear = () => { setProblem(null); reset(); };

  useEffect(() => {
    if (query.trim().length < 2) { setHits([]); return; }
    let live = true;
    const t = setTimeout(() => {
      authFetch(`${API}?${new URLSearchParams({ search: query.trim() })}`)
        .then((r: ArticleRow[]) => live && setHits(r.filter((a) => a.kind === 'stock').slice(0, 6)))
        .catch((e) => live && setProblem(e.message));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [query, authFetch]);

  const pick = (t: Target) => { setTarget(t); setFactor(t.factor); setQuery(''); clear(); };
  const unitLabel = s.qty_unit || 'Einheit';
  const f = parseQty(mode === 'create' ? newFactor : factor);
  const baseUnit = mode === 'create' ? form.base_unit : target?.base_unit;
  const price = f && Number(s.qty) ? Math.abs(Number(s.line_total_net)) / (Math.abs(Number(s.qty)) * f) : null;

  const save = () => {
    clear();
    let body: Record<string, unknown>;
    if (mode === 'ignore') body = { line_type: lineType };
    else {
      if (mode === 'link' && !target) return setProblem('Bitte einen Artikel wählen.');
      if (!f) return setProblem(`Bitte eintragen, wie viel ${baseUnit} in 1 ${unitLabel} steckt.`);
      if (mode === 'link') body = { article_id: target!.article_id, base_qty_per_invoice_unit: f };
      else {
        const { body: article, problem: p } = formBody(form);
        if (!article) return setProblem(p!);
        body = { article, base_qty_per_invoice_unit: f };
      }
    }
    run(async (confirm, key) => {
      const r = await authFetch(`${API}/suggestions/decide`, {
        method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify({ line_id: s.line_id, action: mode, ...body, confirm }),
      });
      const ready = r.invoices_ready_to_post.map((i: { invoice_number: string }) => i.invoice_number).join(', ');
      onDone((mode === 'ignore' ? `„${s.raw_text}“ zählt nicht als Ware` : mode === 'create' ? `„${form.name.trim()}“ angelegt` : `„${s.raw_text}“ zugeordnet`)
        + (ready ? `. Fertig zugeordnet: Rechnung ${ready}` : ''));
    });
  };

  const amount = (value: string, onChange: (v: string) => void) => (
    <div>
      <label className={S.label} htmlFor={`f-${s.line_id}`}>Wie viel steckt in 1 {unitLabel}?</label>
      <div className="flex items-center gap-2 text-sm">
        <input id={`f-${s.line_id}`} className={`${S.input} !w-28 text-right`} inputMode="decimal" value={value}
          onChange={(e) => { onChange(e.target.value); clear(); }} />
        <span>{baseUnit}</span>
        {price !== null && (
          <span className={S.muted}>
            ergibt <strong className="text-[#f2efeb]">{euro(price)}</strong> je {baseUnit}
            {mode === 'link' && target?.last_price != null && <>, zuletzt {euro(target.last_price)}</>}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <article className={`${S.card} p-4 sm:p-5 space-y-4`}>
      <div>
        <h2 className="font-bold text-[#f2efeb] break-words">{s.raw_text}{s.pack_text && <span className={`font-normal ${S.muted}`}> · {s.pack_text}</span>}</h2>
        <p className={`text-sm ${S.muted}`}>
          {s.supplier}, {formatGermanDate(s.invoice_date)} · {showQty(s.qty)} {s.qty_unit || '×'} für {euro(s.line_total_net)} netto
          {s.line_count > 1 && ` · steht auf ${s.line_count} offenen Zeilen`}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-[8px] bg-[#111113] p-1" role="radiogroup" aria-label="Was ist das?">
        {([['link', 'Kenne ich'], ['create', 'Neuer Artikel'], ['ignore', 'Keine Ware']] as [Mode, string][]).map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => { setMode(m); clear(); }}
            className={`min-h-[44px] rounded-[6px] px-2 text-sm font-bold cursor-pointer ${mode === m ? 'bg-[rgba(242,239,235,0.14)] text-[#f2efeb]' : S.muted}`}>{label}</button>
        ))}
      </div>

      {mode === 'link' && (
        <div className="space-y-4">
          <div className="space-y-2">
            {[...known, ...(target && !known.some((k) => k.article_id === target.article_id) ? [target] : [])].map((k) => (
              <label key={k.article_id} className={`flex items-center gap-3 min-h-[44px] rounded-[6px] border px-3 text-sm cursor-pointer ${target?.article_id === k.article_id ? 'border-[#10b981] bg-[#10b981]/10' : 'border-[rgba(242,239,235,0.14)]'}`}>
                <input type="radio" name={`t-${s.line_id}`} className="h-4 w-4 accent-[#10b981]" checked={target?.article_id === k.article_id} onChange={() => pick(k)} />
                <span className="font-semibold text-[#f2efeb]">{k.name}</span>
              </label>
            ))}
            <div className="relative">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-[rgba(242,239,235,0.5)]" />
              <input type="search" aria-label="Anderen Artikel suchen" placeholder="Anderen Artikel suchen" className={`${S.input} !pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {hits.length > 0 && (
              <ul className="rounded-[6px] border border-[rgba(242,239,235,0.14)] divide-y divide-[rgba(242,239,235,0.08)]">
                {hits.map((a) => (
                  <li key={a.id}><button type="button" className="w-full min-h-[44px] px-3 text-left text-sm font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.07)] cursor-pointer"
                    onClick={() => pick({ article_id: a.id, name: a.name, base_unit: a.base_unit, last_price: a.last_price,
                      factor: a.base_unit === s.new_article.base_unit ? showQty(s.new_article.base_qty_per_invoice_unit) : '' })}>{a.name}</button></li>
                ))}
              </ul>
            )}
          </div>
          {target && amount(factor, setFactor)}
        </div>
      )}
      {mode === 'create' && (
        <div className="space-y-4">
          <ArticleFields form={form} options={options} compact disabled={saving}
            onChange={(n) => { if (n.base_unit !== form.base_unit) setNewFactor(n.base_unit === s.new_article.base_unit ? showQty(s.new_article.base_qty_per_invoice_unit) : ''); setForm(n); clear(); }} />
          {amount(newFactor, setNewFactor)}
        </div>
      )}
      {mode === 'ignore' && (
        <div>
          <label className={S.label} htmlFor={`i-${s.line_id}`}>Was ist es stattdessen?</label>
          <select id={`i-${s.line_id}`} className={S.input} value={lineType} onChange={(e) => { setLineType(e.target.value); clear(); }}>
            {NOT_GOODS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </div>
      )}
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
      {notice}
      <button type="button" className={S.primary} disabled={saving} onClick={save}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {mode === 'link' ? 'Zuordnen' : mode === 'create' ? 'Artikel anlegen' : 'Als keine Ware merken'}
      </button>
    </article>
  );
};
