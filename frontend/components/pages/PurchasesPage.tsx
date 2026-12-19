"use client";
import React, { useState, useEffect } from "react";
import {
  Plus, X, Eye, Truck, CheckCircle2, Clock, AlertCircle,
  Trash2, Package, Calendar, CreditCard, FileText,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Achat, Fournisseur, Produit } from "@/lib/api";

interface PurchasesPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

interface Line {
  produit_id: string;
  nom: string;
  quantite: number;
  cout_unitaire: number;
  total: number;
}

interface PurchaseView {
  id: string;
  ref: string;
  fournisseur_nom: string;
  date: string;
  statut: string;
  lignes: Line[];
  total: number;
}

const STATUS: Record<string, { label: string; color: string; icon: any }> = {
  brouillon: { label: "Brouillon", color: "bg-slate-100 text-slate-700", icon: FileText },
  validee: { label: "Validé", color: "bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
  annulee: { label: "Annulé", color: "bg-rose-50 text-rose-700", icon: AlertCircle },
  en_attente: { label: "En attente", color: "bg-amber-50 text-amber-700", icon: Clock },
};

export function PurchasesPage({ entrepriseId, triggerToast }: PurchasesPageProps) {
  const [purchases, setPurchases] = useState<PurchaseView[]>([]);
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PurchaseView | null>(null);
  const [createModal, setCreateModal] = useState(false);

  const reload = () => {
    setLoading(true);
    Promise.all([
      api.achats.list(entrepriseId),
      api.fournisseurs.list(entrepriseId),
      api.produits.list(entrepriseId),
    ])
      .then(([achats, fourn, prod]) => {
        setFournisseurs(fourn);
        setProduits(prod);
        const views: PurchaseView[] = achats.map((a) => {
          const f = fourn.find((x) => x.id === a.fournisseur_id);
          const lignes: Line[] = (a.lignes || []).map((l) => {
            const p = prod.find((x) => x.id === l.produit_id);
            const q = parseFloat(l.quantite);
            const cu = parseFloat(l.cout_unitaire);
            return { produit_id: l.produit_id, nom: p?.nom || "Produit", quantite: q, cout_unitaire: cu, total: Math.round(q * cu * 100) / 100 };
          });
          return {
            id: a.id,
            ref: `ACH-${a.id.slice(0, 8).toUpperCase()}`,
            fournisseur_nom: f?.nom || "Fournisseur inconnu",
            date: new Date(a.date_achat).toLocaleDateString("fr-FR"),
            statut: a.statut,
            lignes,
            total: parseFloat(a.montant_total || "0"),
          };
        });
        setPurchases(views);
      })
      .catch((err) => triggerToast(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [entrepriseId]);

  const handleValider = async (p: PurchaseView) => {
    try { await api.achats.valider(entrepriseId, p.id); triggerToast(`Achat ${p.ref} validé.`); reload(); }
    catch (err: any) { triggerToast(err.message); }
  };

  const handleAnnuler = async (p: PurchaseView) => {
    if (!confirm(`Annuler l'achat ${p.ref} ?`)) return;
    try { await api.achats.annuler(entrepriseId, p.id); triggerToast(`Achat ${p.ref} annulé.`); reload(); }
    catch (err: any) { triggerToast(err.message); }
  };

  const totalDepense = purchases.filter((p) => p.statut === "validee").reduce((s, p) => s + p.total, 0);
  const enAttente = purchases.filter((p) => p.statut !== "validee" && p.statut !== "annulee").length;

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {selected && <PurchaseDetail purchase={selected} onClose={() => setSelected(null)} onValider={handleValider} onAnnuler={handleAnnuler} />}
      {createModal && (
        <CreatePurchaseModal
          entrepriseId={entrepriseId}
          fournisseurs={fournisseurs}
          produits={produits}
          onClose={() => setCreateModal(false)}
          onCreated={() => { setCreateModal(false); reload(); }}
          triggerToast={triggerToast}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Achats & Approvisionnements</h2>
          <p className="text-sm text-slate-500 mt-0.5">Commandes fournisseurs, réceptions et suivi des paiements</p>
        </div>
        <button onClick={() => setCreateModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md shadow-blue-500/25 self-start">
          <Plus className="w-4 h-4" /> Nouvel achat
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-md">
          <p className="text-xs text-blue-100">Total dépensé</p>
          <p className="text-2xl font-extrabold mt-1">{totalDepense.toLocaleString("fr-FR")} DH</p>
          <p className="text-xs text-cyan-200 mt-2">{purchases.length} commandes</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-900">
          <p className="text-xs text-slate-600">Réceptionnés</p>
          <p className="text-2xl font-extrabold mt-1">{purchases.filter((p) => p.statut === "validee").length}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-900">
          <p className="text-xs text-slate-600">En attente</p>
          <p className="text-2xl font-extrabold mt-1">{enAttente}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <h3 className="text-base font-bold text-slate-800 mb-4">Historique des achats</h3>
        {loading ? <p className="text-sm text-slate-500 text-center py-8">Chargement…</p> : purchases.length === 0 ? (
          <div className="text-center py-10"><Package className="w-12 h-12 text-slate-300 mx-auto mb-3" /><p className="text-sm text-slate-500">Aucun achat enregistré.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400"><th className="pb-3">Réf.</th><th className="pb-3">Fournisseur</th><th className="pb-3">Date</th><th className="pb-3">Articles</th><th className="pb-3 text-right">Total</th><th className="pb-3">Statut</th><th className="pb-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((p) => {
                  const cfg = STATUS[p.statut] || STATUS.brouillon;
                  const Icon = cfg.icon;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 font-bold text-blue-600">{p.ref}</td>
                      <td className="py-3.5 font-semibold text-slate-800">{p.fournisseur_nom}</td>
                      <td className="py-3.5 text-slate-500">{p.date}</td>
                      <td className="py-3.5">{p.lignes.length} art.</td>
                      <td className="py-3.5 text-right font-extrabold">{p.total.toLocaleString("fr-FR")} DH</td>
                      <td className="py-3.5"><span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${cfg.color}`}><Icon className="w-3 h-3" />{cfg.label}</span></td>
                      <td className="py-3.5 text-right space-x-1">
                        <button onClick={() => setSelected(p)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white"><Eye className="w-3.5 h-3.5" /></button>
                        {p.statut === "brouillon" && <button onClick={() => handleValider(p)} className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
                        {p.statut !== "annulee" && <button onClick={() => handleAnnuler(p)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white"><X className="w-3.5 h-3.5" /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function PurchaseDetail({ purchase, onClose, onValider, onAnnuler }: { purchase: PurchaseView; onClose: () => void; onValider: (p: PurchaseView) => void; onAnnuler: (p: PurchaseView) => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between pb-3 border-b border-slate-100">
          <div><h3 className="text-lg font-bold">Achat {purchase.ref}</h3><p className="text-xs text-slate-500">{purchase.fournisseur_nom} — {purchase.date}</p></div>
          <button onClick={onClose} className="p-1.5 text-slate-400"><X className="w-5 h-5" /></button>
        </div>
        <div className="py-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl text-xs">
            <div><p className="text-slate-400 uppercase text-[10px]">Fournisseur</p><p className="font-bold">{purchase.fournisseur_nom}</p></div>
            <div><p className="text-slate-400 uppercase text-[10px]">Statut</p><p className="font-bold">{purchase.statut}</p></div>
          </div>
          <div>
            <p className="text-xs font-bold mb-2">Lignes</p>
            {purchase.lignes.map((l, i) => (
              <div key={i} className="flex justify-between p-2 rounded-lg border border-slate-100 text-xs mb-1">
                <span>{l.nom} × {l.quantite}</span>
                <span className="font-bold">{l.total.toLocaleString("fr-FR")} DH</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between pt-2 border-t text-sm font-extrabold"><span>Total</span><span className="text-blue-600">{purchase.total.toLocaleString("fr-FR")} DH</span></div>
        </div>
        <div className="flex justify-end gap-2">
          {purchase.statut === "brouillon" && <button onClick={() => { onValider(purchase); onClose(); }} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Valider</button>}
          {purchase.statut !== "annulee" && <button onClick={() => { onAnnuler(purchase); onClose(); }} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">Annuler</button>}
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold">Fermer</button>
        </div>
      </div>
    </div>
  );
}

function CreatePurchaseModal({ entrepriseId, fournisseurs, produits, onClose, onCreated, triggerToast }: any) {
  const [fournisseurId, setFournisseurId] = useState(fournisseurs[0]?.id || "");
  const [lignes, setLignes] = useState<Line[]>([{ produit_id: produits[0]?.id || "", nom: produits[0]?.nom || "", quantite: 1, cout_unitaire: produits[0]?.prix_unitaire || 0, total: produits[0]?.prix_unitaire || 0 }]);
  const [loading, setLoading] = useState(false);

  const update = (i: number, patch: Partial<Line>) => {
    const next = [...lignes]; next[i] = { ...next[i], ...patch }; next[i].total = Math.round(next[i].quantite * next[i].cout_unitaire * 100) / 100; setLignes(next);
  };
  const total = lignes.reduce((s, l) => s + l.total, 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      await api.achats.create(entrepriseId, { fournisseur_id: fournisseurId, lignes: lignes.map((l) => ({ produit_id: l.produit_id, quantite: l.quantite, cout_unitaire: l.cout_unitaire })) });
      triggerToast("Achat créé !"); onCreated();
    } catch (err: any) { triggerToast(err.message); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form onSubmit={submit} className="bg-white rounded-2xl max-w-2xl w-full my-8 shadow-2xl">
        <div className="flex justify-between p-5 border-b"><h3 className="text-base font-bold">Nouvel achat</h3><button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
        <div className="p-5 space-y-4">
          <div><label className="text-xs font-bold block mb-1">Fournisseur</label><select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm">{fournisseurs.map((f: any) => <option key={f.id} value={f.id}>{f.nom}</option>)}</select></div>
          <div>
            <div className="flex justify-between mb-1"><label className="text-xs font-bold">Lignes</label><button type="button" onClick={() => setLignes([...lignes, { produit_id: produits[0]?.id || "", nom: produits[0]?.nom || "", quantite: 1, cout_unitaire: produits[0]?.prix_unitaire || 0, total: 0 }])} className="text-xs font-bold text-blue-600">+ Ajouter</button></div>
            {lignes.map((l, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 mb-2 bg-slate-50 p-2 rounded-xl">
                <select value={l.produit_id} onChange={(e) => { const p = produits.find((x: any) => x.id === e.target.value); update(i, { produit_id: e.target.value, nom: p?.nom || "", cout_unitaire: p?.prix_unitaire || 0 }); }} className="col-span-5 px-2 py-1.5 rounded-lg border text-xs">{produits.map((p: any) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
                <input type="number" min={1} value={l.quantite} onChange={(e) => update(i, { quantite: Number(e.target.value) })} className="col-span-2 px-2 py-1.5 rounded-lg border text-xs" />
                <input type="number" min={0} value={l.cout_unitaire} onChange={(e) => update(i, { cout_unitaire: Number(e.target.value) })} className="col-span-3 px-2 py-1.5 rounded-lg border text-xs" />
                <span className="col-span-1 text-xs font-bold text-right">{l.total.toFixed(0)}</span>
                <button type="button" onClick={() => setLignes(lignes.filter((_, x) => x !== i))} className="col-span-1 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
          <div className="flex justify-end text-sm font-extrabold">Total : <span className="text-blue-600 ml-2">{total.toLocaleString("fr-FR")} DH</span></div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t"><button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs text-slate-600">Annuler</button><button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">{loading ? "Création…" : "Créer"}</button></div>
      </form>
    </div>
  );
}