"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, Ban, Briefcase, Building2, CheckCircle2, CreditCard, FileSpreadsheet,
  RefreshCw, Save, Send, Shield, Trophy, TrendingUp, Users, Wifi,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { dh } from "@/lib/dates";
import { exportExcel } from "@/lib/exports";
import AuditLogPanel from "./AuditLogPanel";

interface EntrepriseStat {
  entreprise_id: string;
  nom: string;
  created_at: string;
  suspendue: boolean;
  proprietaire_email: string | null;
  nb_membres: number;
  nb_postes: number;
  nb_ventes: number;
  ca_ventes: number;
  nb_produits: number;
  derniere_activite: string | null;
  derniere_connexion: string | null;
  formule: string;
  statut_abonnement: string;
  prix_base: number;
  prix_par_poste: number;
  montant_mensuel: number;
  date_fin: string | null;
  nb_avertissements: number;
  avertissements_non_lus: number;
}

interface Poste { entreprise_id: string; id: string; name: string; email: string; poste: string; role: string; active: boolean; invite: boolean; compte_cree: boolean; permissions: string[] }
interface Contact { nom: string; email: string; telephone: string; whatsapp: string; message: string }
interface Demande { entreprise_id: string; demande_formule: string; demande_le: string; demande_par: string | null }
interface Avertissement { id: number; entreprise_id: string; niveau: string; message: string; cree_par: string | null; cree_le: string; lu_le: string | null }

const TABS = ["Entreprises", "Abonnements", "Suspendues", "Classement", "Avertissements", "Postes & utilisateurs", "Journal d'audit"] as const;
type Tab = (typeof TABS)[number];
const NIVEAUX = ["Information", "Avertissement", "Dernier avertissement"];
const FORMULES = ["Essai", "Standard", "Pro", "Super Pro"];
const STATUTS = ["Essai", "Actif", "Impayé", "Résilié"];

const H24 = 24 * 3600 * 1000;
const enLigne = (d: string | null, ms: number) => !!d && Date.now() - new Date(d).getTime() < ms;
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");

export default function PlatformAdminPage({ toast }: { toast: (m: string) => void }) {
  const [stats, setStats] = useState<EntrepriseStat[]>([]);
  const [postes, setPostes] = useState<Poste[]>([]);
  const [warnings, setWarnings] = useState<Avertissement[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("Entreprises");
  const [search, setSearch] = useState("");
  const [edits, setEdits] = useState<Record<string, Partial<EntrepriseStat>>>({});
  const [warnForm, setWarnForm] = useState({ entreprise: "", niveau: "Avertissement", message: "" });
  const [posteEnt, setPosteEnt] = useState("Toutes");
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [contact, setContact] = useState<Contact>({ nom: "", email: "", telephone: "", whatsapp: "", message: "" });

  const load = useCallback(async () => {
    setLoading(true);
    const [s, p, w, d, c] = await Promise.all([
      supabase.rpc("stats_plateforme"),
      supabase.from("employes").select("entreprise_id,id,name,email,poste,role,active,invite,compte_cree,permissions").order("ordre"),
      supabase.from("avertissements").select("*").order("cree_le", { ascending: false }),
      supabase.from("abonnements").select("entreprise_id,demande_formule,demande_le,demande_par").not("demande_formule", "is", null).order("demande_le"),
      supabase.from("plateforme_contact").select("nom,email,telephone,whatsapp,message").eq("id", 1).maybeSingle(),
    ]);
    if (c.data) setContact(c.data as Contact);
    setDemandes((d.data ?? []) as Demande[]);
    setLoading(false);
    if (s.error) return toast("Statistiques indisponibles : " + s.error.message);
    const num = (v: unknown) => Number(v ?? 0);
    setStats(((s.data ?? []) as EntrepriseStat[]).map((x) => ({
      ...x, ca_ventes: num(x.ca_ventes), nb_membres: num(x.nb_membres), nb_postes: num(x.nb_postes), nb_ventes: num(x.nb_ventes),
      nb_produits: num(x.nb_produits), prix_base: num(x.prix_base), prix_par_poste: num(x.prix_par_poste), montant_mensuel: num(x.montant_mensuel),
      nb_avertissements: num(x.nb_avertissements), avertissements_non_lus: num(x.avertissements_non_lus),
    })));
    setPostes((p.data ?? []) as Poste[]);
    setWarnings((w.data ?? []) as Avertissement[]);
  }, [toast]);

  useEffect(() => { void load(); }, [load]);

  const nomDe = useMemo(() => Object.fromEntries(stats.map((s) => [s.entreprise_id, s.nom])), [stats]);

  const toggle = async (s: EntrepriseStat) => {
    const next = !s.suspendue;
    if (!window.confirm(next ? `Suspendre « ${s.nom} » ? Ses utilisateurs n'auront plus accès aux données.` : `Réactiver « ${s.nom} » ?`)) return;
    const { error } = await supabase.from("entreprises").update({ suspendue: next }).eq("id", s.entreprise_id);
    if (error) return toast("Action refusée : " + error.message);
    toast(next ? `${s.nom} suspendue` : `${s.nom} réactivée`);
    void load();
  };

  const saveSub = async (s: EntrepriseStat) => {
    const e = edits[s.entreprise_id];
    if (!e) return;
    const { error } = await supabase.from("abonnements").update({
      formule: e.formule ?? s.formule, statut: e.statut_abonnement ?? s.statut_abonnement,
      prix_base: Number(e.prix_base ?? s.prix_base), prix_par_poste: Number(e.prix_par_poste ?? s.prix_par_poste),
      date_fin: e.date_fin ?? s.date_fin, updated_at: new Date().toISOString(),
    }).eq("entreprise_id", s.entreprise_id);
    if (error) return toast("Abonnement non enregistré : " + error.message);
    setEdits((all) => { const n = { ...all }; delete n[s.entreprise_id]; return n; });
    toast(`Abonnement de ${s.nom} mis à jour`);
    void load();
  };

  const traiterDemande = async (d: Demande, accepter: boolean) => {
    const nom = nomDe[d.entreprise_id] ?? "cette entreprise";
    if (!window.confirm(accepter ? `Activer la formule Super Pro (scan QR) pour ${nom} ?` : `Refuser la demande Super Pro de ${nom} ?`)) return;
    const { error } = await supabase.rpc("traiter_demande_super_pro", { eid: d.entreprise_id, accepter });
    if (error) return toast("Action refusée : " + error.message);
    toast(accepter ? `Super Pro activé pour ${nom}` : `Demande de ${nom} refusée`);
    void load();
  };

  const saveContact = async () => {
    const { error } = await supabase.from("plateforme_contact").update({ ...contact, modifie_le: new Date().toISOString() }).eq("id", 1);
    toast(error ? "Enregistrement refusé : " + error.message : "Contact Super Pro enregistré.");
  };

  const sendWarning = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!warnForm.entreprise || !warnForm.message.trim()) return toast("Choisissez l'entreprise et écrivez le message.");
    const { error } = await supabase.from("avertissements").insert({ entreprise_id: warnForm.entreprise, niveau: warnForm.niveau, message: warnForm.message.trim() });
    if (error) return toast("Avertissement non envoyé : " + error.message);
    toast(`${warnForm.niveau} envoyé à ${nomDe[warnForm.entreprise]}`);
    setWarnForm({ ...warnForm, message: "" });
    void load();
  };

  const q = search.trim().toLowerCase();
  const match = (s: EntrepriseStat) => !q || `${s.nom} ${s.proprietaire_email ?? ""}`.toLowerCase().includes(q);
  const filtered = stats.filter(match);
  const abonnes = stats.filter((s) => s.statut_abonnement === "Actif" && !s.suspendue);
  const totals = {
    entreprises: stats.length,
    connectees: stats.filter((s) => enLigne(s.derniere_connexion, H24)).length,
    actives30: stats.filter((s) => enLigne(s.derniere_connexion, 30 * H24) || enLigne(s.derniere_activite, 30 * H24)).length,
    suspendues: stats.filter((s) => s.suspendue).length,
    abonnes: abonnes.length,
    mrr: abonnes.reduce((a, s) => a + s.montant_mensuel, 0),
    utilisateurs: stats.reduce((a, s) => a + s.nb_membres, 0),
    postes: stats.reduce((a, s) => a + s.nb_postes, 0),
  };
  const classement = [...stats].sort((a, b) => b.ca_ventes - a.ca_ventes);
  const aRisque = [...stats].filter((s) => s.nb_avertissements > 0 || ["Impayé", "Résilié"].includes(s.statut_abonnement)).sort((a, b) => b.nb_avertissements - a.nb_avertissements);

  const exportAll = () =>
    exportExcel("plateforme_bizpilot.xlsx", [
      { name: "Entreprises", rows: [["Entreprise", "Propriétaire", "Créée le", "Statut", "Membres", "Postes facturés", "Ventes", "CA payé (DH)", "Produits", "Dernière connexion", "Formule", "Abonnement", "Mensuel (DH)", "Fin", "Avertissements"], ...stats.map((s) => [s.nom, s.proprietaire_email ?? "", new Date(s.created_at).toLocaleDateString("fr-FR"), s.suspendue ? "Suspendue" : "Active", s.nb_membres, s.nb_postes, s.nb_ventes, s.ca_ventes, s.nb_produits, fmt(s.derniere_connexion), s.formule, s.statut_abonnement, s.montant_mensuel, s.date_fin ?? "", s.nb_avertissements])] },
      { name: "Postes", rows: [["Entreprise", "Nom", "Email", "Poste", "Rôle", "Statut"], ...postes.map((p) => [nomDe[p.entreprise_id] ?? "", p.name, p.email, p.poste, p.role, !p.active ? "Désactivé" : p.compte_cree ? "Espace actif" : p.invite ? "Invité" : "Sans espace"])] },
      { name: "Avertissements", rows: [["Date", "Entreprise", "Niveau", "Message", "Par", "Lu le"], ...warnings.map((w) => [fmt(w.cree_le), nomDe[w.entreprise_id] ?? "", w.niveau, w.message, w.cree_par ?? "", fmt(w.lu_le)])] },
    ]);

  const statutBadge = (s: EntrepriseStat) => (
    <span className={`px-2 py-0.5 rounded-full font-semibold ${s.suspendue ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{s.suspendue ? "Suspendue" : "Active"}</span>
  );
  const connexion = (s: EntrepriseStat) => (
    <span className="whitespace-nowrap flex items-center gap-1">
      <span className={`w-2 h-2 rounded-full ${enLigne(s.derniere_connexion, H24) ? "bg-emerald-500" : "bg-slate-300"}`} />{fmt(s.derniere_connexion)}
    </span>
  );
  const suspendBtn = (s: EntrepriseStat) => (
    <button onClick={() => toggle(s)} className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${s.suspendue ? "bg-emerald-600 text-white" : "bg-rose-50 text-rose-600"}`}>
      {s.suspendue ? <><CheckCircle2 className="w-3.5 h-3.5" />Réactiver</> : <><Ban className="w-3.5 h-3.5" />Suspendre</>}
    </button>
  );
  const Table = ({ head, children }: { head: string[]; children: React.ReactNode }) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="bg-slate-50 text-slate-500"><tr>{head.map((h, i) => <th key={h + i} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
  const empty = (n: number, msg: string) => <tr><td colSpan={n} className="px-3 py-6 text-center text-slate-400">{loading ? "Chargement…" : msg}</td></tr>;

  const kpis = [
    { label: "Entreprises", val: String(totals.entreprises), icon: Building2 },
    { label: "Connectées (24 h)", val: String(totals.connectees), sub: `${totals.actives30} actives sur 30 j`, icon: Wifi },
    { label: "Abonnements actifs", val: String(totals.abonnes), icon: CreditCard },
    { label: "Revenu mensuel", val: `${dh(totals.mrr, 0)} DH`, icon: TrendingUp },
    { label: "Suspendues", val: String(totals.suspendues), icon: Ban, alert: totals.suspendues > 0 },
    { label: "Utilisateurs / postes", val: `${totals.utilisateurs} / ${totals.postes}`, icon: Users },
  ];

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Shield className="w-6 h-6 text-blue-600" />Super administration</h2>
          <p className="text-sm text-slate-500">Entreprises, connexions, abonnements, avertissements, postes et journal d&apos;audit de toute la plateforme</p>
        </div>
        <div className="flex gap-2 text-xs">
          <button onClick={load} className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 font-bold flex items-center gap-1.5"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />Actualiser</button>
          <button onClick={exportAll} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1.5"><FileSpreadsheet className="w-3.5 h-3.5" />Excel</button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
              <div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-500">{k.label}</p><Icon className={`w-4 h-4 ${k.alert ? "text-rose-600" : "text-blue-600"}`} /></div>
              <p className={`text-xl font-extrabold mt-2 ${k.alert ? "text-rose-600" : "text-slate-900"}`}>{k.val}</p>
              {k.sub && <p className="text-[11px] text-slate-400 mt-0.5">{k.sub}</p>}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === t ? "bg-[#07193d] text-white" : "bg-white text-slate-600 border border-slate-200"}`}>
            {t}{t === "Suspendues" && totals.suspendues ? ` (${totals.suspendues})` : ""}{t === "Avertissements" && warnings.length ? ` (${warnings.length})` : ""}{t === "Abonnements" && demandes.length ? ` · ${demandes.length} demande(s)` : ""}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 text-xs space-y-3">
        {["Entreprises", "Abonnements", "Suspendues"].includes(tab) && (
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une entreprise ou un email…" className="w-full sm:w-80 px-3 py-2 rounded-lg border border-slate-200" />
        )}

        {tab === "Entreprises" && (
          <Table head={["Entreprise", "Propriétaire", "Créée le", "Dernière connexion", "Membres", "Postes", "Ventes", "CA payé", "Abonnement", "Avert.", "Statut", ""]}>
            {filtered.length === 0 ? empty(12, "Aucune entreprise.") : filtered.map((s) => (
              <tr key={s.entreprise_id}>
                <td className="px-3 py-2 font-bold text-slate-800">{s.nom}</td>
                <td className="px-3 py-2 text-slate-500">{s.proprietaire_email ?? "—"}</td>
                <td className="px-3 py-2">{new Date(s.created_at).toLocaleDateString("fr-FR")}</td>
                <td className="px-3 py-2 text-slate-500">{connexion(s)}</td>
                <td className="px-3 py-2 text-right">{s.nb_membres}</td>
                <td className="px-3 py-2 text-right">{s.nb_postes}</td>
                <td className="px-3 py-2 text-right">{s.nb_ventes}</td>
                <td className="px-3 py-2 text-right font-semibold">{dh(s.ca_ventes, 0)} DH</td>
                <td className="px-3 py-2 whitespace-nowrap">{s.formule} · {s.statut_abonnement}</td>
                <td className="px-3 py-2 text-right">{s.nb_avertissements ? <span className="text-amber-600 font-bold">{s.nb_avertissements}</span> : "0"}</td>
                <td className="px-3 py-2">{statutBadge(s)}</td>
                <td className="px-3 py-2 text-right">{suspendBtn(s)}</td>
              </tr>
            ))}
          </Table>
        )}

        {tab === "Abonnements" && (
          <>
            {demandes.length > 0 && (
              <div className="p-4 rounded-xl border border-violet-200 bg-violet-50 space-y-2">
                <p className="font-bold text-violet-900">Demandes de formule Super Pro (BizPilot IA + Scan QR) à valider : {demandes.length}</p>
                {demandes.map((d) => (
                  <div key={d.entreprise_id} className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-white">
                    <div className="flex-1 min-w-[200px]"><p className="font-bold">{nomDe[d.entreprise_id] ?? d.entreprise_id}</p><p className="text-slate-500">{d.demande_par ?? "—"} · {fmt(d.demande_le)}</p></div>
                    <button onClick={() => void traiterDemande(d, true)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Valider</button>
                    <button onClick={() => void traiterDemande(d, false)} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 font-semibold flex items-center gap-1"><Ban className="w-3.5 h-3.5" />Refuser</button>
                  </div>
                ))}
              </div>
            )}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
              <p className="font-bold text-slate-900">Contact affiché sur la page « Passer à Super Pro »</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {([["nom", "Nom affiché"], ["email", "Email"], ["telephone", "Téléphone"], ["whatsapp", "WhatsApp (avec indicatif, ex. +237…)"]] as const).map(([k, l]) => (
                  <input key={k} value={contact[k]} onChange={(e) => setContact({ ...contact, [k]: e.target.value })} placeholder={l} className="px-3 py-2 rounded-lg border border-slate-200" />
                ))}
              </div>
              <textarea value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} rows={2} placeholder="Message (tarif, conditions…)" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <button onClick={() => void saveContact()} className="px-4 py-2 rounded-lg bg-[#07193d] text-white font-bold">Enregistrer le contact</button>
            </div>
            <p className="text-slate-500">Super Pro active BizPilot IA et le scan QR (vente par scan, rubrique Scan QR) ; ils sont coupés si l&apos;abonnement est Impayé, Résilié ou expiré. Montant mensuel = prix de base + prix par poste × postes créés (le propriétaire n&apos;est pas compté). Plus l&apos;entreprise crée de postes, plus la facture augmente.</p>
            <Table head={["Entreprise", "Formule", "Statut", "Prix de base", "Prix / poste", "Postes", "Mensuel", "Fin", ""]}>
              {filtered.length === 0 ? empty(9, "Aucune entreprise.") : filtered.map((s) => {
                const e = { ...s, ...edits[s.entreprise_id] };
                const set = (patch: Partial<EntrepriseStat>) => setEdits({ ...edits, [s.entreprise_id]: { ...edits[s.entreprise_id], ...patch } });
                const mensuel = Number(e.prix_base) + Number(e.prix_par_poste) * s.nb_postes;
                return (
                  <tr key={s.entreprise_id}>
                    <td className="px-3 py-2 font-bold text-slate-800">{s.nom}</td>
                    <td className="px-3 py-2"><select value={e.formule} onChange={(x) => set({ formule: x.target.value })} className="px-2 py-1 rounded border border-slate-200 bg-white">{FORMULES.map((f) => <option key={f}>{f}</option>)}</select></td>
                    <td className="px-3 py-2"><select value={e.statut_abonnement} onChange={(x) => set({ statut_abonnement: x.target.value })} className="px-2 py-1 rounded border border-slate-200 bg-white">{STATUTS.map((f) => <option key={f}>{f}</option>)}</select></td>
                    <td className="px-3 py-2"><input type="number" min={0} value={e.prix_base} onChange={(x) => set({ prix_base: Number(x.target.value) })} className="w-20 px-2 py-1 rounded border border-slate-200" /></td>
                    <td className="px-3 py-2"><input type="number" min={0} value={e.prix_par_poste} onChange={(x) => set({ prix_par_poste: Number(x.target.value) })} className="w-16 px-2 py-1 rounded border border-slate-200" /></td>
                    <td className="px-3 py-2 text-right">{s.nb_postes}</td>
                    <td className="px-3 py-2 text-right font-bold">{dh(mensuel, 0)} DH</td>
                    <td className="px-3 py-2"><input type="date" value={e.date_fin ?? ""} onChange={(x) => set({ date_fin: x.target.value })} className="px-2 py-1 rounded border border-slate-200" /></td>
                    <td className="px-3 py-2 text-right">
                      <button disabled={!edits[s.entreprise_id]} onClick={() => saveSub(s)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold flex items-center gap-1 disabled:opacity-30"><Save className="w-3.5 h-3.5" />Enregistrer</button>
                    </td>
                  </tr>
                );
              })}
            </Table>
          </>
        )}

        {tab === "Suspendues" && (
          <Table head={["Entreprise", "Propriétaire", "Abonnement", "Avertissements", "Dernière connexion", ""]}>
            {filtered.filter((s) => s.suspendue).length === 0 ? empty(6, "Aucune entreprise suspendue.") : filtered.filter((s) => s.suspendue).map((s) => (
              <tr key={s.entreprise_id}>
                <td className="px-3 py-2 font-bold text-slate-800">{s.nom}</td>
                <td className="px-3 py-2 text-slate-500">{s.proprietaire_email ?? "—"}</td>
                <td className="px-3 py-2">{s.formule} · {s.statut_abonnement}</td>
                <td className="px-3 py-2 text-right">{s.nb_avertissements}</td>
                <td className="px-3 py-2 text-slate-500">{connexion(s)}</td>
                <td className="px-3 py-2 text-right">{suspendBtn(s)}</td>
              </tr>
            ))}
          </Table>
        )}

        {tab === "Classement" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-500" />Meilleures entreprises (CA encaissé)</h3>
              {classement.slice(0, 10).map((s, i) => (
                <div key={s.entreprise_id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center font-extrabold ${i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-white" : i === 2 ? "bg-amber-700 text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
                    <div><p className="font-bold text-slate-800">{s.nom}</p><p className="text-slate-400">{s.nb_ventes} ventes · {s.nb_postes} postes · {s.formule}</p></div>
                  </div>
                  <p className="font-extrabold text-slate-900">{dh(s.ca_ventes, 0)} DH</p>
                </div>
              ))}
              {classement.length === 0 && <p className="text-slate-400">Aucune donnée.</p>}
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-rose-500" />Entreprises à risque (avertissements, impayés)</h3>
              {aRisque.map((s) => (
                <div key={s.entreprise_id} className="flex items-center justify-between p-3 rounded-xl border border-rose-100 bg-rose-50/30">
                  <div><p className="font-bold text-slate-800">{s.nom} {s.suspendue && <span className="text-rose-600">(suspendue)</span>}</p><p className="text-slate-500">{s.nb_avertissements} avertissement(s) · abonnement {s.statut_abonnement}</p></div>
                  <button onClick={() => { setWarnForm({ ...warnForm, entreprise: s.entreprise_id }); setTab("Avertissements"); }} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold">Avertir</button>
                </div>
              ))}
              {aRisque.length === 0 && <p className="text-slate-400">Aucune entreprise à risque.</p>}
            </div>
          </div>
        )}

        {tab === "Avertissements" && (
          <div className="space-y-4">
            <form onSubmit={sendWarning} className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-600" />Envoyer un avertissement</h3>
              <div className="grid sm:grid-cols-3 gap-2">
                <select value={warnForm.entreprise} onChange={(e) => setWarnForm({ ...warnForm, entreprise: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">Entreprise…</option>
                  {stats.map((s) => <option key={s.entreprise_id} value={s.entreprise_id}>{s.nom}</option>)}
                </select>
                <select value={warnForm.niveau} onChange={(e) => setWarnForm({ ...warnForm, niveau: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {NIVEAUX.map((n) => <option key={n}>{n}</option>)}
                </select>
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white font-bold flex items-center justify-center gap-1.5"><Send className="w-3.5 h-3.5" />Envoyer</button>
              </div>
              <textarea value={warnForm.message} onChange={(e) => setWarnForm({ ...warnForm, message: e.target.value })} rows={2} placeholder="Ex. : votre abonnement est impayé depuis 15 jours, régularisez avant le…" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <p className="text-slate-500">Le propriétaire de l&apos;entreprise le voit en haut de son application et dans Paramètres › Facturation.</p>
            </form>
            <Table head={["Date", "Entreprise", "Niveau", "Message", "Envoyé par", "Lu"]}>
              {warnings.length === 0 ? empty(6, "Aucun avertissement envoyé.") : warnings.map((w) => (
                <tr key={w.id}>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(w.cree_le)}</td>
                  <td className="px-3 py-2 font-bold">{nomDe[w.entreprise_id] ?? "—"}</td>
                  <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full font-semibold ${w.niveau === "Dernier avertissement" ? "bg-rose-50 text-rose-700" : w.niveau === "Avertissement" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>{w.niveau}</span></td>
                  <td className="px-3 py-2 max-w-md">{w.message}</td>
                  <td className="px-3 py-2 text-slate-500">{w.cree_par ?? "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{w.lu_le ? fmt(w.lu_le) : <span className="text-slate-400">Non lu</span>}</td>
                </tr>
              ))}
            </Table>
          </div>
        )}

        {tab === "Postes & utilisateurs" && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Briefcase className="w-4 h-4 text-blue-600" />
              <select value={posteEnt} onChange={(e) => setPosteEnt(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="Toutes">Toutes les entreprises ({postes.length} postes)</option>
                {stats.map((s) => <option key={s.entreprise_id} value={s.entreprise_id}>{s.nom} ({postes.filter((p) => p.entreprise_id === s.entreprise_id).length})</option>)}
              </select>
            </div>
            <Table head={["Entreprise", "Nom", "Email", "Poste", "Rôle", "Rubriques", "Statut"]}>
              {postes.filter((p) => posteEnt === "Toutes" || p.entreprise_id === posteEnt).length === 0 ? empty(7, "Aucun poste.") :
                postes.filter((p) => posteEnt === "Toutes" || p.entreprise_id === posteEnt).map((p) => (
                  <tr key={p.entreprise_id + p.id}>
                    <td className="px-3 py-2 font-bold text-slate-800">{nomDe[p.entreprise_id] ?? "—"}</td>
                    <td className="px-3 py-2">{p.name}</td>
                    <td className="px-3 py-2 text-slate-500">{p.email}</td>
                    <td className="px-3 py-2">{p.poste || "—"}</td>
                    <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">{p.role}</span></td>
                    <td className="px-3 py-2 text-slate-500">{p.role === "Propriétaire" ? "Toutes" : (p.permissions ?? []).length}</td>
                    <td className="px-3 py-2"><Activity className="w-3 h-3 inline mr-1" />{!p.active ? "Désactivé" : p.compte_cree ? "Espace actif" : p.invite ? "Invité" : "Sans espace"}</td>
                  </tr>
                ))}
            </Table>
          </>
        )}

        {tab === "Journal d'audit" && (
          <AuditLogPanel entrepriseId={null} entreprises={stats.map((s) => ({ id: s.entreprise_id, nom: s.nom }))} toast={toast} />
        )}

        {tab !== "Journal d'audit" && (
          <p className="text-[11px] text-slate-400">Confidentialité : l&apos;administration voit les indicateurs, les postes et le journal d&apos;audit, pas le détail des ventes ni des clients de chaque entreprise.</p>
        )}
      </div>
    </div>
  );
}
