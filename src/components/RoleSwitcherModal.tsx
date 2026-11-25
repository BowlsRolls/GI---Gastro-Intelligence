import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import {
  Shield,
  Check,
  X,
  AlertCircle,
  UserPlus,
  ChevronRight,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const RoleSwitcherModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { currentUser, userProfiles, switchUser, addUser, canPerform } = useApp();

  const [activeTab, setActiveTab] = useState<'switch' | 'new_user' | 'matrix'>('switch');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('mitarbeiter');
  const [newEmail, setNewEmail] = useState('');

  if (!isOpen) return null;

  const canManageUsers =
    canPerform('canManageUsers') || currentUser.role === 'inhaber' || currentUser.role === 'administration';

  const roleMeta: Record<string, { label: string; summary: string }> = {
    inhaber: {
      label: 'Geschäftsführer & Inhaber',
      summary: 'Volle Verfügungsgewalt, Stammdaten, Benutzer, Preise, Quotas & Auswertungen.',
    },
    manager: {
      label: 'Betriebsleitung / Küchenchef',
      summary: 'Artikelstamm, Rezepturen, Belege, Schichtbetrieb & Inventurabschluss.',
    },
    schichtleiter: {
      label: 'Schichtleitung',
      summary: 'Bestandsführung, Inventuren abschließen, Bruchabgänge freigeben, Belegübernahme.',
    },
    mitarbeiter: {
      label: 'Mitarbeiter (Service & Küche)',
      summary: 'Zählungen erfassen, Bruch wiegen im TYW-Querformat, Belege scannen/hochladen.',
    },
    administration: {
      label: 'Geschäftsführer & Inhaber',
      summary: 'Volle Verfügungsgewalt, Stammdaten, Benutzer, Preise, Quotas & Auswertungen.',
    },
    schichtleitung: {
      label: 'Schichtleitung',
      summary: 'Bestandsführung, Inventuren abschließen, Bruchabgänge freigeben, Belegübernahme.',
    },
    mitarbeitende: {
      label: 'Mitarbeiter (Service & Küche)',
      summary: 'Zählungen erfassen, Bruch wiegen im TYW-Querformat, Belege scannen/hochladen.',
    },
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const isStaff = newRole === 'mitarbeiter';
    const isShift = newRole === 'schichtleiter';
    const isOwner = newRole === 'inhaber';

    addUser({
      name: newName.trim(),
      role: newRole,
      roleLabel: roleMeta[newRole]?.label || 'Mitarbeiter',
      permission: isOwner ? 'full_access' : isShift ? 'write_stock' : 'add_items',
      email: newEmail.trim() || undefined,
      active: true,
      avatarColor: isOwner ? 'bg-[#10b981]' : isShift ? 'bg-blue-600' : 'bg-amber-600',
      permissions: {
        canCountInventory: true,
        canFinalizeInventory: !isStaff,
        canLogWaste: true,
        canApproveWaste: !isStaff,
        canScanDocs: true,
        canApproveDocs: !isStaff,
        canEditPrices: isOwner,
        canManageItems: !isStaff,
        canManageUsers: isOwner,
        canEditBusinessProfile: isOwner,
        canExportData: !isStaff,
      },
    });

    setNewName('');
    setNewEmail('');
    setActiveTab('switch');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6">
      <div className="flex flex-col h-full max-h-[85vh] w-full max-w-2xl rounded-[8px] bg-[#18181b] border border-[rgba(242,239,235,0.16)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] bg-[#111113] px-5 py-4 text-[#f2efeb]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#10b981]/15 text-[#10b981]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold tracking-tight">
                Benutzerprofile &amp; Rechteverwaltung
              </h2>
              <p className="text-xs text-[rgba(242,239,235,0.55)]">
                Aktiver Benutzer: <strong className="text-[#f2efeb]">{currentUser.name}</strong> ({currentUser.roleLabel})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1.5 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub Navigation */}
        <div className="flex border-b border-[rgba(242,239,235,0.1)] bg-[#111113]/50 px-5 pt-2.5 gap-3 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('switch')}
            className={`pb-2.5 font-bold transition-colors border-b-2 px-1 cursor-pointer ${
              activeTab === 'switch'
                ? 'border-[#10b981] text-[#f2efeb]'
                : 'border-transparent text-[rgba(242,239,235,0.5)] hover:text-[#f2efeb]'
            }`}
          >
            Profile wechseln ({userProfiles.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`pb-2.5 font-bold transition-colors border-b-2 px-1 cursor-pointer ${
              activeTab === 'matrix'
                ? 'border-[#10b981] text-[#f2efeb]'
                : 'border-transparent text-[rgba(242,239,235,0.5)] hover:text-[#f2efeb]'
            }`}
          >
            Rechte-Matrix einsehen
          </button>

          {canManageUsers && (
            <button
              type="button"
              onClick={() => setActiveTab('new_user')}
              className={`pb-2.5 font-bold transition-colors border-b-2 px-1 flex items-center gap-1 cursor-pointer ${
                activeTab === 'new_user'
                  ? 'border-[#10b981] text-[#f2efeb]'
                  : 'border-transparent text-[rgba(242,239,235,0.5)] hover:text-[#f2efeb]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Neues Profil anlegen</span>
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'switch' && (
            <div className="space-y-3">
              <div className="text-xs text-[rgba(242,239,235,0.6)]">
                Klicken Sie auf ein Profil, um die Sitzung sofort auf diesen Benutzer und dessen Rechte umzuschalten:
              </div>

              {userProfiles.map((profile) => {
                const isSelected = currentUser.id === profile.id;
                const meta = roleMeta[profile.role] || {
                  label: profile.roleLabel || profile.role,
                  summary: 'Standardrechte im System',
                };

                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      switchUser(profile.id);
                      onClose();
                    }}
                    className={`w-full text-left cursor-pointer rounded-[6px] border p-4 transition-colors ${
                      isSelected
                        ? 'border-[#10b981] bg-[#10b981]/10'
                        : 'border-[rgba(242,239,235,0.1)] bg-[#111113] hover:border-[rgba(242,239,235,0.25)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] font-display font-extrabold text-[#111113] bg-[#f2efeb]">
                          {profile.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-sm text-[#f2efeb]">{profile.name}</span>
                            <span className="font-mono text-[11px] text-[#10b981]">· {meta.label}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[rgba(242,239,235,0.6)]">
                            {meta.summary}
                          </p>
                        </div>
                      </div>

                      {isSelected ? (
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[#10b981] text-[#111113]">
                          <Check className="h-4 w-4 stroke-[3]" />
                        </div>
                      ) : (
                        <ChevronRight className="h-4 w-4 text-[rgba(242,239,235,0.4)] self-center shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}

              <div className="rounded-[6px] bg-amber-500/10 p-3 text-xs text-amber-200 border border-amber-500/25 flex items-start gap-2.5 mt-4">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <span>
                  <strong className="text-amber-300">Audit-Sicherheit:</strong> Jede Aktion (Inventurzählung, TYW-Bruchmeldung, Belegannahme) wird untrennbar mit dem Namen und der Rolle des aktuell eingeloggten Benutzers protokolliert.
                </span>
              </div>
            </div>
          )}

          {activeTab === 'matrix' && (
            <div className="space-y-4 text-xs">
              <div className="text-[rgba(242,239,235,0.6)]">
                Gegenüberstellung der Zugriffsrechte je Funktionsbereich in der GI ToolBox:
              </div>

              <div className="overflow-x-auto rounded-[6px] border border-[rgba(242,239,235,0.12)]">
                <table className="w-full text-left">
                  <thead className="bg-[#111113] text-[rgba(242,239,235,0.65)] font-mono text-[11px] uppercase border-b border-[rgba(242,239,235,0.12)]">
                    <tr>
                      <th className="p-3">Funktion / Berechtigung</th>
                      <th className="p-3 text-center">Mitarbeiter</th>
                      <th className="p-3 text-center">Schichtleitung</th>
                      <th className="p-3 text-center">Inhaber / GF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(242,239,235,0.08)] bg-[#18181b] font-medium">
                    {[
                      ['Inventur Ist-Werte erfassen / Zählen', '✓', '✓', '✓'],
                      ['Inventurstichtag abschließen & buchen', '✗', '✓', '✓'],
                      ['TYW Bruch erfassen (Blitz-Modus)', '✓', '✓', '✓'],
                      ['Belege hochladen & prüfen', '✓', '✓', '✓'],
                      ['Beleg-Übernahme in Bestand & Preise', '✗', '✓', '✓'],
                      ['Artikelstamm anlegen / bearbeiten', 'Entwurf', '✓', '✓'],
                      ['Einkaufspreise & Alarmschwellen ändern', '✗', '✗', '✓'],
                      ['Ausführliches Betriebsprofil bearbeiten', '✗', '✗', '✓'],
                      ['Benutzer & Rechte verwalten', '✗', '✗', '✓'],
                    ].map(([label, a, b, c], idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-semibold text-[#f2efeb]">{label}</td>
                        {[a, b, c].map((val, colIdx) => (
                          <td
                            key={colIdx}
                            className={`p-3 text-center font-mono font-bold ${
                              val === '✓'
                                ? 'text-[#10b981]'
                                : val === 'Entwurf'
                                  ? 'text-amber-400'
                                  : 'text-[rgba(242,239,235,0.25)]'
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'new_user' && (
            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Vollständiger Name
                </label>
                <input
                  type="text"
                  placeholder="z.B. Anna Schmidt"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold text-[#f2efeb] focus:border-[#10b981] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  Rolle im Betrieb
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 font-bold text-[#f2efeb]"
                >
                  <option value="mitarbeiter">Mitarbeiter (Service &amp; Küche)</option>
                  <option value="schichtleiter">Schichtleitung</option>
                  <option value="inhaber">Geschäftsführer &amp; Inhaber</option>
                </select>
                <p className="text-[11px] text-[rgba(242,239,235,0.5)] mt-1">
                  Weist automatisch die passende Rechtegruppe für Zählung, Belegprüfung und Bestandsbuchungen zu.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[rgba(242,239,235,0.75)] mb-1">
                  E-Mail (optional für Schichtberichte)
                </label>
                <input
                  type="email"
                  placeholder="anna@bowlsandrolls.de"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#111113] p-2.5 text-[#f2efeb]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('switch')}
                  className="rounded-[4px] border border-[rgba(242,239,235,0.16)] px-4 py-2 font-semibold text-[rgba(242,239,235,0.75)] hover:bg-[rgba(242,239,235,0.08)] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="rounded-[4px] bg-[#10b981] px-5 py-2 font-extrabold text-[#111113] hover:bg-emerald-400 cursor-pointer"
                >
                  Benutzer anlegen
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[rgba(242,239,235,0.1)] bg-[#111113] px-5 py-3.5">
          <span className="text-[11px] text-[rgba(242,239,235,0.5)]">
            Berechtigungsstufe: <strong className="font-mono text-[#10b981]">{currentUser.permission}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] bg-[#f2efeb] px-4 py-2 text-xs font-extrabold text-[#111113] hover:bg-white cursor-pointer"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  );
};
