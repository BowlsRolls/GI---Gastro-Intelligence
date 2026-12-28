import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { formatGermanDate } from '../utils/formatters';
import { ErpError, Named, S } from './hirn/shared';
import { Capture } from './delivery/Capture';
import { DetailsForm } from './delivery/DetailsForm';
import { PostPanel } from './delivery/PostPanel';
import { ReceiptPanel } from './delivery/ReceiptPanel';
import { Call, Kind, Receipt, ReceiptRow, STATUS, Scan, ScanResult, Session } from './delivery/shared';

const STORE = 'gi.hirn.person';
const stored = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { return null; }
};

const Alert: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="alert" className="flex items-start gap-2 rounded-[6px] border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
    <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /><span>{children}</span>
  </div>
);

/** Scanner: Lieferscheine prüfen und buchen, Post erkennen und ablegen. Gespeichert wird im ERP-Hirn. */
export const DeliveryView: React.FC = () => {
  const { authFetch } = useApp();
  const { getFreshToken } = useAuth();
  const [session, setSession] = useState<Session | null>(stored);
  const [locations, setLocations] = useState<Named[] | null>(null);
  const [location, setLocation] = useState('');
  const [rows, setRows] = useState<ReceiptRow[] | null>(null);
  const [scans, setScans] = useState<Scan[]>([]);
  const [filed, setFiled] = useState<Scan[]>([]);
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [search, setSearch] = useState('');
  const [asPost, setAsPost] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const token = session?.token;
  const owner = session?.user.role === 'owner';

  const signOut = useCallback((message: string | null = null) => {
    localStorage.removeItem(STORE);
    setSession(null); setReceipt(null); setResult(null); setRows(null); setScans([]); setFiled([]); setInfo(null); setError(message);
  }, []);
  const call: Call = useCallback(async (path, options = {}) => {
    try {
      return await authFetch(`/api/erp${path}`, { ...options, headers: { ...(options.headers as Record<string, string>), 'X-Hirn-Person': token || '' } });
    } catch (e) {
      if ((e as ErpError).code === 'person_login') signOut('Die Anmeldung ist abgelaufen. Bitte neu anmelden.');
      throw e;
    }
  }, [authFetch, token, signOut]);

  useEffect(() => {
    let live = true;
    authFetch('/api/erp/catalog').then((c) => {
      if (!live) return;
      setLocations(c.locations); setLocation(c.locations[0]?.code || '');
    }).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [authFetch]);

  const reload = useCallback(async () => {
    if (!token || !location) return;
    try {
      const q = `location=${encodeURIComponent(location)}`;
      const [r, s] = await Promise.all([call<ReceiptRow[]>(`/goods-receipts?${q}&limit=60`), call<Scan[]>(`/scans?${q}&open_only=true`)]);
      setRows(r); setScans(s);
    } catch (e) { setError((e as Error).message); }
  }, [call, token, location]);
  useEffect(() => { reload(); }, [reload]);

  // Post sehen nur Inhaber. Die Suche wartet kurz, bis fertig getippt ist
  useEffect(() => {
    if (!token || !owner || !location || result || receipt) return;
    let live = true;
    const t = setTimeout(() => {
      Promise.all([call<Scan[]>(`/scans?location=${encodeURIComponent(location)}&filed_only=true&limit=${search ? 50 : 5}&q=${encodeURIComponent(search)}`),
        call<Kind[]>('/scans/meta/kinds')]).then(([s, k]) => { if (live) { setFiled(s); setKinds(k); } }).catch((e) => live && setError(e.message));
    }, search ? 300 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [call, token, owner, location, search, result, receipt]);

  const take = useCallback((r: ScanResult) => {
    setError(null); setAsPost(false);
    setInfo(r.receipt && r.already_scanned ? 'Dieser Lieferschein war schon gescannt. Hier ist er.' : r.already_scanned ? 'Dieses Foto war schon da.' : null);
    setReceipt(r.receipt); setResult(r.receipt ? null : r);
    window.scrollTo({ top: 0 });
  }, []);
  const attempt = async (work: () => Promise<void>): Promise<boolean> => {
    setBusy(true); setError(null); setInfo(null);
    try { await work(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  };
  const send = (files: File[]) => attempt(async () => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));
    take(await call<ScanResult>(`/scans?location=${encodeURIComponent(location)}`, { method: 'POST', body: form }));
  });
  const openReceipt = (id: number) => attempt(async () => { setReceipt(await call<Receipt>(`/goods-receipts/${id}`)); setResult(null); });
  const complete = (scanId: number, body: object) => attempt(async () => {
    take(await call<ScanResult>(`/scans/${scanId}/receipt`, { method: 'POST', body: JSON.stringify(body) }));
  });
  const readAgain = (id: number) => attempt(async () => take(await call<ScanResult>(`/scans/${id}/read`, { method: 'POST', body: '{}' })));
  const discard = (id: number) => attempt(async () => {
    await call(`/scans/${id}/discard`, { method: 'POST', body: '{}' });
    setResult(null); await reload();
  });
  const home = () => { setReceipt(null); setResult(null); setInfo(null); setError(null); reload(); };
  const openFile = (scanId: number) => {
    // Fenster sofort öffnen: nach dem Laden würde das Handy es als Werbefenster blockieren
    const tab = window.open('', '_blank');
    attempt(async () => {
      const res = await fetch(`/api/erp/scans/${scanId}/file`, { headers: { Authorization: `Bearer ${await getFreshToken()}`, 'X-Hirn-Person': token || '' } });
      if (!res.ok) { tab?.close(); throw new Error('Das Original ist gerade nicht erreichbar.'); }
      const url = URL.createObjectURL(await res.blob());
      if (tab) tab.location.href = url; else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  };

  const q = result?.question;
  const pending = (rows || []).filter((r) => r.status === 'draft' || r.status === 'held');
  const done = (rows || []).filter((r) => r.status === 'posted' || r.status === 'noted').slice(0, 5);
  const row = (r: ReceiptRow) => (
    <li key={r.id}>
      <button type="button" disabled={busy} onClick={() => openReceipt(r.id)} className={`${S.card} w-full min-h-[56px] p-3 flex items-center gap-3 text-left cursor-pointer hover:bg-[#202024]`}>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-[#f2efeb] truncate">{r.supplier}</span>
          <span className={`block text-sm ${S.muted}`}>{formatGermanDate(r.delivery_date)} · {STATUS[r.status]}{r.status === 'draft' && r.open_lines > 0 && ` · ${r.open_lines} offen`}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 opacity-60" />
      </button>
    </li>
  );
  const kindName = (code: string | null) => kinds.find((k) => k.code === code)?.name || 'Post';
  const scanRow = (s: Scan, text: string) => (
    <li key={`s${s.id}`}>
      <button type="button" disabled={busy} onClick={() => complete(s.id, {})} className={`${S.card} w-full min-h-[56px] p-3 flex items-center gap-3 text-left cursor-pointer hover:bg-[#202024]`}>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-[#f2efeb] truncate">{s.filing?.sender || s.supplier_name || 'Dokument ohne Angaben'}</span>
          <span className={`block text-sm truncate ${S.muted}`}>{formatGermanDate(s.filing?.document_date || s.created_at.slice(0, 10))} · {text}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 opacity-60" />
      </button>
    </li>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-28">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#f2efeb]">Scanner</h1>
        {session && (
          <p className={`text-sm ${S.muted}`}>{session.user.name} · <button type="button" className="underline min-h-[44px] cursor-pointer"
            onClick={() => { call('/person/logout', { method: 'POST', body: '{}' }).catch(() => undefined); signOut(); }}>wechseln</button></p>
        )}
      </header>
      {error && <Alert>{error}</Alert>}
      {info && <p role="status" className="text-sm text-amber-200">{info}</p>}

      {!session ? <Login authFetch={authFetch} onDone={(s) => { localStorage.setItem(STORE, JSON.stringify(s)); setError(null); setSession(s); }} />
        : !locations ? (!error && <Loader2 className="h-6 w-6 animate-spin text-[#10b981]" aria-label="Lädt" />)
        : receipt ? (
          <ReceiptPanel key={receipt.id} receipt={receipt} person={session.user} call={call} openFile={openFile} onChange={setReceipt} onScan={take} onClose={home} />
        ) : result && owner && (q?.code === 'post' || asPost) ? (
          <PostPanel key={result.scan.id} scan={result.scan} call={call} openFile={openFile} onClose={home} onDiscard={() => discard(result.scan.id)}
            onGoods={q?.code === 'post' ? () => complete(result.scan.id, { as_delivery_note: true }) : undefined} />
        ) : result && q ? (
          <section className={`${S.card} p-4 sm:p-5 space-y-4`}>
            {result.scan.error && <p className="text-sm text-amber-200">{result.scan.error} Das Foto ist gesichert.</p>}
            <h2 className="text-lg font-bold text-[#f2efeb]">{q.detail}</h2>
            {q.code === 'details_required' && result.scan.supplier_name && <p className={`text-sm ${S.muted}`}>Auf dem Beleg steht: {result.scan.supplier_name}</p>}
            {result.scan.status === 'new' && (
              <button type="button" className={`${S.ghost} w-full`} disabled={busy} onClick={() => readAgain(result.scan.id)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Noch einmal lesen lassen</button>
            )}
            {q.code === 'details_required' && (
              <DetailsForm key={result.scan.id} call={call} busy={busy} submitLabel="Weiter" onSubmit={(d) => complete(result.scan.id, d)}
                supplierId={q.supplier_id} suggested={q.suppliers} date={q.missing?.includes('delivery_date') ? null : q.delivery_date} number={q.delivery_note_number} />
            )}
            {q.code === 'duplicate_receipt' && <button type="button" className={`${S.primary} w-full`} disabled={busy} onClick={async () => { await discard(result.scan.id); await openReceipt(q.receipt_id!); }}>Vorhandenen öffnen</button>}
            {q.code === 'possible_duplicate' && (
              <button type="button" className={`${S.primary} w-full`} disabled={busy} onClick={() => complete(result.scan.id, {
                confirm_not_duplicate: true, supplier_id: q.supplier_id, delivery_date: q.delivery_date, ...(q.delivery_note_number ? { delivery_note_number: q.delivery_note_number } : {}) })}>Ja, eine andere Lieferung</button>
            )}
            {owner && q.code === 'details_required' && <button type="button" className={`${S.ghost} w-full`} disabled={busy} onClick={() => setAsPost(true)}>Das ist kein Lieferschein</button>}
            {q.code === 'post' && <button type="button" className={`${S.ghost} w-full`} disabled={busy} onClick={() => complete(result.scan.id, { as_delivery_note: true })}>Die Ware kam damit, trotzdem erfassen</button>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${S.ghost} flex-1`} onClick={home}>Zurück</button>
              <button type="button" className={S.ghost} onClick={() => openFile(result.scan.id)}>Original ansehen</button>
              {q.code !== 'post' && <button type="button" className={`${S.ghost} !text-red-300`} disabled={busy} onClick={() => discard(result.scan.id)}>Verwerfen</button>}
            </div>
          </section>
        ) : (
          <>
            {locations.length > 1 && (
              <div>
                <label className={S.label} htmlFor="loc">Standort</label>
                <select id="loc" className={S.input} value={location} onChange={(e) => setLocation(e.target.value)}>{locations.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
              </div>
            )}
            <Capture busy={busy} label={owner ? 'Dokument fotografieren' : 'Lieferschein fotografieren'} onSend={send} />
            {(pending.length > 0 || scans.length > 0) && (
              <section className="space-y-2">
                <h2 className="font-bold text-[#f2efeb]">Noch zu erledigen</h2>
                <ul className="space-y-2">
                  {scans.map((s) => scanRow(s, s.status === 'new' ? 'Noch nicht gelesen' : s.filing ? `${kindName(s.document_kind)}, noch ablegen` : 'Angaben fehlen'))}
                  {pending.map(row)}
                </ul>
              </section>
            )}
            {done.length > 0 && <section className="space-y-2"><h2 className="font-bold text-[#f2efeb]">Zuletzt gebucht</h2><ul className="space-y-2">{done.map(row)}</ul></section>}
            {owner && (filed.length > 0 || search) && (
              <section className="space-y-2">
                <h2 className="font-bold text-[#f2efeb]">Abgelegte Post</h2>
                <input type="search" aria-label="Post suchen" placeholder="Absender, Thema oder Nummer suchen" className={S.input} value={search} onChange={(e) => setSearch(e.target.value)} />
                <ul className="space-y-2">{filed.map((s) => scanRow(s, `${kindName(s.document_kind)}${s.filing?.title ? ` · ${s.filing.title}` : ''}`))}</ul>
                {search && filed.length === 0 && <p className={`text-sm ${S.muted}`}>Nichts gefunden.</p>}
              </section>
            )}
          </>
        )}
    </div>
  );
};

const Login: React.FC<{ authFetch: (url: string, options?: RequestInit) => Promise<any>; onDone: (s: Session) => void }> = ({ authFetch, onDone }) => {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await authFetch('/api/erp/person/login', { method: 'POST', body: JSON.stringify({ name: name.trim(), password }) });
      onDone({ token: r.token, user: r.user });
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} className={`${S.card} p-4 sm:p-5 space-y-4`}>
      <p className="text-[#f2efeb]">Wer scannt?</p>
      <div><label className={S.label} htmlFor="p-name">Name</label><input id="p-name" autoComplete="username" required className={S.input} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div><label className={S.label} htmlFor="p-pw">Passwort</label><input id="p-pw" type="password" autoComplete="current-password" required className={S.input} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      {error && <Alert>{error}</Alert>}
      <button type="submit" className={`${S.primary} w-full`} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Anmelden</button>
    </form>
  );
};
