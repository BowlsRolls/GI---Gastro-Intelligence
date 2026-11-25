import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Building2,
  Phone,
  Clock,
  Truck,
  Thermometer,
  ShieldAlert,
  Plus,
  Trash2,
  Check,
  Save,
  Lock,
} from 'lucide-react';
import { BusinessSpecialRule } from '../types';

export const BusinessProfileView: React.FC = () => {
  const {
    businessProfile,
    updateBusinessProfile,
    addSpecialRule,
    deleteSpecialRule,
    addStorageZone,
    deleteStorageZone,
    addSupplier,
    canPerform,
    currentUser,
  } = useApp();

  const isEditable = canPerform('canEditBusinessProfile');

  const [activeTab, setActiveTab] = useState<'stammdaten' | 'lieferanten' | 'zonen' | 'regeln' | 'notfall'>('stammdaten');

  const [formData, setFormData] = useState({
    businessName: businessProfile.businessName,
    legalForm: businessProfile.legalForm,
    ownerName: businessProfile.ownerName,
    taxNumber: businessProfile.taxNumber,
    vatId: businessProfile.vatId,
    street: businessProfile.street,
    zipCode: businessProfile.zipCode,
    city: businessProfile.city,
    phone: businessProfile.phone,
    email: businessProfile.email,
    conceptDescription: businessProfile.conceptDescription,
    openingHours: businessProfile.openingHours,
    earlyShift: businessProfile.shiftHours?.earlyShift || '',
    lateShift: businessProfile.shiftHours?.lateShift || '',
  });

  const [savedNotice, setSavedNotice] = useState(false);

  const [showAddRuleModal, setShowAddRuleModal] = useState(false);
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState<BusinessSpecialRule['category']>('Wareneingang');
  const [newRuleDesc, setNewRuleDesc] = useState('');

  const [showAddZoneModal, setShowAddZoneModal] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneTemp, setNewZoneTemp] = useState('');
  const [newZoneDesc, setNewZoneDesc] = useState('');

  const [showAddSuppModal, setShowAddSuppModal] = useState(false);
  const [newSuppName, setNewSuppName] = useState('');
  const [newSuppCustNr, setNewSuppCustNr] = useState('');
  const [newSuppDays, setNewSuppDays] = useState('');
  const [newSuppTime, setNewSuppTime] = useState('');
  const [newSuppNotes, setNewSuppNotes] = useState('');

  const handleSaveStammdaten = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;

    updateBusinessProfile({
      businessName: formData.businessName,
      legalForm: formData.legalForm,
      ownerName: formData.ownerName,
      taxNumber: formData.taxNumber,
      vatId: formData.vatId,
      street: formData.street,
      zipCode: formData.zipCode,
      city: formData.city,
      phone: formData.phone,
      email: formData.email,
      conceptDescription: formData.conceptDescription,
      openingHours: formData.openingHours,
      shiftHours: {
        earlyShift: formData.earlyShift,
        lateShift: formData.lateShift,
      },
    });

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleTitle.trim() || !newRuleDesc.trim()) return;

    addSpecialRule({
      title: newRuleTitle.trim(),
      category: newRuleCategory,
      description: newRuleDesc.trim(),
    });

    setNewRuleTitle('');
    setNewRuleDesc('');
    setShowAddRuleModal(false);
  };

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim() || !newZoneTemp.trim()) return;

    addStorageZone({
      name: newZoneName.trim(),
      targetTemp: newZoneTemp.trim(),
      description: newZoneDesc.trim(),
    });

    setNewZoneName('');
    setNewZoneTemp('');
    setNewZoneDesc('');
    setShowAddZoneModal(false);
  };

  const handleAddSupp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSuppName.trim()) return;

    addSupplier({
      name: newSuppName.trim(),
      customerNumber: newSuppCustNr.trim() || 'K-999',
      deliveryDays: newSuppDays.trim() || 'Nach Vereinbarung',
      deliveryTimeWindow: newSuppTime.trim() || '08:00 – 12:00 Uhr',
      notes: newSuppNotes.trim(),
    });

    setNewSuppName('');
    setNewSuppCustNr('');
    setNewSuppDays('');
    setNewSuppTime('');
    setNewSuppNotes('');
    setShowAddSuppModal(false);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.08em] uppercase text-[#10b981] mb-1.5">
            Betriebsdokumentation · {businessProfile.businessName}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f2efeb] tracking-[-0.03em]">
            Ausführliches Betriebsprofil
          </h1>
          <p className="text-xs sm:text-sm text-[rgba(242,239,235,0.6)] mt-1.5">
            Zentrale Stammdaten, Lieferanten-Lieferfenster, Temperatur-Lagerzonen sowie betriebliche Besonderheiten und HACCP-Regeln.
          </p>
        </div>

        {!isEditable && (
          <div className="flex items-center gap-2 rounded-[4px] bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 text-xs font-bold text-amber-300 shrink-0">
            <Lock className="h-4 w-4 text-amber-400" />
            <span>Nur-Lese-Modus ({currentUser.roleLabel})</span>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-[rgba(242,239,235,0.1)] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('stammdaten')}
          className={`flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'stammdaten'
              ? 'bg-[#f2efeb] text-[#111113]'
              : 'bg-[#18181b] text-[rgba(242,239,235,0.65)] border border-[rgba(242,239,235,0.12)] hover:text-[#f2efeb]'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          <span>Stammdaten &amp; Zeiten</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('regeln')}
          className={`flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'regeln'
              ? 'bg-[#f2efeb] text-[#111113]'
              : 'bg-[#18181b] text-[rgba(242,239,235,0.65)] border border-[rgba(242,239,235,0.12)] hover:text-[#f2efeb]'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
          <span>Eigenheiten &amp; Sonderregeln ({businessProfile.specialRules.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lieferanten')}
          className={`flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'lieferanten'
              ? 'bg-[#f2efeb] text-[#111113]'
              : 'bg-[#18181b] text-[rgba(242,239,235,0.65)] border border-[rgba(242,239,235,0.12)] hover:text-[#f2efeb]'
          }`}
        >
          <Truck className="h-3.5 w-3.5" />
          <span>Lieferanten ({businessProfile.suppliers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('zonen')}
          className={`flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'zonen'
              ? 'bg-[#f2efeb] text-[#111113]'
              : 'bg-[#18181b] text-[rgba(242,239,235,0.65)] border border-[rgba(242,239,235,0.12)] hover:text-[#f2efeb]'
          }`}
        >
          <Thermometer className="h-3.5 w-3.5" />
          <span>Lagerzonen ({businessProfile.storageZones.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notfall')}
          className={`flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'notfall'
              ? 'bg-[#f2efeb] text-[#111113]'
              : 'bg-[#18181b] text-[rgba(242,239,235,0.65)] border border-[rgba(242,239,235,0.12)] hover:text-[#f2efeb]'
          }`}
        >
          <Phone className="h-3.5 w-3.5" />
          <span>Notfallkontakte</span>
        </button>
      </div>

      {/* 1. STAMMDATEN */}
      {activeTab === 'stammdaten' && (
        <form onSubmit={handleSaveStammdaten} className="space-y-6">
          <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#f2efeb] border-b border-[rgba(242,239,235,0.08)] pb-3 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#10b981]" />
              <span>Rechtliche &amp; Betriebliche Stammdaten</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Betriebsname</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Rechtsform</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.legalForm}
                  onChange={(e) => setFormData({ ...formData, legalForm: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Inhaber / Vertretungsberechtigt
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.ownerName}
                  onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Steuernummer</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.taxNumber}
                  onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-mono text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">USt-IdNr.</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.vatId}
                  onChange={(e) => setFormData({ ...formData, vatId: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-mono text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Telefon</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Straße &amp; Hausnummer</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.street}
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">PLZ</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.zipCode}
                  onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-mono text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Ort</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 text-xs">
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                E-Mail für Belege &amp; Anfragen
              </label>
              <input
                type="email"
                disabled={!isEditable}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full sm:w-1/2 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
              />
            </div>

            <div className="pt-2 text-xs">
              <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                Betriebskonzept &amp; gastronomische Ausrichtung
              </label>
              <textarea
                rows={2}
                disabled={!isEditable}
                value={formData.conceptDescription}
                onChange={(e) => setFormData({ ...formData, conceptDescription: e.target.value })}
                className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#f2efeb] border-b border-[rgba(242,239,235,0.08)] pb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#10b981]" />
              <span>Öffnungszeiten &amp; Schichtmodelle</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Gäste-Öffnungszeiten</label>
                <textarea
                  rows={3}
                  disabled={!isEditable}
                  value={formData.openingHours}
                  onChange={(e) => setFormData({ ...formData, openingHours: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Frühschicht (Vorbereitung, Wareneingang)
                </label>
                <textarea
                  rows={3}
                  disabled={!isEditable}
                  value={formData.earlyShift}
                  onChange={(e) => setFormData({ ...formData, earlyShift: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Spätschicht (Service, Zählung, TYW)
                </label>
                <textarea
                  rows={3}
                  disabled={!isEditable}
                  value={formData.lateShift}
                  onChange={(e) => setFormData({ ...formData, lateShift: e.target.value })}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] disabled:opacity-55 focus:border-[#10b981] focus:outline-none"
                />
              </div>
            </div>

            {isEditable && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-5 py-2.5 text-xs font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  {savedNotice ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                  <span>{savedNotice ? 'Änderungen gespeichert!' : 'Betriebsdaten speichern'}</span>
                </button>
              </div>
            )}
          </div>
        </form>
      )}

      {/* 2. SONDERREGELN */}
      {activeTab === 'regeln' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[rgba(242,239,235,0.65)]">
              Hinterlegte Hausregeln, HACCP-Standards und Ausnahmeregelungen. Der{' '}
              <strong className="text-[#f2efeb]">GI Copilot</strong> nutzt diese Daten direkt für betriebsbezogene Antworten.
            </div>
            {isEditable && (
              <button
                type="button"
                onClick={() => setShowAddRuleModal(true)}
                className="flex items-center gap-1.5 rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neue Sonderregel hinterlegen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {businessProfile.specialRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-2.5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-[4px] bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-amber-400">
                      {rule.category}
                    </span>
                    {isEditable && (
                      <button
                        type="button"
                        onClick={() => deleteSpecialRule(rule.id)}
                        className="text-[rgba(242,239,235,0.4)] hover:text-red-400 p-1 cursor-pointer"
                        title="Regel entfernen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#f2efeb] mt-2.5">{rule.title}</h3>
                  <p className="text-xs text-[rgba(242,239,235,0.62)] mt-1.5 leading-relaxed">{rule.description}</p>
                </div>

                {rule.appliesToArticles && rule.appliesToArticles.length > 0 && (
                  <div className="pt-2.5 border-t border-[rgba(242,239,235,0.08)] flex flex-wrap gap-1.5 font-mono text-[10px] text-[rgba(242,239,235,0.55)]">
                    <span>Betrifft:</span>
                    <span>{rule.appliesToArticles.join(' · ')}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. LIEFERANTEN */}
      {activeTab === 'lieferanten' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[rgba(242,239,235,0.65)]">
              Großhändler, Ansprechpartner, Kundennummern und feste Anlieferfenster für {businessProfile.businessName}.
            </div>
            {isEditable && (
              <button
                type="button"
                onClick={() => setShowAddSuppModal(true)}
                className="flex items-center gap-1.5 rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Lieferant hinzufügen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {businessProfile.suppliers.map((supp) => (
              <div
                key={supp.id}
                className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-3"
              >
                <div className="border-b border-[rgba(242,239,235,0.08)] pb-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#10b981]">
                      Kd-Nr: {supp.customerNumber}
                    </span>
                    <Truck className="h-4 w-4 text-[rgba(242,239,235,0.45)]" />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#f2efeb] mt-1">{supp.name}</h3>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[rgba(242,239,235,0.5)]">Liefertage:</span>
                    <span className="font-bold text-[#f2efeb]">{supp.deliveryDays}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[rgba(242,239,235,0.5)]">Zeitfenster:</span>
                    <span className="font-mono font-bold text-[#f2efeb]">{supp.deliveryTimeWindow}</span>
                  </div>
                  {supp.contactPerson && (
                    <div className="pt-1.5 text-[11px] text-[rgba(242,239,235,0.65)]">
                      <span className="font-semibold block text-[#f2efeb]">Ansprechpartner:</span>
                      {supp.contactPerson} ({supp.phone})
                    </div>
                  )}
                  {supp.notes && (
                    <div className="pt-2 text-[11px] text-amber-300 bg-amber-500/10 p-2.5 rounded-[4px] border border-amber-500/20">
                      <strong>Hinweis:</strong> {supp.notes}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. LAGERZONEN */}
      {activeTab === 'zonen' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[rgba(242,239,235,0.65)]">
              Lagerorte mit gesetzlichen und betriebsinternen Solltemperaturen für Wareneingang und HACCP-Kontrolle.
            </div>
            {isEditable && (
              <button
                type="button"
                onClick={() => setShowAddZoneModal(true)}
                className="flex items-center gap-1.5 rounded-[4px] bg-[#f2efeb] px-3.5 py-2 text-xs font-extrabold text-[#111113] hover:bg-white shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Lagerzone anlegen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {businessProfile.storageZones.map((zone) => (
              <div
                key={zone.id}
                className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-blue-400 bg-blue-500/15 px-2.5 py-0.5 rounded-[4px]">
                    <Thermometer className="h-3.5 w-3.5" />
                    {zone.targetTemp}
                  </span>
                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => deleteStorageZone(zone.id)}
                      className="text-[rgba(242,239,235,0.4)] hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <h3 className="text-sm font-bold text-[#f2efeb]">{zone.name}</h3>
                <p className="text-xs text-[rgba(242,239,235,0.6)] leading-relaxed">{zone.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. NOTFALLKONTAKTE */}
      {activeTab === 'notfall' && (
        <div className="rounded-[8px] border border-[rgba(242,239,235,0.1)] bg-[#18181b] p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#f2efeb] border-b border-[rgba(242,239,235,0.08)] pb-3 flex items-center gap-2">
            <Phone className="h-4 w-4 text-[#10b981]" />
            <span>Notfallkontakte &amp; Technischer Bereitschaftsdienst</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {businessProfile.emergencyContacts.map((contact, idx) => (
              <div
                key={idx}
                className="rounded-[4px] border border-[rgba(242,239,235,0.1)] p-4 bg-[#111113] space-y-1"
              >
                <span className="font-mono font-bold text-[rgba(242,239,235,0.45)] uppercase text-[10px] block">
                  {contact.role}
                </span>
                <span className="font-extrabold text-sm text-[#f2efeb] block">{contact.name}</span>
                <a
                  href={`tel:${contact.phone}`}
                  className="font-mono font-bold text-[#10b981] hover:underline block pt-1.5"
                >
                  {contact.phone}
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: ADD SPECIAL RULE */}
      {showAddRuleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] space-y-4">
            <h3 className="font-display text-base font-extrabold text-[#f2efeb]">
              Neue betriebliche Sonderregel anlegen
            </h3>
            <form onSubmit={handleAddRule} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Kategorie</label>
                <select
                  value={newRuleCategory}
                  onChange={(e) => setNewRuleCategory(e.target.value as any)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                >
                  <option value="Wareneingang">Wareneingang</option>
                  <option value="Lagerung">Lagerung</option>
                  <option value="Hygienestandard">Hygienestandard</option>
                  <option value="Zubereitung">Zubereitung</option>
                  <option value="Verderb">Verderb</option>
                  <option value="Schichtübergabe">Schichtübergabe</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Titel der Regel</label>
                <input
                  type="text"
                  placeholder="z.B. Fischkerntemperatur unter 2°C prüfen"
                  value={newRuleTitle}
                  onChange={(e) => setNewRuleTitle(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Ausführliche Beschreibung
                </label>
                <textarea
                  rows={3}
                  placeholder="Beschreiben Sie die genaue Vorgehensweise, Grenzwerte und Ausnahmen..."
                  value={newRuleDesc}
                  onChange={(e) => setNewRuleDesc(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddRuleModal(false)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-4 py-2 font-semibold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="rounded-[4px] bg-[#10b981] px-4 py-2 font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  Regel speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD STORAGE ZONE */}
      {showAddZoneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] space-y-4">
            <h3 className="font-display text-base font-extrabold text-[#f2efeb]">
              Lagerzone &amp; Solltemperatur anlegen
            </h3>
            <form onSubmit={handleAddZone} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Name der Lagerzone</label>
                <input
                  type="text"
                  placeholder="z.B. Gemüse-Kühlhaus"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Solltemperatur</label>
                <input
                  type="text"
                  placeholder="z.B. +4°C bis +6°C"
                  value={newZoneTemp}
                  onChange={(e) => setNewZoneTemp(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Beschreibung / Lagerware
                </label>
                <textarea
                  rows={2}
                  placeholder="Gelagerte Artikelarten und Überwachungshinweise..."
                  value={newZoneDesc}
                  onChange={(e) => setNewZoneDesc(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddZoneModal(false)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-4 py-2 font-semibold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="rounded-[4px] bg-[#10b981] px-4 py-2 font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  Zone speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD SUPPLIER */}
      {showAddSuppModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-[8px] bg-[#18181b] p-6 shadow-2xl border border-[rgba(242,239,235,0.15)] space-y-4">
            <h3 className="font-display text-base font-extrabold text-[#f2efeb]">
              Neuen Großhändler / Lieferanten anlegen
            </h3>
            <form onSubmit={handleAddSupp} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Lieferantenname</label>
                <input
                  type="text"
                  placeholder="z.B. Hamberger Großmarkt"
                  value={newSuppName}
                  onChange={(e) => setNewSuppName(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Kundennummer</label>
                  <input
                    type="text"
                    placeholder="z.B. KD-44910"
                    value={newSuppCustNr}
                    onChange={(e) => setNewSuppCustNr(e.target.value)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Liefertage</label>
                  <input
                    type="text"
                    placeholder="z.B. Montag & Donnerstag"
                    value={newSuppDays}
                    onChange={(e) => setNewSuppDays(e.target.value)}
                    className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Lieferzeitfenster</label>
                <input
                  type="text"
                  placeholder="z.B. 06:30 – 08:30 Uhr"
                  value={newSuppTime}
                  onChange={(e) => setNewSuppTime(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">Besondere Hinweise</label>
                <textarea
                  rows={2}
                  placeholder="Schlüssel für Kühlhaus, Anfahrtshinweise..."
                  value={newSuppNotes}
                  onChange={(e) => setNewSuppNotes(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddSuppModal(false)}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-4 py-2 font-semibold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="rounded-[4px] bg-[#10b981] px-4 py-2 font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  Lieferant speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
