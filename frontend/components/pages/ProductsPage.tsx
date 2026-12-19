"use client";
import React, { useState, useEffect, useMemo } from "react";
import { Plus, X, Search, Edit3, Trash2, Eye } from "lucide-react";
import { api } from "@/lib/api";
import type { Produit } from "@/lib/api";
import { Pagination } from "@/components/shared/Pagination";

interface ProductsPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

export function ProductsPage({ entrepriseId, triggerToast }: ProductsPageProps) {
  const [products, setProducts] = useState<Produit[]>([]);
  const [loading, setLoading] = useState(true);
  const [productSearch, setProductSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Produit | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Produit | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const reload = () => {
    setLoading(true);
    api.produits.list(entrepriseId)
      .then(setProducts)
      .catch((err) => triggerToast(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [entrepriseId]);

  const filtered = useMemo(() => {
    const q = productSearch.toLowerCase().trim();
    return products.filter((p) => !q || p.nom.toLowerCase().includes(q) || p.reference.toLowerCase().includes(q));
  }, [products, productSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);
  useEffect(() => { setPage(1); }, [productSearch, pageSize]);

  const handleDelete = async (p: Produit) => {
    if (!confirm(`Supprimer "${p.nom}" ?`)) return;
    try {
      await api.produits.delete(entrepriseId, p.id);
      triggerToast("Produit supprimé.");
      reload();
    } catch (err: any) { triggerToast(err.message); }
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {modalOpen && (
        <ProductModal
          entrepriseId={entrepriseId}
          product={editingProduct}
          onClose={() => { setModalOpen(false); setEditingProduct(null); }}
          onSaved={() => { setModalOpen(false); setEditingProduct(null); reload(); }}
          triggerToast={triggerToast}
        />
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex justify-between pb-3 border-b"><h3 className="text-lg font-bold">{selectedProduct.nom}</h3><button onClick={() => setSelectedProduct(null)} className="p-1.5 text-slate-400"><X className="w-5 h-5" /></button></div>
            <div className="py-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Référence</span><span className="font-mono font-bold">{selectedProduct.reference}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Prix</span><span className="font-bold">{selectedProduct.prix_unitaire.toLocaleString("fr-FR")} DH</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Stock</span><span className="font-bold">{selectedProduct.quantite_stock} u.</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Seuil alerte</span><span className="font-bold">{selectedProduct.seuil_alerte} u.</span></div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Catalogue Produits</h2><p className="text-sm text-slate-500">Gérez vos produits, prix et stocks</p></div>
        <button onClick={() => { setEditingProduct(null); setModalOpen(true); }} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md"><Plus className="w-4 h-4" /> Nouveau produit</button>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Rechercher un produit..." className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-50 border text-sm" />
        </div>
        {loading ? <p className="text-sm text-slate-500 text-center py-8">Chargement…</p> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead><tr className="border-b text-[11px] font-bold uppercase text-slate-400"><th className="pb-3">Produit</th><th className="pb-3">Référence</th><th className="pb-3">Prix</th><th className="pb-3">Stock</th><th className="pb-3">Seuil</th><th className="pb-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 font-bold text-slate-800">{p.nom}</td>
                      <td className="py-3.5 font-mono text-slate-500">{p.reference}</td>
                      <td className="py-3.5 font-bold">{p.prix_unitaire.toLocaleString("fr-FR")} DH</td>
                      <td className="py-3.5">{p.quantite_stock} u.</td>
                      <td className="py-3.5">{p.seuil_alerte} u.</td>
                      <td className="py-3.5 text-right space-x-1">
                        <button onClick={() => setSelectedProduct(p)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white" title="Voir"><Eye className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { setEditingProduct(p); setModalOpen(true); }} className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white" title="Modifier"><Edit3 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white" title="Supprimer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {paginated.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Aucun produit.</p>}
            </div>
            <Pagination page={safePage} totalPages={totalPages} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </>
        )}
      </div>
    </div>
  );
}

function ProductModal({ entrepriseId, product, onClose, onSaved, triggerToast }: {
  entrepriseId: string; product: Produit | null; onClose: () => void; onSaved: () => void; triggerToast: (m: string) => void;
}) {
  const [nom, setNom] = useState(product?.nom || "");
  const [reference, setReference] = useState(product?.reference || "");
  const [prix, setPrix] = useState(product?.prix_unitaire || 0);
  const [stock, setStock] = useState(product?.quantite_stock || 0);
  const [seuil, setSeuil] = useState(product?.seuil_alerte || 0);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      const data = { nom, reference, prix_unitaire: prix, quantite_stock: stock, seuil_alerte: seuil };
      if (product) {
        await api.produits.update(entrepriseId, product.id, data);
        triggerToast("Produit modifié !");
      } else {
        await api.produits.create(entrepriseId, data);
        triggerToast("Produit créé !");
      }
      onSaved();
    } catch (err: any) { triggerToast(err.message); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
        <div className="flex justify-between p-5 border-b"><h3 className="text-base font-bold">{product ? "Modifier" : "Nouveau"} produit</h3><button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
        <div className="p-5 space-y-3">
          <div><label className="text-xs font-bold block mb-1">Nom *</label><input required value={nom} onChange={(e) => setNom(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm" /></div>
          <div><label className="text-xs font-bold block mb-1">Référence</label><input value={reference} onChange={(e) => setReference(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm" /></div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="text-xs font-bold block mb-1">Prix</label><input type="number" min={0} value={prix} onChange={(e) => setPrix(Number(e.target.value))} className="w-full px-2 py-2 rounded-xl border text-sm" /></div>
            <div><label className="text-xs font-bold block mb-1">Stock</label><input type="number" min={0} value={stock} onChange={(e) => setStock(Number(e.target.value))} className="w-full px-2 py-2 rounded-xl border text-sm" /></div>
            <div><label className="text-xs font-bold block mb-1">Seuil</label><input type="number" min={0} value={seuil} onChange={(e) => setSeuil(Number(e.target.value))} className="w-full px-2 py-2 rounded-xl border text-sm" /></div>
          </div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t"><button type="button" onClick={onClose} className="px-4 py-2 text-xs text-slate-600">Annuler</button><button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">{loading ? "…" : "Enregistrer"}</button></div>
      </form>
    </div>
  );
}