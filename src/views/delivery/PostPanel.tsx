import React, { useCallback, useEffect, useState } from 'react';
import { FileText, Loader2, Send, Trash2 } from 'lucide-react';
import { formatGermanDate } from '../../utils/formatters';
import { ErpError, euro, parseQty, S } from '../hirn/shared';
import { Call, Filing, FilingState, Kind, PAYMENT, Recipient, Scan } from './shared';

const HANDOVER: Record<string, string> = {
  off: 'Nur abgelegt. Die Weitergabe an die Belegstrecke ist noch ausgeschaltet.',
  pending: 'Geht gleich an die Belegstrecke. Danach kommt die Frage in Telegram.',
  done: 'An die Belegstrecke übergeben. Freigegeben wird in Telegram.',
  known: 'Die Belegstrecke hatte diese Rechnung schon. Sie wird nicht doppelt verarbeitet.',
  check: 'Nicht an die Belegstrecke übergeben, bitte ansehen.',
};
const MAIL: Record<string, string> = {
  queued: 'wird gleich gesendet', sending: 'wird gerade gesendet', sent: 'gesendet', failed: 'nicht gesendet', unclear: 'unklar, ob angekommen',
};

const Choice: React.FC<{ legend: string; options: [string, string][]; value: string; onChange: (v: string) => void }> = ({ legend, options, value, onChange }) => (
  <fieldset>
    <legend className={S.label}>{legend}</legend>
    <div className="grid grid-cols-2 gap-2">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`${S.ghost} !px-2 ${value === v ? '!border-[#10b981] bg-[#10b981]/10' : ''}`}>{text}</button>
      ))}
    </div>
  </fieldset>
);

/** Post: gelesene Angaben prüfen, ablegen, danach bei Bedarf weiterleiten. Nur für Inhaber. */
export const PostPanel: React.FC<{
  scan: Scan; call: Call; openFile: (id: number) => void; onClose: () => void; onDiscard: () => void; onGoods?: () => void;
}> = ({ scan, call, openFile, onClose, onDiscard, onGoods }) => {
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [state, setState] = useState<FilingState | null>(null);
  const [editing, setEditing] = useState(scan.status !== 'filed');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);

  const start: Partial<Filing> = scan.filing || { sender: scan.supplier_name };
  const [f, setF] = useState({
    kind: start.document_kind && start.document_kind !== 'delivery_note' ? start.document_kind : '', sender: start.sender || '',
    title: start.title || '', date: start.document_date || '', number: start.number || '', amount: start.amount_gross === null || start.amount_gross === undefined ? '' : Number(start.amount_gross).toFixed(2).replace('.', ','),
    due: start.due_date || '', payment: start.payment || '',
    business: start.for_business === true ? 'yes' : start.for_business === false ? 'no' : '',
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } } | string) => {
    setDuplicate(false); setProblem(null);
    setF((old) => ({ ...old, [k]: typeof e === 'string' ? e : e.target.value }));
  };

  const load = useCallback(() => call<FilingState>(`/scans/${scan.id}/filing`).then(setState), [call, scan.id]);
  useEffect(() => {
    let live = true;
    Promise.all([call<Kind[]>('/scans/meta/kinds'), call<FilingState>(`/scans/${scan.id}/filing`)])
      .then(([k, s]) => { if (live) { setKinds(k.filter((x) => x.code !== 'delivery_note')); setState(s); } })
      .catch((e) => live && setProblem(e.message));
    return () => { live = false; };
  }, [call, scan.id]);
  // Übergabe und Versand laufen im Hintergrund: Stand nachladen, solange etwas unterwegs ist
  const moving = state?.handover === 'pending' || state?.mails.some((m) => m.status === 'queued' || m.status === 'sending');
  useEffect(() => {
    if (!moving) return;
    const t = setInterval(() => load().catch(() => undefined), 15000);
    return () => clearInterval(t);
  }, [moving, load]);

  const invoice = f.kind === 'invoice' || f.kind === 'credit_note';
  const submit = async (confirm = false) => {
    if (!f.kind) return setProblem('Bitte wählen, was das ist.');
    if (!f.sender.trim()) return setProblem('Bitte den Absender eintragen.');
    if (!f.date) return setProblem('Bitte das Datum eintragen, das auf dem Dokument steht.');
    if (!f.business) return setProblem('Bitte wählen: Betrieb oder privat?');
    if (invoice && f.business === 'yes' && !f.payment) return setProblem('Bitte wählen, wie bezahlt wird.');
    const amount = f.amount.trim() ? parseQty(f.amount) : null;
    if (f.amount.trim() && amount === null) return setProblem('Den Betrag bitte so eintragen: 119,50');
    setBusy(true); setProblem(null);
    try {
      setState(await call<FilingState>(`/scans/${scan.id}/filing`, { method: 'POST', body: JSON.stringify({
        document_kind: f.kind, sender: f.sender, document_date: f.date, for_business: f.business === 'yes', title: f.title || null,
        number: f.number || null, amount_gross: amount === null ? null : amount.toFixed(2), due_date: f.due || null,
        payment: f.payment || null, confirm_not_duplicate: confirm }) }));
      setEditing(false); setDuplicate(false);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setDuplicate((e as ErpError).code === 'possible_duplicate');
      setProblem((e as Error).message);
    } finally { setBusy(false); }
  };

  const kindName = (code?: string | null) => kinds.find((k) => k.code === code)?.name || '';
  if (!editing && state?.filing) {
    const d = state.filing;
    return (
      <div className="space-y-4">
        <section className={`${S.card} p-4 sm:p-5 space-y-3`}>
          <p role="status" className="font-bold text-[#10b981]">Abgelegt</p>
          <h2 className="text-lg font-bold text-[#f2efeb]">{d.sender}</h2>
          <p className={`text-sm ${S.muted}`}>{[kindName(d.document_kind), d.title, d.document_date && formatGermanDate(d.document_date)].filter(Boolean).join(' · ')}</p>
          {(d.amount_gross !== null || d.due_date) && <p className="text-sm text-[#f2efeb]">{[d.amount_gross !== null && euro(d.amount_gross), d.due_date && `Frist: ${formatGermanDate(d.due_date)}`].filter(Boolean).join(' · ')}</p>}
          <p className={`text-sm break-words ${S.muted}`}>Ordner: {state.file_path.split('/').slice(0, -1).join(' / ')}</p>
          {state.handover && (
            <p className={`text-sm ${state.handover === 'check' ? 'text-amber-200' : 'text-[#f2efeb]'}`}>{HANDOVER[state.handover]}
              {state.handover_note && state.handover === 'check' && <span className="block">Grund: {state.handover_note}</span>}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={S.ghost} onClick={() => openFile(scan.id)}><FileText className="h-4 w-4" />Original ansehen</button>
            {state.handover !== 'done' && state.handover !== 'known' && <button type="button" className={S.ghost} onClick={() => setEditing(true)}>Angaben ändern</button>}
          </div>
        </section>
        {state.mail_enabled && <Forward state={state} call={call} onSent={setState} />}
        <button type="button" className={`${S.primary} w-full`} onClick={onClose}>Fertig</button>
      </div>
    );
  }

  return (
    <section className={`${S.card} p-4 sm:p-5 space-y-4`}>
      {scan.error && <p className="text-sm text-amber-200">{scan.error} Das Foto ist gesichert.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#f2efeb]">Stimmt das so?</h2>
        <button type="button" className={S.ghost} onClick={() => openFile(scan.id)}><FileText className="h-4 w-4" />Original ansehen</button>
      </div>
      {scan.notes.length > 0 && <p className="text-sm text-amber-200">Beim Lesen aufgefallen: {scan.notes.join('; ')}</p>}
      <div>
        <label className={S.label} htmlFor="f-kind">Was ist das?</label>
        <select id="f-kind" className={S.input} value={f.kind} onChange={set('kind')}>
          <option value="">Bitte wählen</option>
          {kinds.map((k) => <option key={k.code} value={k.code}>{k.name}</option>)}
        </select>
      </div>
      <div><label className={S.label} htmlFor="f-sender">Absender</label><input id="f-sender" maxLength={120} className={S.input} value={f.sender} onChange={set('sender')} /></div>
      <div><label className={S.label} htmlFor="f-title">Worum geht es?</label><input id="f-title" maxLength={120} className={S.input} value={f.title} onChange={set('title')} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={S.label} htmlFor="f-date">Datum auf dem Dokument</label><input id="f-date" type="date" className={S.input} value={f.date} onChange={set('date')} /></div>
        <div><label className={S.label} htmlFor="f-due">Frist (falls vorhanden)</label><input id="f-due" type="date" className={S.input} value={f.due} onChange={set('due')} /></div>
        <div><label className={S.label} htmlFor="f-number">Nummer (falls vorhanden)</label><input id="f-number" maxLength={80} className={S.input} value={f.number} onChange={set('number')} /></div>
        <div><label className={S.label} htmlFor="f-amount">Betrag in Euro (falls vorhanden)</label><input id="f-amount" inputMode="decimal" className={S.input} value={f.amount} onChange={set('amount')} /></div>
      </div>
      <Choice legend="Für wen ist das?" options={[['yes', 'Betrieb'], ['no', 'Privat']]} value={f.business} onChange={set('business')} />
      {invoice && f.business === 'yes' && <Choice legend="Wie wird bezahlt?" options={PAYMENT} value={f.payment} onChange={set('payment')} />}
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
      <button type="button" className={`${S.primary} w-full !min-h-[56px] !text-base`} disabled={busy || !kinds.length} onClick={() => submit(duplicate)}>
        {busy && <Loader2 className="h-5 w-5 animate-spin" />}{duplicate ? 'Trotzdem ablegen' : 'Stimmt, ablegen'}
      </button>
      {onGoods && scan.status !== 'filed' && !scan.receipt_id && <button type="button" className={`${S.ghost} w-full`} disabled={busy} onClick={onGoods}>Damit kam auch Ware</button>}
      <div className="flex gap-2">
        <button type="button" className={`${S.ghost} flex-1`} onClick={() => (scan.status === 'filed' ? setEditing(false) : onClose())}>{scan.status === 'filed' ? 'Abbrechen' : 'Später'}</button>
        {scan.status !== 'filed' && !state?.filed_at && !scan.receipt_id && <button type="button" className={`${S.ghost} !text-red-300`} disabled={busy} onClick={onDiscard}>Verwerfen</button>}
      </div>
    </section>
  );
};

const Forward: React.FC<{ state: FilingState; call: Call; onSent: (s: FilingState) => void }> = ({ state, call, onSent }) => {
  const [list, setList] = useState<Recipient[] | null>(null);
  const [chosen, setChosen] = useState<Recipient | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true); setProblem(null);
    try { await work(); } catch (e) {
      setProblem((e as Error).message);
      if ((e as ErpError).code === 'already_sent') setReason('');
    } finally { setBusy(false); }
  };
  useEffect(() => {
    let live = true;
    call<Recipient[]>('/scan-recipients').then((r) => live && setList(r)).catch((e) => live && setProblem(e.message));
    return () => { live = false; };
  }, [call]);
  const pick = (r: Recipient | null) => { setChosen(r); setReason(null); setProblem(null); };

  return (
    <section className={`${S.card} p-4 sm:p-5 space-y-3`} aria-label="Per Mail weiterleiten">
      <h2 className="font-bold text-[#f2efeb]">Per Mail weiterleiten</h2>
      {state.mails.map((m) => (
        <p key={m.id} className={`text-sm ${m.status === 'failed' || m.status === 'unclear' ? 'text-amber-200' : S.muted}`}>{m.name}: {MAIL[m.status]}{m.status === 'failed' && m.error && ` (${m.error})`}</p>
      ))}
      {chosen ? (
        <div className="space-y-3">
          <p className="text-sm text-[#f2efeb] break-words">An {chosen.name} ({chosen.email}) senden?</p>
          {reason !== null && <div><label className={S.label} htmlFor="m-reason">Warum noch einmal?</label><input id="m-reason" maxLength={200} className={S.input} value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
          <div className="flex gap-2">
            <button type="button" className={`${S.primary} flex-1`} disabled={busy || reason?.trim() === ''} onClick={() => attempt(async () => {
              onSent(await call<FilingState>(`/scans/${state.id}/mails`, { method: 'POST', body: JSON.stringify({ recipient_id: chosen.id, reason }) })); pick(null);
            })}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Senden</button>
            <button type="button" className={S.ghost} onClick={() => pick(null)}>Abbrechen</button>
          </div>
        </div>
      ) : adding ? (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); attempt(async () => {
          const r = await call<Recipient>('/scan-recipients', { method: 'POST', body: JSON.stringify({ name: name.trim(), email: email.trim() }) });
          setList((l) => [...(l || []), r]); setAdding(false); setName(''); setEmail('');
        }); }}>
          <div><label className={S.label} htmlFor="r-name">Name, z. B. Steuerbüro</label><input id="r-name" required maxLength={80} className={S.input} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className={S.label} htmlFor="r-mail">E-Mail-Adresse</label><input id="r-mail" type="email" required className={S.input} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="flex gap-2"><button type="submit" className={`${S.primary} flex-1`} disabled={busy}>Speichern</button><button type="button" className={S.ghost} onClick={() => { setAdding(false); setProblem(null); }}>Abbrechen</button></div>
        </form>
      ) : list && (
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.id} className="flex gap-2">
              <button type="button" className={`${S.ghost} flex-1 min-w-0`} disabled={busy} onClick={() => pick(r)}><span className="truncate">{r.name}</span></button>
              <button type="button" className={S.ghost} disabled={busy} aria-label={`${r.name} aus der Liste nehmen`} onClick={() => attempt(async () => {
                await call(`/scan-recipients/${r.id}`, { method: 'DELETE' }); setList((l) => (l || []).filter((x) => x.id !== r.id));
              })}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
          <li><button type="button" className={`${S.ghost} w-full`} onClick={() => setAdding(true)}>Neuen Empfänger anlegen</button></li>
        </ul>
      )}
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
    </section>
  );
};
