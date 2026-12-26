import React, { useEffect, useState } from 'react';
import { ArrowLeft, Archive, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { API, ArticleDetail, AuthFetch, Options, S, Variant, euro, parseQty, showQty } from './shared';
import { formatGermanDate } from '../../utils/formatters';
import { useSave } from './useSave';

export interface ArticleForm {
  name: string; category: string; base_unit: string; storage_area: string; product_group: string;
  min_stock_qty: string; notes: string; units: { unit: string; qty: string }[];
}
export const emptyForm = (preset: Partial<ArticleForm> = {}): ArticleForm => ({
  name: '', category: 'food', base_unit: 'kg', storage_area: '', product_group: '', min_stock_qty: '', notes: '', units: [], ...preset,
});
const toForm = (a: ArticleDetail): ArticleForm => ({
  name: a.name, category: a.category, base_unit: a.base_unit, storage_area: a.storage_area || '',
  product_group: a.product_group || '', min_stock_qty: showQty(a.min_stock_qty), notes: a.notes || '',
  units: a.units.map((u) => ({ unit: u.unit, qty: showQty(u.base_qty_per_unit) })),
});

/** Formular -> Daten fürs Hirn, oder ein Text, was noch fehlt */
export function formBody(f: ArticleForm): { body?: Record<string, unknown>; problem?: string } {
  if (!f.name.trim()) return { problem: 'Bitte einen Namen eintragen.' };
  const min = f.min_stock_qty.trim() ? parseQty(f.min_stock_qty) : null;
  if (f.min_stock_qty.trim() && min === null) return { problem: 'Der Mindestbestand ist keine Zahl.' };
  const units = f.units.map((u) => ({ unit: u.unit, base_qty_per_unit: parseQty(u.qty) }));
  if (units.some((u) => !u.unit || !u.base_qty_per_unit)) return { problem: 'Bitte jede Zähleinheit mit Inhalt ausfüllen oder entfernen.' };
  return {
    body: {
      name: f.name.trim(), category: f.category, base_unit: f.base_unit, storage_area: f.storage_area || null,
      product_group: f.product_group.trim() || null, min_stock_qty: min, notes: f.notes.trim() || null, units,
    },
  };
}

export const ArticleFields: React.FC<{
  form: ArticleForm; onChange: (f: ArticleForm) => void; options: Options; baseUnitLocked?: boolean; disabled?: boolean; compact?: boolean;
}> = ({ form, onChange, options, baseUnitLocked, disabled, compact }) => {
  const set = (patch: Partial<ArticleForm>) => onChange({ ...form, ...patch });
  const baseDim = options.units.find((u) => u.code === form.base_unit)?.dimension;
  const unitName = (code: string) => options.units.find((u) => u.code === code)?.name || code;
  // Was das Hirn selbst umrechnet (g in kg), braucht keine Zähleinheit
  const countUnits = options.units.filter((u) => u.code !== form.base_unit && (u.dimension === 'pack' || u.dimension !== baseDim));
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <div>
        <label className={S.label} htmlFor="art-name">Name</label>
        <input id="art-name" className={S.input} value={form.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className={S.label} htmlFor="art-base">Bestand wird geführt in</label>
          <select id="art-base" className={S.input} value={form.base_unit} disabled={baseUnitLocked} onChange={(e) => set({ base_unit: e.target.value, units: [] })}>
            {options.units.filter((u) => ['kg', 'l', 'stk'].includes(u.code) || u.code === form.base_unit)
              .map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
          </select>
          {baseUnitLocked && <p className={`mt-1 text-xs ${S.muted}`}>Fest, weil der Artikel schon benutzt wird.</p>}
        </div>
        <div>
          <label className={S.label} htmlFor="art-cat">Kategorie</label>
          <select id="art-cat" className={S.input} value={form.category} onChange={(e) => set({ category: e.target.value })}>
            {options.categories.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={S.label} htmlFor="art-area">Lagerbereich</label>
          <select id="art-area" className={S.input} value={form.storage_area} onChange={(e) => set({ storage_area: e.target.value })}>
            <option value="">Noch offen</option>
            {options.storage_areas.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </div>
      </div>
      {!compact && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={S.label} htmlFor="art-group">Warengruppe</label>
              <input id="art-group" className={S.input} list="art-groups" value={form.product_group} onChange={(e) => set({ product_group: e.target.value })} />
              <datalist id="art-groups">{options.product_groups.map((g) => <option key={g} value={g} />)}</datalist>
            </div>
            <div>
              <label className={S.label} htmlFor="art-min">Mindestbestand in {unitName(form.base_unit)}</label>
              <input id="art-min" className={S.input} inputMode="decimal" value={form.min_stock_qty} onChange={(e) => set({ min_stock_qty: e.target.value })} />
            </div>
          </div>
          <div>
            <span className={S.label}>Zähleinheiten für Inventur und Bruch</span>
            <div className="space-y-2">
              {form.units.map((u, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <span>1</span>
                  <select aria-label="Zähleinheit" className={`${S.input} min-w-0 flex-1`} value={u.unit}
                    onChange={(e) => set({ units: form.units.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)) })}>
                    <option value="">Einheit</option>
                    {countUnits.filter((c) => c.code === u.unit || !form.units.some((x) => x.unit === c.code))
                      .map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                  <span>=</span>
                  <input aria-label="Inhalt" className={`${S.input} !w-24 text-right`} inputMode="decimal" value={u.qty}
                    onChange={(e) => set({ units: form.units.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)) })} />
                  <span className="w-7">{form.base_unit}</span>
                  <button type="button" aria-label="Zähleinheit entfernen" className={`${S.ghost} !px-2.5`}
                    onClick={() => set({ units: form.units.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              <button type="button" className={S.ghost} onClick={() => set({ units: [...form.units, { unit: '', qty: '' }] })}>
                <Plus className="h-4 w-4" />Zähleinheit
              </button>
            </div>
          </div>
          <div>
            <label className={S.label} htmlFor="art-notes">Notiz</label>
            <textarea id="art-notes" rows={2} maxLength={2000} className={`${S.input} py-2`} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>
        </>
      )}
    </fieldset>
  );
};

const SOURCES: Record<string, string> = { invoice: 'Rechnung', production: 'Produktion', manual: 'von Hand', import: 'Übernahme' };

export const ArticleEditor: React.FC<{
  articleId: number | null; options: Options; authFetch: AuthFetch; onClose: () => void; onSaved: (message: string) => void;
}> = ({ articleId, options, authFetch, onClose, onSaved }) => {
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [form, setForm] = useState<ArticleForm>(emptyForm());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [variant, setVariant] = useState<Variant | 'new' | null>(null);
  const { saving, run, reset, notice } = useSave();
  const readOnly = !options.can_edit;

  const show = (a: ArticleDetail) => { setArticle(a); setForm(toForm(a)); };
  useEffect(() => {
    if (articleId === null) return;
    let live = true;
    authFetch(`${API}/${articleId}`).then((a) => live && show(a)).catch((e) => live && setLoadError(e.message));
    return () => { live = false; };
  }, [articleId, authFetch]);

  const change = (f: ArticleForm) => { setForm(f); setProblem(null); reset(); };
  const save = () => {
    const { body, problem: p } = formBody(form);
    if (!body) { setProblem(p!); return; }
    run(async (confirm, key) => {
      const a: ArticleDetail = article
        ? await authFetch(`${API}/${article.id}`, { method: 'PATCH', body: JSON.stringify({ ...body, updated_at: article.updated_at, confirm }) })
        : await authFetch(API, { method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify({ ...body, confirm }) });
      show(a);
      onSaved(article ? `„${a.name}“ gespeichert` : `„${a.name}“ angelegt als ${a.external_code}`);
    });
  };
  const setActive = (is_active: boolean) => run(async (confirm) => {
    const a: ArticleDetail = await authFetch(`${API}/${article!.id}`, {
      method: 'PATCH', body: JSON.stringify({ is_active, updated_at: article!.updated_at, confirm }),
    });
    show(a);
    onSaved(is_active ? `„${a.name}“ ist wieder aktiv` : `„${a.name}“ ist stillgelegt`);
  });

  if (articleId !== null && !article) {
    return (
      <div className="space-y-4">
        <button type="button" className={S.ghost} onClick={onClose}><ArrowLeft className="h-4 w-4" />Zur Liste</button>
        {loadError ? <p role="alert" className="text-sm text-red-300">{loadError}</p>
          : <p className={`flex items-center gap-2 text-sm ${S.muted}`}><Loader2 className="h-4 w-4 animate-spin" />Artikel wird geladen</p>}
      </div>
    );
  }
  return (
    <div className="max-w-3xl space-y-6">
      <button type="button" className={S.ghost} onClick={onClose}><ArrowLeft className="h-4 w-4" />Zur Liste</button>
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#f2efeb]">{article ? article.name : 'Neuer Artikel'}</h1>
        <p className={`mt-1 text-sm ${S.muted}`}>
          {article ? <>{article.external_code}{!article.is_active && ' · stillgelegt'} · letzter Preis {article.last_price === null ? 'unbekannt' : `${euro(article.last_price)} je ${article.base_unit}`}</>
            : 'Die Artikelnummer vergibt das Hirn beim Speichern.'}
        </p>
      </div>
      <div className={`${S.card} p-4 sm:p-5 space-y-4`}>
        <ArticleFields form={form} onChange={change} options={options} baseUnitLocked={article?.base_unit_locked} disabled={readOnly || saving} />
        {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
        {!variant && notice}
        {!readOnly && (
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" className={S.primary} disabled={saving} onClick={save}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Speichern</button>
            {article && (article.is_active
              ? <button type="button" className={S.ghost} disabled={saving} onClick={() => setActive(false)}><Archive className="h-4 w-4" />Stilllegen</button>
              : <button type="button" className={S.ghost} disabled={saving} onClick={() => setActive(true)}><RotateCcw className="h-4 w-4" />Wieder aktivieren</button>)}
          </div>
        )}
      </div>

      {article && article.kind === 'stock' && (
        <section className={`${S.card} p-4 sm:p-5 space-y-3`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-[#f2efeb]">Einkauf</h2>
            {!readOnly && article.is_active && !variant && <button type="button" className={S.ghost} onClick={() => { reset(); setVariant('new'); }}><Plus className="h-4 w-4" />Lieferant</button>}
          </div>
          {article.variants.length === 0 && !variant && <p className={`text-sm ${S.muted}`}>Noch kein Lieferant hinterlegt.</p>}
          <ul className="divide-y divide-[rgba(242,239,235,0.08)]">
            {article.variants.map((v) => (
              <li key={v.id} className={`py-3 flex items-start justify-between gap-3 text-sm ${v.is_active ? '' : 'opacity-60'}`}>
                <div className="min-w-0">
                  <p className="font-semibold text-[#f2efeb]">{v.supplier}{v.is_preferred && ' · bevorzugt'}{!v.is_active && ' · stillgelegt'}</p>
                  <p className={`${S.muted} break-words`}>
                    1 {options.units.find((u) => u.code === v.pack_unit)?.name || 'Rechnungseinheit'} = {showQty(v.base_qty_per_pack)} {article.base_unit}
                    {v.supplier_sku && ` · Nr. ${v.supplier_sku}`}{v.supplier_item_name && ` · ${v.supplier_item_name}`}
                  </p>
                </div>
                {!readOnly && <button type="button" className={S.ghost} onClick={() => { reset(); setVariant(v); }}>Ändern</button>}
              </li>
            ))}
          </ul>
          {variant && (
            <VariantForm key={variant === 'new' ? 'new' : variant.id} variant={variant === 'new' ? null : variant} article={article} options={options} saving={saving} notice={notice}
              onCancel={() => { reset(); setVariant(null); }}
              onSave={(body) => run(async (confirm, key) => {
                const url = `${API}/${article.id}/variants`;
                const a: ArticleDetail = variant === 'new'
                  ? await authFetch(url, { method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify(body) })
                  : await authFetch(`${url}/${variant.id}`, { method: 'PATCH', body: JSON.stringify({ ...body, updated_at: variant.updated_at, confirm }) });
                setArticle(a);          // Eingaben oben im Formular bleiben stehen
                setVariant(null);
                onSaved('Einkauf gespeichert');
              })} />
          )}
        </section>
      )}

      {article && article.prices.length > 0 && (
        <section className={`${S.card} p-4 sm:p-5`}>
          <h2 className="font-bold text-[#f2efeb] mb-2">Letzte Preise je {article.base_unit}</h2>
          <ul className="text-sm divide-y divide-[rgba(242,239,235,0.08)]">
            {article.prices.map((p, i) => (
              <li key={i} className="py-2 flex justify-between gap-3">
                <span className={S.muted}>{formatGermanDate(p.price_date)} · {p.supplier || SOURCES[p.source] || p.source}</span>
                <span className="tabular-nums font-semibold text-[#f2efeb]">{euro(p.price)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const VariantForm: React.FC<{
  variant: Variant | null; article: ArticleDetail; options: Options; saving: boolean; notice: React.ReactNode;
  onCancel: () => void; onSave: (body: Record<string, unknown>) => void;
}> = ({ variant, article, options, saving, notice, onCancel, onSave }) => {
  const [supplier, setSupplier] = useState(variant ? String(variant.supplier_id) : '');
  const [sku, setSku] = useState(variant?.supplier_sku || '');
  const [itemName, setItemName] = useState(variant?.supplier_item_name || '');
  const [pack, setPack] = useState(variant?.pack_unit || '');
  const [qty, setQty] = useState(showQty(variant?.base_qty_per_pack));
  const [preferred, setPreferred] = useState(variant?.is_preferred || false);
  const [active, setActive] = useState(variant?.is_active ?? true);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = () => {
    const q = parseQty(qty);
    if (!supplier) return setProblem('Bitte einen Lieferanten wählen.');
    if (!q) return setProblem('Bitte den Inhalt als Zahl eintragen.');
    setProblem(null);
    onSave({
      ...(variant ? { is_active: active } : { supplier_id: Number(supplier) }),
      supplier_sku: sku.trim() || null, supplier_item_name: itemName.trim() || null, pack_unit: pack || null,
      // Unverändert nicht mitschicken: die Anzeige ist gerundet
      ...(variant && qty === showQty(variant.base_qty_per_pack) ? {} : { base_qty_per_pack: q }), is_preferred: preferred,
    });
  };
  return (
    <fieldset disabled={saving} className="rounded-[8px] border border-[rgba(242,239,235,0.14)] p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={S.label} htmlFor="var-sup">Lieferant</label>
          {variant ? <p className="min-h-[44px] flex items-center text-sm text-[#f2efeb]">{variant.supplier}</p> : (
            <select id="var-sup" className={S.input} value={supplier} onChange={(e) => setSupplier(e.target.value)}>
              <option value="">Bitte wählen</option>
              {options.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>
        <div>
          <label className={S.label} htmlFor="var-sku">Artikelnummer beim Lieferanten</label>
          <input id="var-sku" className={S.input} value={sku} onChange={(e) => setSku(e.target.value)} />
        </div>
        <div>
          <label className={S.label} htmlFor="var-name">Name auf der Rechnung</label>
          <input id="var-name" className={S.input} value={itemName} onChange={(e) => setItemName(e.target.value)} />
        </div>
        <div>
          <span className={S.label}>Gebinde und Inhalt</span>
          <div className="flex items-center gap-2 text-sm">
            <span>1</span>
            <select aria-label="Gebinde" className={`${S.input} min-w-0 flex-1`} value={pack} onChange={(e) => setPack(e.target.value)}>
              <option value="">Rechnungseinheit</option>
              {options.units.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
            </select>
            <span>=</span>
            <input aria-label="Inhalt" className={`${S.input} !w-24 text-right`} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
            <span className="w-7">{article.base_unit}</span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <label className="flex items-center gap-2 min-h-[44px]"><input type="checkbox" className="h-5 w-5 accent-[#10b981]" checked={preferred} onChange={(e) => setPreferred(e.target.checked)} />Bevorzugter Lieferant</label>
        {variant && <label className="flex items-center gap-2 min-h-[44px]"><input type="checkbox" className="h-5 w-5 accent-[#10b981]" checked={active} onChange={(e) => setActive(e.target.checked)} />Wird noch so gekauft</label>}
      </div>
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
      {notice}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={S.primary} onClick={submit}>Einkauf speichern</button>
        <button type="button" className={S.ghost} onClick={onCancel}>Abbrechen</button>
      </div>
    </fieldset>
  );
};
