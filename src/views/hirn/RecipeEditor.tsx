import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import { ArticleRow, AuthFetch, Options, RECIPES, RecipeDetail, RecipeVersion, S, euro, parseQty, showQty } from './shared';
import { useSave } from './useSave';

interface Line { key: number; article_id: number | null; name: string; qty: string; unit: string; is_swappable: boolean; note: string | null }
interface Form { output_qty: string; output_unit: string; is_estimate: boolean; note: string; lines: Line[] }
type Kind = 'dish' | 'preparation' | 'existing';

let lineKey = 0;
const emptyLine = (): Line => ({ key: ++lineKey, article_id: null, name: '', qty: '', unit: 'g', is_swappable: false, note: null });
const emptyForm = (output_qty = '1', output_unit = 'stk'): Form => ({ output_qty, output_unit, is_estimate: false, note: '', lines: [emptyLine()] });
const toForm = (v: RecipeVersion): Form => ({
  output_qty: showQty(v.output_qty), output_unit: v.output_unit, is_estimate: v.is_estimate, note: v.note || '',
  lines: v.lines.map((l) => ({ key: ++lineKey, article_id: l.article_id, name: l.name, qty: showQty(l.qty), unit: l.unit, is_swappable: l.is_swappable, note: l.note })),
});
/** In der Küche wird in g und ml gewogen, auch wenn der Bestand in kg und l geführt wird */
const kitchenUnit = (base: string) => ({ kg: 'g', l: 'ml' } as Record<string, string>)[base] || base;
const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Artikel per Namen suchen und antippen */
const ArticlePicker: React.FC<{ id: string; label: string; value: string; articles: ArticleRow[]; onPick: (a: ArticleRow) => void }> = ({ id, label, value, articles, onPick }) => {
  const [text, setText] = useState<string | null>(null);      // null = nicht am Suchen
  const words = (text || '').toLowerCase().split(/\s+/).filter(Boolean);
  const hits = text === null ? [] : articles.filter((a) => words.every((w) => `${a.name} ${a.external_code || ''}`.toLowerCase().includes(w))).slice(0, 8);
  return (
    <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setText(null); }}>
      <input id={id} aria-label={label} className={S.input} placeholder="Artikel suchen" autoComplete="off" value={text ?? value}
        onFocus={() => setText('')} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') setText(null); if (e.key === 'Enter' && hits[0]) { e.preventDefault(); onPick(hits[0]); setText(null); } }} />
      {text !== null && (
        <ul className="mt-1 rounded-[6px] border border-[rgba(242,239,235,0.18)] bg-[#111113] divide-y divide-[rgba(242,239,235,0.08)]">
          {value && !text && <li className={`px-3 py-2 text-xs ${S.muted}`}>Bisher: {value}</li>}
          {hits.map((a) => (
            <li key={a.id}>
              <button type="button" className="w-full min-h-[44px] px-3 py-2 text-left text-sm text-[#f2efeb] hover:bg-[rgba(242,239,235,0.07)] cursor-pointer"
                onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(a); setText(null); }}>
                {a.name}{a.kind === 'prepared' && <span className={S.muted}> · Zubereitung</span>}
              </button>
            </li>
          ))}
          {hits.length === 0 && <li className={`px-3 py-2 text-sm ${S.muted}`}>Kein Artikel gefunden. Neue Artikel im Reiter „Artikel“ anlegen.</li>}
        </ul>
      )}
    </div>
  );
};

export const RecipeEditor: React.FC<{
  articleId: number | null; articles: ArticleRow[]; options: Options; authFetch: AuthFetch;
  onClose: () => void; onOpen: (id: number) => void; onSaved: (message: string) => void;
}> = ({ articleId, articles, options, authFetch, onClose, onOpen, onSaved }) => {
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [form, setForm] = useState<Form>(emptyForm());
  const [kind, setKind] = useState<Kind>('dish');
  const [name, setName] = useState('');
  const [baseUnit, setBaseUnit] = useState('kg');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { saving, run, reset, notice } = useSave();
  const readOnly = !options.can_edit;
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  const show = (r: RecipeDetail) => {
    const v = r.draft || r.approved;
    setRecipe(r); setForm(v ? toForm(v) : emptyForm('1', r.base_unit));
  };
  useEffect(() => {
    if (articleId === null) return;
    authFetch(`${RECIPES}/${articleId}`).then((r) => live.current && show(r)).catch((e) => live.current && setLoadError(e.message));
  }, [articleId, authFetch]);

  const choices = useMemo(() => articles.filter((a) => a.is_active && a.id !== articleId && a.category !== 'dish'), [articles, articleId]);
  const change = (patch: Partial<Form>) => { setForm((f) => ({ ...f, ...patch })); setProblem(null); reset(); };
  const setLine = (key: number, patch: Partial<Line>) => change({ lines: form.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) });
  const pickKind = (k: Kind) => { setKind(k); change(k === 'dish' ? { output_qty: '1', output_unit: 'stk' } : { output_unit: kitchenUnit(baseUnit) }); };
  const unitName = (code: string) => options.units.find((u) => u.code === code)?.name || code;

  const save = (approve: boolean) => {
    const lines = form.lines.filter((l) => l.article_id !== null || l.qty.trim());
    const output = parseQty(form.output_qty);
    const fail = !recipe && !name.trim() ? 'Bitte einen Namen eintragen.'
      : !output ? 'Bitte eintragen, wie viel das Rezept ergibt.'
      : !lines.length ? 'Bitte mindestens eine Zutat eintragen.'
      : lines.some((l) => l.article_id === null) ? 'Bitte bei jeder Zutat einen Artikel aus der Liste antippen.'
      : lines.some((l) => !parseQty(l.qty)) ? 'Bitte bei jeder Zutat eine Menge eintragen.'
      : new Set(lines.map((l) => l.article_id)).size < lines.length ? 'Eine Zutat steht doppelt im Rezept. Bitte zusammenfassen.' : null;
    if (fail) { setProblem(fail); return; }
    setProblem(null);
    const body = {
      output_qty: output, output_unit: form.output_unit, is_estimate: form.is_estimate, note: form.note.trim() || null, approve,
      lines: lines.map((l) => ({ article_id: l.article_id, qty: parseQty(l.qty), unit: l.unit, is_swappable: l.is_swappable, note: l.note })),
    };
    run(async (confirm, key) => {
      const r: RecipeDetail = recipe
        ? await authFetch(`${RECIPES}/${recipe.article_id}`, { method: 'PUT', body: JSON.stringify({ ...body, seen_version_id: recipe.seen_version_id }) })
        : await authFetch(RECIPES, {
          method: 'POST', headers: { 'Idempotency-Key': key },
          body: JSON.stringify({ name: name.trim(), type: kind, base_unit: kind === 'dish' ? 'stk' : baseUnit, recipe: body, confirm }),
        });
      show(r);
      onSaved(approve ? `„${r.name}“ gilt ab jetzt` : `„${r.name}“ als Entwurf gespeichert`);
    });
  };

  const back = <button type="button" className={S.ghost} onClick={onClose}><ArrowLeft className="h-4 w-4" />Zur Liste</button>;
  if (articleId !== null && !recipe) {
    return (
      <div className="space-y-4">{back}
        {loadError ? <p role="alert" className="text-sm text-red-300">{loadError}</p>
          : <p className={`flex items-center gap-2 text-sm ${S.muted}`}><Loader2 className="h-4 w-4 animate-spin" />Rezept wird geladen</p>}
      </div>
    );
  }
  const shown = recipe?.draft || recipe?.approved || null;
  const isDish = recipe ? recipe.type === 'dish' : kind === 'dish';
  const editable = recipe || kind !== 'existing';
  return (
    <div className="max-w-3xl space-y-6">
      {back}
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#f2efeb]">{recipe ? recipe.name : 'Neues Rezept'}</h1>
        {recipe && (
          <p className={`mt-1 text-sm ${S.muted}`}>
            {isDish ? 'Gericht' : recipe.kind === 'stock' ? 'Zubereitung mit eigenem Bestand' : 'Zubereitung'}
            {shown && <> · Wareneinsatz {shown.cost_per_base_unit === null ? `unbekannt, es fehlt der Preis oder die Umrechnung für ${shown.lines.filter((l) => l.cost === null).map((l) => l.name).join(', ') || 'die Ergebnismenge'}` : `${euro(shown.cost_per_base_unit)} je ${unitName(recipe.base_unit)}`}</>}
          </p>
        )}
      </div>

      {recipe?.draft && (
        <div className="rounded-[8px] border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 space-y-1">
          <p className="font-semibold">{recipe.approved ? 'Das ist ein Entwurf. Es gilt weiter das bisherige Rezept.' : 'Das ist ein Entwurf. Er bucht noch nichts ab.'}</p>
          {recipe.draft.problems.map((p) => <p key={p.detail}>{p.detail}</p>)}
        </div>
      )}
      {!recipe?.draft && shown && shown.problems.length > 0 && (
        <div role="alert" className="rounded-[8px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {shown.problems.map((p) => <p key={p.detail}>{p.detail}</p>)}
        </div>
      )}

      {!recipe && (
        <div className={`${S.card} p-4 sm:p-5 space-y-4`}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="group" aria-label="Was wird angelegt?">
            {([['dish', 'Gericht', 'Wird verkauft'], ['preparation', 'Zubereitung', 'Zwischenschritt ohne Bestand'], ['existing', 'Für einen Artikel', 'Sauce oder Mix mit Bestand']] as const).map(([k, t, d]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}
                className={`${S.ghost} !flex-col !items-start !gap-0 py-2 ${kind === k ? '!border-[#10b981] bg-[rgba(16,185,129,0.12)]' : ''}`}>
                <span>{t}</span><span className={`text-xs font-normal ${S.muted}`}>{d}</span>
              </button>
            ))}
          </div>
          {kind === 'existing' ? (
            <div>
              <label className={S.label} htmlFor="rec-article">Artikel, der hergestellt wird</label>
              <ArticlePicker id="rec-article" label="Artikel, der hergestellt wird" value="" articles={choices.filter((a) => a.kind === 'stock')} onPick={(a) => onOpen(a.id)} />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={kind === 'dish' ? 'sm:col-span-3' : 'sm:col-span-2'}>
                <label className={S.label} htmlFor="rec-name">Name</label>
                <input id="rec-name" className={S.input} maxLength={200} value={name} onChange={(e) => { setName(e.target.value); setProblem(null); reset(); }} />
              </div>
              {kind === 'preparation' && (
                <div>
                  <label className={S.label} htmlFor="rec-base">Wird gemessen in</label>
                  <select id="rec-base" className={S.input} value={baseUnit} onChange={(e) => { setBaseUnit(e.target.value); change({ output_unit: kitchenUnit(e.target.value) }); }}>
                    <option value="kg">Gewicht (g, kg)</option><option value="l">Flüssigkeit (ml, l)</option><option value="stk">Stück</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {editable && (
        <fieldset disabled={readOnly || saving} className={`${S.card} p-4 sm:p-5 space-y-5`}>
          {!(isDish && form.output_qty === '1' && form.output_unit === 'stk') && (
            <div>
              <label className={S.label} htmlFor="rec-out">Das Rezept ergibt</label>
              <div className="flex gap-2 max-w-xs">
                <input id="rec-out" className={`${S.input} !w-28 text-right`} inputMode="decimal" value={form.output_qty} onChange={(e) => change({ output_qty: e.target.value })} />
                <UnitSelect label="Einheit der Ergebnismenge" value={form.output_unit} options={options} onChange={(output_unit) => change({ output_unit })} />
              </div>
            </div>
          )}
          <div>
            <h2 className="font-bold text-[#f2efeb]">Zutaten{isDish ? ' für 1 Portion' : ''}</h2>
            <ul className="mt-2 divide-y divide-[rgba(242,239,235,0.08)]">
              {form.lines.map((l, i) => (
                <li key={l.key} className="py-3 grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_auto] gap-2 items-start">
                  <div className="col-span-2 sm:col-span-1">
                    <ArticlePicker id={`rec-line-${l.key}`} label={`Zutat ${i + 1}`} value={l.name} articles={choices}
                      onPick={(a) => setLine(l.key, { article_id: a.id, name: a.name, unit: kitchenUnit(a.base_unit) })} />
                  </div>
                  <div className="flex gap-2">
                    <input aria-label={`Menge ${l.name || `Zutat ${i + 1}`}`} className={`${S.input} !w-24 text-right`} inputMode="decimal" value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} />
                    <UnitSelect label={`Einheit ${l.name || `Zutat ${i + 1}`}`} value={l.unit} options={options} onChange={(unit) => setLine(l.key, { unit })} />
                  </div>
                  <button type="button" aria-label={`${l.name || `Zutat ${i + 1}`} entfernen`} className={`${S.ghost} !px-2.5`} onClick={() => change({ lines: form.lines.filter((x) => x.key !== l.key) })}><Trash2 className="h-4 w-4" /></button>
                  {isDish && (
                    <label className={`col-span-2 sm:col-span-3 flex items-center gap-2 min-h-[32px] text-xs ${S.muted}`}>
                      <input type="checkbox" className="h-4 w-4 accent-[#10b981]" checked={l.is_swappable} onChange={(e) => setLine(l.key, { is_swappable: e.target.checked })} />Gast darf tauschen
                    </label>
                  )}
                </li>
              ))}
            </ul>
            <button type="button" className={S.ghost} onClick={() => change({ lines: [...form.lines, emptyLine()] })}><Plus className="h-4 w-4" />Zutat</button>
          </div>
          <label className="flex items-center gap-2 min-h-[44px] text-sm"><input type="checkbox" className="h-5 w-5 accent-[#10b981]" checked={form.is_estimate} onChange={(e) => change({ is_estimate: e.target.checked })} />Menge oder Ausbeute ist nur geschätzt</label>
          <div>
            <label className={S.label} htmlFor="rec-note">Notiz</label>
            <textarea id="rec-note" rows={2} maxLength={2000} className={`${S.input} py-2`} value={form.note} onChange={(e) => change({ note: e.target.value })} />
          </div>
          {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
          {notice}
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={S.primary} onClick={() => save(true)}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Speichern, gilt ab jetzt</button>
              <button type="button" className={S.ghost} onClick={() => save(false)}>Als Entwurf speichern</button>
            </div>
          )}
        </fieldset>
      )}

      {recipe && recipe.used_in.length > 0 && (
        <section className={`${S.card} p-4 sm:p-5`}>
          <h2 className="font-bold text-[#f2efeb] mb-1">Steckt in</h2>
          <p className={`text-sm ${S.muted}`}>{recipe.used_in.map((u) => u.name).join(', ')}</p>
        </section>
      )}
      {recipe && recipe.history.length > 0 && (
        <section className={`${S.card} p-4 sm:p-5`}>
          <h2 className="font-bold text-[#f2efeb] mb-1">Verlauf</h2>
          <ul className="text-sm divide-y divide-[rgba(242,239,235,0.08)]">
            {recipe.history.map((h) => (
              <li key={h.id} className="py-2 flex justify-between gap-3">
                <span className={S.muted}>{when(h.saved_at)} · {h.saved_by || 'unbekannt'}</span>
                <span>{({ approved: 'gültig', draft: 'Entwurf', archived: 'ersetzt' } as Record<string, string>)[h.status] || h.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const UnitSelect: React.FC<{ label: string; value: string; options: Options; onChange: (unit: string) => void }> = ({ label, value, options, onChange }) => (
  <select aria-label={label} className={`${S.input} !w-32`} value={value} onChange={(e) => onChange(e.target.value)}>
    {options.units.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
  </select>
);
