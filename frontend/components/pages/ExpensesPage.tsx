"use client";
import React, { useState, useEffect } from "react";
import { api } from "@/lib/api";

interface ExpensesPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

interface Depense {
  id: string;
  libelle?: string;
  label?: string;
  montant?: number;
  amount?: number;
  date?: string;
  categorie?: string;
}

export function ExpensesPage({ entrepriseId, triggerToast }: ExpensesPageProps) {
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const list = await api.depenses.list(entrepriseId);
        setDepenses(list);
      } catch (err) {
        triggerToast(err instanceof Error ? err.message : "Erreur");
      } finally {
        setLoading(false);
      }
    })();
  }, [entrepriseId]);

  if (loading) return <div className="p-8 text-slate-500">Chargement des dépenses…</div>;

  const total = depenses.reduce((s, d) => s + (d.montant || d.amount || 0), 0);

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Dépenses</h2>
        <p className="text-sm text-slate-500">{depenses.length} dépense(s) — Total : {total.toLocaleString("fr-FR")} MAD</p>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400"><th className="pb-3">Libellé</th><th className="pb-3">Catégorie</th><th className="pb-3">Date</th><th className="pb-3">Montant</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {depenses.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="py-3.5 font-bold text-slate-800">{d.libelle || d.label || "—"}</td>
                  <td className="py-3.5 text-slate-500">{d.categorie || "—"}</td>
                  <td className="py-3.5 text-slate-500">{d.date || "—"}</td>
                  <td className="py-3.5 font-bold">{(d.montant || d.amount || 0).toLocaleString("fr-FR")} MAD</td>
                </tr>
              ))}
            </tbody>
          </table>
          {depenses.length === 0 && <p className="text-slate-500 text-sm mt-3">Aucune dépense pour cette entreprise.</p>}
        </div>
      </div>
    </div>
  );
}