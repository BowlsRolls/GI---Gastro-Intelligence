import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Building2, AlertTriangle, Download, Sparkles, Check } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, freeQuotas, togglePremium, resetToDemoData, currentUser } = useApp();

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [priceWarningPercent, setPriceWarningPercent] = useState(settings.priceWarningThresholdPercent);
  const [categoriesText, setCategoriesText] = useState(settings.defaultCategories.join(', '));
  const [locationsText, setLocationsText] = useState(settings.defaultStorageLocations.join(', '));
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cats = categoriesText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const locs = locationsText
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);

    updateSettings({
      businessName,
      priceWarningThresholdPercent: Number(priceWarningPercent) || 5,
      defaultCategories: cats,
      defaultStorageLocations: locs,
    });

    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleExportBackup = () => {
    const backupData = {
      timestamp: new Date().toISOString(),
      businessName: settings.businessName,
      backupUser: currentUser.name,
      settings: settings,
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `GI_ToolBox_Backup_${settings.businessName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-[#10b981] mb-1.5">
            Konfiguration · Schwellenwerte &amp; Kontingente
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            Betriebs- &amp; Systemeinstellungen
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Betriebsdaten, Schwellenwerte für Preiswarnungen, Kategorien und Kontingente verwalten.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportBackup}
          className="flex items-center gap-1.5 rounded-[4px] border border-[rgba(242,239,235,0.14)] bg-[#18181b] px-3.5 py-2 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer whitespace-nowrap self-start lg:self-auto"
        >
          <Download className="h-3.5 w-3.5 text-[#10b981]" />
          <span>Datensicherung (JSON)</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Core Parameters */}
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#f2efeb] border-b border-[rgba(242,239,235,0.08)] pb-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#10b981]" />
            <span>Betriebsdaten &amp; Schwellenwerte</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Betriebsname</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-semibold text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
              />
              <span className="text-[11px] text-[rgba(242,239,235,0.45)] mt-1 block">
                Erscheint auf Inventurblättern, Rechnungsprüfungen und CSV-Exporten.
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Preiswarnungs-Schwellenwert (% Erhöhung)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={priceWarningPercent}
                  onChange={(e) => setPriceWarningPercent(parseFloat(e.target.value) || 0)}
                  className="w-32 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold font-mono tabular-nums text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                />
                <span className="font-mono font-bold text-[rgba(242,239,235,0.65)]">%</span>
              </div>
              <span className="text-[11px] text-[rgba(242,239,235,0.45)] mt-1 block">
                Löst im Scan-Tool eine Warnung aus, wenn der Belegeinzelpreis den bisherigen EK um diesen Prozentsatz übersteigt.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Standard-Kategorien (kommagetrennt)
              </label>
              <textarea
                rows={2}
                value={categoriesText}
                onChange={(e) => setCategoriesText(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Standard-Lagerorte (kommagetrennt)
              </label>
              <textarea
                rows={2}
                value={locationsText}
                onChange={(e) => setLocationsText(e.target.value)}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-5 py-2.5 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
            >
              {saveSuccess && <Check className="h-4 w-4" />}
              <span>{saveSuccess ? 'Gespeichert!' : 'Einstellungen sichern'}</span>
            </button>
          </div>
        </div>

        {/* Free Quotas */}
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[rgba(242,239,235,0.08)] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#10b981]" />
              <h2 className="text-sm font-bold text-[#f2efeb]">Freikontingente (Freemium-Modell)</h2>
            </div>
            <button
              type="button"
              onClick={() => togglePremium()}
              className="rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] px-3 py-1.5 text-[11px] font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer self-start sm:self-auto"
            >
              {freeQuotas.isPremiumActive ? 'Premium deaktivieren' : 'Premium aktivieren (unbegrenzt)'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] p-4 bg-[#111113]">
              <span className="font-bold text-[#f2efeb] block">Bestandssynchronisierungen</span>
              <span className="text-[11px] text-[rgba(242,239,235,0.5)] block mt-0.5">
                Automatischer Abgleich nach Erfassungen
              </span>
              <div className="mt-2.5 flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-2xl font-extrabold text-[#10b981]">
                  {freeQuotas.isPremiumActive ? '∞' : freeQuotas.stockSyncsRemaining}
                </span>
                <span className="text-[rgba(242,239,235,0.5)] text-xs">/ 3 verbleibend</span>
              </div>
            </div>

            <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] p-4 bg-[#111113]">
              <span className="font-bold text-[#f2efeb] block">Beleg-Positionsabgleiche</span>
              <span className="text-[11px] text-[rgba(242,239,235,0.5)] block mt-0.5">
                Automatische Artikelprüfung im Scan
              </span>
              <div className="mt-2.5 flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-2xl font-extrabold text-[#10b981]">
                  {freeQuotas.isPremiumActive ? '∞' : freeQuotas.invoiceReconcilesRemaining}
                </span>
                <span className="text-[rgba(242,239,235,0.5)] text-xs">/ 3 verbleibend</span>
              </div>
            </div>

            <div className="rounded-[4px] border border-[rgba(242,239,235,0.1)] p-4 bg-[#111113]">
              <span className="font-bold text-[#f2efeb] block">KI-Preiswarnungs-Prüfungen</span>
              <span className="text-[11px] text-[rgba(242,239,235,0.5)] block mt-0.5">
                Historischer Preisanstieg-Alarm
              </span>
              <div className="mt-2.5 flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-2xl font-extrabold text-[#10b981]">
                  {freeQuotas.isPremiumActive ? '∞' : freeQuotas.priceAlertsRemaining}
                </span>
                <span className="text-[rgba(242,239,235,0.5)] text-xs">/ 3 verbleibend</span>
              </div>
            </div>
          </div>
        </div>

        {/* Demo Data Reset */}
        <div className="rounded-[8px] border border-[#dc2626]/35 bg-[#dc2626]/10 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-red-300 font-bold text-xs">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            <span>Testdaten-Reset (Gastronomie-Musterbetrieb Bowls &amp; Rolls Rheine)</span>
          </div>
          <p className="text-xs text-red-200/80 leading-relaxed">
            Setzt alle Artikel, offenen und abgeschlossenen Inventuren, TYW-Protokolle, Dokumente und Buchungssätze auf den definierten Demodaten-Stand zurück.
          </p>
          <div className="pt-1 flex items-center gap-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="rounded-[4px] bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white hover:bg-red-700 cursor-pointer"
              >
                Demo-Musterbetrieb zurücksetzen
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    resetToDemoData();
                    setConfirmReset(false);
                  }}
                  className="rounded-[4px] bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white hover:bg-red-700 cursor-pointer"
                >
                  Ja, jetzt vollständig zurücksetzen
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.2)] px-3 py-2 text-xs font-semibold text-[#f2efeb] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
