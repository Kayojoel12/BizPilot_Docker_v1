"use client";

import React, { useState } from "react";
import { Check, Copy, Mail, ShieldCheck, Trash2, UserCheck, UserPlus, Clock, Lock, Ban, PlayCircle, KeyRound, Wand2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ACTIONS, MODULES, ROLES, ROLE_PRESETS, VIEW_ONLY, type RoleName } from "@/lib/access";

const ACTION_LABELS: Record<string, string> = { "": "Voir", ajouter: "Ajouter", modifier: "Modifier", supprimer: "Supprimer" };

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  active: boolean;
  poste?: string;
  permissions?: string[];
  invite?: boolean;
  compteCree?: boolean;
}

interface Props {
  employees: TeamMember[];
  setEmployees: (next: TeamMember[]) => void;
  toast: (msg: string) => void;
  canManage: boolean;
}

export default function TeamPanel({ employees, setEmployees, toast, canManage }: Props) {
  const [form, setForm] = useState({ name: "", email: "", poste: "", role: "Commercial" as RoleName });
  const [openId, setOpenId] = useState<string | null>(null);
  const [mdp, setMdp] = useState<Record<string, string>>({});
  const [mdpBusy, setMdpBusy] = useState<string | null>(null);

  const genererMdp = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const r = crypto.getRandomValues(new Uint32Array(10));
    return Array.from(r, (n) => chars[n % chars.length]).join("");
  };

  /** Le propriétaire crée le compte du collaborateur avec ce mot de passe, ou le change. */
  const definirMdp = async (e: TeamMember) => {
    const password = (mdp[e.id] ?? "").trim();
    if (password.length < 8) return toast("Mot de passe d'au moins 8 caractères.");
    setMdpBusy(e.id);
    const { data, error } = await supabase.functions.invoke("comptes-employes", { body: { email: e.email, password } });
    setMdpBusy(null);
    if (error) {
      let msg = error.message;
      try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* message par défaut */ }
      return toast(msg);
    }
    if (!e.compteCree) update(e.id, { compteCree: true });
    toast(`${(data as { message?: string })?.message ?? "Mot de passe enregistré."} Communiquez-lui ce mot de passe : il pourra le changer à sa connexion.`);
  };
  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";

  const update = (id: string, patch: Partial<TeamMember>) =>
    setEmployees(employees.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const perms = (e: TeamMember) => (e.role === "Propriétaire" ? ROLE_PRESETS["Propriétaire"] : e.permissions ?? ROLE_PRESETS[e.role] ?? []);
  const rubriques = (e: TeamMember) => perms(e).filter((p) => !p.includes(":"));

  /** Coche/décoche "Voir" (module) ou une action ("module:action"). */
  const togglePerm = (e: TeamMember, module: string, action: string) => {
    const p = new Set(perms(e));
    const key = action ? `${module}:${action}` : module;
    if (p.has(key)) {
      p.delete(key);
      if (!action) ACTIONS.forEach((a) => p.delete(`${module}:${a}`));
    } else {
      p.add(key);
      if (action) p.add(module);
    }
    update(e.id, { permissions: [...p] });
  };

  const suspendre = (e: TeamMember) => {
    if (e.active && !window.confirm(`Suspendre immédiatement ${e.name} ? Il perd l'accès à toutes les données tout de suite.`)) return;
    update(e.id, { active: !e.active });
    toast(e.active ? `${e.name} est suspendu : accès coupé immédiatement.` : `${e.name} est réactivé.`);
  };

  const add = (ev: React.FormEvent) => {
    ev.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!form.name.trim() || !email) return;
    if (employees.some((e) => e.email.toLowerCase() === email)) {
      toast("Un collaborateur utilise déjà cet email.");
      return;
    }
    const created: TeamMember = {
      id: String(Date.now()),
      name: form.name.trim(),
      email,
      role: form.role,
      poste: form.poste.trim(),
      permissions: ROLE_PRESETS[form.role],
      active: true,
      invite: true,
    };
    setEmployees([...employees, created]);
    setForm({ name: "", email: "", poste: "", role: "Commercial" });
    setOpenId(created.id);
    toast(`Espace préparé pour ${created.name} : il peut s'inscrire avec ${email}.`);
  };

  const copyInvite = async (e: TeamMember) => {
    const text = `Bonjour ${e.name},\n\nVotre espace BizPilot est prêt.\n1. Ouvrez ${siteUrl}\n2. Cliquez sur « Créer un compte » et utilisez l'adresse ${e.email}\n3. Confirmez votre email : vous accéderez directement aux rubriques autorisées (${rubriques(e).join(", ")}).`;
    try {
      await navigator.clipboard.writeText(text);
      toast("Message d'invitation copié !");
    } catch {
      toast("Copie impossible : " + siteUrl);
    }
  };

  if (!canManage) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 text-xs text-slate-600">
        <Lock className="w-4 h-4" /> La gestion de l&apos;équipe est réservée au propriétaire de l&apos;entreprise.
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      <div>
        <h3 className="text-base font-bold text-slate-900">Gestion des employés, postes & permissions</h3>
        <p className="text-slate-500 mt-0.5">
          Créez l&apos;espace d&apos;un collaborateur, choisissez son poste et cochez les rubriques auxquelles il a accès.
          Les droits sont appliqués par la base de données, pas seulement à l&apos;écran.
        </p>
      </div>

      <form onSubmit={add} className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-slate-50 p-3 rounded-xl">
        <input type="text" placeholder="Nom collaborateur" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white" />
        <input type="email" placeholder="Email pro" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white" />
        <input type="text" placeholder="Poste (ex. Caissier)" value={form.poste} onChange={(e) => setForm({ ...form, poste: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as RoleName })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="Commercial">Commercial (Ventes, Clients)</option>
          <option value="Gestionnaire Stock">Gestionnaire Stock (Stock, Inventaire, Achats)</option>
          <option value="Comptable">Comptable (Comptabilité, Dépenses, Rapports)</option>
          <option value="Propriétaire">Propriétaire (Accès total)</option>
        </select>
        <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center gap-1.5">
          <UserPlus className="w-3.5 h-3.5" /> Créer l&apos;espace
        </button>
      </form>

      <div className="divide-y divide-slate-100">
        {employees.map((emp) => {
          const p = perms(emp);
          const open = openId === emp.id;
          const locked = emp.id.startsWith("proprietaire-");
          return (
            <div key={emp.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-[180px]">
                  <p className="font-bold text-slate-800">{emp.name}</p>
                  <p className="text-slate-400">{emp.email}</p>
                  {emp.poste ? <p className="text-slate-500 mt-0.5">Poste : <span className="font-semibold">{emp.poste}</span></p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-bold">{emp.role}</span>
                  {locked && <span className="px-2 py-0.5 rounded-full bg-[#07193d] text-white font-semibold flex items-center gap-1"><ShieldCheck className="w-3 h-3" />Protégé</span>}
                  {!emp.active ? (
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">Suspendu</span>
                  ) : emp.compteCree ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1"><UserCheck className="w-3 h-3" />Espace actif</span>
                  ) : emp.invite ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold flex items-center gap-1"><Clock className="w-3 h-3" />Invitation en attente</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold">Sans espace</span>
                  )}
                  <button onClick={() => setOpenId(open ? null : emp.id)} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Permissions ({rubriques(emp).length})
                  </button>
                  {!locked && (
                    <button onClick={() => suspendre(emp)} className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${emp.active ? "bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white" : "bg-emerald-600 text-white"}`}>
                      {emp.active ? <><Ban className="w-3.5 h-3.5" />Suspendre</> : <><PlayCircle className="w-3.5 h-3.5" />Réactiver</>}
                    </button>
                  )}
                </div>
              </div>

              {open && (
                <div className="mt-3 p-4 rounded-xl border border-blue-100 bg-blue-50/40 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="block font-bold text-slate-700">Poste</span>
                      <input value={emp.poste ?? ""} onChange={(e) => update(emp.id, { poste: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" placeholder="Intitulé du poste" />
                    </label>
                    {locked ? (
                      <p className="sm:col-span-2 self-end text-slate-500">Propriétaire de l&apos;entreprise : rôle, accès total et compte ne peuvent pas être retirés ni supprimés.</p>
                    ) : (<>
                    <label className="space-y-1">
                      <span className="block font-bold text-slate-700">Rôle</span>
                      <select
                        value={emp.role}
                        onChange={(e) => {
                          const role = e.target.value as RoleName;
                          update(emp.id, { role, permissions: ROLE_PRESETS[role] });
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </label>
                    <div className="space-y-1">
                      <span className="block font-bold text-slate-700">Accès</span>
                      <div className="flex gap-2">
                                                <button onClick={() => update(emp.id, { invite: !emp.invite })} className={`flex-1 px-3 py-2 rounded-lg font-semibold ${emp.invite ? "bg-blue-100 text-blue-700" : "bg-slate-200 text-slate-600"}`} title="Autoriser ce collaborateur à créer son espace avec son email">
                          {emp.invite ? "Espace autorisé" : "Autoriser l'espace"}
                        </button>
                      </div>
                    </div>
                    </>)}
                  </div>

                  <div>
                    <p className="font-bold text-slate-700 mb-2">Droits par fonctionnalité {emp.role === "Propriétaire" && <span className="font-normal text-slate-500">(accès total)</span>}</p>
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Fonctionnalité</th>
                            {["", ...ACTIONS].map((a) => <th key={a} className="px-2 py-2 font-semibold text-center">{ACTION_LABELS[a]}</th>)}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {MODULES.map((m) => (
                            <tr key={m}>
                              <td className="px-3 py-1.5 font-semibold text-slate-700">{m}</td>
                              {["", ...ACTIONS].map((a) => {
                                if (a && VIEW_ONLY.has(m)) return <td key={a} className="text-center text-slate-300">—</td>;
                                const checked = p.includes(a ? `${m}:${a}` : m);
                                return (
                                  <td key={a} className="text-center py-1">
                                    <button
                                      disabled={emp.role === "Propriétaire" || locked}
                                      onClick={() => togglePerm(emp, m, a)}
                                      title={`${ACTION_LABELS[a]} — ${m}`}
                                      className={`w-5 h-5 rounded inline-flex items-center justify-center ${checked ? (a === "supprimer" ? "bg-rose-600 text-white" : "bg-blue-600 text-white") : "border border-slate-300 bg-white"} disabled:opacity-60`}
                                    >
                                      {checked && <Check className="w-3 h-3" />}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-slate-400 mt-1">« Voir » donne accès à la rubrique ; les autres cases autorisent les actions. Tout est vérifié par la base de données.</p>
                  </div>

                  {!locked && canManage && (
                    <div className="p-3 rounded-lg border border-slate-200 bg-white space-y-2">
                      <p className="font-bold text-slate-700 flex items-center gap-1.5"><KeyRound className="w-3.5 h-3.5 text-blue-600" />{emp.compteCree ? "Changer son mot de passe" : "Créer son compte avec un mot de passe"}</p>
                      <div className="flex flex-wrap gap-2">
                        <input value={mdp[emp.id] ?? ""} onChange={(e) => setMdp({ ...mdp, [emp.id]: e.target.value })} placeholder="Mot de passe (8 caractères min.)" className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-200 font-mono" autoComplete="new-password" />
                        <button type="button" onClick={() => setMdp({ ...mdp, [emp.id]: genererMdp() })} className="px-3 py-2 rounded-lg bg-slate-100 font-semibold flex items-center gap-1"><Wand2 className="w-3.5 h-3.5" />Générer</button>
                        <button type="button" onClick={() => { void navigator.clipboard.writeText(`BizPilot : ${siteUrl}\nEmail : ${emp.email}\nMot de passe : ${mdp[emp.id] ?? ""}`); toast("Identifiants copiés."); }} disabled={!mdp[emp.id]} className="px-3 py-2 rounded-lg bg-slate-100 font-semibold flex items-center gap-1 disabled:opacity-40"><Copy className="w-3.5 h-3.5" />Copier</button>
                        <button type="button" onClick={() => void definirMdp(emp)} disabled={mdpBusy === emp.id} className="px-3 py-2 rounded-lg bg-blue-600 text-white font-bold disabled:opacity-50">{mdpBusy === emp.id ? "…" : emp.compteCree ? "Changer" : "Créer le compte"}</button>
                      </div>
                      <p className="text-slate-400">Pas besoin de confirmation par email. À sa première connexion, le collaborateur pourra garder ce mot de passe ou le changer.</p>
                    </div>
                  )}

                  <div className="flex flex-wrap justify-between gap-2 pt-1">
                    {!locked && <div className="flex gap-2">
                      <button onClick={() => copyInvite(emp)} className="px-3 py-2 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5"><Copy className="w-3.5 h-3.5" />Copier l&apos;invitation</button>
                      <a href={`mailto:${emp.email}?subject=${encodeURIComponent("Votre espace BizPilot")}&body=${encodeURIComponent(`Bonjour ${emp.name},\n\nCréez votre espace sur ${siteUrl} avec l'adresse ${emp.email}.`)}`} className="px-3 py-2 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />Envoyer par email</a>
                    </div>}
                    {!locked && <button
                      onClick={() => {
                        if (!window.confirm(`Supprimer ${emp.name} de l'équipe ? Son accès sera retiré.`)) return;
                        setEmployees(employees.filter((e) => e.id !== emp.id));
                        toast("Collaborateur retiré de l'équipe.");
                      }}
                      className="px-3 py-2 rounded-lg bg-rose-50 text-rose-600 font-semibold flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Retirer
                    </button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400">
        Deux façons de donner accès : créez son compte avec un mot de passe (bloc « Mot de passe » de sa fiche), ou laissez-le
        s&apos;inscrire avec l&apos;email indiqué et confirmer son email. Il rejoint alors votre entreprise et ne voit que les rubriques cochées. Désactiver ou retirer un collaborateur coupe son accès immédiatement.
      </p>
    </div>
  );
}
