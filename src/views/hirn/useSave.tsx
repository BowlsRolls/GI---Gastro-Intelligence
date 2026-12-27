import React, { useCallback, useRef, useState } from 'react';
import { AlertCircle, HelpCircle } from 'lucide-react';
import { ErpError, S, newKey } from './shared';

type Send = (confirm: boolean, idemKey: string) => Promise<void>;

/** Speichern mit Rückfrage: meldet das Hirn Bedenken, entscheidet der Mensch "Trotzdem speichern". */
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const last = useRef<Send | null>(null);
  const key = useRef(newKey());

  const attempt = useCallback(async (send: Send, confirm: boolean) => {
    last.current = send;
    setSaving(true); setError(null); setWarnings([]);
    try {
      await send(confirm, key.current);
      key.current = newKey();
    } catch (e) {
      const err = e as ErpError;
      if (err.code === 'confirmation_required') setWarnings(err.warnings?.length ? err.warnings : [err.message]);
      else setError(err.message || 'Speichern fehlgeschlagen');
      // Antwort vom Hirn = nichts gespeichert, neuer Versuch bekommt einen neuen Schlüssel.
      // Bei Netzfehlern bleibt der Schlüssel, damit nichts doppelt angelegt wird.
      if (err.code) key.current = newKey();
    } finally {
      setSaving(false);
    }
  }, []);

  const run = useCallback((send: Send) => attempt(send, false), [attempt]);
  const reset = useCallback(() => { setError(null); setWarnings([]); }, []);
  const notice = (
    <>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-[6px] border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /><span>{error}</span>
        </div>
      )}
      {warnings.length > 0 && (
        <div role="alert" className="rounded-[6px] border border-amber-500/40 bg-amber-500/10 px-3 py-3 text-sm text-amber-200 space-y-3">
          <div className="flex items-start gap-2">
            <HelpCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div className="space-y-1">{warnings.map((w) => <p key={w}>{w}</p>)}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={S.ghost} onClick={reset}>Zurück und prüfen</button>
            <button type="button" className={S.ghost} disabled={saving} onClick={() => last.current && attempt(last.current, true)}>
              Trotzdem speichern
            </button>
          </div>
        </div>
      )}
    </>
  );
  return { saving, run, reset, notice };
}
