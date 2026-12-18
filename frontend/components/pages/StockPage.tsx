"use client";
import React, { useState } from "react";
import { X, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { ProductThumbnail } from "@/components/shared/ProductThumbnail";
import type { StockItem, StockMovement, ProductVisualType } from "@/types";

interface StockPageProps {
  stockList: StockItem[];
  setStockList: (v: StockItem[]) => void;
  stockMovements: StockMovement[];
  setStockMovements: (v: StockMovement[]) => void;
  triggerToast: (msg: string) => void;
}

export function StockPage({ stockList, setStockList, stockMovements, setStockMovements, triggerToast }: StockPageProps) {
  const [stockFilter, setStockFilter] = useState<"Tous" | "Disponibles" | "Stock faible" | "Rupture">("Tous");
  const [adjustModalItem, setAdjustModalItem] = useState<StockItem | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(5);
  const [adjustReason, setAdjustReason] = useState("Réapprovisionnement fournisseur");

  const getType = (sku: string): ProductVisualType => {
    if (sku === "PRD-001") return "laptop";
    if (sku === "PRD-002") return "phone";
    if (sku === "PRD-003") return "mouse";
    if (sku === "PRD-004") return "monitor";
    return "router";
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {adjustModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between mb-4"><h4 className="text-base font-bold text-slate-900">Ajustement de stock : {adjustModalItem.name}</h4><button onClick={() => setAdjustModalItem(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button></div>
            <div className="space-y-4 text-xs">
              <p className="text-slate-500">Quantité actuelle : <strong className="text-slate-900">{adjustModalItem.current} unités</strong></p>
              <div><label className="block font-bold text-slate-700 mb-1">Variation (+ entrée / - sortie)</label><input type="number" value={adjustDelta} onChange={(e) => setAdjustDelta(Number(e.target.value))} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <div><label className="block font-bold text-slate-700 mb-1">Motif du mouvement</label><input type="text" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setAdjustModalItem(null)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold">Annuler</button>
                <button onClick={() => {
                  const newQty = Math.max(0, adjustModalItem.current + adjustDelta);
                  setStockList(stockList.map((s) => s.id === adjustModalItem.id ? { ...s, current: newQty } : s));
                  setStockMovements([{ id: String(Date.now()), date: "Aujourd'hui, maintenant", product: adjustModalItem.name, type: adjustDelta >= 0 ? "Entrée" : "Ajustement", qty: adjustDelta, reason: adjustReason }, ...stockMovements]);
                  setAdjustModalItem(null); triggerToast(`Stock mis à jour (${newQty} unités)`);
                }} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">Appliquer l&apos;ajustement</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Surveillance & Gestion des Stocks</h2><p className="text-sm text-slate-500">Valeur totale du stock, niveaux disponibles, alertes et mouvements d&apos;entrée/sortie</p></div>
        <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 self-start">
          {(["Tous", "Disponibles", "Stock faible", "Rupture"] as const).map((tab) => (
            <button key={tab} onClick={() => setStockFilter(tab)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${stockFilter === tab ? "bg-blue-600 text-white" : "text-slate-600"}`}>{tab}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-md"><p className="text-xs text-blue-100">Valeur totale du stock</p><p className="text-2xl font-extrabold mt-1">{stockList.reduce((sum, i) => sum + i.current * i.unitCost, 0).toLocaleString("fr-FR")} DH</p><p className="text-xs text-cyan-200 mt-2">Valorisation au coût d&apos;achat</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800"><p className="text-xs text-slate-600">Produits disponibles</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{stockList.filter((i) => i.current > i.min).length} références</p><p className="text-xs text-emerald-700 font-bold mt-2">Niveau optimal</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800"><p className="text-xs text-slate-600">Stocks faibles</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{stockList.filter((i) => i.current > 0 && i.current <= i.min).length} produits</p><p className="text-xs text-orange-700 font-bold mt-2">Réapprovisionnement conseillé</p></div>
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-slate-800"><p className="text-xs text-rose-600 font-semibold">Ruptures de stock</p><p className="text-2xl font-extrabold text-rose-700 mt-1">{stockList.filter((i) => i.current === 0).length} produit(s)</p><p className="text-xs text-rose-600 mt-2 font-medium">Intervention immédiate requise</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl p-6 shadow-xs border border-slate-100 overflow-x-auto">
          <h3 className="text-base font-bold text-slate-800 mb-4">Niveaux de stock par produit</h3>
          <table className="w-full text-left border-collapse text-xs">
            <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400"><th className="pb-3">SKU / Produit</th><th className="pb-3">Disponible</th><th className="pb-3">Seuil Min.</th><th className="pb-3">État</th><th className="pb-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {stockList.filter((item) => {
                if (stockFilter === "Disponibles") return item.current > item.min;
                if (stockFilter === "Stock faible") return item.current > 0 && item.current <= item.min;
                if (stockFilter === "Rupture") return item.current === 0;
                return true;
              }).map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0"><ProductThumbnail type={getType(item.sku)} size="sm" /></div>
                      <div><p className="font-bold text-slate-800">{item.name}</p><p className="text-[11px] text-slate-400 font-mono">{item.sku} • {item.category}</p></div>
                    </div>
                  </td>
                  <td className="py-3.5 font-extrabold text-slate-900">{item.current} u.</td>
                  <td className="py-3.5 text-slate-500">{item.min} u.</td>
                  <td className="py-3.5">
                    {item.current === 0 ? <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">Rupture</span>
                    : item.current <= item.min ? <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">Stock faible</span>
                    : <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">Disponible</span>}
                  </td>
                  <td className="py-3.5 text-right"><button onClick={() => { setAdjustModalItem(item); setAdjustDelta(item.reorderQty); setAdjustReason("Réapprovisionnement rapide"); }} className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-semibold transition">Ajuster</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="lg:col-span-4 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
          <h3 className="text-base font-bold text-slate-800 mb-4">Mouvements d&apos;entrée & sortie</h3>
          <div className="space-y-3.5">
            {stockMovements.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-start gap-2.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.qty > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>{m.qty > 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}</div>
                  <div><p className="text-xs font-bold text-slate-800">{m.product}</p><p className="text-[11px] text-slate-500">{m.reason}</p><p className="text-[10px] text-slate-400 mt-0.5">{m.date}</p></div>
                </div>
                <span className={`text-xs font-extrabold ${m.qty > 0 ? "text-emerald-600" : "text-rose-600"}`}>{m.qty > 0 ? `+${m.qty}` : m.qty}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}