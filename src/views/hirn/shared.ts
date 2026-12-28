// Typen und kleine Helfer für die Artikelpflege im ERP-Hirn (/api/erp/article-master)
export interface Named { code: string; name: string }
export interface UnitDef extends Named { dimension: 'mass' | 'volume' | 'count' | 'pack' }
export interface Options {
  categories: Named[]; storage_areas: Named[]; units: UnitDef[];
  suppliers: { id: number; name: string }[]; product_groups: string[]; can_edit: boolean;
}
export type Num = number | string;
export interface ArticleRow {
  id: number; external_code: string | null; name: string; kind: 'stock' | 'prepared'; is_active: boolean;
  base_unit: string; category: string; storage_area: string | null; product_group: string | null;
  min_stock_qty: Num | null; notes: string | null; updated_at: string;
  last_price: Num | null; last_price_date: string | null; variant_count: number;
}
export interface Variant {
  id: number; external_code: string | null; supplier_id: number; supplier: string; supplier_sku: string | null;
  supplier_item_name: string | null; pack_unit: string | null; base_qty_per_pack: Num;
  is_preferred: boolean; is_active: boolean; updated_at: string;
}
export interface ArticleDetail extends ArticleRow {
  base_unit_locked: boolean;
  units: { unit: string; name: string; base_qty_per_unit: Num }[];
  variants: Variant[];
  prices: { price_date: string; price: Num; qty_base: Num | null; source: string; supplier: string | null }[];
}
export interface Suggestion {
  line_id: number; line_count: number; invoice_number: string; invoice_date: string; supplier: string;
  raw_text: string; pack_text: string | null; supplier_sku: string | null;
  qty: Num; qty_unit: string | null; line_total_net: Num; ignore_as: string | null;
  candidates: { article_id: number; name: string; external_code: string | null; base_unit: string;
    last_price: Num | null; base_qty_per_invoice_unit: Num | null }[];
  new_article: { name: string; category: string; base_unit: string; base_qty_per_invoice_unit: Num | null; read_from: string | null };
}
export interface RecipeRow {
  article_id: number; external_code: string | null; name: string; kind: 'stock' | 'prepared'; is_active: boolean; base_unit: string;
  type: 'dish' | 'preparation'; status: 'approved' | 'draft' | 'none'; has_draft: boolean; is_estimate: boolean; problems: string[];
}
export interface RecipeVersion {
  id: number; status: string; output_qty: Num; output_unit: string; is_estimate: boolean; note: string | null;
  saved_by: string | null; saved_at: string; cost: Num | null; cost_per_base_unit: Num | null;
  lines: { article_id: number; name: string; qty: Num; unit: string; is_swappable: boolean; note: string | null; cost: Num | null }[];
  problems: { article_id: number; problem: string; detail: string }[];
}
export interface RecipeDetail {
  article_id: number; external_code: string | null; name: string; kind: 'stock' | 'prepared'; is_active: boolean; base_unit: string;
  type: 'dish' | 'preparation'; seen_version_id: number | null; approved: RecipeVersion | null; draft: RecipeVersion | null;
  history: { id: number; status: string; saved_by: string | null; saved_at: string }[];
  used_in: { article_id: number; name: string }[];
}
/** Fehler aus authFetch; code und warnings kommen vom Hirn */
export interface ErpError extends Error { code?: string; warnings?: string[] }
export type AuthFetch = (url: string, options?: RequestInit) => Promise<any>;

export const API = '/api/erp/article-master';
export const RECIPES = '/api/erp/recipes';

/** Deutsche Eingabe lesen: "2,5", "1.000", "0.25". Leer oder ungültig = null */
export function parseQty(text: string): number | null {
  const t = text.trim().replace(/\s/g, '');
  if (!/^\d[\d.]*(,\d*)?$/.test(t)) return null;
  const n = t.includes(',') || /^[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  const v = Number(n);
  return Number.isFinite(v) ? v : null;
}

/** Zahl fürs Eingabefeld und zur Anzeige: ohne Nullen am Ende, mit Komma */
export function showQty(v: Num | null | undefined): string {
  return v === null || v === undefined || v === '' ? '' : String(Number(Number(v).toFixed(6))).replace('.', ',');
}

export const euro = (v: Num | null | undefined) =>
  v === null || v === undefined ? '–' : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

export const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export const S = {
  card: 'rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b]',
  muted: 'text-[rgba(242,239,235,0.65)]',
  label: 'block text-xs font-semibold text-[rgba(242,239,235,0.75)] mb-1.5',
  input: 'w-full min-h-[44px] rounded-[6px] border border-[rgba(242,239,235,0.18)] bg-[#111113] px-3 text-base sm:text-sm text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.4)] focus:border-[#10b981] focus:outline-none disabled:opacity-60',
  primary: 'min-h-[44px] rounded-[6px] bg-[#10b981] px-4 text-sm font-bold text-[#111113] hover:bg-[#34d399] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center justify-center gap-2',
  ghost: 'min-h-[44px] rounded-[6px] border border-[rgba(242,239,235,0.18)] px-3 text-sm font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.07)] disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-2',
};
