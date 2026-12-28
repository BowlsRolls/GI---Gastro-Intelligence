// Typen und Helfer für Scanner und Wareneingang (/api/erp/scans und /api/erp/goods-receipts)
import { Num } from '../hirn/shared';

export interface Person { id: number; name: string; role: 'owner' | 'staff' }
export interface Session { token: string; user: Person }
export type ReceiptStatus = 'draft' | 'held' | 'posted' | 'noted' | 'cancelled';
export interface Line {
  id: number; line_no: number; raw_text: string | null; pack_text: string | null; document_qty: Num | null; qty: Num;
  qty_unit: string | null; line_type: string; article_id: number | null; article_name: string | null; base_unit: string | null;
  base_qty_per_unit: Num | null; base_qty: Num | null; match_status: 'unmatched' | 'suggested' | 'confirmed' | 'ignored';
}
export interface Receipt {
  id: number; status: ReceiptStatus; supplier_id: number; supplier: string; delivery_note_number: string | null;
  delivery_date: string; scan_id: number | null; scan_notes: string[]; ready_to_post: boolean; lines: Line[];
  created_by: string; booked_by: string | null;
}
export interface ReceiptRow {
  id: number; status: ReceiptStatus; supplier: string; delivery_note_number: string | null; delivery_date: string;
  lines: number; open_lines: number;
}
export interface Scan {
  id: number; status: 'new' | 'read' | 'done' | 'filed' | 'discarded'; document_kind: string | null; error: string | null;
  supplier_name: string | null; created_at: string; notes: string[]; receipt_id: number | null; filing: Filing | null;
}
/** Angaben zur Post: erst Vorschlag der Erkennung, nach dem Ablegen die bestätigten */
export interface Filing {
  document_kind: string; sender: string | null; title: string | null; document_date: string | null; number: string | null;
  amount_gross: Num | null; due_date: string | null; for_business: boolean | null; payment: string | null;
}
export interface FilingState extends Scan {
  filed_at: string | null; file_path: string; mail_enabled: boolean;
  handover: 'off' | 'pending' | 'done' | 'known' | 'check' | null; handover_note: string | null;
  mails: { id: number; name: string; status: 'queued' | 'sending' | 'sent' | 'failed' | 'unclear'; error: string | null }[];
}
export interface Kind { code: string; name: string; folder: string }
export interface Recipient { id: number; name: string; email: string }
export const PAYMENT: [string, string][] = [
  ['transfer', 'Überweisen'], ['debit', 'Wird abgebucht'], ['paid', 'Schon bezahlt'], ['cash', 'Bar aus der Kasse'],
];
export interface Question {
  code: 'details_required' | 'post' | 'duplicate_receipt' | 'possible_duplicate'; detail: string;
  missing?: string[]; supplier_id?: number | null; suppliers?: { id: number; name: string }[];
  delivery_date?: string | null; delivery_note_number?: string | null; receipt_id?: number;
}
export interface ScanResult { scan: Scan; receipt: Receipt | null; question: Question | null; already_scanned?: boolean }
export interface Candidate { article_id: number; name: string; base_unit: string; base_qty_per_unit: Num | null }
export interface Supplier { id: number; name: string }
/** Aufruf mit der angemeldeten Person */
export type Call = <T = any>(path: string, options?: RequestInit) => Promise<T>;

export const NOT_GOODS = [
  ['deposit', 'Pfand oder Leergut'], ['freight', 'Fracht'], ['fee', 'Gebühr'], ['discount', 'Rabatt'], ['non_stock', 'Ware ohne Bestand'],
] as const;
export const STATUS: Record<ReceiptStatus, string> = {
  draft: 'Noch nicht gebucht', held: 'Zurückgestellt', posted: 'Gebucht', noted: 'In der Inventur mitgezählt', cancelled: 'Storniert',
};

/** Einheiten-Code des Hirns lesbar machen */
export const unitName = (code: string | null | undefined) => (code === 'stk' ? 'Stück' : code || '');

export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

const MAX_EDGE = 2400;
/** Handyfotos vor dem Senden verkleinern. Klappt das nicht, geht das Original raus. */
export async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  try {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const f = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * f);
    canvas.height = Math.round(img.height * f);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'seite.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}
