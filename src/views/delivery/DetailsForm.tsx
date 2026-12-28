import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { S } from '../hirn/shared';
import { Call, Supplier, today } from './shared';

export interface Details { supplier_id: number; delivery_date: string; delivery_note_number?: string }

/** Lieferant, Lieferdatum und Nummer: was die Erkennung nicht sicher lesen konnte, trägt hier ein Mensch ein */
export const DetailsForm: React.FC<{
  call: Call; busy: boolean; submitLabel: string; onSubmit: (d: Details) => void; onCancel?: () => void;
  supplierId?: number | null; suggested?: Supplier[]; date?: string | null; number?: string | null;
}> = ({ call, busy, submitLabel, onSubmit, onCancel, supplierId, suggested = [], date, number }) => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplier, setSupplier] = useState(supplierId ? String(supplierId) : '');
  const [day, setDay] = useState(date || '');
  const [no, setNo] = useState(number || '');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    call<Supplier[]>('/suppliers').then((s) => live && setSuppliers(s)).catch((e) => live && setProblem(e.message));
    return () => { live = false; };
  }, [call]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier) return setProblem('Bitte den Lieferanten wählen.');
    if (!day) return setProblem('Bitte den Tag der Lieferung eintragen.');
    setProblem(null);
    onSubmit({ supplier_id: Number(supplier), delivery_date: day, ...(no.trim() ? { delivery_note_number: no.trim() } : {}) });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className={S.label} htmlFor="d-supplier">Lieferant</label>
        {suggested.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {suggested.map((s) => (
              <button key={s.id} type="button" aria-pressed={supplier === String(s.id)} onClick={() => setSupplier(String(s.id))}
                className={`${S.ghost} ${supplier === String(s.id) ? '!border-[#10b981] bg-[#10b981]/10' : ''}`}>{s.name}</button>
            ))}
          </div>
        )}
        <select id="d-supplier" className={S.input} value={supplier} onChange={(e) => setSupplier(e.target.value)}>
          <option value="">Bitte wählen</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div>
        <label className={S.label} htmlFor="d-day">Geliefert am</label>
        <div className="flex gap-2">
          <input id="d-day" type="date" max={today()} className={S.input} value={day} onChange={(e) => setDay(e.target.value)} />
          <button type="button" className={S.ghost} onClick={() => setDay(today())}>Heute</button>
        </div>
      </div>
      <div>
        <label className={S.label} htmlFor="d-no">Lieferscheinnummer (falls vorhanden)</label>
        <input id="d-no" className={S.input} value={no} onChange={(e) => setNo(e.target.value)} />
      </div>
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
      <div className="flex gap-2">
        <button type="submit" className={`${S.primary} flex-1`} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{submitLabel}</button>
        {onCancel && <button type="button" className={S.ghost} onClick={onCancel}>Abbrechen</button>}
      </div>
    </form>
  );
};
