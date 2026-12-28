import React, { useEffect, useRef, useState } from 'react';
import { Camera, FileUp, Loader2, X } from 'lucide-react';
import { S } from '../hirn/shared';
import { shrink } from './shared';

const MAX_PAGES = 10;

/** Seiten fotografieren oder Datei wählen, dann alles zusammen auslesen lassen */
export const Capture: React.FC<{ busy: boolean; onSend: (files: File[]) => Promise<boolean> }> = ({ busy, onSend }) => {
  const [pages, setPages] = useState<{ file: File; url: string | null }[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const shown = useRef(pages);
  shown.current = pages;
  useEffect(() => () => shown.current.forEach((p) => p.url && URL.revokeObjectURL(p.url)), []);

  const add = async (list: FileList | null, input: HTMLInputElement) => {
    const files = Array.from(list || []);
    input.value = '';
    if (!files.length) return;
    setProblem(null);
    const pdf = files.some((f) => f.type === 'application/pdf') || pages.some((p) => p.file.type === 'application/pdf');
    if (pdf && files.length + pages.length > 1) return setProblem('Bitte entweder ein PDF oder Fotos wählen.');
    if (files.length + pages.length > MAX_PAGES) return setProblem(`Höchstens ${MAX_PAGES} Seiten je Lieferschein.`);
    setPreparing(true);
    const ready: File[] = [];
    for (const f of files) ready.push(await shrink(f));      // nacheinander, damit das Handy nicht ausgeht
    setPages((p) => [...p, ...ready.map((file) => ({ file, url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null }))]);
    setPreparing(false);
  };
  const drop = (i: number) => setPages((p) => {
    if (p[i].url) URL.revokeObjectURL(p[i].url!);
    return p.filter((_, n) => n !== i);
  });
  const send = async () => {
    if (await onSend(pages.map((p) => p.file))) {
      pages.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      setPages([]);
    }
  };

  return (
    <section className={`${S.card} p-4 sm:p-5 space-y-4`} aria-label="Lieferschein scannen">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" data-testid="camera" onChange={(e) => add(e.target.files, e.target)} />
      <input ref={picker} type="file" accept="image/*,application/pdf" multiple className="hidden" data-testid="picker" onChange={(e) => add(e.target.files, e.target)} />
      {pages.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {pages.map((p, i) => (
            <li key={p.url || i} className="relative">
              {p.url ? <img src={p.url} alt={`Seite ${i + 1}`} className="h-32 w-24 object-cover rounded-[6px] border border-[rgba(242,239,235,0.18)]" />
                : <div className="h-32 w-24 grid place-items-center rounded-[6px] border border-[rgba(242,239,235,0.18)] text-sm font-bold">PDF</div>}
              {!busy && (
                <button type="button" aria-label={`Seite ${i + 1} entfernen`} onClick={() => drop(i)}
                  className="absolute -top-3 -right-3 h-11 w-11 grid place-items-center cursor-pointer">
                  <span className="h-7 w-7 grid place-items-center rounded-full bg-[#f2efeb] text-[#111113]"><X className="h-4 w-4" /></span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
      {pages.length === 0 ? (
        <div className="space-y-2">
          <button type="button" className={`${S.primary} w-full !min-h-[64px] !text-base`} disabled={preparing || busy} onClick={() => camera.current?.click()}>
            {preparing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}Lieferschein fotografieren
          </button>
          <button type="button" className={`${S.ghost} w-full`} disabled={preparing || busy} onClick={() => picker.current?.click()}><FileUp className="h-4 w-4" />Foto oder PDF auswählen</button>
        </div>
      ) : (
        <div className="space-y-2">
          <button type="button" className={`${S.primary} w-full !min-h-[56px] !text-base`} disabled={busy || preparing} onClick={send}>
            {busy ? <><Loader2 className="h-5 w-5 animate-spin" />Wird gelesen, bitte warten</> : `${pages.length === 1 ? 'Eine Seite' : `${pages.length} Seiten`} auslesen`}
          </button>
          {!busy && pages[0].file.type !== 'application/pdf' && (
            <button type="button" className={`${S.ghost} w-full`} disabled={preparing} onClick={() => camera.current?.click()}>
              {preparing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}Weitere Seite fotografieren
            </button>
          )}
        </div>
      )}
    </section>
  );
};
