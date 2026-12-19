"use client";
import React, { useState } from "react";
import { FileBarChart, TrendingUp, Coins, Wallet } from "lucide-react";

export function ReportsPage() {
  const [reportPeriod, setReportPeriod] = useState<"Ce mois" | "Trimestre" | "Année 2026">("Ce mois");

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Rapports & Analyses</h2><p className="text-sm text-slate-500">Synthèse financière de votre activité</p></div>
        <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 self-start">
          {(["Ce mois", "Trimestre", "Année 2026"] as const).map((p) => (
            <button key={p} onClick={() => setReportPeriod(p)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${reportPeriod === p ? "bg-blue-600 text-white" : "text-slate-600"}`}>{p}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-md"><div className="flex items-center gap-2 mb-2"><TrendingUp className="w-5 h-5" /><p className="text-xs">Chiffre d&apos;affaires</p></div><p className="text-2xl font-extrabold">128 450 DH</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800"><div className="flex items-center gap-2 mb-2"><Coins className="w-5 h-5 text-emerald-700" /><p className="text-xs text-slate-600">Bénéfice net</p></div><p className="text-2xl font-extrabold">32 800 DH</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#d9e0ff] to-[#c8d3fe] p-5 text-slate-800"><div className="flex items-center gap-2 mb-2"><Wallet className="w-5 h-5 text-indigo-700" /><p className="text-xs text-slate-600">Dépenses</p></div><p className="text-2xl font-extrabold">40 290 DH</p></div>
        <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800"><div className="flex items-center gap-2 mb-2"><FileBarChart className="w-5 h-5 text-orange-700" /><p className="text-xs text-slate-600">Marge</p></div><p className="text-2xl font-extrabold">25,5%</p></div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <h3 className="text-base font-bold text-slate-800 mb-4">Répartition par catégorie</h3>
        <div className="space-y-3">
          {[
            { label: "Ordinateurs", value: 58400, color: "#1d63ed" },
            { label: "Smartphones", value: 39200, color: "#3b82f6" },
            { label: "Accessoires", value: 16850, color: "#6366f1" },
            { label: "Services IT", value: 9200, color: "#10b981" },
            { label: "Réseaux", value: 4800, color: "#8b5cf6" },
          ].map((c) => (
            <div key={c.label}>
              <div className="flex justify-between text-xs mb-1"><span className="font-semibold text-slate-700">{c.label}</span><span className="font-bold">{c.value.toLocaleString("fr-FR")} DH</span></div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(c.value / 65000) * 100}%`, backgroundColor: c.color }} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}