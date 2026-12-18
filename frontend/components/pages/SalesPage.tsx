"use client";
import React, { useState, useEffect, useMemo } from "react";
import { Plus, X, FileText, CheckCircle2, AlertCircle, Printer, Trash2, Eye } from "lucide-react";
import { api } from "@/lib/api";
import type { Client, Produit } from "@/lib/api";
import { mapVenteToInvoice, computeTotals, TVA_RATE, type Invoice, type InvoiceLine, type InvoiceStatus } from "@/lib/invoice";
import { Pagination } from "@/components/shared/Pagination";

interface SalesPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; color: string; icon: any }> = {
  brouillon: { label: "Brouillon", color: "bg-slate-100 text-slate-700", icon: FileText },
  validee: { label: "Validée", color: "bg-blue-50 text-blue-700", icon: CheckCircle2 },
  payee: { label: "Payée", color: "bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
  annulee: { label: "Annulée", color: "bg-rose-50 text-rose-700", icon: AlertCircle },
};

export function SalesPage({ entrepriseId, triggerToast }: SalesPageProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"toutes" | InvoiceStatus>("toutes");
  const [search, setSearch] = useState("");
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const reload = () => {
    setLoading(true);
    Promise.all([api.ventes.list(entrepriseId), api.clients.list(entrepriseId), api.produits.list(entrepriseId)])
      .then(([ventes, cl, pr]) => { setClients(cl); setProduits(pr); setInvoices(ventes.map((v) => mapVenteToInvoice(v, cl, pr))); })
      .catch((err) => triggerToast(err.message || "Erreur chargement"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [entrepriseId]);

  const filtered = useMemo(() => invoices.filter((inv) => {
    const matchStatus = filterStatus === "toutes" || inv.statut === filterStatus;
    const q = search.toLowerCase().trim();
    return matchStatus && (!q || inv.reference.toLowerCase().includes(q) || inv.client_nom.toLowerCase().includes(q));
  }), [invoices, filterStatus, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  useEffect(() => { setPage(1); }, [search, filterStatus, pageSize]);

  const totalCA = invoices.reduce((s, i) => s + i.total, 0);
  const totalPaye = invoices.filter((i) => i.statut === "payee").reduce((s, i) => s + i.total, 0);
  const totalImpaye = invoices.filter((i) => i.statut === "validee").reduce((s, i) => s + i.total, 0);

  const handleValider = async (inv: Invoice) => {
    try { await api.ventes.valider(entrepriseId, inv.id); triggerToast(`Facture ${inv.reference} validée.`); reload(); }
    catch (err: any) { triggerToast(err.message); }
  };
  const handleAnnuler = async (inv: Invoice) => {
    if (!confirm(`Annuler la facture ${inv.reference} ?`)) return;
    try { await api.ventes.annuler(entrepriseId, inv.id); triggerToast(`Facture ${inv.reference} annulée.`); reload(); }
    catch (err: any) { triggerToast(err.message); }
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {previewInvoice && <InvoicePreview invoice={previewInvoice} onClose={() => setPreviewInvoice(null)} />}
      {createModal && <CreateInvoiceModal entrepriseId={entrepriseId} clients={clients} produits={produits} onClose={() => setCreateModal(false)} onCreated={() => { setCreateModal(false); reload(); }} triggerToast={triggerToast} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Factures & Ventes</h2><p className="text-sm text-slate-500 mt-0.5">Gérez vos factures et suivez les paiements</p></div>
        <button onClick={() => setCreateModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md self-start"><Plus className="w-4 h-4" /> Nouvelle facture</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-md"><p className="text-xs opacity-80">Chiffre d'affaires</p><p className="text-2xl font-extrabold mt-1">{totalCA.toLocaleString("fr-FR")} DH</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-900 shadow-md"><p className="text-xs opacity-80">Encaissé</p><p className="text-2xl font-extrabold mt-1">{totalPaye.toLocaleString("fr-FR")} DH</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-900 shadow-md"><p className="text-xs opacity-80">Impayé</p><p className="text-2xl font-extrabold mt-1">{totalImpaye.toLocaleString("fr-FR")} DH</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#d9e0ff] to-[#c8d3fe] p-5 text-slate-900 shadow-md"><p className="text-xs opacity-80">Factures</p><p className="text-2xl font-extrabold mt-1">{invoices.length}</p></div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <h3 className="text-base font-bold text-slate-800">Toutes les factures</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..." className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
            <div className="inline-flex bg-slate-100 p-1 rounded-xl">
              {(["toutes", "brouillon", "validee", "payee", "annulee"] as const).map((s) => (
                <button key={s} onClick={() => setFilterStatus(s)} className={`px-3 py-1 rounded-lg text-xs font-semibold ${filterStatus === s ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"}`}>{s === "toutes" ? "Toutes" : STATUS_CONFIG[s].label}</button>
              ))}
            </div>
          </div>
        </div>
        {loading ? <p className="text-sm text-slate-500 text-center py-8">Chargement…</p> : filtered.length === 0 ? (
          <div className="text-center py-10"><FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" /><p className="text-sm text-slate-500">Aucune facture.</p></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400"><th className="pb-3">Référence</th><th className="pb-3">Client</th><th className="pb-3">Date</th><th className="pb-3">Échéance</th><th className="pb-3 text-right">Total TTC</th><th className="pb-3">Statut</th><th className="pb-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((inv) => {
                    const cfg = STATUS_CONFIG[inv.statut];
                    const Icon = cfg.icon;
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50">
                        <td className="py-3.5 font-bold text-blue-600">{inv.reference}</td>
                        <td className="py-3.5 font-semibold text-slate-800">{inv.client_nom}</td>
                        <td className="py-3.5 text-slate-500">{inv.date}</td>
                        <td className="py-3.5 text-slate-500">{inv.echeance}</td>
                        <td className="py-3.5 font-extrabold text-slate-900 text-right">{inv.total.toLocaleString("fr-FR")} DH</td>
                        <td className="py-3.5"><span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${cfg.color}`}><Icon className="w-3 h-3" /> {cfg.label}</span></td>
                        <td className="py-3.5 text-right space-x-1">
                          <button onClick={() => setPreviewInvoice(inv)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white"><Eye className="w-3.5 h-3.5" /></button>
                          {inv.statut === "brouillon" && <button onClick={() => handleValider(inv)} className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
                          {inv.statut !== "annulee" && <button onClick={() => handleAnnuler(inv)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white"><X className="w-3.5 h-3.5" /></button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} totalPages={totalPages} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </>
        )}
      </div>
    </div>
  );
}

function InvoicePreview({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full my-8 shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Aperçu facture {invoice.reference}</h3>
          <div className="flex gap-2">
            <button onClick={() => window.print()} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Imprimer</button>
            <button onClick={onClose} className="p-1.5 text-slate-400"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="p-8" id="invoice-print">
          <div className="flex justify-between mb-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00c6ff] via-[#1d63ed] to-[#0044cc] flex items-center justify-center"><span className="text-white font-bold text-lg">B</span></div>
                <div><p className="text-lg font-extrabold text-slate-900">BizPilot</p><p className="text-[10px] text-slate-500 uppercase tracking-wider">Facturation professionnelle</p></div>
              </div>
              <p className="text-xs text-slate-600">Avenue Mohammed V, Témara, Maroc</p>
              <p className="text-xs text-slate-600">ICE : 002948571000083</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold text-slate-900">FACTURE</p>
              <p className="text-xs text-slate-500 mt-1">{invoice.reference}</p>
              <p className="text-xs text-slate-500">Date : {invoice.date}</p>
              <p className="text-xs text-slate-500">Échéance : {invoice.echeance}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-6 mb-8">
            <div className="p-4 rounded-xl bg-slate-50"><p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Émetteur</p><p className="text-sm font-bold text-slate-900">BizPilot Intelligence Maroc</p><p className="text-xs text-slate-600">contact@bizpilot.ma</p></div>
            <div className="p-4 rounded-xl bg-slate-50"><p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Client</p><p className="text-sm font-bold text-slate-900">{invoice.client_nom}</p><p className="text-xs text-slate-600">{invoice.client_email}</p></div>
          </div>
          <table className="w-full text-left text-xs mb-6">
            <thead><tr className="border-b-2 border-slate-200"><th className="pb-2 font-bold text-slate-700">Désignation</th><th className="pb-2 font-bold text-slate-700 text-center">Qté</th><th className="pb-2 font-bold text-slate-700 text-right">P.U.</th><th className="pb-2 font-bold text-slate-700 text-right">Total</th></tr></thead>
            <tbody>
              {invoice.lignes.map((l, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-2.5 text-slate-800">{l.nom}</td>
                  <td className="py-2.5 text-center text-slate-600">{l.quantite}</td>
                  <td className="py-2.5 text-right text-slate-600">{l.prix_unitaire.toLocaleString("fr-FR")} DH</td>
                  <td className="py-2.5 text-right font-semibold text-slate-900">{l.total.toLocaleString("fr-FR")} DH</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end">
            <div className="w-64 space-y-1.5 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Sous-total HT</span><span className="font-semibold">{invoice.sous_total.toLocaleString("fr-FR")} DH</span></div>
              <div className="flex justify-between"><span className="text-slate-500">TVA ({(TVA_RATE * 100).toFixed(0)}%)</span><span className="font-semibold">{invoice.tva.toLocaleString("fr-FR")} DH</span></div>
              <div className="flex justify-between pt-2 border-t-2 border-slate-200 text-sm"><span className="font-bold text-slate-900">Total TTC</span><span className="font-extrabold text-blue-600">{invoice.total.toLocaleString("fr-FR")} DH</span></div>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 text-center mt-8">Merci de votre confiance — BizPilot Intelligence</p>
        </div>
      </div>
    </div>
  );
}

function CreateInvoiceModal({ entrepriseId, clients, produits, onClose, onCreated, triggerToast }: {
  entrepriseId: string; clients: Client[]; produits: Produit[];
  onClose: () => void; onCreated: () => void; triggerToast: (m: string) => void;
}) {
  const [clientId, setClientId] = useState(clients[0]?.id || "");
  const [lignes, setLignes] = useState<InvoiceLine[]>([{ produit_id: produits[0]?.id || "", nom: produits[0]?.nom || "", quantite: 1, prix_unitaire: produits[0]?.prix_unitaire || 0, total: produits[0]?.prix_unitaire || 0 }]);
  const [loading, setLoading] = useState(false);
  const updateLine = (idx: number, patch: Partial<InvoiceLine>) => { const next = [...lignes]; next[idx] = { ...next[idx], ...patch }; next[idx].total = Math.round(next[idx].quantite * next[idx].prix_unitaire * 100) / 100; setLignes(next); };
  const totals = computeTotals(lignes);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId || lignes.length === 0) { triggerToast("Sélectionnez un client et au moins un produit."); return; }
    setLoading(true);
    try {
      await api.ventes.create(entrepriseId, { client_id: clientId, lignes: lignes.map((l) => ({ produit_id: l.produit_id, quantite: l.quantite, prix_unitaire: l.prix_unitaire })) });
      triggerToast("Facture créée !"); onCreated();
    } catch (err: any) { triggerToast(err.message || "Erreur"); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl max-w-2xl w-full my-8 shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b"><h3 className="text-base font-bold">Nouvelle facture</h3><button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
        <div className="p-5 space-y-4">
          <div><label className="block text-xs font-bold mb-1">Client *</label><select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white">{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></div>
          <div>
            <div className="flex items-center justify-between mb-1"><label className="text-xs font-bold">Lignes</label><button type="button" onClick={() => setLignes([...lignes, { produit_id: produits[0]?.id || "", nom: produits[0]?.nom || "", quantite: 1, prix_unitaire: produits[0]?.prix_unitaire || 0, total: produits[0]?.prix_unitaire || 0 }])} className="text-xs font-bold text-blue-600">+ Ajouter</button></div>
            {lignes.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border mb-2">
                <select value={line.produit_id} onChange={(e) => { const p = produits.find((x) => x.id === e.target.value); updateLine(idx, { produit_id: e.target.value, nom: p?.nom || "", prix_unitaire: p?.prix_unitaire || 0 }); }} className="col-span-5 px-2 py-1.5 rounded-lg border bg-white text-xs">{produits.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
                <input type="number" min={1} value={line.quantite} onChange={(e) => updateLine(idx, { quantite: Number(e.target.value) })} className="col-span-2 px-2 py-1.5 rounded-lg border bg-white text-xs" />
                <input type="number" min={0} step="0.01" value={line.prix_unitaire} onChange={(e) => updateLine(idx, { prix_unitaire: Number(e.target.value) })} className="col-span-3 px-2 py-1.5 rounded-lg border bg-white text-xs" />
                <span className="col-span-1 text-xs font-bold text-right">{line.total.toFixed(0)}</span>
                <button type="button" onClick={() => setLignes(lignes.filter((_, i) => i !== idx))} className="col-span-1 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
          <div className="flex justify-end"><div className="w-64 space-y-1 text-xs"><div className="flex justify-between"><span className="text-slate-500">Sous-total</span><span>{totals.sousTotal.toLocaleString("fr-FR")} DH</span></div><div className="flex justify-between"><span className="text-slate-500">TVA 20%</span><span>{totals.tva.toLocaleString("fr-FR")} DH</span></div><div className="flex justify-between pt-1 border-t font-bold"><span>Total TTC</span><span className="text-blue-600">{totals.total.toLocaleString("fr-FR")} DH</span></div></div></div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t"><button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs text-slate-600">Annuler</button><button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">{loading ? "Création…" : "Créer la facture"}</button></div>
      </form>
    </div>
  );
}