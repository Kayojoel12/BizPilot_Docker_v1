"use client";
import React, { useState, useEffect } from "react";
import { User, Building2, Users, SlidersHorizontal, Shield, CreditCard, Plus, Trash2, Edit3, X, Check } from "lucide-react";
import { api } from "@/lib/api";
import type { EmployeeMember } from "@/types";
import type { Role } from "@/lib/api";

interface SettingsPageProps {
  entrepriseId: string;
  employeesList: EmployeeMember[];
  setEmployeesList: (v: EmployeeMember[]) => void;
  workspaceSettings: any;
  setWorkspaceSettings: (v: any) => void;
  triggerToast: (msg: string) => void;
}

const tabs = [
  { id: "Profil", label: "Profil", icon: User },
  { id: "Entreprise", label: "Entreprise", icon: Building2 },
  { id: "Équipe & Rôles", label: "Équipe & Rôles", icon: Users },
  { id: "Rôles & Permissions", label: "Rôles & Permissions", icon: Shield },
  { id: "Préférences", label: "Préférences", icon: SlidersHorizontal },
  { id: "Sécurité", label: "Sécurité", icon: Shield },
  { id: "Facturation", label: "Facturation", icon: CreditCard },
] as const;

// Liste complète des permissions disponibles (basée sur l'API)
const ALL_PERMISSIONS = [
  "achat.lire", "achat.creer", "achat.modifier", "achat.annuler",
  "vente.lire", "vente.creer", "vente.modifier", "vente.annuler",
  "client.lire", "client.creer", "client.modifier", "client.supprimer",
  "fournisseur.lire", "fournisseur.creer", "fournisseur.modifier", "fournisseur.supprimer",
  "produit.lire", "produit.creer", "produit.modifier", "produit.supprimer",
  "depense.lire", "depense.creer", "depense.modifier", "depense.supprimer",
  "tache.lire", "tache.creer", "tache.modifier", "tache.supprimer",
  "role.lire", "role.creer", "role.modifier", "role.supprimer",
  "membre.lire", "membre.inviter", "membre.modifier", "membre.supprimer",
  "service.lire", "service.creer", "service.modifier", "service.supprimer",
  "poste.lire", "poste.creer", "poste.modifier", "poste.supprimer",
  "stock.lire", "stock.entree", "stock.sortie", "stock.ajuster",
  "entreprise.lire", "entreprise.modifier",
];

export function SettingsPage({ entrepriseId, employeesList, setEmployeesList, workspaceSettings, setWorkspaceSettings, triggerToast }: SettingsPageProps) {
  const [settingsTab, setSettingsTab] = useState<typeof tabs[number]["id"]>("Profil");
  const [newEmployeeName, setNewEmployeeName] = useState("");
  const [newEmployeeEmail, setNewEmployeeEmail] = useState("");
  const [newEmployeeRole, setNewEmployeeRole] = useState<EmployeeMember["role"]>("Commercial");

  // États pour les Rôles
  const [roles, setRoles] = useState<Role[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [roleFormOpen, setRoleFormOpen] = useState(false);
  const [roleFormData, setRoleFormData] = useState({ nom: "", description: "" });
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [savingRole, setSavingRole] = useState(false);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [savingPermissions, setSavingPermissions] = useState(false);

  useEffect(() => {
    if (settingsTab === "Rôles & Permissions" && entrepriseId) {
      loadRoles();
    }
  }, [settingsTab, entrepriseId]);

  const loadRoles = async () => {
    try {
      setRolesLoading(true);
      const list = await api.roles.list(entrepriseId);
      setRoles(list);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : "Erreur de chargement des rôles");
    } finally {
      setRolesLoading(false);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRole) return;
    setSavingRole(true);
    try {
      await api.roles.create(entrepriseId, roleFormData);
      triggerToast("Rôle créé avec succès");
      setRoleFormOpen(false);
      await loadRoles();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : "Erreur lors de la création");
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (r: Role) => {
    if (r.est_systeme) {
      triggerToast("Impossible de supprimer un rôle système");
      return;
    }
    if (!window.confirm(`Supprimer le rôle "${r.nom}" ?`)) return;
    try {
      await api.roles.delete(entrepriseId, r.id);
      triggerToast("Rôle supprimé");
      await loadRoles();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : "Erreur lors de la suppression");
    }
  };

  const openPermissions = (r: Role) => {
    setSelectedRole(r);
    setSelectedPermissions(r.permissions || []);
    setPermissionsModalOpen(true);
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    setSavingPermissions(true);
    try {
      await api.roles.updatePermissions(entrepriseId, selectedRole.id, { permissions: selectedPermissions });
      triggerToast("Permissions mises à jour");
      setPermissionsModalOpen(false);
      await loadRoles();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : "Erreur lors de la mise à jour des permissions");
    } finally {
      setSavingPermissions(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Paramètres</h2>
        <p className="text-sm text-slate-500">Gérez votre compte, votre entreprise et vos préférences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Menu latéral */}
        <div className="lg:col-span-3 bg-white rounded-2xl p-3 shadow-xs border border-slate-100 h-fit">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setSettingsTab(t.id)} className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold mb-1 transition ${settingsTab === t.id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                <Icon className="w-4 h-4" /><span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contenu */}
        <div className="lg:col-span-9 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
          {settingsTab === "Profil" && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">Profil propriétaire</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="block text-xs font-bold text-slate-700 mb-1">Nom</label><input value={workspaceSettings.ownerName} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ownerName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
                <div><label className="block text-xs font-bold text-slate-700 mb-1">Email</label><input value={workspaceSettings.ownerEmail} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ownerEmail: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              </div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Téléphone</label><input value={workspaceSettings.ownerPhone} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ownerPhone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <button onClick={() => triggerToast("Profil enregistré !")} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Enregistrer</button>
            </div>
          )}

          {settingsTab === "Entreprise" && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">Informations entreprise</h3>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Raison sociale</label><input value={workspaceSettings.companyName} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, companyName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="block text-xs font-bold text-slate-700 mb-1">ICE</label><input value={workspaceSettings.ice} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ice: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
                <div><label className="block text-xs font-bold text-slate-700 mb-1">TVA</label><input value={workspaceSettings.tvaRate} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, tvaRate: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              </div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Adresse</label><input value={workspaceSettings.address} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, address: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <button onClick={() => triggerToast("Entreprise enregistrée !")} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Enregistrer</button>
            </div>
          )}

          {settingsTab === "Équipe & Rôles" && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">Équipe ({employeesList.length})</h3>
              <div className="space-y-2">
                {employeesList.map((emp) => (
                  <div key={emp.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div><p className="text-sm font-bold text-slate-800">{emp.name}</p><p className="text-xs text-slate-500">{emp.email}</p></div>
                    <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">{emp.role}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {settingsTab === "Rôles & Permissions" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-800">Rôles & Permissions</h3>
                <button onClick={() => { setEditingRole(null); setRoleFormData({ nom: "", description: "" }); setRoleFormOpen(true); }} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
                  <Plus className="w-4 h-4" /> Nouveau rôle
                </button>
              </div>

              {/* Modale de création de rôle */}
              {roleFormOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-base font-bold">Nouveau rôle</h4>
                      <button onClick={() => setRoleFormOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                    </div>
                    <form onSubmit={handleSaveRole} className="space-y-3">
                      <div><label className="block text-xs font-bold mb-1">Nom du rôle *</label><input required value={roleFormData.nom} onChange={(e) => setRoleFormData({ ...roleFormData, nom: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
                      <div><label className="block text-xs font-bold mb-1">Description</label><textarea value={roleFormData.description} onChange={(e) => setRoleFormData({ ...roleFormData, description: e.target.value })} rows={2} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
                      <div className="flex justify-end gap-2 pt-3">
                        <button type="button" onClick={() => setRoleFormOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">Annuler</button>
                        <button type="submit" disabled={savingRole} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">{savingRole ? "Enregistrement…" : "Enregistrer"}</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Modale de permissions */}
              {permissionsModalOpen && selectedRole && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">Permissions : {selectedRole.nom}</h4>
                        <p className="text-xs text-slate-500">Cochez les actions autorisées pour ce rôle</p>
                      </div>
                      <button onClick={() => setPermissionsModalOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
                      {ALL_PERMISSIONS.map((perm) => (
                        <label key={perm} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPermissions.includes(perm)}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedPermissions([...selectedPermissions, perm]);
                              else setSelectedPermissions(selectedPermissions.filter((p) => p !== perm));
                            }}
                            className="accent-blue-600"
                          />
                          <span className="text-[11px] font-medium text-slate-700">{perm}</span>
                        </label>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button onClick={() => setPermissionsModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">Annuler</button>
                      <button onClick={savePermissions} disabled={savingPermissions} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">
                        {savingPermissions ? "Enregistrement…" : "Enregistrer les permissions"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {rolesLoading ? <p className="text-slate-500 text-sm">Chargement des rôles…</p> : roles.length === 0 ? <p className="text-slate-500 text-sm">Aucun rôle personnalisé.</p> : (
                <div className="space-y-2">
                  {roles.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-800">{r.nom}</p>
                          {r.est_systeme && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">Système</span>}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{r.permissions?.length || 0} permission(s)</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => openPermissions(r)} className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[11px] font-bold">
                          Permissions
                        </button>
                        {!r.est_systeme && (
                          <button onClick={() => handleDeleteRole(r)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {settingsTab === "Préférences" && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">Préférences</h3>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Devise</label><input value={workspaceSettings.currency} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, currency: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Fuseau horaire</label><input value={workspaceSettings.timezone} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, timezone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <div className="flex items-center gap-2"><input type="checkbox" checked={workspaceSettings.alertStock} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, alertStock: e.target.checked })} id="alertStock" /><label htmlFor="alertStock" className="text-xs font-semibold text-slate-700">Alertes stock</label></div>
              <div className="flex items-center gap-2"><input type="checkbox" checked={workspaceSettings.alertSales} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, alertSales: e.target.checked })} id="alertSales" /><label htmlFor="alertSales" className="text-xs font-semibold text-slate-700">Alertes ventes</label></div>
              <button onClick={() => triggerToast("Préférences enregistrées !")} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Enregistrer</button>
            </div>
          )}

          {settingsTab === "Sécurité" && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">Sécurité</h3>
              <div className="flex items-center gap-2"><input type="checkbox" checked={workspaceSettings.twoFactorAuth} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, twoFactorAuth: e.target.checked })} id="2fa" /><label htmlFor="2fa" className="text-xs font-semibold text-slate-700">Authentification à deux facteurs</label></div>
              <button onClick={() => triggerToast("Sécurité mise à jour !")} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Enregistrer</button>
            </div>
          )}

          {settingsTab === "Facturation" && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">Abonnement</h3>
              <div className="p-4 rounded-xl bg-gradient-to-br from-[#07193d] to-[#1a56db] text-white">
                <p className="text-sm font-bold">Plan Professionnel</p>
                <p className="text-xs text-blue-200 mt-1">Valide jusqu&apos;au 15/01/2027</p>
                <p className="text-2xl font-extrabold mt-3">299 DH <span className="text-sm font-medium text-blue-200">/ mois</span></p>
              </div>
              <button onClick={() => triggerToast("Redirection vers la facturation...")} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Gérer le paiement</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}