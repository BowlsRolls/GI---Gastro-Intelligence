import React, { useEffect, useState } from 'react';
import { Check, Loader2, Minus, Pencil, Plus } from 'lucide-react';
import { S, parseQty, showQty } from '../hirn/shared';
import { ArticlePicker } from './ArticlePicker';
import { Call, Candidate, Line, NOT_GOODS, Receipt, unitName } from './shared';

/** Eine Zeile vom Lieferschein: angekommene Menge, Artikel, oder „keine Ware“ */
export const LineCard: React.FC<{
  line: Line; receiptId: number; call: Call; editable: boolean; isOwner: boolean;
  onChange: (r: Receipt) => void; onError: (e: Error) => void;
}> = ({ line, receiptId, call, editable, isOwner, onChange, onError }) => {
  const open = line.match_status === 'unmatched' || line.match_status === 'suggested';
  const [editing, setEditing] = useState(open);
  const [busy, setBusy] = useState(false);
  const [qty, setQty] = useState(showQty(line.qty));
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [target, setTarget] = useState<Candidate | null>(null);
  const [factor, setFactor] = useState('');
  const [price, setPrice] = useState('');
  const [notGoods, setNotGoods] = useState(line.match_status === 'suggested' && line.line_type !== 'goods');
  const [lineType, setLineType] = useState(line.line_type !== 'goods' ? line.line_type : 'deposit');
  const [problem, setProblem] = useState<string | null>(null);
  const url = `/goods-receipts/${receiptId}/lines/${line.id}`;
  const unit = line.qty_unit || (line.raw_text ? 'Einheit' : unitName(line.base_unit));
  const returned = Number(line.qty) < 0;

  useEffect(() => { setQty(showQty(line.qty)); }, [line.qty]);
  useEffect(() => { setEditing(open); }, [open]);
  useEffect(() => {
    if (!editing || !editable) return;
    let live = true;
    call<Candidate[]>(`${url}/candidates`).then((c) => {
      if (!live) return;
      setCandidates(c);
      const first = c.find((x) => x.article_id === line.article_id) || c[0] || null;
      setTarget(first);
      setFactor(showQty(first?.base_qty_per_unit));
    }).catch((e) => { if (live) { setCandidates([]); onError(e); } });
    return () => { live = false; };
  }, [editing, editable, call, url, line.article_id, onError]);

  const patch = async (body: object) => {
    setBusy(true); setProblem(null);
    try {
      onChange(await call<Receipt>(url, { method: 'PATCH', body: JSON.stringify(body) }));
      return true;
    } catch (e) {
      onError(e as Error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const signed = (n: number) => (returned ? -n : n);
  const readQty = () => parseQty(qty.replace(/^-/, ''));
  const saveQty = async () => {
    const n = readQty();
    if (n === null) { setQty(showQty(line.qty)); return; }
    if (signed(n) !== Number(line.qty) && !(await patch({ qty: signed(n) }))) setQty(showQty(line.qty));
  };
  const step = (by: number) => {
    const n = Math.max(0, Math.abs(Number(line.qty)) + by);
    patch({ qty: signed(n) });
  };
  const pick = async (a: { id: number; name: string; base_unit: string }) => {
    setProblem(null);
    try {
      const [c] = await call<Candidate[]>(`${url}/candidates?article_id=${a.id}`);
      setTarget(c); setFactor(showQty(c.base_qty_per_unit));
    } catch (e) { onError(e as Error); }
  };
  const confirm = async () => {
    if (notGoods) { if (await patch({ action: 'ignore', line_type: lineType })) setEditing(false); return; }
    const f = parseQty(factor);
    const p = price.trim() ? parseQty(price) : undefined;
    if (!target) return setProblem('Bitte einen Artikel wählen.');
    if (!f) return setProblem(`Bitte eintragen, wie viel ${unitName(target.base_unit)} in 1 ${unit} steckt.`);
    if (p === null) return setProblem('Der Preis ist keine Zahl.');
    if (await patch({ action: 'confirm', article_id: target.article_id, base_qty_per_unit: f, manual_unit_value: p })) setEditing(false);
  };

  const f = parseQty(factor);
  const n = readQty();
  const options = [...(candidates || []), ...(target && !candidates?.some((c) => c.article_id === target.article_id) ? [target] : [])];
  const changed = line.document_qty !== null && Number(line.document_qty) !== Number(line.qty);

  return (
    <li className={`${S.card} p-4 space-y-3 ${editable && open ? '!border-amber-500/50' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-[#f2efeb] break-words">
            {line.raw_text || line.article_name}{line.pack_text && <span className={`font-normal ${S.muted}`}> · {line.pack_text}</span>}
          </h3>
          {line.match_status === 'confirmed' && (
            <p className="text-sm text-[#10b981] flex items-center gap-1.5">
              <Check className="h-4 w-4 shrink-0" />
              <span>{returned ? 'Rückgabe: ' : ''}{showQty(Math.abs(Number(line.base_qty)))} {unitName(line.base_unit)} {line.article_name}</span>
            </p>
          )}
          {line.match_status === 'ignored' && (
            <p className={`text-sm ${S.muted}`}>Zählt nicht zum Bestand ({NOT_GOODS.find(([k]) => k === line.line_type)?.[1] || 'keine Ware'})</p>
          )}
          {changed && <p className="text-sm text-amber-200">Auf dem Lieferschein: {showQty(line.document_qty)} {unit}</p>}
        </div>
        {editable && !open && !editing && line.raw_text && (
          <button type="button" className={`${S.ghost} !px-3 shrink-0`} aria-label={`Zuordnung von ${line.raw_text} ändern`} onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /></button>
        )}
      </div>

      {editable && line.match_status !== 'ignored' && !notGoods && (
        <div className="flex items-center gap-1.5">
          <span className={`text-sm ${S.muted}`}>{returned ? 'Zurück' : 'Angekommen'}</span>
          <button type="button" className={`${S.ghost} !px-3`} aria-label="Eins weniger" disabled={busy || Number(line.qty) === 0} onClick={() => step(-1)}><Minus className="h-4 w-4" /></button>
          <input className={`${S.input} !w-16 !px-1 text-center font-bold`} inputMode="decimal" aria-label={`Menge ${line.raw_text || line.article_name}`} value={qty}
            onChange={(e) => setQty(e.target.value)} onBlur={saveQty} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <button type="button" className={`${S.ghost} !px-3`} aria-label="Eins mehr" disabled={busy} onClick={() => step(1)}><Plus className="h-4 w-4" /></button>
          <span className="min-w-0 truncate text-sm text-[#f2efeb]">{unit}</span>
        </div>
      )}

      {editable && editing && (
        <div className="space-y-3 border-t border-[rgba(242,239,235,0.1)] pt-3">
          {candidates === null ? <Loader2 className="h-5 w-5 animate-spin text-[#10b981]" aria-label="Lädt" /> : (
            <>
              <p className="text-sm font-semibold text-[#f2efeb]">Was ist das bei uns?</p>
              <div className="space-y-2">
                {options.map((c) => (
                  <label key={c.article_id} className={`flex items-center gap-3 min-h-[44px] rounded-[6px] border px-3 text-sm cursor-pointer ${!notGoods && target?.article_id === c.article_id ? 'border-[#10b981] bg-[#10b981]/10' : 'border-[rgba(242,239,235,0.14)]'}`}>
                    <input type="radio" name={`line-${line.id}`} className="h-4 w-4 accent-[#10b981]" checked={!notGoods && target?.article_id === c.article_id}
                      onChange={() => { setNotGoods(false); setTarget(c); setFactor(showQty(c.base_qty_per_unit)); setProblem(null); }} />
                    <span className="font-semibold text-[#f2efeb]">{c.name}</span>
                  </label>
                ))}
                <label className={`flex items-center gap-3 min-h-[44px] rounded-[6px] border px-3 text-sm cursor-pointer ${notGoods ? 'border-[#10b981] bg-[#10b981]/10' : 'border-[rgba(242,239,235,0.14)]'}`}>
                  <input type="radio" name={`line-${line.id}`} className="h-4 w-4 accent-[#10b981]" checked={notGoods} onChange={() => { setNotGoods(true); setProblem(null); }} />
                  <span className="text-[#f2efeb]">Keine Ware (z. B. Pfand)</span>
                </label>
              </div>
              {notGoods ? (
                <select aria-label="Art der Zeile" className={S.input} value={lineType} onChange={(e) => setLineType(e.target.value)}>
                  {NOT_GOODS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              ) : (
                <>
                  <ArticlePicker call={call} label="Anderen Artikel suchen" onPick={pick} />
                  {target && (
                    <div>
                      <label className={S.label} htmlFor={`f-${line.id}`}>Wie viel steckt in 1 {unit}?</label>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <input id={`f-${line.id}`} className={`${S.input} !w-28 text-right`} inputMode="decimal" value={factor} onChange={(e) => { setFactor(e.target.value); setProblem(null); }} />
                        <span>{unitName(target.base_unit)}</span>
                        {f !== null && n !== null && <span className={S.muted}>zusammen <strong className="text-[#f2efeb]">{showQty(f * n)} {unitName(target.base_unit)}</strong></span>}
                      </div>
                    </div>
                  )}
                  {target && isOwner && (
                    <details className="text-sm">
                      <summary className={`cursor-pointer min-h-[44px] flex items-center underline ${S.muted}`}>Preis eintragen, falls noch keiner bekannt ist</summary>
                      <div className="flex items-center gap-2">
                        <input className={`${S.input} !w-28 text-right`} aria-label={`Nettopreis je ${unitName(target.base_unit)}`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
                        <span>€ netto je {unitName(target.base_unit)}</span>
                      </div>
                    </details>
                  )}
                </>
              )}
              {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
              <div className="flex gap-2">
                <button type="button" className={`${S.primary} flex-1`} disabled={busy} onClick={confirm}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Stimmt so</button>
                {!open && <button type="button" className={S.ghost} onClick={() => { setNotGoods(line.line_type !== 'goods'); setEditing(false); }}>Abbrechen</button>}
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
};
