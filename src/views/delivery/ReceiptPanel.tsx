import React, { useCallback, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Loader2, PackageCheck } from 'lucide-react';
import { ErpError, S, newKey, parseQty, showQty } from '../hirn/shared';
import { formatGermanDate } from '../../utils/formatters';
import { ArticlePicker, Hit } from './ArticlePicker';
import { Details, DetailsForm } from './DetailsForm';
import { LineCard } from './LineCard';
import { Call, Person, Receipt, STATUS, ScanResult, unitName } from './shared';

type Ask = { code: 'inventory_question' } | { code: 'possible_double_booking'; invoices: { invoice_number: string; article_name: string }[] };

/** Ein Wareneingang: Zeilen prüfen, dann „Ware ist da“ */
export const ReceiptPanel: React.FC<{
  receipt: Receipt; person: Person; call: Call; openFile: (scanId: number) => void;
  onChange: (r: Receipt) => void; onScan: (r: ScanResult) => void; onClose: () => void;
}> = ({ receipt: r, person, call, openFile, onChange, onScan, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [counting, setCounting] = useState<Record<number, string> | null>(null);
  const [details, setDetails] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [extra, setExtra] = useState<Hit | null>(null);
  const [extraQty, setExtraQty] = useState('');
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [noValue, setNoValue] = useState(false);
  const key = useRef(newKey());
  const isOwner = person.role === 'owner';
  const editable = r.status === 'draft' || r.status === 'held';
  const openLines = r.lines.filter((l) => l.match_status === 'unmatched' || l.match_status === 'suggested').length;
  const goods = r.lines.filter((l) => l.match_status === 'confirmed' && Number(l.base_qty) !== 0);

  const lineError = useCallback((e: Error) => setError(e.message), []);
  const changed = useCallback((next: Receipt) => { setError(null); onChange(next); }, [onChange]);

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await work(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const book = async (more: Record<string, unknown> = {}) => {
    const body = { ...answers, ...more };
    setAnswers(body); setBusy(true); setError(null); setAsk(null);
    try {
      const done = await call<Receipt & { lines_without_value: number[] }>(`/goods-receipts/${r.id}/post`, {
        method: 'POST', headers: { 'Idempotency-Key': key.current }, body: JSON.stringify(body),
      });
      key.current = newKey();
      setCounting(null); setAnswers({}); setNoValue(done.lines_without_value.length > 0);
      onChange(done);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      const err = e as ErpError;
      if (err.code) key.current = newKey();     // Antwort vom Hirn = nichts gebucht; bei Netzfehlern bleibt der Schlüssel
      if (err.code === 'inventory_question') setAsk({ code: 'inventory_question' });
      else if (err.code === 'possible_double_booking') setAsk({ code: 'possible_double_booking', invoices: err.data?.invoices || [] });
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const bookMissing = () => {
    const qty: Record<number, number> = {};
    for (const l of goods) {
      const n = parseQty(counting![l.id] || '');
      if (n === null) return setError(`Bitte bei „${l.article_name}“ eintragen, wie viel heute noch fehlt (0, wenn nichts).`);
      qty[l.id] = Number(l.base_qty) < 0 ? -n : n;
    }
    book({ counted_in_inventory: 'no', correction_qty: qty });
  };
  const saveDetails = (d: Details) => attempt(async () => {
    if (d.supplier_id === r.supplier_id) {
      changed(await call<Receipt>(`/goods-receipts/${r.id}`, { method: 'PATCH', body: JSON.stringify({
        delivery_date: d.delivery_date, delivery_note_number: d.delivery_note_number ?? null }) }));
    } else {
      // Der Lieferant bestimmt die Zuordnung aller Zeilen: verwerfen und aus demselben Scan neu anlegen
      await call(`/goods-receipts/${r.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'Falscher Lieferant' }) });
      onScan(await call<ScanResult>(`/scans/${r.scan_id}/receipt`, { method: 'POST', body: JSON.stringify(d) }));
    }
    setDetails(false);
  });
  const cancel = () => attempt(async () => {
    if (!editable && reason.trim().length < 3) throw new Error('Bitte kurz den Grund eintragen.');
    changed(await call<Receipt>(`/goods-receipts/${r.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: reason.trim().length >= 3 ? reason.trim() : 'Verworfen' }) }));
    setCancelling(false);
  });
  const addExtra = () => attempt(async () => {
    const n = parseQty(extraQty);
    if (!extra || !n) throw new Error('Bitte Artikel und Menge angeben.');
    changed(await call<Receipt>(`/goods-receipts/${r.id}/lines`, { method: 'POST', headers: { 'Idempotency-Key': newKey() },
      body: JSON.stringify({ article_id: extra.id, qty: n, unit: extra.base_unit }) }));
    setExtra(null); setExtraQty('');
  });

  return (
    <div className="space-y-4">
      <section className={`${S.card} p-4 sm:p-5 space-y-3`}>
        {r.status === 'posted' && (
          <div role="status" className="flex items-start gap-3 rounded-[6px] bg-[#10b981]/15 p-3 text-[#f2efeb]">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-[#10b981]" />
            <div><p className="font-bold">Die Ware ist im Bestand.</p>
              {noValue && <p className="text-sm">Für einen Teil kennt das Hirn noch keinen Preis. Der kommt mit der Rechnung.</p>}</div>
          </div>
        )}
        {r.status !== 'posted' && r.status !== 'draft' && <p role="status" className="text-sm font-bold text-amber-200">{STATUS[r.status]}</p>}
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#f2efeb] break-words">{r.supplier}</h2>
          <p className={`text-sm ${S.muted}`}>Geliefert am {formatGermanDate(r.delivery_date)} · {r.delivery_note_number ? `Nr. ${r.delivery_note_number}` : 'ohne Nummer'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.scan_id && <button type="button" className={S.ghost} onClick={() => openFile(r.scan_id!)}><FileText className="h-4 w-4" />Original ansehen</button>}
          {editable && r.scan_id && !details && <button type="button" className={S.ghost} onClick={() => setDetails(true)}>Angaben ändern</button>}
        </div>
        {details && (
          <div className="border-t border-[rgba(242,239,235,0.1)] pt-4">
            <DetailsForm call={call} busy={busy} submitLabel="Speichern" onSubmit={saveDetails} onCancel={() => setDetails(false)}
              supplierId={r.supplier_id} date={r.delivery_date} number={r.delivery_note_number} />
          </div>
        )}
        {r.scan_notes.length > 0 && editable && (
          <div className="flex items-start gap-2 rounded-[6px] border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div><p className="font-bold">Beim Lesen aufgefallen</p>{r.scan_notes.map((n) => <p key={n}>{n}</p>)}</div>
          </div>
        )}
      </section>

      {r.lines.length > 0 && (
        <ul className="space-y-3" aria-label="Zeilen">
          {[...r.lines].sort((a, b) => Number(b.match_status === 'unmatched' || b.match_status === 'suggested') - Number(a.match_status === 'unmatched' || a.match_status === 'suggested') || a.line_no - b.line_no)
            .map((l) => <LineCard key={l.id} line={l} receiptId={r.id} call={call} editable={editable} isOwner={isOwner} onChange={changed} onError={lineError} />)}
        </ul>
      )}

      {editable && (
        <section className={`${S.card} p-4 space-y-3`}>
          <h3 className="text-sm font-bold text-[#f2efeb]">{r.lines.length ? 'Fehlt etwas auf der Liste?' : 'Ware von Hand eintragen'}</h3>
          {extra ? (
            <div className="space-y-3">
              <p className="font-semibold text-[#f2efeb]">{extra.name}</p>
              <div className="flex items-center gap-2">
                <input aria-label={`Menge ${extra.name}`} className={`${S.input} !w-28 text-right`} inputMode="decimal" autoFocus value={extraQty} onChange={(e) => setExtraQty(e.target.value)} />
                <span className="text-sm">{unitName(extra.base_unit)}</span>
                <button type="button" className={`${S.primary} ml-auto`} disabled={busy} onClick={addExtra}>Hinzufügen</button>
              </div>
              <button type="button" className={`text-sm underline min-h-[44px] cursor-pointer ${S.muted}`} onClick={() => setExtra(null)}>Anderer Artikel</button>
            </div>
          ) : <ArticlePicker call={call} label="Artikel suchen" onPick={setExtra} />}
        </section>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-[6px] border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /><span>{error}</span>
        </div>
      )}

      {ask?.code === 'inventory_question' && !counting && (
        <section role="alert" className="rounded-[8px] border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-amber-100">
          <p className="font-bold">Seit dieser Lieferung wurde Inventur gemacht. War die Ware dabei schon mitgezählt?</p>
          <div className="grid gap-2">
            <button type="button" className={S.ghost} disabled={busy} onClick={() => book({ counted_in_inventory: 'yes' })}>Ja, sie wurde mitgezählt</button>
            <button type="button" className={S.ghost} disabled={busy} onClick={() => isOwner ? setCounting({}) : setError('Ware, die bei der Inventur gefehlt hat, bucht nur der Inhaber nach. Bitte „Weiß ich nicht“ antippen und Bescheid geben.')}>Nein, sie hat gefehlt</button>
            <button type="button" className={S.ghost} disabled={busy} onClick={() => book({ counted_in_inventory: 'unclear' })}>Weiß ich nicht, erst mal zurückstellen</button>
          </div>
        </section>
      )}
      {counting && (
        <section className="rounded-[8px] border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-amber-100">
          <p className="font-bold">Wie viel davon ist heute noch da und fehlt im Bestand?</p>
          {goods.map((l) => (
            <div key={l.id} className="flex items-center gap-2 text-sm">
              <label htmlFor={`c-${l.id}`} className="flex-1">{l.article_name}<span className="block opacity-75">geliefert: {showQty(Math.abs(Number(l.base_qty)))} {unitName(l.base_unit)}</span></label>
              <input id={`c-${l.id}`} className={`${S.input} !w-24 text-right`} inputMode="decimal" value={counting[l.id] || ''} onChange={(e) => setCounting({ ...counting, [l.id]: e.target.value })} />
              <span className="w-10">{unitName(l.base_unit)}</span>
            </div>
          ))}
          <div className="flex gap-2">
            <button type="button" className={`${S.primary} flex-1`} disabled={busy} onClick={bookMissing}>Nachbuchen</button>
            <button type="button" className={S.ghost} onClick={() => { setCounting(null); setAsk(null); setError(null); }}>Zurück</button>
          </div>
        </section>
      )}
      {ask?.code === 'possible_double_booking' && (
        <section role="alert" className="rounded-[8px] border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-amber-100">
          <p className="font-bold">Diese Ware wurde vielleicht schon über eine Rechnung gebucht:</p>
          <ul className="text-sm list-disc pl-5">{ask.invoices.map((i, n) => <li key={n}>{i.article_name}, Rechnung {i.invoice_number}</li>)}</ul>
          {isOwner ? <button type="button" className={S.ghost} disabled={busy} onClick={() => book({ confirm_not_booked: true })}>Das ist eine andere Lieferung, trotzdem buchen</button>
            : <p className="text-sm">Bitte den Inhaber fragen. Der Lieferschein bleibt gespeichert.</p>}
        </section>
      )}

      {editable && !ask && !counting && (
        <div className="space-y-2">
          {openLines > 0 && <p className="text-sm text-center text-amber-200">{openLines === 1 ? 'Eine Zeile ist' : `${openLines} Zeilen sind`} noch offen.</p>}
          <button type="button" className={`${S.primary} w-full !min-h-[56px] !text-base`} disabled={busy || openLines > 0 || goods.length === 0} onClick={() => book()}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <PackageCheck className="h-5 w-5" />}Ware ist da, in den Bestand buchen
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${S.ghost} flex-1`} onClick={onClose}>{editable ? 'Später weitermachen' : 'Zurück zur Übersicht'}</button>
        {(editable || (isOwner && (r.status === 'posted' || r.status === 'noted'))) && !cancelling && (
          <button type="button" className={`${S.ghost} !text-red-300`} onClick={() => setCancelling(true)}>{editable ? 'Verwerfen' : 'Stornieren'}</button>
        )}
      </div>
      {cancelling && (
        <section className={`${S.card} p-4 space-y-3`}>
          <p className="text-sm text-[#f2efeb]">{editable ? 'Diesen Lieferschein wirklich verwerfen? Der Bestand ändert sich nicht.' : 'Die gebuchte Ware wird wieder aus dem Bestand genommen.'}</p>
          {!editable && <input aria-label="Grund" placeholder="Grund" className={S.input} value={reason} onChange={(e) => setReason(e.target.value)} />}
          <div className="flex gap-2">
            <button type="button" className={`${S.ghost} !text-red-300 flex-1`} disabled={busy} onClick={cancel}>{editable ? 'Ja, verwerfen' : 'Ja, stornieren'}</button>
            <button type="button" className={S.ghost} onClick={() => setCancelling(false)}>Nein</button>
          </div>
        </section>
      )}
    </div>
  );
};
