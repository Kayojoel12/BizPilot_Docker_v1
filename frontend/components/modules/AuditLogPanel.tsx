"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { exportExcel, exportPdf } from "@/lib/exports";

interface AuditRow {
  id: number;
  entreprise_id: string | null;
  email: string | null;
  action: "INSERT" | "UPDATE" | "DELETE";
  table_nom: string;
  entite_id: string | null;
  libelle: string | null;
  details: Record<string, unknown> | null;
  cree_le: string;
}

const RUBRIQUES: Record<string, string> = {
  ventes: "Ventes", factures: "Factures", achats: "Achats", stocks: "Stock", mouvements_stock: "Mouvements de stock",
  produits: "Produits", clients: "Clients", fournisseurs: "Fournisseurs", depenses: "Dépenses", employes: "Équipe",
  entreprises: "Entreprise", inventaires: "Inventaire", ecritures_comptables: "Comptabilité",
};
const ACTIONS = { INSERT: ["Création", "bg-emerald-50 text-emerald-700"], UPDATE: ["Modification", "bg-blue-50 text-blue-700"], DELETE: ["Suppression", "bg-rose-50 text-rose-700"] } as const;

function resume(r: AuditRow): string {
  if (!r.details) return "";
  if (r.action === "UPDATE") {
    return Object.entries(r.details)
      .slice(0, 4)
      .map(([k, v]) => {
        const c = v as { avant: unknown; apres: unknown };
        const f = (x: unknown) => (typeof x === "object" ? JSON.stringify(x).slice(0, 30) : String(x ?? "—").slice(0, 30));
        return `${k} : ${f(c?.avant)} → ${f(c?.apres)}`;
      })
      .join(" · ");
  }
  const d = r.details as Record<string, unknown>;
  return ["amount", "total", "montant", "amount_ttc", "debit", "credit", "role", "status"]
    .filter((k) => d[k] !== undefined && d[k] !== "" && d[k] !== 0)
    .map((k) => `${k} : ${d[k]}`)
    .join(" · ");
}

interface Props {
  /** null : toutes les entreprises (admin plateforme) */
  entrepriseId: string | null;
  entreprises?: { id: string; nom: string }[];
  toast: (m: string) => void;
}

export default function AuditLogPanel({ entrepriseId, entreprises = [], toast }: Props) {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [table, setTable] = useState("Toutes");
  const [action, setAction] = useState("Toutes");
  const [ent, setEnt] = useState("Toutes");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("journal_audit").select("*").order("cree_le", { ascending: false }).limit(500);
    if (entrepriseId) q = q.eq("entreprise_id", entrepriseId);
    else if (ent !== "Toutes") q = q.eq("entreprise_id", ent);
    if (table !== "Toutes") q = q.eq("table_nom", table);
    if (action !== "Toutes") q = q.eq("action", action);
    const { data, error } = await q;
    setLoading(false);
    if (error) return toast("Journal d'audit indisponible : " + error.message);
    setRows((data ?? []) as AuditRow[]);
  }, [entrepriseId, ent, table, action, toast]);

  useEffect(() => { void load(); }, [load]);

  const nomEnt = useMemo(() => new Map(entreprises.map((e) => [e.id, e.nom])), [entreprises]);
  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    return !q || [r.email, r.libelle, r.table_nom, resume(r)].some((x) => String(x ?? "").toLowerCase().includes(q));
  });

  const asRows = () =>
    filtered.map((r) => [
      new Date(r.cree_le).toLocaleString("fr-FR"),
      ...(entrepriseId ? [] : [nomEnt.get(r.entreprise_id ?? "") ?? "—"]),
      r.email ?? "Système",
      ACTIONS[r.action]?.[0] ?? r.action,
      RUBRIQUES[r.table_nom] ?? r.table_nom,
      r.libelle ?? r.entite_id ?? "",
      resume(r),
    ]);
  const head = ["Date", ...(entrepriseId ? [] : ["Entreprise"]), "Utilisateur", "Action", "Rubrique", "Élément", "Détails"];

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-blue-600" />Journal d&apos;audit</h3>
          <p className="text-slate-500 mt-0.5">Chaque création, modification et suppression est enregistrée automatiquement par la base. Personne ne peut modifier ce journal.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="px-3 py-2 rounded-lg bg-slate-100 font-semibold flex items-center gap-1.5"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />Actualiser</button>
          <button onClick={() => exportExcel("journal_audit.xlsx", [{ name: "Journal d'audit", rows: [head, ...asRows()] }])} className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1.5"><FileSpreadsheet className="w-3.5 h-3.5" />Excel</button>
          <button onClick={() => exportPdf({ title: "Journal d'audit", subtitle: `${filtered.length} opérations`, sections: [{ head, body: asRows() }], landscape: true }, "journal_audit.pdf")} className="px-3 py-2 rounded-lg bg-[#07193d] text-white font-semibold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />PDF</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {!entrepriseId && (
          <select value={ent} onChange={(e) => setEnt(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
            <option value="Toutes">Toutes les entreprises</option>
            {entreprises.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
          </select>
        )}
        <select value={table} onChange={(e) => setTable(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="Toutes">Toutes les rubriques</option>
          {Object.entries(RUBRIQUES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={action} onChange={(e) => setAction(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="Toutes">Toutes les actions</option>
          <option value="INSERT">Créations</option>
          <option value="UPDATE">Modifications</option>
          <option value="DELETE">Suppressions</option>
        </select>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher (utilisateur, élément…)" className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-200" />
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-500">
            <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr><td colSpan={head.length} className="px-3 py-6 text-center text-slate-400">{loading ? "Chargement…" : "Aucune opération enregistrée."}</td></tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60 align-top">
                  <td className="px-3 py-2 whitespace-nowrap text-slate-500">{new Date(r.cree_le).toLocaleString("fr-FR")}</td>
                  {!entrepriseId && <td className="px-3 py-2 font-semibold">{nomEnt.get(r.entreprise_id ?? "") ?? "—"}</td>}
                  <td className="px-3 py-2">{r.email ?? <span className="text-slate-400">Système</span>}</td>
                  <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full font-semibold ${ACTIONS[r.action]?.[1] ?? ""}`}>{ACTIONS[r.action]?.[0] ?? r.action}</span></td>
                  <td className="px-3 py-2">{RUBRIQUES[r.table_nom] ?? r.table_nom}</td>
                  <td className="px-3 py-2 font-semibold text-slate-800">{r.libelle ?? r.entite_id}</td>
                  <td className="px-3 py-2 text-slate-500 max-w-[360px] break-words">{resume(r)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
