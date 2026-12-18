"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCheck, Clock, Download, ScanLine, Users, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { dh } from "@/lib/dates";
import { exportPdf } from "@/lib/exports";

interface Abonnement {
  formule: string;
  statut: string;
  prix_base: number;
  prix_par_poste: number;
  date_debut: string;
  date_fin: string;
  nb_postes: number;
  montant: number;
}
interface Avertissement { id: number; niveau: string; message: string; cree_le: string; lu_le: string | null }

const couleur = (n: string) =>
  n === "Dernier avertissement" ? "bg-rose-50 border-rose-200 text-rose-800" : n === "Avertissement" ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-blue-50 border-blue-200 text-blue-800";

async function chargerAvertissements(entrepriseId: string) {
  const { data } = await supabase.from("avertissements").select("id,niveau,message,cree_le,lu_le").eq("entreprise_id", entrepriseId).order("cree_le", { ascending: false });
  return (data ?? []) as Avertissement[];
}

/** Bannière en haut de l'application : avertissements non lus envoyés par l'administration. */
export function WarningsBanner({ entrepriseId, onOpen }: { entrepriseId: string | null; onOpen: () => void }) {
  const [items, setItems] = useState<Avertissement[]>([]);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!entrepriseId) return;
    void chargerAvertissements(entrepriseId).then((all) => setItems(all.filter((w) => !w.lu_le)));
  }, [entrepriseId]);
  if (hidden || items.length === 0) return null;
  const w = items[0];
  return (
    <div className={`mx-4 sm:mx-8 mt-4 p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${couleur(w.niveau)}`}>
      <div className="flex gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">{w.niveau} de l&apos;administration BizPilot{items.length > 1 ? ` (+${items.length - 1})` : ""}</p>
          <p>{w.message}</p>
        </div>
      </div>
      <div className="flex gap-2 shrink-0">
        <button onClick={onOpen} className="px-3 py-1 rounded-lg bg-white/70 font-semibold">Voir</button>
        <button onClick={() => setHidden(true)} title="Masquer"><X className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

export default function SubscriptionPanel({ entrepriseId, companyName, toast }: { entrepriseId: string | null; companyName: string; toast: (m: string) => void }) {
  const [sub, setSub] = useState<Abonnement | null>(null);
  const [warnings, setWarnings] = useState<Avertissement[]>([]);
  const [option, setOption] = useState<{ active: boolean; demande: string | null; demande_le: string | null } | null>(null);

  const load = useCallback(async () => {
    if (!entrepriseId) return;
    const { data } = await supabase.rpc("mon_abonnement");
    if (data) {
      const d = data as Abonnement;
      setSub({ ...d, prix_base: Number(d.prix_base), prix_par_poste: Number(d.prix_par_poste), montant: Number(d.montant), nb_postes: Number(d.nb_postes) });
    }
    const opt = await supabase.rpc("mon_option_scan");
    if (opt.data) setOption(opt.data as { active: boolean; demande: string | null; demande_le: string | null });
    setWarnings(await chargerAvertissements(entrepriseId));
  }, [entrepriseId]);

  const demanderSuperPro = async () => {
    if (!window.confirm("Demander la formule Super Pro (BizPilot IA, scan QR, vente par scan) ? L'administration BizPilot validera votre demande et vous indiquera le tarif.")) return;
    const { error } = await supabase.rpc("demander_super_pro");
    if (error) return toast(error.message);
    toast("Demande envoyée : l'administration BizPilot va la valider.");
    void load();
  };

  useEffect(() => { void load(); }, [load]);

  const markRead = async () => {
    const ids = warnings.filter((w) => !w.lu_le).map((w) => w.id);
    if (!ids.length) return;
    const { error } = await supabase.from("avertissements").update({ lu_le: new Date().toISOString() }).in("id", ids);
    if (error) return toast("Impossible : " + error.message);
    toast("Avertissements marqués comme lus");
    void load();
  };

  const facturePdf = () => {
    if (!sub) return;
    const d = new Date().toLocaleDateString("fr-FR");
    void exportPdf({
      title: "Facture d'abonnement BizPilot",
      subtitle: `${companyName} — ${d}`,
      sections: [{
        head: ["Désignation", "Quantité", "Prix unitaire (DH)", "Montant (DH)"],
        body: [
          [`Formule ${sub.formule} — abonnement mensuel`, 1, dh(sub.prix_base), dh(sub.prix_base)],
          ["Postes collaborateurs (hors propriétaire)", sub.nb_postes, dh(sub.prix_par_poste), dh(sub.prix_par_poste * sub.nb_postes)],
        ],
        foot: [["Total mensuel", "", "", dh(sub.montant)]],
        numeric: [1, 2, 3],
      }],
    }, `abonnement_bizpilot_${new Date().toISOString().slice(0, 10)}.pdf`);
    toast("Facture d'abonnement téléchargée");
  };

  return (
    <div className="space-y-4 text-xs">
      <h3 className="text-base font-bold text-slate-900">Abonnement & facturation</h3>
      {sub ? (
        <>
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#07193d] to-[#1a56db] text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-bold text-[11px]">Formule {sub.formule} · {sub.statut}</span>
              <p className="text-lg font-extrabold mt-1">{dh(sub.montant, 0)} DH / mois — jusqu&apos;au {new Date(sub.date_fin).toLocaleDateString("fr-FR")}</p>
              <p className="text-blue-200 mt-0.5">{dh(sub.prix_base, 0)} DH de base + {dh(sub.prix_par_poste, 0)} DH × {sub.nb_postes} poste(s) collaborateur(s)</p>
            </div>
            <button onClick={facturePdf} className="px-4 py-2 rounded-xl bg-white text-slate-900 font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />Télécharger la facture</button>
          </div>
          <div className={`p-4 rounded-xl border flex flex-wrap items-center gap-3 ${option?.active ? "border-emerald-200 bg-emerald-50" : "border-violet-200 bg-violet-50"}`}>
            <ScanLine className={`w-5 h-5 shrink-0 ${option?.active ? "text-emerald-600" : "text-violet-600"}`} />
            <div className="flex-1 min-w-[200px]">
              <p className="font-bold text-slate-900">Formule Super Pro · BizPilot IA + Scan QR</p>
              <p className="text-slate-600">BizPilot IA (prix conseillé face aux concurrents, fidélisation), QR code sur chaque produit et caisse « Vente par scan ».</p>
            </div>
            {option?.active ? (
              <span className="px-3 py-1.5 rounded-full bg-emerald-600 text-white font-bold">Active</span>
            ) : option?.demande ? (
              <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center gap-1"><Clock className="w-3.5 h-3.5" />Demande envoyée{option.demande_le ? ` le ${new Date(option.demande_le).toLocaleDateString("fr-FR")}` : ""} · en attente de validation</span>
            ) : (
              <button onClick={() => void demanderSuperPro()} className="px-4 py-2 rounded-xl bg-violet-600 text-white font-bold">Demander Super Pro</button>
            )}
          </div>
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex gap-2 text-slate-600">
            <Users className="w-4 h-4 text-blue-600 shrink-0" />
            <p>Chaque collaborateur à qui vous ouvrez un espace (Équipe &amp; Rôles) ajoute {dh(sub.prix_par_poste, 0)} DH par mois. Vous, le propriétaire, n&apos;êtes pas compté. Désactiver un collaborateur le retire de la facture.</p>
          </div>
        </>
      ) : (
        <p className="text-slate-400">Chargement de l&apos;abonnement…</p>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-slate-900 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-amber-600" />Avertissements de l&apos;administration</h4>
          {warnings.some((w) => !w.lu_le) && (
            <button onClick={markRead} className="px-3 py-1.5 rounded-lg bg-slate-100 font-semibold flex items-center gap-1"><CheckCheck className="w-3.5 h-3.5" />Marquer comme lus</button>
          )}
        </div>
        {warnings.length === 0 ? (
          <p className="text-slate-400">Aucun avertissement. Tout est en ordre.</p>
        ) : (
          warnings.map((w) => (
            <div key={w.id} className={`p-3 rounded-xl border ${couleur(w.niveau)} ${w.lu_le ? "opacity-60" : ""}`}>
              <p className="font-bold">{w.niveau} · {new Date(w.cree_le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}{!w.lu_le && " · nouveau"}</p>
              <p>{w.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
