import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  HaccpCategory,
  HaccpFrequency,
  HaccpChecklistTemplate,
  HaccpLogEntry,
} from '../types';
import {
  ThermometerSnowflake,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Plus,
  Download,
  Printer,
  Bot,
  Calendar,
  Search,
  Check,
  X,
  ShieldCheck,
  Clock,
  RotateCcw,
} from 'lucide-react';
import {
  downloadCSV,
  formatGermanDate,
  formatGermanDateTime,
  formatGermanNumber,
  triggerPrint,
} from '../utils/formatters';
import { HaccpTemperatureChart } from '../components/HaccpTemperatureChart';

interface Props {
  onOpenChat: (hint?: string) => void;
}

const CATEGORY_LABELS: Record<HaccpCategory, string> = {
  temperatur: 'Temperaturkontrolle',
  reinigung: 'Reinigungsplan',
  wareneingang: 'Wareneingang',
  hygiene: 'Personalhygiene',
};

const FREQUENCY_LABELS: Record<HaccpFrequency, string> = {
  fruehschicht: 'Frühschicht',
  spaetschicht: 'Spätschicht',
  taeglich: 'Täglich',
};

export const HaccpView: React.FC<Props> = ({ onOpenChat }) => {
  const {
    haccpTemplates,
    haccpLogs,
    logHaccpCheck,
    resolveHaccpDeviation,
    verifyHaccpLog,
    addHaccpTemplate,
    toggleHaccpTemplate,
    businessProfile,
    currentUser,
    canPerform,
  } = useApp();

  const todayIso = new Date().toISOString().split('T')[0];

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [activeShift, setActiveShift] = useState<'Frühschicht' | 'Spätschicht'>(() =>
    new Date().getHours() < 15 ? 'Frühschicht' : 'Spätschicht'
  );
  const [categoryFilter, setCategoryFilter] = useState<'alle' | HaccpCategory>('alle');
  const [frequencyFilter, setFrequencyFilter] = useState<'alle' | HaccpFrequency>('alle');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyScope, setHistoryScope] = useState<'date' | 'all'>('all');

  // Inline measurement/check inputs keyed by templateId
  const [tempInputs, setTempInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [correctiveInputs, setCorrectiveInputs] = useState<Record<string, string>>({});
  const [flagDeviationId, setFlagDeviationId] = useState<string | null>(null);
  const [recheckOpenIds, setRecheckOpenIds] = useState<Record<string, boolean>>({});
  const [inlineError, setInlineError] = useState<{ templateId: string; message: string } | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Resolution state for open deviations
  const [resolveInputs, setResolveInputs] = useState<Record<string, string>>({});
  const [resolveError, setResolveError] = useState<{ logId: string; message: string } | null>(null);

  // Add Template Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState<HaccpCategory>('temperatur');
  const [tplFrequency, setTplFrequency] = useState<HaccpFrequency>('fruehschicht');
  const [tplRequiresTemp, setTplRequiresTemp] = useState(true);
  const [tplZoneId, setTplZoneId] = useState('');
  const [tplMinTemp, setTplMinTemp] = useState('-22');
  const [tplMaxTemp, setTplMaxTemp] = useState('-18');
  const [tplRangeText, setTplRangeText] = useState('-18°C bis -22°C');
  const [tplInstruction, setTplInstruction] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const canManageTemplates =
    canPerform('canManageItems') || canPerform('canEditBusinessProfile') || canPerform('write_stock');
  const canVerifyLogs =
    canPerform('write_stock') || canPerform('canApproveWaste') || canPerform('canFinalizeInventory');

  const activeTemplates = useMemo(
    () => haccpTemplates.filter((t) => t.active),
    [haccpTemplates]
  );

  const logsForSelectedDate = useMemo(
    () => haccpLogs.filter((l) => l.date === selectedDate),
    [haccpLogs, selectedDate]
  );

  const latestLogByTemplateForDate = useMemo(() => {
    const map: Record<string, HaccpLogEntry> = {};
    for (const log of logsForSelectedDate) {
      if (!map[log.templateId]) {
        map[log.templateId] = log;
      }
    }
    return map;
  }, [logsForSelectedDate]);

  const completedTemplateIdsToday = useMemo(
    () => new Set(logsForSelectedDate.map((l) => l.templateId)),
    [logsForSelectedDate]
  );

  const tempTemplates = useMemo(
    () => activeTemplates.filter((t) => t.requiresTemperature),
    [activeTemplates]
  );
  const cleanTemplates = useMemo(
    () => activeTemplates.filter((t) => t.category === 'reinigung' || t.category === 'hygiene'),
    [activeTemplates]
  );

  const completedCount = activeTemplates.filter((t) => completedTemplateIdsToday.has(t.id)).length;
  const tempDoneCount = tempTemplates.filter((t) => completedTemplateIdsToday.has(t.id)).length;
  const cleanDoneCount = cleanTemplates.filter((t) => completedTemplateIdsToday.has(t.id)).length;
  const openDeviations = useMemo(
    () => haccpLogs.filter((l) => l.status === 'abweichung'),
    [haccpLogs]
  );

  const progressPercent =
    activeTemplates.length > 0 ? Math.round((completedCount / activeTemplates.length) * 100) : 0;

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeTemplates.filter((tpl) => {
      if (categoryFilter !== 'alle' && tpl.category !== categoryFilter) return false;
      if (frequencyFilter !== 'alle' && tpl.frequency !== frequencyFilter) return false;
      if (q) {
        return (
          tpl.title.toLowerCase().includes(q) ||
          tpl.instruction.toLowerCase().includes(q) ||
          (tpl.targetRangeText?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [activeTemplates, categoryFilter, frequencyFilter, searchQuery]);

  const displayedHistoryLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return haccpLogs.filter((log) => {
      if (historyScope === 'date' && log.date !== selectedDate) return false;
      if (categoryFilter !== 'alle' && log.category !== categoryFilter) return false;
      if (q) {
        return (
          log.title.toLowerCase().includes(q) ||
          log.checkedBy.toLowerCase().includes(q) ||
          (log.correctiveAction?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [haccpLogs, historyScope, selectedDate, categoryFilter, searchQuery]);

  const isTempOutOfRange = (tpl: HaccpChecklistTemplate, rawVal: string): boolean => {
    if (!tpl.requiresTemperature) return false;
    const cleaned = rawVal.trim().replace(',', '.');
    if (!cleaned) return false;
    const num = parseFloat(cleaned);
    if (isNaN(num)) return false;
    if (typeof tpl.targetMinTemp === 'number' && num < tpl.targetMinTemp) return true;
    if (typeof tpl.targetMaxTemp === 'number' && num > tpl.targetMaxTemp) return true;
    return false;
  };

  const handleStepTemp = (tpl: HaccpChecklistTemplate, delta: number) => {
    const currentRaw = (tempInputs[tpl.id] ?? '').replace(',', '.');
    const baseDefault =
      typeof tpl.targetMaxTemp === 'number' && typeof tpl.targetMinTemp === 'number'
        ? Math.round(((tpl.targetMinTemp + tpl.targetMaxTemp) / 2) * 10) / 10
        : 4;
    const currentNum = currentRaw === '' || isNaN(parseFloat(currentRaw)) ? baseDefault : parseFloat(currentRaw);
    const nextVal = Math.round((currentNum + delta) * 10) / 10;
    setTempInputs((prev) => ({ ...prev, [tpl.id]: String(nextVal) }));
    setInlineError(null);
  };

  const handleLogTemperature = (tpl: HaccpChecklistTemplate) => {
    setInlineError(null);
    const raw = (tempInputs[tpl.id] ?? '').trim().replace(',', '.');
    const parsed = parseFloat(raw);
    if (!raw || isNaN(parsed)) {
      setInlineError({
        templateId: tpl.id,
        message: 'Bitte eine gültige Temperatur in °C eingeben (z. B. -19,5 oder 1,8).',
      });
      return;
    }

    const res = logHaccpCheck({
      templateId: tpl.id,
      date: selectedDate,
      shift: activeShift,
      measuredTemp: parsed,
      correctiveAction: correctiveInputs[tpl.id],
      notes: noteInputs[tpl.id],
    });

    if (!res.success) {
      setInlineError({ templateId: tpl.id, message: res.error || 'Fehler beim Speichern.' });
      return;
    }

    setTempInputs((prev) => ({ ...prev, [tpl.id]: '' }));
    setNoteInputs((prev) => ({ ...prev, [tpl.id]: '' }));
    setCorrectiveInputs((prev) => ({ ...prev, [tpl.id]: '' }));
    setRecheckOpenIds((prev) => ({ ...prev, [tpl.id]: false }));
    setFeedbackBanner(
      res.entry?.status === 'abweichung'
        ? `Abweichung bei „${tpl.title}“ (${formatGermanNumber(parsed, 1)} °C) protokolliert – Korrekturmaßnahme erforderlich.`
        : `Messwert für „${tpl.title}“ (${formatGermanNumber(parsed, 1)} °C) revisionssicher gespeichert.`
    );
  };

  const handleLogNonTemp = (tpl: HaccpChecklistTemplate, withDeviation: boolean) => {
    setInlineError(null);
    const corrective = correctiveInputs[tpl.id]?.trim();
    const note = noteInputs[tpl.id]?.trim();

    if (withDeviation && !note && !corrective) {
      setInlineError({
        templateId: tpl.id,
        message: 'Bitte den festgestellten Mangel oder die Korrekturmaßnahme kurz beschreiben.',
      });
      return;
    }

    const res = logHaccpCheck({
      templateId: tpl.id,
      date: selectedDate,
      shift: activeShift,
      manualDeviation: withDeviation,
      correctiveAction: withDeviation ? corrective : undefined,
      notes: note,
    });

    if (!res.success) {
      setInlineError({ templateId: tpl.id, message: res.error || 'Fehler beim Speichern.' });
      return;
    }

    setNoteInputs((prev) => ({ ...prev, [tpl.id]: '' }));
    setCorrectiveInputs((prev) => ({ ...prev, [tpl.id]: '' }));
    setFlagDeviationId(null);
    setRecheckOpenIds((prev) => ({ ...prev, [tpl.id]: false }));
    setFeedbackBanner(
      withDeviation
        ? `Mangel für „${tpl.title}“ dokumentiert.`
        : `Prüfpunkt „${tpl.title}“ als erledigt & konform protokolliert.`
    );
  };

  const handleResolveDeviation = (logId: string) => {
    setResolveError(null);
    const actionText = resolveInputs[logId] || '';
    const res = resolveHaccpDeviation(logId, actionText);
    if (!res.success) {
      setResolveError({ logId, message: res.error || 'Korrekturmaßnahme erforderlich.' });
      return;
    }
    setResolveInputs((prev) => ({ ...prev, [logId]: '' }));
    setFeedbackBanner('Abweichung durch dokumentierte Korrekturmaßnahme abgeschlossen.');
  };

  const handleVerifyLog = (logId: string) => {
    const res = verifyHaccpLog(logId);
    if (!res.success && res.error) {
      setFeedbackBanner(res.error);
      return;
    }
    setFeedbackBanner('Protokolleintrag durch Leitung gegengezeichnet.');
  };

  const handleSelectZoneForModal = (zoneId: string) => {
    setTplZoneId(zoneId);
    const zone = businessProfile.storageZones.find((z) => z.id === zoneId);
    if (zone) {
      setTplRangeText(zone.targetTemp);
      if (!tplTitle.trim()) {
        setTplTitle(`${zone.name} – Temperaturprüfung`);
      }
      const matches = zone.targetTemp.match(/-?\d+(?:[.,]\d+)?/g);
      if (matches && matches.length >= 2) {
        const nums = matches.map((m) => parseFloat(m.replace(',', '.'))).sort((a, b) => a - b);
        setTplMinTemp(String(nums[0]));
        setTplMaxTemp(String(nums[1]));
      }
    }
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!tplTitle.trim()) {
      setModalError('Bitte eine Bezeichnung für den Prüfpunkt angeben.');
      return;
    }

    let minNum: number | undefined;
    let maxNum: number | undefined;
    if (tplRequiresTemp) {
      minNum = parseFloat(tplMinTemp.replace(',', '.'));
      maxNum = parseFloat(tplMaxTemp.replace(',', '.'));
      if (isNaN(minNum) || isNaN(maxNum) || minNum > maxNum) {
        setModalError('Bitte gültige Min-/Max-Solltemperaturen (Min ≤ Max) in °C angeben.');
        return;
      }
    }

    addHaccpTemplate({
      title: tplTitle.trim(),
      category: tplCategory,
      frequency: tplFrequency,
      requiresTemperature: tplRequiresTemp,
      storageZoneId: tplZoneId || undefined,
      targetMinTemp: minNum,
      targetMaxTemp: maxNum,
      targetRangeText: tplRequiresTemp
        ? tplRangeText.trim() || `${minNum}°C bis ${maxNum}°C`
        : undefined,
      instruction:
        tplInstruction.trim() ||
        'Sicht- bzw. Funktionsprüfung durchführen und bei Abweichungen Schichtleitung informieren.',
      active: true,
    });

    setTplTitle('');
    setTplInstruction('');
    setTplZoneId('');
    setModalError(null);
    setShowAddModal(false);
    setFeedbackBanner(`Neuer HACCP-Prüfpunkt „${tplTitle.trim()}“ hinzugefügt.`);
  };

  const handleExportCsv = () => {
    const header = [
      'Datum',
      'Zeitstempel',
      'Schicht',
      'Kategorie',
      'Prüfpunkt',
      'Sollwert',
      'Messwert (°C)',
      'Status',
      'Korrekturmaßnahme',
      'Notiz',
      'Erfasst durch',
      'Gegengezeichnet durch',
    ];
    const rows = haccpLogs.map((l) => [
      l.date,
      formatGermanDateTime(l.timestamp),
      l.shift,
      CATEGORY_LABELS[l.category],
      l.title,
      l.targetRangeText || '–',
      typeof l.measuredTemp === 'number' ? formatGermanNumber(l.measuredTemp, 1) : '–',
      l.status,
      l.correctiveAction || '',
      l.notes || '',
      l.checkedBy,
      l.verifiedBy || 'Ausstehend',
    ]);
    downloadCSV(`HACCP-Protokoll_${selectedDate}`, [header, ...rows]);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-[#10b981] mb-2">
            Lebensmittelhygiene (LMHV) · {businessProfile.businessName}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#f2efeb] tracking-[-0.03em] text-balance">
            HACCP-Checkliste
          </h1>
          <p className="text-sm text-[rgba(242,239,235,0.6)] mt-2 max-w-2xl leading-relaxed">
            Tägliche Dokumentation von Kühl- und Tiefkühltemperaturen, Reinigungsplänen sowie Wareneingangs- und Personalhygienekontrollen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
          <div className="flex items-center gap-2 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] px-3 py-2">
            <Calendar className="h-4 w-4 text-[#10b981] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayIso)}
              aria-label="Prüfdatum wählen"
              className="bg-transparent font-mono text-xs font-bold text-[#f2efeb] focus:outline-none tabular-nums"
            />
            {selectedDate !== todayIso && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className="font-mono text-[11px] font-bold text-[#10b981] hover:underline ml-1 cursor-pointer whitespace-nowrap"
              >
                Heute
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-2 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] px-3.5 py-2 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-[#10b981]" />
            <span>CSV-Export</span>
          </button>

          <button
            type="button"
            onClick={triggerPrint}
            className="flex items-center gap-2 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] px-3.5 py-2 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 text-[rgba(242,239,235,0.7)]" />
            <span>Drucken</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenChat('HACCP-Checkliste & Kühltemperaturen')}
            className="flex items-center gap-2 rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bot className="h-4 w-4 text-[#10b981]" />
            <span>HACCP-Rat</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div className="flex items-center justify-between gap-3 rounded-[6px] border border-[#10b981]/35 bg-[#10b981]/10 px-4 py-3 text-xs text-[#f2efeb] no-print">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#10b981] shrink-0" />
            <span className="font-medium">{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            aria-label="Meldung schließen"
            className="text-[rgba(242,239,235,0.6)] hover:text-[#f2efeb] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5">
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(242,239,235,0.5)]">
            Tagesfortschritt · {formatGermanDate(selectedDate)}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-[#f2efeb] tabular-nums">
              {completedCount} / {activeTemplates.length}
            </span>
            <span className="font-mono text-xs font-bold text-[#10b981] tabular-nums">
              {progressPercent} %
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-[2px] bg-[rgba(242,239,235,0.08)] overflow-hidden">
            <div
              className="h-full bg-[#10b981] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5">
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(242,239,235,0.5)]">
            Kühl- &amp; TK-Kontrollen
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-[#f2efeb] tabular-nums">
              {tempDoneCount} / {tempTemplates.length}
            </span>
            <span className="font-mono text-xs text-[rgba(242,239,235,0.55)]">Messpunkte</span>
          </div>
          <p className="mt-2 text-xs text-[rgba(242,239,235,0.5)]">
            Automatische Sollwertprüfung in °C
          </p>
        </div>

        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5">
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(242,239,235,0.5)]">
            Reinigung &amp; Hygiene
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-[#f2efeb] tabular-nums">
              {cleanDoneCount} / {cleanTemplates.length}
            </span>
            <span className="font-mono text-xs text-[rgba(242,239,235,0.55)]">Nachweise</span>
          </div>
          <p className="mt-2 text-xs text-[rgba(242,239,235,0.5)]">
            Flächen, Bretter, Hangiri &amp; Personal
          </p>
        </div>

        <div
          className={`rounded-[8px] border p-5 ${
            openDeviations.length > 0
              ? 'border-[#dc2626]/50 bg-[#dc2626]/10'
              : 'border-[rgba(242,239,235,0.1)] bg-[#18181b]'
          }`}
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(242,239,235,0.55)]">
            Offene Abweichungen
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                openDeviations.length > 0 ? 'text-red-400' : 'text-[#10b981]'
              }`}
            >
              {openDeviations.length}
            </span>
            <span
              className={`font-mono text-xs font-bold flex items-center gap-1 ${
                openDeviations.length > 0 ? 'text-red-400' : 'text-[#10b981]'
              }`}
            >
              {openDeviations.length > 0 ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Korrektur offen</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Alles konform</span>
                </>
              )}
            </span>
          </div>
          <p className="mt-2 text-xs text-[rgba(242,239,235,0.55)]">
            Aktive Schicht: <strong className="text-[#f2efeb]">{activeShift}</strong>
          </p>
        </div>
      </div>

      {/* Open Deviations Resolution Section (if any) */}
      {openDeviations.length > 0 && (
        <section className="rounded-[8px] border border-[#dc2626]/45 bg-[#18181b] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] bg-[#dc2626]/15 px-5 py-3.5">
            <div className="flex items-center gap-2.5 text-xs font-bold text-red-300">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
              <span>Offene HACCP-Abweichungen – Korrekturmaßnahme dokumentieren</span>
            </div>
            <span className="font-mono text-[11px] font-bold text-red-300 tabular-nums">
              {openDeviations.length} offen
            </span>
          </div>

          <div className="divide-y divide-[rgba(242,239,235,0.08)]">
            {openDeviations.map((dev) => (
              <div key={dev.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#f2efeb]">{dev.title}</span>
                    <span className="font-mono text-[11px] text-red-400 tabular-nums">
                      · {typeof dev.measuredTemp === 'number' ? `${formatGermanNumber(dev.measuredTemp, 1)} °C` : 'Mangel gemeldet'}
                      {dev.targetRangeText ? ` (Soll: ${dev.targetRangeText})` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-[rgba(242,239,235,0.55)] font-mono tabular-nums">
                    {formatGermanDateTime(dev.timestamp)} · {dev.shift} · Erfasst von {dev.checkedBy}
                    {dev.notes ? ` · Notiz: ${dev.notes}` : ''}
                  </p>
                  {resolveError?.logId === dev.id && (
                    <p className="text-xs font-semibold text-red-400 pt-1">{resolveError.message}</p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 lg:w-[440px]">
                  <input
                    type="text"
                    placeholder="Korrekturmaßnahme eingeben (z. B. Techniker gerufen, Ware umgelagert)..."
                    value={resolveInputs[dev.id] || ''}
                    onChange={(e) => {
                      setResolveInputs((prev) => ({ ...prev, [dev.id]: e.target.value }));
                      if (resolveError?.logId === dev.id) setResolveError(null);
                    }}
                    className="flex-1 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] px-3 py-2 text-xs text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleResolveDeviation(dev.id)}
                    className="rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Abweichung schließen
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 30-Day Historical Temperature Compliance Line Chart */}
      <HaccpTemperatureChart
        logs={haccpLogs}
        templates={haccpTemplates}
        anchorDate={selectedDate}
      />

      {/* Business Profile Storage Zones Reference */}
      {businessProfile.storageZones.length > 0 && (
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[rgba(242,239,235,0.55)]">
              Soll-Temperaturbereiche aus Betriebsprofil ({businessProfile.storageZones.length} Zonen)
            </span>
            <span className="font-mono text-[11px] text-[rgba(242,239,235,0.45)]">
              Prüfer im Dienst: <strong className="text-[#f2efeb]">{currentUser.name}</strong>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {businessProfile.storageZones.map((zone) => (
              <div
                key={zone.id}
                className="rounded-[4px] bg-[#111113] border border-[rgba(242,239,235,0.08)] px-3 py-2.5"
              >
                <div className="text-xs font-bold text-[#f2efeb] truncate" title={zone.name}>
                  {zone.name}
                </div>
                <div className="font-mono text-xs font-bold text-[#10b981] mt-1 tabular-nums">
                  {zone.targetTemp}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Toolbar & Active Shift Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Segmented Tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#18181b] p-1">
            {(
              [
                ['alle', 'Alle Punkte'],
                ['temperatur', 'Temperaturen'],
                ['reinigung', 'Reinigungsplan'],
                ['wareneingang', 'Wareneingang'],
                ['hygiene', 'Hygiene'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === key
                    ? 'bg-[#f2efeb] text-[#111113] font-extrabold'
                    : 'text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Frequency Filter */}
          <select
            value={frequencyFilter}
            onChange={(e) => setFrequencyFilter(e.target.value as 'alle' | HaccpFrequency)}
            aria-label="Schichtfilter"
            className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3 py-2 text-xs font-semibold text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
          >
            <option value="alle">Alle Intervalle</option>
            <option value="fruehschicht">Frühschicht</option>
            <option value="spaetschicht">Spätschicht</option>
            <option value="taeglich">Täglich</option>
          </select>

          {/* Search */}
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[rgba(242,239,235,0.45)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Prüfpunkt suchen..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] pl-8 pr-3 py-2 text-xs text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.4)] focus:border-[#10b981] focus:outline-none w-48 sm:w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Active Logging Shift Selector */}
          <div className="flex items-center gap-1 rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#18181b] p-1">
            {(['Frühschicht', 'Spätschicht'] as const).map((shift) => (
              <button
                key={shift}
                type="button"
                onClick={() => setActiveShift(shift)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeShift === shift
                    ? 'bg-[#10b981] text-[#111113] font-extrabold'
                    : 'text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
                }`}
              >
                {shift}
              </button>
            ))}
          </div>

          {canManageTemplates && (
            <button
              type="button"
              onClick={() => {
                setModalError(null);
                setShowAddModal(true);
              }}
              className="flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Prüfpunkt anlegen</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Daily Checklist Execution Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] pb-2.5">
          <h2 className="font-mono text-[11px] tracking-[0.08em] uppercase text-[rgba(242,239,235,0.55)]">
            01. Tägliche Prüfpunkte ({filteredTemplates.length})
          </h2>
          <span className="font-mono text-[11px] text-[rgba(242,239,235,0.45)] tabular-nums">
            Buchung als: {currentUser.name} ({activeShift})
          </span>
        </div>

        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] divide-y divide-[rgba(242,239,235,0.08)]">
          {filteredTemplates.length === 0 ? (
            <div className="p-10 text-center text-xs text-[rgba(242,239,235,0.55)] space-y-3">
              <ThermometerSnowflake className="h-8 w-8 text-[rgba(242,239,235,0.3)] mx-auto" />
              <p className="font-bold text-[#f2efeb]">Keine passenden HACCP-Prüfpunkte gefunden</p>
              <p>Passen Sie die Filterkriterien an oder legen Sie einen neuen Prüfpunkt an.</p>
              {canManageTemplates && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ersten Prüfpunkt anlegen</span>
                </button>
              )}
            </div>
          ) : (
            filteredTemplates.map((tpl) => {
              const latestLog = latestLogByTemplateForDate[tpl.id];
              const isEditingRecheck = Boolean(recheckOpenIds[tpl.id]);
              const showInputForm = !latestLog || isEditingRecheck;
              const rawTemp = tempInputs[tpl.id] ?? '';
              const outOfRangePreview = isTempOutOfRange(tpl, rawTemp);
              const isFlaggingDeviation = flagDeviationId === tpl.id;

              return (
                <div
                  key={tpl.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-[rgba(242,239,235,0.02)] transition-colors"
                >
                  {/* Left: Description & Target */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[rgba(242,239,235,0.5)]">
                      <span className="text-[#10b981] font-bold">{CATEGORY_LABELS[tpl.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{FREQUENCY_LABELS[tpl.frequency]}</span>
                      {tpl.targetRangeText && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#f2efeb] font-bold tabular-nums">
                            Soll: {tpl.targetRangeText}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <h3 className="font-display text-base font-extrabold text-[#f2efeb] tracking-tight">
                        {tpl.title}
                      </h3>
                    </div>

                    <p className="text-xs text-[rgba(242,239,235,0.62)] leading-relaxed max-w-3xl">
                      {tpl.instruction}
                    </p>

                    {/* Existing Log Status Summary (when already logged for selectedDate) */}
                    {latestLog && (
                      <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold ${
                            latestLog.status === 'konform'
                              ? 'text-[#10b981]'
                              : latestLog.status === 'korrigiert'
                                ? 'text-amber-400'
                                : 'text-red-400'
                          }`}
                        >
                          {latestLog.status === 'konform' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : latestLog.status === 'korrigiert' ? (
                            <Wrench className="h-3.5 w-3.5" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {latestLog.status === 'konform'
                              ? 'Konform'
                              : latestLog.status === 'korrigiert'
                                ? 'Korrigiert'
                                : 'Abweichung offen'}
                          </span>
                        </span>

                        {typeof latestLog.measuredTemp === 'number' && (
                          <span className="font-mono font-bold text-[#f2efeb] tabular-nums">
                            Messwert: {formatGermanNumber(latestLog.measuredTemp, 1)} °C
                          </span>
                        )}

                        <span className="font-mono text-[11px] text-[rgba(242,239,235,0.5)] tabular-nums">
                          {formatGermanDateTime(latestLog.timestamp)} · {latestLog.checkedBy}
                        </span>

                        {latestLog.verifiedBy && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#10b981]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Geprüft: {latestLog.verifiedBy}</span>
                          </span>
                        )}

                        {latestLog.correctiveAction && (
                          <span className="text-[11px] text-amber-300">
                            Korrektur: {latestLog.correctiveAction}
                          </span>
                        )}
                      </div>
                    )}

                    {inlineError?.templateId === tpl.id && (
                      <p className="text-xs font-semibold text-red-400 pt-1">{inlineError.message}</p>
                    )}
                  </div>

                  {/* Right: Action & Measurement Controls */}
                  <div className="flex flex-col items-stretch lg:items-end gap-2.5 shrink-0 no-print">
                    {showInputForm ? (
                      tpl.requiresTemperature ? (
                        <div className="flex flex-col gap-2 w-full lg:w-auto">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] overflow-hidden">
                              <button
                                type="button"
                                onClick={() => handleStepTemp(tpl, -0.5)}
                                className="px-2.5 py-2 font-mono text-xs font-bold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer tabular-nums"
                                title="-0,5 °C"
                              >
                                -0,5
                              </button>
                              <input
                                type="number"
                                step="0.1"
                                placeholder="°C"
                                value={rawTemp}
                                onChange={(e) => {
                                  setTempInputs((prev) => ({ ...prev, [tpl.id]: e.target.value }));
                                  if (inlineError?.templateId === tpl.id) setInlineError(null);
                                }}
                                aria-label={`Temperatur für ${tpl.title}`}
                                className={`w-20 bg-transparent px-2 py-2 text-center font-mono text-sm font-bold focus:outline-none tabular-nums ${
                                  outOfRangePreview ? 'text-red-400' : 'text-[#f2efeb]'
                                }`}
                              />
                              <span className="pr-2 font-mono text-xs text-[rgba(242,239,235,0.45)]">
                                °C
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStepTemp(tpl, 0.5)}
                                className="px-2.5 py-2 font-mono text-xs font-bold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] border-l border-[rgba(242,239,235,0.1)] cursor-pointer tabular-nums"
                                title="+0,5 °C"
                              >
                                +0,5
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleLogTemperature(tpl)}
                              className={`px-4 py-2 rounded-[4px] text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                                outOfRangePreview
                                  ? 'bg-[#dc2626] text-white hover:bg-red-700'
                                  : 'bg-[#10b981] text-[#111113] hover:bg-emerald-400'
                              }`}
                            >
                              {outOfRangePreview ? 'Abweichung buchen' : 'Wert speichern'}
                            </button>

                            {latestLog && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRecheckOpenIds((prev) => ({ ...prev, [tpl.id]: false }))
                                }
                                className="px-2.5 py-2 rounded-[4px] border border-[rgba(242,239,235,0.14)] text-xs text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb] cursor-pointer"
                              >
                                Abbrechen
                              </button>
                            )}
                          </div>

                          {outOfRangePreview && (
                            <div className="flex flex-col gap-1.5 rounded-[4px] border border-red-500/35 bg-red-500/10 p-2.5">
                              <span className="text-[11px] font-bold text-red-300 flex items-center gap-1.5">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>Wert liegt außerhalb des Sollbereichs ({tpl.targetRangeText})</span>
                              </span>
                              <input
                                type="text"
                                placeholder="Korrekturmaßnahme (optional direkt eintragen)..."
                                value={correctiveInputs[tpl.id] || ''}
                                onChange={(e) =>
                                  setCorrectiveInputs((prev) => ({
                                    ...prev,
                                    [tpl.id]: e.target.value,
                                  }))
                                }
                                className="rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] px-2.5 py-1.5 text-xs text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-stretch lg:items-end gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleLogNonTemp(tpl, false)}
                              className="flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              <span>Erledigt (Konform)</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setFlagDeviationId(isFlaggingDeviation ? null : tpl.id);
                                setInlineError(null);
                              }}
                              className="flex items-center gap-1.5 rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Mangel melden</span>
                            </button>

                            {latestLog && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRecheckOpenIds((prev) => ({ ...prev, [tpl.id]: false }))
                                }
                                className="px-2.5 py-2 rounded-[4px] border border-[rgba(242,239,235,0.14)] text-xs text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb] cursor-pointer"
                              >
                                Abbrechen
                              </button>
                            )}
                          </div>

                          {isFlaggingDeviation && (
                            <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-[420px] pt-1">
                              <input
                                type="text"
                                placeholder="Mangel / Korrekturmaßnahme beschreiben..."
                                value={noteInputs[tpl.id] || ''}
                                onChange={(e) => {
                                  setNoteInputs((prev) => ({ ...prev, [tpl.id]: e.target.value }));
                                  if (inlineError?.templateId === tpl.id) setInlineError(null);
                                }}
                                className="flex-1 rounded-[4px] border border-red-500/40 bg-[#111113] px-3 py-2 text-xs text-[#f2efeb] focus:border-red-400 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleLogNonTemp(tpl, true)}
                                className="rounded-[4px] bg-[#dc2626] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-red-700 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                Mangel buchen
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {canVerifyLogs && !latestLog.verifiedBy && (
                          <button
                            type="button"
                            onClick={() => handleVerifyLog(latestLog.id)}
                            className="flex items-center gap-1.5 rounded-[4px] border border-[#10b981]/50 bg-[#10b981]/15 px-3 py-2 text-xs font-bold text-[#10b981] hover:bg-[#10b981]/25 cursor-pointer whitespace-nowrap"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Gegenzeichnen</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setRecheckOpenIds((prev) => ({ ...prev, [tpl.id]: true }))
                          }
                          className="flex items-center gap-1.5 rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#111113] px-3 py-2 text-xs font-semibold text-[rgba(242,239,235,0.75)] hover:text-[#f2efeb] hover:border-[rgba(242,239,235,0.3)] cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Nachmessen / Neu</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Audit History Table */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgba(242,239,235,0.1)] pb-2.5">
          <h2 className="font-mono text-[11px] tracking-[0.08em] uppercase text-[rgba(242,239,235,0.55)] flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-[#10b981]" />
            <span>02. HACCP-Protokoll &amp; Audit-Verlauf ({displayedHistoryLogs.length})</span>
          </h2>

          <div className="flex items-center gap-1 rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#18181b] p-1 self-start sm:self-auto no-print">
            <button
              type="button"
              onClick={() => setHistoryScope('date')}
              className={`px-3 py-1 rounded-[4px] text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                historyScope === 'date'
                  ? 'bg-[#f2efeb] text-[#111113] font-extrabold'
                  : 'text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
              }`}
            >
              Nur {formatGermanDate(selectedDate)}
            </button>
            <button
              type="button"
              onClick={() => setHistoryScope('all')}
              className={`px-3 py-1 rounded-[4px] text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                historyScope === 'all'
                  ? 'bg-[#f2efeb] text-[#111113] font-extrabold'
                  : 'text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
              }`}
            >
              Alle Einträge ({haccpLogs.length})
            </button>
          </div>
        </div>

        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111113] font-mono text-[11px] uppercase text-[rgba(242,239,235,0.55)] border-b border-[rgba(242,239,235,0.1)]">
              <tr>
                <th className="py-3 px-4">Zeitpunkt &amp; Schicht</th>
                <th className="py-3 px-4">Prüfpunkt</th>
                <th className="py-3 px-4 text-right">Messwert</th>
                <th className="py-3 px-4">Status &amp; Maßnahme</th>
                <th className="py-3 px-4">Prüfer &amp; Freigabe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(242,239,235,0.08)]">
              {displayedHistoryLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-[rgba(242,239,235,0.5)]">
                    Keine protokollierten HACCP-Einträge für die aktuelle Auswahl vorhanden.
                  </td>
                </tr>
              ) : (
                displayedHistoryLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[rgba(242,239,235,0.03)] transition-colors">
                    <td className="py-3 px-4 font-mono whitespace-nowrap tabular-nums">
                      <div className="font-bold text-[#f2efeb]">{formatGermanDate(log.date)}</div>
                      <div className="text-[11px] text-[rgba(242,239,235,0.5)]">
                        {new Date(log.timestamp).toLocaleTimeString('de-DE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        Uhr · {log.shift}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-bold text-[#f2efeb]">{log.title}</div>
                      <div className="text-[11px] font-mono text-[rgba(242,239,235,0.5)]">
                        {CATEGORY_LABELS[log.category]}
                        {log.targetRangeText ? ` · Soll: ${log.targetRangeText}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap tabular-nums">
                      {typeof log.measuredTemp === 'number' ? (
                        <span
                          className={
                            log.status === 'abweichung'
                              ? 'text-red-400'
                              : log.status === 'korrigiert'
                                ? 'text-amber-400'
                                : 'text-[#10b981]'
                          }
                        >
                          {formatGermanNumber(log.measuredTemp, 1)} °C
                        </span>
                      ) : (
                        <span className="text-[rgba(242,239,235,0.55)]">Sicht-/Planprüfung</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div
                        className={`inline-flex items-center gap-1.5 font-bold ${
                          log.status === 'konform'
                            ? 'text-[#10b981]'
                            : log.status === 'korrigiert'
                              ? 'text-amber-400'
                              : 'text-red-400'
                        }`}
                      >
                        {log.status === 'konform' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : log.status === 'korrigiert' ? (
                          <Wrench className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {log.status === 'konform'
                            ? 'Konform'
                            : log.status === 'korrigiert'
                              ? 'Korrigiert'
                              : 'Abweichung'}
                        </span>
                      </div>
                      {(log.correctiveAction || log.notes) && (
                        <p className="text-[11px] text-[rgba(242,239,235,0.65)] mt-0.5 max-w-md">
                          {log.correctiveAction || log.notes}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#f2efeb]">{log.checkedBy}</div>
                      {log.verifiedBy ? (
                        <div className="text-[11px] font-mono text-[#10b981] flex items-center gap-1 mt-0.5">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Freigabe: {log.verifiedBy}</span>
                        </div>
                      ) : canVerifyLogs ? (
                        <button
                          type="button"
                          onClick={() => handleVerifyLog(log.id)}
                          className="mt-1 font-mono text-[11px] font-bold text-[#10b981] hover:underline cursor-pointer no-print"
                        >
                          Jetzt gegenzeichnen →
                        </button>
                      ) : (
                        <div className="text-[11px] font-mono text-[rgba(242,239,235,0.4)] mt-0.5">
                          Freigabe ausstehend
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Template Management Quick Toggle Footer for Supervisors */}
      {canManageTemplates && (
        <section className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-3 no-print">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[rgba(242,239,235,0.55)]">
              Vorlagenverwaltung ({haccpTemplates.length} Prüfpunkte konfiguriert)
            </h3>
            <span className="text-[11px] text-[rgba(242,239,235,0.45)]">
              Nicht benötigte Prüfpunkte können deaktiviert werden
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {haccpTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => toggleHaccpTemplate(tpl.id)}
                className={`px-3 py-1.5 rounded-[4px] border text-xs font-semibold transition-colors cursor-pointer ${
                  tpl.active
                    ? 'border-[#10b981]/40 bg-[#10b981]/10 text-[#f2efeb]'
                    : 'border-[rgba(242,239,235,0.1)] bg-[#111113] text-[rgba(242,239,235,0.4)] line-through'
                }`}
              >
                {tpl.title}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Add Custom HACCP Checkpoint */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6 no-print">
          <div className="w-full max-w-lg rounded-[8px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] bg-[#111113] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-[#10b981]" />
                <h2 className="font-display text-base font-extrabold text-[#f2efeb]">
                  Neuen HACCP-Prüfpunkt anlegen
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-[4px] p-1 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTemplate} className="p-5 space-y-4 text-xs">
              {modalError && (
                <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 p-3 text-red-300 font-semibold">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Bezeichnung des Prüfpunkts
                </label>
                <input
                  type="text"
                  placeholder="z. B. Eiswürfelbereiter Reinigung & Desinfektion"
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                    Kategorie
                  </label>
                  <select
                    value={tplCategory}
                    onChange={(e) => {
                      const val = e.target.value as HaccpCategory;
                      setTplCategory(val);
                      if (val === 'reinigung' || val === 'hygiene') {
                        setTplRequiresTemp(false);
                      } else if (val === 'temperatur') {
                        setTplRequiresTemp(true);
                      }
                    }}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold text-[#f2efeb]"
                  >
                    <option value="temperatur">Temperaturkontrolle</option>
                    <option value="reinigung">Reinigungsplan</option>
                    <option value="wareneingang">Wareneingang</option>
                    <option value="hygiene">Personalhygiene</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                    Prüfintervall / Schicht
                  </label>
                  <select
                    value={tplFrequency}
                    onChange={(e) => setTplFrequency(e.target.value as HaccpFrequency)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold text-[#f2efeb]"
                  >
                    <option value="fruehschicht">Frühschicht</option>
                    <option value="spaetschicht">Spätschicht</option>
                    <option value="taeglich">Täglich (beliebige Schicht)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[4px] border border-[rgba(242,239,235,0.12)] bg-[#111113] px-3.5 py-2.5">
                <span className="font-semibold text-[#f2efeb]">
                  Temperaturmessung (°C) erforderlich?
                </span>
                <button
                  type="button"
                  onClick={() => setTplRequiresTemp((prev) => !prev)}
                  className={`px-3 py-1 rounded-[4px] font-mono text-[11px] font-bold cursor-pointer ${
                    tplRequiresTemp
                      ? 'bg-[#10b981] text-[#111113]'
                      : 'bg-[rgba(242,239,235,0.1)] text-[rgba(242,239,235,0.7)]'
                  }`}
                >
                  {tplRequiresTemp ? 'Ja (°C-Eingabe)' : 'Nein (Checkliste)'}
                </button>
              </div>

              {tplRequiresTemp && (
                <div className="space-y-3 rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#111113] p-3.5">
                  <div>
                    <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                      Lagerzone aus Betriebsprofil verknüpfen (optional)
                    </label>
                    <select
                      value={tplZoneId}
                      onChange={(e) => handleSelectZoneForModal(e.target.value)}
                      className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] p-2 text-[#f2efeb]"
                    >
                      <option value="">– Keine Verknüpfung / Manuelle Grenzwerte –</option>
                      {businessProfile.storageZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} ({z.targetTemp})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[rgba(242,239,235,0.65)] mb-1">
                        Min °C
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={tplMinTemp}
                        onChange={(e) => setTplMinTemp(e.target.value)}
                        className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] p-2 font-mono font-bold text-[#f2efeb] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[rgba(242,239,235,0.65)] mb-1">
                        Max °C
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={tplMaxTemp}
                        onChange={(e) => setTplMaxTemp(e.target.value)}
                        className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] p-2 font-mono font-bold text-[#f2efeb] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[rgba(242,239,235,0.65)] mb-1">
                        Sollwert-Anzeige
                      </label>
                      <input
                        type="text"
                        value={tplRangeText}
                        onChange={(e) => setTplRangeText(e.target.value)}
                        placeholder="-18°C bis -22°C"
                        className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] p-2 font-mono text-[#f2efeb]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Arbeitsanweisung / Prüfhinweis
                </label>
                <textarea
                  rows={3}
                  placeholder="Was muss das Personal konkret prüfen oder dokumentieren?"
                  value={tplInstruction}
                  onChange={(e) => setTplInstruction(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[rgba(242,239,235,0.1)]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-4 py-2 font-semibold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="rounded-[4px] bg-[#10b981] px-5 py-2 font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  Prüfpunkt speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
