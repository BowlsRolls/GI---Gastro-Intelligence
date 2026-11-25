import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { HaccpChecklistTemplate, HaccpLogEntry } from '../types';
import { formatGermanDate, formatGermanNumber } from '../utils/formatters';
import { TrendingUp, ThermometerSnowflake } from 'lucide-react';

interface Props {
  logs: HaccpLogEntry[];
  templates: HaccpChecklistTemplate[];
  anchorDate: string; // YYYY-MM-DD
}

interface DayCompliancePoint {
  date: string;
  shortLabel: string;
  compliancePercent: number | null;
  totalChecks: number;
  conformChecks: number;
  deviationChecks: number;
  correctedChecks: number;
  tkTemp: number | null;
  fischTemp: number | null;
  gemueseTemp: number | null;
  thekeTemp: number | null;
}

const ZONE_SERIES = [
  {
    key: 'tkTemp' as const,
    templateId: 'haccp-tpl-tk',
    label: 'Tiefkühllager (-18° bis -22°C)',
    shortName: 'Tiefkühlung',
    color: '#38bdf8',
  },
  {
    key: 'fischTemp' as const,
    templateId: 'haccp-tpl-fisch',
    label: 'Kühlhaus 2 Fisch (0° bis +2°C)',
    shortName: 'Fischkühlung',
    color: '#10b981',
  },
  {
    key: 'gemueseTemp' as const,
    templateId: 'haccp-tpl-gemuese',
    label: 'Kühlhaus 1 Gemüse (+4° bis +6°C)',
    shortName: 'Gemüsekühlung',
    color: '#a78bfa',
  },
  {
    key: 'thekeTemp' as const,
    templateId: 'haccp-tpl-theke',
    label: 'Thekenkühlung (+4° bis +7°C)',
    shortName: 'Theke',
    color: '#f59e0b',
  },
];

export const HaccpTemperatureChart: React.FC<Props> = ({ logs, templates, anchorDate }) => {
  const [chartMode, setChartMode] = useState<'compliance' | 'temperatures'>('compliance');
  const [selectedZoneTplId, setSelectedZoneTplId] = useState<string>('alle');

  const chartData = useMemo<DayCompliancePoint[]>(() => {
    const baseTime = anchorDate ? new Date(`${anchorDate}T12:00:00Z`).getTime() : Date.now();
    const validBase = isNaN(baseTime) ? Date.now() : baseTime;

    const points: DayCompliancePoint[] = [];
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(validBase - offset * 86400000);
      const dateStr = d.toISOString().split('T')[0];
      const shortLabel = `${String(d.getUTCDate()).padStart(2, '0')}.${String(
        d.getUTCMonth() + 1
      ).padStart(2, '0')}.`;

      const dayTempLogs = logs.filter(
        (l) => l.date === dateStr && typeof l.measuredTemp === 'number'
      );

      const totalChecks = dayTempLogs.length;
      const conformChecks = dayTempLogs.filter((l) => l.status === 'konform').length;
      const deviationChecks = dayTempLogs.filter((l) => l.status === 'abweichung').length;
      const correctedChecks = dayTempLogs.filter((l) => l.status === 'korrigiert').length;

      const compliancePercent =
        totalChecks > 0 ? Math.round((conformChecks / totalChecks) * 100) : null;

      const getTempForTpl = (tplId: string): number | null => {
        const match = dayTempLogs.find((l) => l.templateId === tplId);
        return match && typeof match.measuredTemp === 'number' ? match.measuredTemp : null;
      };

      points.push({
        date: dateStr,
        shortLabel,
        compliancePercent,
        totalChecks,
        conformChecks,
        deviationChecks,
        correctedChecks,
        tkTemp: getTempForTpl('haccp-tpl-tk'),
        fischTemp: getTempForTpl('haccp-tpl-fisch'),
        gemueseTemp: getTempForTpl('haccp-tpl-gemuese'),
        thekeTemp: getTempForTpl('haccp-tpl-theke'),
      });
    }
    return points;
  }, [logs, anchorDate]);

  const summary30d = useMemo(() => {
    const totals = chartData.reduce(
      (acc, pt) => {
        acc.total += pt.totalChecks;
        acc.conform += pt.conformChecks;
        acc.outliers += pt.deviationChecks + pt.correctedChecks;
        if (pt.totalChecks > 0) acc.daysWithLogs += 1;
        return acc;
      },
      { total: 0, conform: 0, outliers: 0, daysWithLogs: 0 }
    );

    const rate =
      totals.total > 0 ? Math.round((totals.conform / totals.total) * 1000) / 10 : 0;

    return {
      ...totals,
      rate,
    };
  }, [chartData]);

  const focusedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedZoneTplId),
    [templates, selectedZoneTplId]
  );

  const visibleZoneSeries = useMemo(() => {
    if (selectedZoneTplId === 'alle') return ZONE_SERIES;
    return ZONE_SERIES.filter((z) => z.templateId === selectedZoneTplId);
  }, [selectedZoneTplId]);

  return (
    <section
      aria-label="30-Tage Temperatur-Compliance Verlauf"
      className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 sm:p-6 space-y-5"
    >
      {/* Chart Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[rgba(242,239,235,0.08)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#10b981]">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>30-Tage Temperatur-Compliance</span>
          </div>
          <h2 className="font-display text-lg font-extrabold text-[#f2efeb] tracking-tight">
            {chartMode === 'compliance'
              ? 'Historische Temperatur-Konformität (letzte 30 Tage)'
              : 'Temperaturverlauf nach Kühlzone (°C)'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
          {/* Mode Switcher */}
          <div className="flex items-center gap-1 rounded-[6px] border border-[rgba(242,239,235,0.12)] bg-[#111113] p-1">
            <button
              type="button"
              onClick={() => setChartMode('compliance')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'compliance'
                  ? 'bg-[#10b981] text-[#111113] font-extrabold'
                  : 'text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
              }`}
            >
              Compliance-Rate (%)
            </button>
            <button
              type="button"
              onClick={() => setChartMode('temperatures')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'temperatures'
                  ? 'bg-[#10b981] text-[#111113] font-extrabold'
                  : 'text-[rgba(242,239,235,0.65)] hover:text-[#f2efeb]'
              }`}
            >
              Temperaturwerte (°C)
            </button>
          </div>

          {chartMode === 'temperatures' && (
            <select
              value={selectedZoneTplId}
              onChange={(e) => setSelectedZoneTplId(e.target.value)}
              aria-label="Kühlzone für Temperaturkurve wählen"
              className="rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] px-3 py-2 text-xs font-semibold text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
            >
              <option value="alle">Alle 4 Kühlzonen</option>
              {ZONE_SERIES.map((z) => (
                <option key={z.templateId} value={z.templateId}>
                  {z.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* 30-Day Quantitative Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="rounded-[4px] border border-[rgba(242,239,235,0.08)] bg-[#111113] px-4 py-3 flex items-baseline justify-between gap-2">
          <span className="text-[rgba(242,239,235,0.6)]">30-Tage-Compliance</span>
          <span className="font-mono text-base font-bold text-[#10b981] tabular-nums">
            {summary30d.total > 0 ? `${formatGermanNumber(summary30d.rate, 1)} %` : '–'}
          </span>
        </div>
        <div className="rounded-[4px] border border-[rgba(242,239,235,0.08)] bg-[#111113] px-4 py-3 flex items-baseline justify-between gap-2">
          <span className="text-[rgba(242,239,235,0.6)]">Erfasste Messungen</span>
          <span className="font-mono text-base font-bold text-[#f2efeb] tabular-nums">
            {summary30d.total} ({summary30d.daysWithLogs} Tage)
          </span>
        </div>
        <div className="rounded-[4px] border border-[rgba(242,239,235,0.08)] bg-[#111113] px-4 py-3 flex items-baseline justify-between gap-2">
          <span className="text-[rgba(242,239,235,0.6)]">Sollwert-Abweichungen</span>
          <span
            className={`font-mono text-base font-bold tabular-nums ${
              summary30d.outliers > 0 ? 'text-amber-400' : 'text-[#10b981]'
            }`}
          >
            {summary30d.outliers} Ereignisse
          </span>
        </div>
      </div>

      {/* Chart Viewport */}
      {summary30d.total === 0 ? (
        <div className="h-[260px] flex flex-col items-center justify-center rounded-[6px] border border-dashed border-[rgba(242,239,235,0.12)] bg-[#111113] text-center p-6 space-y-2">
          <ThermometerSnowflake className="h-7 w-7 text-[rgba(242,239,235,0.3)]" />
          <p className="text-xs font-bold text-[#f2efeb]">
            Noch keine Temperaturmessungen in diesem 30-Tage-Fenster
          </p>
          <p className="text-[11px] text-[rgba(242,239,235,0.5)]">
            Erfassen Sie unten eine Kühl- oder Tiefkühltemperatur, um die Trendkurve zu befüllen.
          </p>
        </div>
      ) : (
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'compliance' ? (
              <LineChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid
                  stroke="rgba(242,239,235,0.08)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: 'rgba(242,239,235,0.55)', fontSize: 11, fontFamily: 'Space Mono' }}
                  axisLine={{ stroke: 'rgba(242,239,235,0.15)' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={22}
                />
                <YAxis
                  domain={[0, 105]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(val) => `${val}%`}
                  tick={{ fill: 'rgba(242,239,235,0.55)', fontSize: 11, fontFamily: 'Space Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={100}
                  stroke="rgba(16, 185, 129, 0.35)"
                  strokeDasharray="4 4"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as DayCompliancePoint;
                    return (
                      <div className="rounded-[6px] border border-[rgba(242,239,235,0.2)] bg-[#111113] px-3.5 py-2.5 text-xs shadow-xl space-y-1">
                        <div className="font-mono font-bold text-[#f2efeb] tabular-nums">
                          {formatGermanDate(pt.date)}
                        </div>
                        {pt.totalChecks === 0 ? (
                          <div className="text-[rgba(242,239,235,0.55)]">
                            Keine Messungen dokumentiert
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                              <span className="text-[rgba(242,239,235,0.65)]">Compliance:</span>
                              <span
                                className={`font-bold ${
                                  pt.compliancePercent === 100
                                    ? 'text-[#10b981]'
                                    : pt.deviationChecks > 0
                                      ? 'text-red-400'
                                      : 'text-amber-400'
                                }`}
                              >
                                {pt.compliancePercent} %
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                              <span className="text-[rgba(242,239,235,0.65)]">Konform:</span>
                              <span className="text-[#f2efeb]">
                                {pt.conformChecks} / {pt.totalChecks}
                              </span>
                            </div>
                            {(pt.correctedChecks > 0 || pt.deviationChecks > 0) && (
                              <div className="font-mono text-[11px] text-amber-300 pt-0.5 tabular-nums">
                                {pt.correctedChecks > 0 && `${pt.correctedChecks} korrigiert`}
                                {pt.correctedChecks > 0 && pt.deviationChecks > 0 && ' · '}
                                {pt.deviationChecks > 0 && `${pt.deviationChecks} offen`}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="compliancePercent"
                  name="Temperatur-Compliance (%)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  connectNulls
                  dot={(dotProps) => {
                    const { cx, cy, payload } = dotProps;
                    if (typeof cx !== 'number' || typeof cy !== 'number') return <g />;
                    const pt = payload as DayCompliancePoint;
                    if (pt.compliancePercent === null) return <g />;
                    const fill =
                      pt.deviationChecks > 0
                        ? '#dc2626'
                        : pt.compliancePercent < 100
                          ? '#f59e0b'
                          : '#10b981';
                    return (
                      <circle
                        key={pt.date}
                        cx={cx}
                        cy={cy}
                        r={pt.compliancePercent < 100 ? 4.5 : 3}
                        fill={fill}
                        stroke="#111113"
                        strokeWidth={1.5}
                      />
                    );
                  }}
                  activeDot={{ r: 5.5, fill: '#f2efeb', stroke: '#10b981', strokeWidth: 2 }}
                />
              </LineChart>
            ) : (
              <LineChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid
                  stroke="rgba(242,239,235,0.08)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: 'rgba(242,239,235,0.55)', fontSize: 11, fontFamily: 'Space Mono' }}
                  axisLine={{ stroke: 'rgba(242,239,235,0.15)' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={22}
                />
                <YAxis
                  tickFormatter={(val) => `${val}°`}
                  tick={{ fill: 'rgba(242,239,235,0.55)', fontSize: 11, fontFamily: 'Space Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                {focusedTemplate && typeof focusedTemplate.targetMaxTemp === 'number' && (
                  <ReferenceLine
                    y={focusedTemplate.targetMaxTemp}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{
                      value: `Max ${focusedTemplate.targetMaxTemp}°C`,
                      fill: '#f87171',
                      fontSize: 10,
                      fontFamily: 'Space Mono',
                      position: 'insideTopRight',
                    }}
                  />
                )}
                {focusedTemplate && typeof focusedTemplate.targetMinTemp === 'number' && (
                  <ReferenceLine
                    y={focusedTemplate.targetMinTemp}
                    stroke="#38bdf8"
                    strokeDasharray="4 4"
                    label={{
                      value: `Min ${focusedTemplate.targetMinTemp}°C`,
                      fill: '#38bdf8',
                      fontSize: 10,
                      fontFamily: 'Space Mono',
                      position: 'insideBottomRight',
                    }}
                  />
                )}
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as DayCompliancePoint;
                    return (
                      <div className="rounded-[6px] border border-[rgba(242,239,235,0.2)] bg-[#111113] px-3.5 py-2.5 text-xs shadow-xl space-y-1.5">
                        <div className="font-mono font-bold text-[#f2efeb] tabular-nums">
                          {formatGermanDate(pt.date)}
                        </div>
                        {payload.map((entry) => (
                          <div
                            key={String(entry.dataKey)}
                            className="flex items-center justify-between gap-4 font-mono tabular-nums"
                          >
                            <span style={{ color: entry.color }}>{entry.name}:</span>
                            <span className="font-bold text-[#f2efeb]">
                              {typeof entry.value === 'number'
                                ? `${formatGermanNumber(entry.value, 1)} °C`
                                : '–'}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                {visibleZoneSeries.map((series) => (
                  <Line
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.shortName}
                    stroke={series.color}
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 2.5, fill: series.color, strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#f2efeb', stroke: series.color, strokeWidth: 2 }}
                  />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {/* Clean Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[rgba(242,239,235,0.08)] text-[11px] font-mono text-[rgba(242,239,235,0.55)]">
        {chartMode === 'compliance' ? (
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#10b981]" />
              <span>100 % Sollwert-konform</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#f59e0b]" />
              <span>Abweichung korrigiert</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#dc2626]" />
              <span>Abweichung offen</span>
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {visibleZoneSeries.map((z) => (
              <span key={z.key} className="flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-[2px]"
                  style={{ backgroundColor: z.color }}
                />
                <span>{z.shortName}</span>
              </span>
            ))}
          </div>
        )}
        <span className="tabular-nums">
          Zeitraum: {formatGermanDate(chartData[0]?.date)} –{' '}
          {formatGermanDate(chartData[chartData.length - 1]?.date)}
        </span>
      </div>
    </section>
  );
};
