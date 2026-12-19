"use client";

import React, { useMemo, useRef, useState } from "react";
import { CheckCircle2, ClipboardList, Download, FileSpreadsheet, Plus, Trash2, Upload, X, Eye } from "lucide-react";
import { dh, formatFrDate } from "@/lib/dates";
import { exportExcel, exportPdf, pick, readSpreadsheet, toNumber } from "@/lib/exports";

interface StockItem { id: string; sku: string; name: string; category: string; current: number; min: number; unitCost: number; reorderQty: number }
interface StockMovement { id: string; date: string; product: string; type: "Entrée" | "Sortie" | "Ajustement"; qty: number; reason: string }
interface ProductLike { id: string; sku: string; stock: number }

export interface InventoryLine { stockId: string; sku: string; name: string; category: string; theoretical: number; counted: number | null; unitCost: number }
export interface InventoryRecord { id: string; reference: string; date: string; label: string; status: "En cours" | "Validé"; lines: InventoryLine[]; gapValue: number; notes: string; validatedBy: string }

interface Props<P extends ProductLike> {
  stockList: StockItem[];
  setStockList: (v: StockItem[]) => void;
  stockMovements: StockMovement[];
  setStockMovements: (v: StockMovement[]) => void;
  productsList: P[];
  setProductsList: (v: P[]) => void;
  inventories: InventoryRecord[];
  setInventories: (v: InventoryRecord[]) => void;
  toast: (m: string) => void;
  userLabel: string;
  companyName: string;
}

const gap = (l: InventoryLine) => (l.counted === null ? 0 : l.counted - l.theoretical);

export default function InventoryPage<P extends ProductLike>(props: Props<P>) {
  const { stockList, setStockList, stockMovements, setStockMovements, productsList, setProductsList, inventories, setInventories, toast, userLabel, companyName } = props;
  const [openId, setOpenId] = useState<string | null>(inventories.find((i) => i.status === "En cours")?.id ?? null);
  const [filter, setFilter] = useState<"Tous" | "Écarts" | "Non comptés">("Tous");
  const fileRef = useRef<HTMLInputElement>(null);
  const current = inventories.find((i) => i.id === openId) ?? null;

  const stats = useMemo(() => {
    const valeurStock = stockList.reduce((s, x) => s + x.current * x.unitCost, 0);
    const valides = inventories.filter((i) => i.status === "Validé");
    return {
      valeurStock,
      articles: stockList.length,
      enCours: inventories.filter((i) => i.status === "En cours").length,
      dernier: valides[0]?.date ?? "—",
      ecartsCumul: valides.reduce((s, i) => s + i.gapValue, 0),
    };
  }, [stockList, inventories]);

  const save = (inv: InventoryRecord) => setInventories(inventories.map((i) => (i.id === inv.id ? inv : i)));

  const create = () => {
    if (inventories.some((i) => i.status === "En cours")) {
      toast("Terminez d'abord l'inventaire en cours.");
      return;
    }
    const year = new Date().getFullYear();
    const n = inventories.filter((i) => i.reference.startsWith(`INV-${year}`)).length + 1;
    const inv: InventoryRecord = {
      id: `inv-${Date.now()}`,
      reference: `INV-${year}-${String(n).padStart(3, "0")}`,
      date: formatFrDate(new Date()),
      label: `Inventaire physique du ${formatFrDate(new Date())}`,
      status: "En cours",
      lines: stockList.map((s) => ({ stockId: s.id, sku: s.sku, name: s.name, category: s.category, theoretical: s.current, counted: null, unitCost: s.unitCost })),
      gapValue: 0,
      notes: "",
      validatedBy: "",
    };
    setInventories([inv, ...inventories]);
    setOpenId(inv.id);
    toast(`${inv.reference} ouvert : saisissez les quantités comptées.`);
  };

  const setCount = (stockId: string, value: string) => {
    if (!current) return;
    save({ ...current, lines: current.lines.map((l) => (l.stockId === stockId ? { ...l, counted: value === "" ? null : Math.max(0, Number(value)) } : l)) });
  };

  const validate = () => {
    if (!current) return;
    const missing = current.lines.filter((l) => l.counted === null).length;
    if (missing && !window.confirm(`${missing} article(s) non compté(s) : ils garderont leur stock actuel. Valider quand même ?`)) return;
    const changed = current.lines.filter((l) => l.counted !== null && gap(l) !== 0);
    const gapValue = current.lines.reduce((s, l) => s + gap(l) * l.unitCost, 0);
    const today = formatFrDate(new Date());

    setStockList(stockList.map((s) => {
      const l = changed.find((x) => x.stockId === s.id);
      return l ? { ...s, current: l.counted as number } : s;
    }));
    setProductsList(productsList.map((p) => {
      const l = changed.find((x) => x.sku && x.sku === p.sku);
      return l ? { ...p, stock: l.counted as number } : p;
    }));
    setStockMovements([
      ...changed.map((l, i) => ({
        id: `mv-${Date.now()}-${i}`,
        date: today,
        product: l.name,
        type: "Ajustement" as const,
        qty: gap(l),
        reason: `Inventaire ${current.reference}`,
      })),
      ...stockMovements,
    ]);
    save({ ...current, status: "Validé", gapValue: Math.round(gapValue * 100) / 100, validatedBy: userLabel, date: today });
    toast(`${current.reference} validé : ${changed.length} ajustement(s) de stock.`);
  };

  const importCounts = async (file: File) => {
    if (!current) return;
    try {
      const rows = await readSpreadsheet(file);
      let n = 0;
      const lines = current.lines.map((l) => {
        const row = rows.find((r) => String(pick(r, "SKU", "Référence", "Ref", "Code") ?? "").trim() === l.sku);
        if (!row) return l;
        const v = pick(row, "Quantité comptée", "Qté comptée", "Comptée", "Quantite", "Qte", "Stock réel");
        if (v === undefined || v === "") return l;
        n++;
        return { ...l, counted: Math.max(0, toNumber(v)) };
      });
      save({ ...current, lines });
      toast(`${n} quantité(s) importée(s) depuis ${file.name}.`);
    } catch (e) {
      toast("Import impossible : " + (e as Error).message);
    }
  };

  const sheetRows = (inv: InventoryRecord) =>
    inv.lines.map((l) => [l.sku, l.name, l.category, l.theoretical, l.counted ?? "", l.counted === null ? "" : gap(l), dh(l.unitCost), l.counted === null ? "" : dh(gap(l) * l.unitCost)]);
  const head = ["SKU", "Article", "Catégorie", "Stock théorique", "Quantité comptée", "Écart", "Coût unitaire", "Valeur écart (DH)"];
  const toPdf = (inv: InventoryRecord) =>
    exportPdf({
      title: `Inventaire ${inv.reference}`,
      subtitle: `${inv.label} · Statut : ${inv.status}${inv.validatedBy ? " · Validé par " + inv.validatedBy : ""}`,
      company: companyName,
      landscape: true,
      sections: [{ head, body: sheetRows(inv), numeric: [3, 4, 5, 6, 7], foot: [["", "", "", "", "", "", "Écart total", dh(inv.lines.reduce((s, l) => s + gap(l) * l.unitCost, 0))]] }],
    }, `${inv.reference}.pdf`);
  const toExcel = (inv: InventoryRecord) => exportExcel(`${inv.reference}.xlsx`, [{ name: inv.reference, rows: [head, ...sheetRows(inv)] }]);

  const visibleLines = (current?.lines ?? []).filter((l) => filter === "Tous" || (filter === "Écarts" ? l.counted !== null && gap(l) !== 0 : l.counted === null));
  const counted = current ? current.lines.filter((l) => l.counted !== null).length : 0;

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Inventaire physique</h2>
          <p className="text-sm text-slate-500">Comptez vos articles, comparez au stock théorique et ajustez automatiquement les écarts</p>
        </div>
        <button onClick={create} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20">
          <Plus className="w-4 h-4" /> Nouvel inventaire
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Valeur du stock", val: `${dh(stats.valeurStock, 0)} DH`, sub: `${stats.articles} articles suivis` },
          { label: "Inventaires en cours", val: String(stats.enCours), sub: "à terminer" },
          { label: "Dernier inventaire validé", val: stats.dernier, sub: "date de clôture" },
          { label: "Écarts cumulés", val: `${dh(stats.ecartsCumul, 0)} DH`, sub: "inventaires validés", color: stats.ecartsCumul < 0 ? "text-rose-600" : "text-emerald-600" },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
            <p className="text-xs font-semibold text-slate-500">{k.label}</p>
            <p className={`text-xl font-extrabold mt-1 ${k.color ?? "text-slate-900"}`}>{k.val}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {current && (
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">{current.reference}</h3>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${current.status === "Validé" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{current.status}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{current.label} · {counted}/{current.lines.length} articles comptés</p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {current.status === "En cours" && (
                <>
                  <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importCounts(f); e.target.value = ""; }} />
                  <button onClick={() => fileRef.current?.click()} className="px-3 py-2 rounded-lg bg-slate-100 font-semibold flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" />Importer les comptages</button>
                </>
              )}
              <button onClick={() => toExcel(current)} className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1.5"><FileSpreadsheet className="w-3.5 h-3.5" />Excel</button>
              <button onClick={() => toPdf(current)} className="px-3 py-2 rounded-lg bg-[#07193d] text-white font-semibold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />PDF</button>
              {current.status === "En cours" && (
                <button onClick={validate} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" />Valider et ajuster le stock</button>
              )}
              <button onClick={() => setOpenId(null)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="flex gap-2 text-xs">
            {(["Tous", "Écarts", "Non comptés"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-lg font-semibold ${filter === f ? "bg-[#07193d] text-white" : "bg-slate-100 text-slate-600"}`}>{f}</button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500">
                <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleLines.map((l) => {
                  const g = gap(l);
                  return (
                    <tr key={l.stockId}>
                      <td className="px-3 py-2 font-mono text-slate-500">{l.sku}</td>
                      <td className="px-3 py-2 font-semibold text-slate-800">{l.name}</td>
                      <td className="px-3 py-2 text-slate-500">{l.category}</td>
                      <td className="px-3 py-2 text-right">{l.theoretical}</td>
                      <td className="px-3 py-2 text-right">
                        {current.status === "En cours" ? (
                          <input type="number" min={0} value={l.counted ?? ""} onChange={(e) => setCount(l.stockId, e.target.value)} placeholder="—" className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-right" />
                        ) : (l.counted ?? "—")}
                      </td>
                      <td className={`px-3 py-2 text-right font-bold ${l.counted === null ? "text-slate-300" : g < 0 ? "text-rose-600" : g > 0 ? "text-emerald-600" : "text-slate-500"}`}>{l.counted === null ? "—" : g > 0 ? `+${g}` : g}</td>
                      <td className="px-3 py-2 text-right">{dh(l.unitCost)}</td>
                      <td className={`px-3 py-2 text-right font-semibold ${g < 0 ? "text-rose-600" : "text-slate-700"}`}>{l.counted === null ? "—" : dh(g * l.unitCost)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-bold">
                  <td colSpan={7} className="px-3 py-2 text-right">Valeur totale des écarts</td>
                  <td className="px-3 py-2 text-right">{dh(current.lines.reduce((s, l) => s + gap(l) * l.unitCost, 0))} DH</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {current.status === "En cours" && (
            <p className="text-[11px] text-slate-400">Import Excel/CSV : une colonne « SKU » et une colonne « Quantité comptée ». Exportez la fiche en Excel pour obtenir le modèle.</p>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <h3 className="text-base font-bold text-slate-900 mb-4">Historique des inventaires</h3>
        {inventories.length === 0 ? (
          <p className="text-xs text-slate-400">Aucun inventaire pour le moment. Cliquez sur « Nouvel inventaire » pour commencer.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 bg-slate-50">
              <tr><th className="px-3 py-2">Référence</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Statut</th><th className="px-3 py-2 text-right">Articles</th><th className="px-3 py-2 text-right">Écart (DH)</th><th className="px-3 py-2">Validé par</th><th className="px-3 py-2 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventories.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-3 py-2 font-bold text-slate-800">{inv.reference}</td>
                  <td className="px-3 py-2">{inv.date}</td>
                  <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full font-semibold ${inv.status === "Validé" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{inv.status}</span></td>
                  <td className="px-3 py-2 text-right">{inv.lines.length}</td>
                  <td className={`px-3 py-2 text-right font-semibold ${inv.gapValue < 0 ? "text-rose-600" : "text-slate-700"}`}>{inv.status === "Validé" ? dh(inv.gapValue) : "—"}</td>
                  <td className="px-3 py-2 text-slate-500">{inv.validatedBy || "—"}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1.5">
                      <button onClick={() => setOpenId(inv.id)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200" title="Ouvrir"><Eye className="w-3.5 h-3.5" /></button>
                      <button onClick={() => toPdf(inv)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200" title="PDF"><Download className="w-3.5 h-3.5" /></button>
                      <button onClick={() => toExcel(inv)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200" title="Excel"><FileSpreadsheet className="w-3.5 h-3.5" /></button>
                      {inv.status === "En cours" && (
                        <button onClick={() => { if (window.confirm(`Supprimer ${inv.reference} ?`)) { setInventories(inventories.filter((i) => i.id !== inv.id)); if (openId === inv.id) setOpenId(null); } }} className="p-1.5 rounded-lg bg-rose-50 text-rose-600" title="Supprimer"><Trash2 className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
