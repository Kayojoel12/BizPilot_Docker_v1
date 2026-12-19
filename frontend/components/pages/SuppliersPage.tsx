"use client";
import React, { useState, useEffect } from "react";
import { Plus, X, Search, Eye, Mail, Phone, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { Fournisseur } from "@/lib/api";
import { isValidName, isValidPhone, isValidCountryCode, cleanPhone, COUNTRY_CODE_HINTS } from "@/lib/validators";

interface SuppliersPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

export function SuppliersPage({ entrepriseId, triggerToast }: SuppliersPageProps) {
  const [suppliers, setSuppliers] = useState<Fournisseur[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Fournisseur | null>(null);
  const [createModal, setCreateModal] = useState(false);

  const reload = () => {
    setLoading(true);
    api.fournisseurs.list(entrepriseId).then(setSuppliers).catch((err) => triggerToast(err.message)).finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [entrepriseId]);

  const filtered = suppliers.filter((s) => {
    const q = search.toLowerCase().trim();
    return !q || s.nom.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
  });

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {createModal && <CreateSupplierModal entrepriseId={entrepriseId} onClose={() => setCreateModal(false)} onCreated={() => { setCreateModal(false); reload(); }} triggerToast={triggerToast} />}

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex justify-between pb-3 border-b"><h3 className="text-lg font-bold">{selected.nom}</h3><button onClick={() => setSelected(null)} className="p-1.5 text-slate-400"><X className="w-5 h-5" /></button></div>
            <div className="py-4 space-y-3 text-sm">
              <div className="flex items-center gap-2 text-slate-600"><Mail className="w-4 h-4" />{selected.email || "—"}</div>
              <div className="flex items-center gap-2 text-slate-600"><Phone className="w-4 h-4" />{selected.telephone || "—"}</div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Fournisseurs</h2><p className="text-sm text-slate-500">Coordonnées et encours</p></div>
        <button onClick={() => setCreateModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md"><Plus className="w-4 h-4" /> Nouveau fournisseur</button>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <div className="relative mb-4"><Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un fournisseur..." className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm" /></div>
        {loading ? <p className="text-sm text-slate-500 text-center py-6">Chargement…</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400"><th className="pb-3">Nom</th><th className="pb-3">Email</th><th className="pb-3">Téléphone</th><th className="pb-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3.5 font-bold text-slate-800">{s.nom}</td>
                    <td className="py-3.5 text-slate-500">{s.email || "—"}</td>
                    <td className="py-3.5 text-slate-500">{s.telephone || "—"}</td>
                    <td className="py-3.5 text-right"><button onClick={() => setSelected(s)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white font-semibold"><Eye className="w-3.5 h-3.5" />Fiche</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Aucun fournisseur.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function CreateSupplierModal({ entrepriseId, onClose, onCreated, triggerToast }: any) {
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
      await api.fournisseurs.create(entrepriseId, { nom, email, telephone: countryCode + cleanPhone(phone) });
      triggerToast("Fournisseur ajouté !"); onCreated();
    } catch (err: any) { triggerToast(err.message); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
        <div className="flex justify-between p-5 border-b"><h3 className="text-base font-bold">Nouveau fournisseur</h3><button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
        <div className="p-5 space-y-3">
          <div><label className="text-xs font-bold block mb-1">Nom *</label><input required value={nom} onChange={(e) => setNom(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${errors.nom ? "border-rose-400" : ""}`} />{errors.nom && <p className="text-[11px] text-rose-600 mt-1 flex gap-1"><AlertCircle className="w-3 h-3" />{errors.nom}</p>}</div>
          <div><label className="text-xs font-bold block mb-1">Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${errors.email ? "border-rose-400" : ""}`} />{errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}</div>
          <div>
            <label className="text-xs font-bold block mb-1">Téléphone</label>
            <div className="flex gap-2">
              <input type="text" list="cc2" value={countryCode} onChange={(e) => { const v = e.target.value; setCountryCode(v.startsWith("+") ? v : `+${v.replace(/[^\d]/g, "")}`); }} maxLength={4} className={`w-20 px-2 py-2 rounded-xl border text-xs font-semibold text-center ${errors.phone ? "border-rose-400" : ""}`} />
              <datalist id="cc2">{COUNTRY_CODE_HINTS.map((c) => <option key={c.code} value={c.code}>{c.country}</option>)}</datalist>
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