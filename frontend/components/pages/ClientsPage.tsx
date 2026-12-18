"use client";
import React, { useState, useEffect, useMemo } from "react";
import { Plus, X, Search, Eye, Mail, Phone, FileText, AlertCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { api } from "@/lib/api";
import type { Client } from "@/lib/api";
import { mapVenteToInvoice } from "@/lib/invoice";
import type { Invoice } from "@/lib/invoice";
import { isValidName, isValidPhone, isValidCountryCode, cleanPhone, COUNTRY_CODE_HINTS } from "@/lib/validators";

interface ClientsPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

export function ClientsPage({ entrepriseId, triggerToast }: ClientsPageProps) {
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [createModal, setCreateModal] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const reload = () => {
    setLoading(true);
    Promise.all([
      api.clients.list(entrepriseId),
      api.ventes.list(entrepriseId),
      api.produits.list(entrepriseId),
    ])
      .then(([cl, ve, pr]) => {
        setClients(cl);
        setInvoices(ve.map((v) => mapVenteToInvoice(v, cl, pr)));
      })
      .catch((err) => triggerToast(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [entrepriseId]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return clients.filter((c) => !q || c.nom.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  }, [clients, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  useEffect(() => { setPage(1); }, [search, pageSize]);

  const clientInvoices = selectedClient ? invoices.filter((i) => i.client_id === selectedClient.id) : [];
  const totalFacture = clientInvoices.reduce((s, i) => s + i.total, 0);
  const totalPaye = clientInvoices.filter((i) => i.statut === "payee").reduce((s, i) => s + i.total, 0);

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {createModal && (
        <CreateClientModal entrepriseId={entrepriseId} onClose={() => setCreateModal(false)} onCreated={() => { setCreateModal(false); reload(); }} triggerToast={triggerToast} />
      )}

      {selectedClient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div><h3 className="text-lg font-bold text-slate-900">{selectedClient.nom}</h3><p className="text-xs text-slate-500">Fiche client & historique</p></div>
              <button onClick={() => setSelectedClient(null)} className="p-1.5 text-slate-400"><X className="w-5 h-5" /></button>
            </div>
            <div className="py-4 space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-600"><Mail className="w-4 h-4" />{selectedClient.email || "—"}</div>
              <div className="flex items-center gap-2 text-sm text-slate-600"><Phone className="w-4 h-4" />{selectedClient.telephone || "—"}</div>
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl">
                <div><p className="text-[10px] text-slate-400 uppercase">Total facturé</p><p className="text-sm font-bold">{totalFacture.toLocaleString("fr-FR")} DH</p></div>
                <div><p className="text-[10px] text-slate-400 uppercase">Payé</p><p className="text-sm font-bold text-emerald-600">{totalPaye.toLocaleString("fr-FR")} DH</p></div>
                <div><p className="text-[10px] text-slate-400 uppercase">Solde dû</p><p className={`text-sm font-bold ${totalFacture - totalPaye > 0 ? "text-rose-600" : "text-slate-900"}`}>{(totalFacture - totalPaye).toLocaleString("fr-FR")} DH</p></div>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> Factures ({clientInvoices.length})</p>
                {clientInvoices.length === 0 ? <p className="text-xs text-slate-500 italic">Aucune facture</p> : (
                  <div className="space-y-1.5">
                    {clientInvoices.map((inv) => (
                      <div key={inv.id} className="flex justify-between items-center p-2.5 rounded-lg border border-slate-100 text-xs">
                        <span className="font-bold text-blue-600">{inv.reference}</span>
                        <span className="text-slate-500">{inv.date}</span>
                        <span className="font-bold">{inv.total.toLocaleString("fr-FR")} DH</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${inv.statut === "payee" ? "bg-emerald-50 text-emerald-700" : inv.statut === "validee" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{inv.statut}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Clients</h2><p className="text-sm text-slate-500">Fiches clients, historique factures et soldes dus</p></div>
        <button onClick={() => setCreateModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md"><Plus className="w-4 h-4" /> Nouveau client</button>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un client..." className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm" />
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 text-center py-6">Chargement…</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                    <th className="pb-3">Nom</th>
                    <th className="pb-3">Email</th>
                    <th className="pb-3">Téléphone</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3.5 font-bold text-slate-800">{c.nom}</td>
                      <td className="py-3.5 text-slate-500">{c.email || "—"}</td>
                      <td className="py-3.5 text-slate-500">{c.telephone || "—"}</td>
                      <td className="py-3.5 text-right">
                        <button onClick={() => setSelectedClient(c)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white font-semibold">
                          <Eye className="w-3.5 h-3.5" />Fiche
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {paginated.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Aucun client.</p>}
            </div>

            {/* PAGINATION */}
            <Pagination
              page={safePage}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ===== COMPOSANT PAGINATION RÉUTILISABLE =====
export function Pagination({
  page, totalPages, pageSize, totalItems, onPageChange, onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
}) {
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 mt-4 border-t border-slate-100 text-xs">
      <div className="flex items-center gap-2 text-slate-600">
        <span>Lignes par page :</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
        >
          {[5, 10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <span className="text-slate-400 ml-2">{start}–{end} sur {totalItems}</span>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(1)}
          disabled={page === 1}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"
          title="Première page"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"
          title="Page précédente"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="px-3 py-1 font-semibold text-slate-700">
          Page {page} / {totalPages}
        </span>

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"
          title="Page suivante"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => onPageChange(totalPages)}
          disabled={page === totalPages}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"
          title="Dernière page"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ===== MODALE CRÉATION CLIENT =====
function CreateClientModal({ entrepriseId, onClose, onCreated, triggerToast }: {
  entrepriseId: string;
  onClose: () => void;
  onCreated: () => void;
  triggerToast: (msg: string) => void;
}) {
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+212");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isValidName(nom)) errs.nom = "Lettres uniquement.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Email invalide.";
    if (!isValidCountryCode(countryCode)) errs.phone = "Indicatif invalide.";
    else if (!isValidPhone(countryCode + cleanPhone(phone))) errs.phone = "Numéro invalide.";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      await api.clients.create(entrepriseId, { nom, email, telephone: countryCode + cleanPhone(phone) });
      triggerToast("Client ajouté !"); onCreated();
    } catch (err: any) { triggerToast(err.message); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
        <div className="flex justify-between p-5 border-b"><h3 className="text-base font-bold">Nouveau client</h3><button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
        <div className="p-5 space-y-3">
          <div>
            <label className="text-xs font-bold block mb-1">Nom *</label>
            <input required value={nom} onChange={(e) => setNom(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${errors.nom ? "border-rose-400" : ""}`} />
            {errors.nom && <p className="text-[11px] text-rose-600 mt-1 flex gap-1"><AlertCircle className="w-3 h-3" />{errors.nom}</p>}
          </div>
          <div>
            <label className="text-xs font-bold block mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${errors.email ? "border-rose-400" : ""}`} />
            {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
          </div>
          <div>
            <label className="text-xs font-bold block mb-1">Téléphone</label>
            <div className="flex gap-2">
              <input type="text" list="cc" value={countryCode} onChange={(e) => { const v = e.target.value; setCountryCode(v.startsWith("+") ? v : `+${v.replace(/[^\d]/g, "")}`); }} maxLength={4} className={`w-20 px-2 py-2 rounded-xl border text-xs font-semibold text-center ${errors.phone ? "border-rose-400" : ""}`} />
              <datalist id="cc">{COUNTRY_CODE_HINTS.map((c) => <option key={c.code} value={c.code}>{c.country}</option>)}</datalist>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ""))} placeholder="612345678" className={`flex-1 px-3 py-2 rounded-xl border text-sm ${errors.phone ? "border-rose-400" : ""}`} />
            </div>
            {errors.phone && <p className="text-[11px] text-rose-600 mt-1 flex gap-1"><AlertCircle className="w-3 h-3" />{errors.phone}</p>}
          </div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t"><button type="button" onClick={onClose} className="px-4 py-2 text-xs text-slate-600">Annuler</button><button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">{loading ? "…" : "Créer"}</button></div>
      </form>
    </div>
  );
}