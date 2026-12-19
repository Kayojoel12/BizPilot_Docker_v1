"use client";

import React, { useMemo, useRef, useState } from "react";
import { BookOpen, Download, FileSpreadsheet, Plus, Scale, Trash2, Upload, AlertTriangle, CheckCircle2, Landmark, Percent, FileText } from "lucide-react";
import { dh, inRange, parseFrDate, periodRange, PERIOD_LABELS, toIsoDate, type PeriodKey } from "@/lib/dates";
import { exportExcel, exportPdf, pick, readSpreadsheet, toNumber, type Cell } from "@/lib/exports";

// --- Plan comptable marocain (extrait utile à une PME commerciale) ---
export const PCM: Record<string, string> = {
  "1111": "Capital social",
  "1191": "Résultat net de l'exercice",
  "2355": "Matériel informatique",
  "3111": "Marchandises",
  "3421": "Clients",
  "34552": "État - TVA récupérable sur charges",
  "4411": "Fournisseurs",
  "4432": "Rémunérations dues au personnel",
  "4455": "État - TVA facturée",
  "4456": "État - TVA due",
  "5141": "Banques",
  "5161": "Caisse",
  "6111": "Achats de marchandises",
  "6114": "Variation de stocks de marchandises",
  "6122": "Achats de fournitures non stockables",
  "6125": "Achats non stockés (eau, électricité)",
  "6131": "Locations et charges locatives",
  "6133": "Entretien et réparations",
  "6142": "Transports",
  "6147": "Services bancaires",
  "6171": "Rémunérations du personnel",
  "6185": "Charges diverses d'exploitation",
  "6311": "Intérêts des emprunts",
  "7111": "Ventes de marchandises au Maroc",
  "7121": "Ventes de biens et services produits",
  "7381": "Intérêts et produits assimilés",
};

const GROUPES_CPC: Record<string, string> = {
  "711": "Ventes de marchandises",
  "712": "Ventes de biens et services produits",
  "718": "Autres produits d'exploitation",
  "738": "Produits financiers",
  "611": "Achats revendus de marchandises",
  "612": "Achats consommés de matières et fournitures",
  "613": "Autres charges externes",
  "614": "Autres charges externes",
  "616": "Impôts et taxes",
  "617": "Charges de personnel",
  "618": "Autres charges d'exploitation",
  "619": "Dotations d'exploitation",
  "631": "Charges financières",
};

const CHARGE_PAR_CATEGORIE: Record<string, string> = {
  "Loyer": "6131",
  "Salaires": "6171",
  "Transport": "6142",
  "Électricité": "6125",
  "Fournitures": "6122",
  "Maintenance": "6133",
  "Autres": "6185",
};

const JOURNAUX: Record<string, string> = { VT: "Ventes", AC: "Achats", BQ: "Banque", CA: "Caisse", OD: "Opérations diverses" };

interface SaleLike { id: string; reference: string; client: string; date: string; amount: number; paymentMethod: string; status: string }
interface PurchaseLike { id: string; ref: string; supplier: string; date: string; paymentStatus: string; total: number }
interface ExpenseLike { id: string; label: string; category: string; date: string; amount: number; method: string }

export interface LedgerEntry { id: string; date: string; journal: string; piece: string; compte: string; libelle: string; debit: number; credit: number; source: string }

interface Line extends LedgerEntry { d: Date; origine: string; manual: boolean }

interface Props {
  sales: SaleLike[];
  purchases: PurchaseLike[];
  expenses: ExpenseLike[];
  entries: LedgerEntry[];
  setEntries: (v: LedgerEntry[]) => void;
  tvaRate: string;
  companyName: string;
  companyIce: string;
  toast: (m: string) => void;
}

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const label = (c: string) => PCM[c] ?? PCM[c.slice(0, 4)] ?? `Compte ${c}`;

type Tab = "Synthèse" | "Journal" | "Grand livre" | "Balance" | "CPC" | "TVA" | "Saisie & import";

export default function AccountingPage(props: Props) {
  const { sales, purchases, expenses, entries, setEntries, tvaRate, companyName, companyIce, toast } = props;
  const rate = (parseFloat(String(tvaRate).replace(",", ".")) || 20) / 100;

  const years = useMemo(() => {
    const ys = new Set<number>([new Date().getFullYear()]);
    [...sales.map((s) => s.date), ...purchases.map((p) => p.date), ...expenses.map((e) => e.date), ...entries.map((e) => e.date)]
      .forEach((d) => { const x = parseFrDate(d); if (x) ys.add(x.getFullYear()); });
    return [...ys].sort((a, b) => b - a);
  }, [sales, purchases, expenses, entries]);

  const [year, setYear] = useState(years[0]);
  const [period, setPeriod] = useState<PeriodKey>(new Date().getMonth() < 6 ? "S1" : "S2");
  const [tab, setTab] = useState<Tab>("Synthèse");
  const [journalFilter, setJournalFilter] = useState("Tous");
  const [account, setAccount] = useState("Tous");
  const range = periodRange(year, period);
  const periodText = `${PERIOD_LABELS[period]} ${year}`;

  // --- Génération des écritures à partir des opérations ---
  const allLines: Line[] = useMemo(() => {
    const out: Line[] = [];
    const push = (d: Date, journal: string, piece: string, compte: string, libelle: string, debit: number, credit: number, origine: string, id: string, manual = false) =>
      out.push({ id, d, date: toIsoDate(d), journal, piece, compte, libelle, debit: r2(debit), credit: r2(credit), source: origine, origine, manual });

    sales.forEach((s) => {
      if (s.status === "Annulée") return;
      const d = parseFrDate(s.date) ?? new Date();
      const ttc = r2(s.amount), ht = r2(ttc / (1 + rate)), tva = r2(ttc - ht);
      push(d, "VT", s.reference, "3421", `Facture ${s.client}`, ttc, 0, "Ventes", `vt-${s.id}-1`);
      push(d, "VT", s.reference, "7111", `Vente ${s.client}`, 0, ht, "Ventes", `vt-${s.id}-2`);
      if (tva) push(d, "VT", s.reference, "4455", `TVA facturée ${s.reference}`, 0, tva, "Ventes", `vt-${s.id}-3`);
      if (s.status === "Payée") {
        const cash = s.paymentMethod === "Espèces";
        push(d, cash ? "CA" : "BQ", s.reference, cash ? "5161" : "5141", `Encaissement ${s.client}`, ttc, 0, "Ventes", `vt-${s.id}-4`);
        push(d, cash ? "CA" : "BQ", s.reference, "3421", `Règlement ${s.client}`, 0, ttc, "Ventes", `vt-${s.id}-5`);
      }
    });

    purchases.forEach((p) => {
      const d = parseFrDate(p.date) ?? new Date();
      const ttc = r2(p.total), ht = r2(ttc / (1 + rate)), tva = r2(ttc - ht);
      push(d, "AC", p.ref, "6111", `Achat ${p.supplier}`, ht, 0, "Achats", `ac-${p.id}-1`);
      if (tva) push(d, "AC", p.ref, "34552", `TVA récupérable ${p.ref}`, tva, 0, "Achats", `ac-${p.id}-2`);
      push(d, "AC", p.ref, "4411", `Facture ${p.supplier}`, 0, ttc, "Achats", `ac-${p.id}-3`);
      if (p.paymentStatus === "Payé") {
        push(d, "BQ", p.ref, "4411", `Règlement ${p.supplier}`, ttc, 0, "Achats", `ac-${p.id}-4`);
        push(d, "BQ", p.ref, "5141", `Paiement ${p.supplier}`, 0, ttc, "Achats", `ac-${p.id}-5`);
      }
    });

    expenses.forEach((e) => {
      const d = parseFrDate(e.date) ?? new Date();
      const compte = CHARGE_PAR_CATEGORIE[e.category] ?? "6185";
      const ttc = r2(e.amount);
      const sansTva = e.category === "Salaires";
      const ht = sansTva ? ttc : r2(ttc / (1 + rate)), tva = r2(ttc - ht);
      const cash = e.method === "Espèces";
      const j = cash ? "CA" : "BQ";
      const piece = `DEP-${e.id.slice(-6)}`;
      push(d, j, piece, compte, e.label, ht, 0, "Dépenses", `dp-${e.id}-1`);
      if (tva) push(d, j, piece, "34552", `TVA récupérable ${e.label}`, tva, 0, "Dépenses", `dp-${e.id}-2`);
      push(d, j, piece, cash ? "5161" : "5141", e.label, 0, ttc, "Dépenses", `dp-${e.id}-3`);
    });

    entries.forEach((e) => {
      const d = parseFrDate(e.date) ?? new Date();
      out.push({ ...e, d, date: toIsoDate(d), debit: r2(e.debit), credit: r2(e.credit), origine: e.source || "Manuelle", manual: true });
    });

    return out.sort((a, b) => a.d.getTime() - b.d.getTime() || a.piece.localeCompare(b.piece));
  }, [sales, purchases, expenses, entries, rate]);

  const lines = useMemo(() => allLines.filter((l) => inRange(l.d, range)), [allLines, range]);

  const balance = useMemo(() => {
    const m = new Map<string, { debit: number; credit: number }>();
    lines.forEach((l) => {
      const x = m.get(l.compte) ?? { debit: 0, credit: 0 };
      x.debit += l.debit; x.credit += l.credit;
      m.set(l.compte, x);
    });
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([compte, v]) => ({
      compte, intitule: label(compte), debit: r2(v.debit), credit: r2(v.credit),
      soldeD: r2(Math.max(0, v.debit - v.credit)), soldeC: r2(Math.max(0, v.credit - v.debit)),
    }));
  }, [lines]);

  const totalD = r2(lines.reduce((s, l) => s + l.debit, 0));
  const totalC = r2(lines.reduce((s, l) => s + l.credit, 0));
  const equilibre = Math.abs(totalD - totalC) < 0.01;

  const cpc = useMemo(() => {
    const groups = new Map<string, number>();
    balance.forEach((b) => {
      if (!/^[67]/.test(b.compte)) return;
      const g = b.compte.slice(0, 3);
      const v = b.compte.startsWith("7") ? b.credit - b.debit : b.debit - b.credit;
      groups.set(g, (groups.get(g) ?? 0) + v);
    });
    const produits = [...groups.entries()].filter(([g]) => g.startsWith("7")).map(([g, v]) => ({ g, libelle: GROUPES_CPC[g] ?? `Comptes ${g}`, v: r2(v) }));
    const charges = [...groups.entries()].filter(([g]) => g.startsWith("6")).map(([g, v]) => ({ g, libelle: GROUPES_CPC[g] ?? `Comptes ${g}`, v: r2(v) }));
    const tp = r2(produits.reduce((s, x) => s + x.v, 0));
    const tc = r2(charges.reduce((s, x) => s + x.v, 0));
    return { produits, charges, tp, tc, resultat: r2(tp - tc) };
  }, [balance]);

  const tva = useMemo(() => {
    const months = new Map<string, { collectee: number; recuperable: number }>();
    lines.forEach((l) => {
      const k = `${l.d.getFullYear()}-${String(l.d.getMonth() + 1).padStart(2, "0")}`;
      const x = months.get(k) ?? { collectee: 0, recuperable: 0 };
      if (l.compte === "4455") x.collectee += l.credit - l.debit;
      if (l.compte === "34552") x.recuperable += l.debit - l.credit;
      months.set(k, x);
    });
    const rows = [...months.entries()].sort().map(([mois, v]) => ({ mois, collectee: r2(v.collectee), recuperable: r2(v.recuperable), due: r2(v.collectee - v.recuperable) }));
    const col = r2(rows.reduce((s, x) => s + x.collectee, 0));
    const rec = r2(rows.reduce((s, x) => s + x.recuperable, 0));
    return { rows, col, rec, due: r2(col - rec) };
  }, [lines]);

  const tresorerie = r2(balance.filter((b) => b.compte.startsWith("51")).reduce((s, b) => s + b.debit - b.credit, 0));
  const creances = r2(balance.filter((b) => b.compte === "3421").reduce((s, b) => s + b.debit - b.credit, 0));
  const dettes = r2(balance.filter((b) => b.compte === "4411").reduce((s, b) => s + b.credit - b.debit, 0));

  // --- Tableaux pour l'affichage et les exports ---
  const journalLines = lines.filter((l) => journalFilter === "Tous" || l.journal === journalFilter);
  const journalHead = ["Date", "Journal", "Pièce", "Compte", "Intitulé du compte", "Libellé", "Débit", "Crédit"];
  const journalBody = (fmt: boolean): Cell[][] => journalLines.map((l) => [l.date, l.journal, l.piece, l.compte, label(l.compte), l.libelle, fmt ? dh(l.debit) : l.debit, fmt ? dh(l.credit) : l.credit]);

  const accounts = balance.map((b) => b.compte);
  const ledgerAccounts = account === "Tous" ? accounts : [account];
  const ledgerRows = (fmt: boolean): Cell[][] => {
    const rows: Cell[][] = [];
    ledgerAccounts.forEach((c) => {
      let solde = 0;
      lines.filter((l) => l.compte === c).forEach((l) => {
        solde = r2(solde + l.debit - l.credit);
        rows.push([c, label(c), l.date, l.journal, l.piece, l.libelle, fmt ? dh(l.debit) : l.debit, fmt ? dh(l.credit) : l.credit, fmt ? dh(solde) : solde]);
      });
    });
    return rows;
  };
  const ledgerHead = ["Compte", "Intitulé", "Date", "Journal", "Pièce", "Libellé", "Débit", "Crédit", "Solde"];

  const balanceHead = ["Compte", "Intitulé", "Total débit", "Total crédit", "Solde débiteur", "Solde créditeur"];
  const balanceBody = (fmt: boolean): Cell[][] => balance.map((b) => [b.compte, b.intitule, ...[b.debit, b.credit, b.soldeD, b.soldeC].map((v) => (fmt ? dh(v) : v))]);
  const balanceFoot = (fmt: boolean): Cell[] => {
    const t = balance.reduce((a, b) => [a[0] + b.debit, a[1] + b.credit, a[2] + b.soldeD, a[3] + b.soldeC], [0, 0, 0, 0]).map(r2);
    return ["", "TOTAUX", ...t.map((v) => (fmt ? dh(v) : v))];
  };

  const cpcRows = (fmt: boolean): Cell[][] => [
    ["PRODUITS D'EXPLOITATION", ""],
    ...cpc.produits.map((p) => [`  ${p.g} - ${p.libelle}`, fmt ? dh(p.v) : p.v]),
    ["Total produits", fmt ? dh(cpc.tp) : cpc.tp],
    ["CHARGES D'EXPLOITATION", ""],
    ...cpc.charges.map((p) => [`  ${p.g} - ${p.libelle}`, fmt ? dh(p.v) : p.v]),
    ["Total charges", fmt ? dh(cpc.tc) : cpc.tc],
    [cpc.resultat >= 0 ? "RÉSULTAT (BÉNÉFICE)" : "RÉSULTAT (PERTE)", fmt ? dh(cpc.resultat) : cpc.resultat],
  ];

  const tvaHead = ["Mois", "TVA collectée (4455)", "TVA récupérable (34552)", "TVA due"];
  const tvaBody = (fmt: boolean): Cell[][] => tva.rows.map((t) => [t.mois, ...[t.collectee, t.recuperable, t.due].map((v) => (fmt ? dh(v) : v))]);

  const base = `${companyName.replace(/[^\w]+/g, "_")}_${year}_${period}`;
  const meta = { company: companyName, companyLines: companyIce ? [`ICE ${companyIce}`] : [] };

  const exportTab = async (kind: "pdf" | "xlsx") => {
    const sub = `${periodText} · du ${toIsoDate(range.start)} au ${toIsoDate(range.end)}`;
    const map: Record<Exclude<Tab, "Saisie & import" | "Synthèse">, () => Promise<void>> = {
      "Journal": () => kind === "pdf"
        ? exportPdf({ ...meta, title: "Journal général", subtitle: sub, landscape: true, sections: [{ head: journalHead, body: journalBody(true), numeric: [6, 7], foot: [["", "", "", "", "", "Totaux", dh(totalD), dh(totalC)]] }] }, `Journal_${base}.pdf`)
        : exportExcel(`Journal_${base}.xlsx`, [{ name: "Journal", rows: [journalHead, ...journalBody(false)] }]),
      "Grand livre": () => kind === "pdf"
        ? exportPdf({ ...meta, title: "Grand livre", subtitle: sub, landscape: true, sections: [{ head: ledgerHead, body: ledgerRows(true), numeric: [6, 7, 8] }] }, `GrandLivre_${base}.pdf`)
        : exportExcel(`GrandLivre_${base}.xlsx`, [{ name: "Grand livre", rows: [ledgerHead, ...ledgerRows(false)] }]),
      "Balance": () => kind === "pdf"
        ? exportPdf({ ...meta, title: "Balance générale", subtitle: sub, sections: [{ head: balanceHead, body: balanceBody(true), numeric: [2, 3, 4, 5], foot: [balanceFoot(true)] }] }, `Balance_${base}.pdf`)
        : exportExcel(`Balance_${base}.xlsx`, [{ name: "Balance", rows: [balanceHead, ...balanceBody(false), balanceFoot(false)] }]),
      "CPC": () => kind === "pdf"
        ? exportPdf({ ...meta, title: "Compte de produits et charges (CPC)", subtitle: sub, sections: [{ head: ["Rubrique", "Montant (DH)"], body: cpcRows(true), numeric: [1] }] }, `CPC_${base}.pdf`)
        : exportExcel(`CPC_${base}.xlsx`, [{ name: "CPC", rows: [["Rubrique", "Montant (DH)"], ...cpcRows(false)] }]),
      "TVA": () => kind === "pdf"
        ? exportPdf({ ...meta, title: "Déclaration de TVA (synthèse)", subtitle: sub, sections: [{ head: tvaHead, body: tvaBody(true), numeric: [1, 2, 3], foot: [["Total", dh(tva.col), dh(tva.rec), dh(tva.due)]] }] }, `TVA_${base}.pdf`)
        : exportExcel(`TVA_${base}.xlsx`, [{ name: "TVA", rows: [tvaHead, ...tvaBody(false), ["Total", tva.col, tva.rec, tva.due]] }]),
    };
    if (tab === "Synthèse" || tab === "Saisie & import") return exportAll(kind);
    await map[tab]();
    toast(`Export ${kind === "pdf" ? "PDF" : "Excel"} « ${tab} » téléchargé`);
  };

  const exportAll = async (kind: "pdf" | "xlsx") => {
    const sub = `${periodText} · du ${toIsoDate(range.start)} au ${toIsoDate(range.end)}`;
    if (kind === "xlsx") {
      await exportExcel(`DossierComptable_${base}.xlsx`, [
        { name: "Synthèse", rows: [["Indicateur", "Montant (DH)"], ["Chiffre d'affaires HT", cpc.produits.filter((p) => p.g.startsWith("71")).reduce((s, p) => s + p.v, 0)], ["Total produits", cpc.tp], ["Total charges", cpc.tc], ["Résultat", cpc.resultat], ["TVA due", tva.due], ["Trésorerie (variation)", tresorerie], ["Créances clients", creances], ["Dettes fournisseurs", dettes]] },
        { name: "Journal", rows: [journalHead, ...journalBody(false)] },
        { name: "Grand livre", rows: [ledgerHead, ...ledgerRows(false)] },
        { name: "Balance", rows: [balanceHead, ...balanceBody(false), balanceFoot(false)] },
        { name: "CPC", rows: [["Rubrique", "Montant (DH)"], ...cpcRows(false)] },
        { name: "TVA", rows: [tvaHead, ...tvaBody(false), ["Total", tva.col, tva.rec, tva.due]] },
      ]);
    } else {
      await exportPdf({
        ...meta, title: `Dossier comptable ${periodText}`, subtitle: sub, landscape: true,
        sections: [
          { title: "Synthèse", head: ["Indicateur", "Montant (DH)"], numeric: [1], body: [["Total produits", dh(cpc.tp)], ["Total charges", dh(cpc.tc)], ["Résultat", dh(cpc.resultat)], ["TVA due", dh(tva.due)], ["Trésorerie (variation)", dh(tresorerie)], ["Créances clients", dh(creances)], ["Dettes fournisseurs", dh(dettes)]] },
          { title: "Compte de produits et charges", head: ["Rubrique", "Montant (DH)"], body: cpcRows(true), numeric: [1] },
          { title: "Balance générale", head: balanceHead, body: balanceBody(true), numeric: [2, 3, 4, 5], foot: [balanceFoot(true)] },
          { title: "TVA", head: tvaHead, body: tvaBody(true), numeric: [1, 2, 3], foot: [["Total", dh(tva.col), dh(tva.rec), dh(tva.due)]] },
          { title: "Journal général", head: journalHead, body: journalBody(true), numeric: [6, 7], foot: [["", "", "", "", "", "Totaux", dh(totalD), dh(totalC)]] },
        ],
      }, `DossierComptable_${base}.pdf`);
    }
    toast("Dossier comptable exporté");
  };

  // --- Saisie manuelle et import ---
  const [od, setOd] = useState({ date: toIsoDate(new Date()), journal: "OD", piece: "", libelle: "", debit: "6185", credit: "5141", montant: 0 });
  const [preview, setPreview] = useState<LedgerEntry[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const addOd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!od.libelle.trim() || !(od.montant > 0) || !od.debit.trim() || !od.credit.trim()) return toast("Complétez le libellé, les comptes et un montant positif.");
    const piece = od.piece.trim() || `OD-${Date.now().toString().slice(-6)}`;
    const stamp = Date.now();
    setEntries([
      { id: `ec-${stamp}-d`, date: od.date, journal: od.journal, piece, compte: od.debit.trim(), libelle: od.libelle.trim(), debit: r2(od.montant), credit: 0, source: "Manuelle" },
      { id: `ec-${stamp}-c`, date: od.date, journal: od.journal, piece, compte: od.credit.trim(), libelle: od.libelle.trim(), debit: 0, credit: r2(od.montant), source: "Manuelle" },
      ...entries,
    ]);
    setOd({ ...od, piece: "", libelle: "", montant: 0 });
    toast(`Écriture ${piece} enregistrée`);
  };

  const onImport = async (file: File) => {
    if (/\.pdf$/i.test(file.name)) {
      toast("Les PDF ne contiennent pas de données structurées : exportez votre fichier en Excel ou CSV puis importez-le.");
      return;
    }
    try {
      const rows = await readSpreadsheet(file);
      const stamp = Date.now();
      const parsed: LedgerEntry[] = rows.map((r, i) => {
        const d = parseFrDate(pick(r, "Date") as string | number);
        return {
          id: `imp-${stamp}-${i}`,
          date: d ? toIsoDate(d) : "",
          journal: String(pick(r, "Journal", "Code journal") ?? "OD").trim().toUpperCase() || "OD",
          piece: String(pick(r, "Pièce", "Piece", "N° pièce", "Reference", "Référence") ?? "").trim(),
          compte: String(pick(r, "Compte", "N° compte", "Numéro de compte") ?? "").trim(),
          libelle: String(pick(r, "Libellé", "Libelle", "Description") ?? "").trim(),
          debit: r2(toNumber(pick(r, "Débit", "Debit"))),
          credit: r2(toNumber(pick(r, "Crédit", "Credit"))),
          source: "Import",
        };
      }).filter((e) => e.compte && e.date && (e.debit || e.credit));
      if (!parsed.length) return toast("Aucune écriture reconnue. Colonnes attendues : Date, Journal, Pièce, Compte, Libellé, Débit, Crédit.");
      setPreview(parsed);
    } catch (e) {
      toast("Import impossible : " + (e as Error).message);
    }
  };

  const previewD = r2((preview ?? []).reduce((s, e) => s + e.debit, 0));
  const previewC = r2((preview ?? []).reduce((s, e) => s + e.credit, 0));

  const kpis = [
    { label: "Produits", val: cpc.tp, icon: FileText, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Charges", val: cpc.tc, icon: FileText, color: "text-rose-600", bg: "bg-rose-50" },
    { label: "Résultat", val: cpc.resultat, icon: Scale, color: cpc.resultat >= 0 ? "text-blue-600" : "text-rose-600", bg: "bg-blue-50" },
    { label: "TVA due", val: tva.due, icon: Percent, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Trésorerie (variation)", val: tresorerie, icon: Landmark, color: "text-indigo-600", bg: "bg-indigo-50" },
  ];

  const TABS: Tab[] = ["Synthèse", "Journal", "Grand livre", "Balance", "CPC", "TVA", "Saisie & import"];

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Comptabilité</h2>
          <p className="text-sm text-slate-500">Journal, grand livre, balance, CPC et TVA générés automatiquement depuis vos ventes, achats et dépenses (Plan comptable marocain)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            {years.map((y) => <option key={y} value={y}>Exercice {y}</option>)}
          </select>
          <select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((k) => <option key={k} value={k}>{PERIOD_LABELS[k]}</option>)}
          </select>
          <button onClick={() => exportTab("xlsx")} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1.5"><FileSpreadsheet className="w-3.5 h-3.5" />Excel</button>
          <button onClick={() => exportTab("pdf")} className="px-3.5 py-2 rounded-xl bg-[#07193d] text-white font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />PDF</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{k.label}</p>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${k.bg} ${k.color}`}><Icon className="w-4 h-4" /></span>
              </div>
              <p className={`text-xl font-extrabold mt-2 ${k.color}`}>{dh(k.val, 0)} DH</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{periodText}</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === t ? "bg-[#07193d] text-white shadow-xs" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}>{t}</button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 text-xs">
        <div className={`mb-4 flex items-center gap-2 px-3 py-2 rounded-lg ${equilibre ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
          {equilibre ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span className="font-semibold">
            {equilibre ? `Écritures équilibrées : ${dh(totalD)} DH au débit et au crédit (${lines.length} lignes).` : `Déséquilibre de ${dh(totalD - totalC)} DH entre débit (${dh(totalD)}) et crédit (${dh(totalC)}). Vérifiez vos écritures manuelles ou importées.`}
          </span>
        </div>

        {tab === "Synthèse" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2"><Scale className="w-4 h-4 text-blue-600" />Compte de produits et charges</h3>
              <CpcTable rows={cpcRows(true)} />
            </div>
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2"><BookOpen className="w-4 h-4 text-blue-600" />Situation de la période</h3>
              {[
                ["Créances clients (3421)", creances],
                ["Dettes fournisseurs (4411)", dettes],
                ["TVA collectée (4455)", tva.col],
                ["TVA récupérable (34552)", tva.rec],
                ["TVA due à l'État", tva.due],
                ["Variation de trésorerie (51xx)", tresorerie],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-600">{k}</span><span className="font-bold text-slate-900">{dh(v as number)} DH</span>
                </div>
              ))}
              <div className="flex gap-2 pt-2">
                <button onClick={() => exportAll("xlsx")} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1.5"><FileSpreadsheet className="w-3.5 h-3.5" />Dossier complet Excel</button>
                <button onClick={() => exportAll("pdf")} className="px-3.5 py-2 rounded-xl bg-[#07193d] text-white font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />Dossier complet PDF</button>
              </div>
            </div>
          </div>
        )}

        {tab === "Journal" && (
          <>
            <div className="flex flex-wrap gap-2 mb-3">
              {["Tous", ...Object.keys(JOURNAUX)].map((j) => (
                <button key={j} onClick={() => setJournalFilter(j)} className={`px-3 py-1.5 rounded-lg font-semibold ${journalFilter === j ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>{j === "Tous" ? "Tous les journaux" : `${j} · ${JOURNAUX[j]}`}</button>
              ))}
            </div>
            <DataTable head={journalHead} rows={journalBody(true)} numeric={[6, 7]} foot={["", "", "", "", "", "Totaux", dh(journalLines.reduce((s, l) => s + l.debit, 0)), dh(journalLines.reduce((s, l) => s + l.credit, 0))]} />
          </>
        )}

        {tab === "Grand livre" && (
          <>
            <select value={account} onChange={(e) => setAccount(e.target.value)} className="mb-3 px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="Tous">Tous les comptes</option>
              {accounts.map((c) => <option key={c} value={c}>{c} - {label(c)}</option>)}
            </select>
            <DataTable head={ledgerHead} rows={ledgerRows(true)} numeric={[6, 7, 8]} />
          </>
        )}

        {tab === "Balance" && <DataTable head={balanceHead} rows={balanceBody(true)} numeric={[2, 3, 4, 5]} foot={balanceFoot(true)} />}

        {tab === "CPC" && <CpcTable rows={cpcRows(true)} />}

        {tab === "TVA" && (
          <DataTable head={tvaHead} rows={tvaBody(true)} numeric={[1, 2, 3]} foot={["Total", dh(tva.col), dh(tva.rec), dh(tva.due)]} />
        )}

        {tab === "Saisie & import" && (
          <div className="space-y-6">
            <form onSubmit={addOd} className="space-y-3">
              <h3 className="text-base font-bold text-slate-900">Nouvelle écriture (opération diverse)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                <input type="date" value={od.date} onChange={(e) => setOd({ ...od, date: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <select value={od.journal} onChange={(e) => setOd({ ...od, journal: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {Object.entries(JOURNAUX).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}
                </select>
                <input placeholder="N° pièce" value={od.piece} onChange={(e) => setOd({ ...od, piece: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Libellé" value={od.libelle} onChange={(e) => setOd({ ...od, libelle: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 lg:col-span-2" />
                <input list="pcm-comptes" placeholder="Compte débité" value={od.debit} onChange={(e) => setOd({ ...od, debit: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input list="pcm-comptes" placeholder="Compte crédité" value={od.credit} onChange={(e) => setOd({ ...od, credit: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input type="number" min={0} step="0.01" placeholder="Montant" value={od.montant || ""} onChange={(e) => setOd({ ...od, montant: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <datalist id="pcm-comptes">{Object.entries(PCM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</datalist>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" />Enregistrer l&apos;écriture</button>
            </form>

            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900">Importer des écritures (Excel ou CSV)</h3>
              <p className="text-slate-500">Colonnes attendues : Date, Journal, Pièce, Compte, Libellé, Débit, Crédit. Les PDF ne peuvent pas être lus de façon fiable : convertissez-les d&apos;abord en Excel.</p>
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ""; }} />
                <button onClick={() => fileRef.current?.click()} className="px-4 py-2 rounded-lg bg-slate-100 font-semibold flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" />Choisir un fichier</button>
                <button onClick={() => exportExcel("Modele_import_ecritures.xlsx", [{ name: "Écritures", rows: [["Date", "Journal", "Pièce", "Compte", "Libellé", "Débit", "Crédit"], [toIsoDate(new Date()), "OD", "OD-001", "6147", "Frais bancaires", 150, 0], [toIsoDate(new Date()), "OD", "OD-001", "5141", "Frais bancaires", 0, 150]] }])} className="px-4 py-2 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5"><FileSpreadsheet className="w-3.5 h-3.5" />Télécharger le modèle</button>
              </div>
              {preview && (
                <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/40 space-y-3">
                  <p className="font-semibold">{preview.length} écriture(s) lues · Débit {dh(previewD)} · Crédit {dh(previewC)} {Math.abs(previewD - previewC) < 0.01 ? "✓ équilibré" : "⚠ non équilibré"}</p>
                  <DataTable head={["Date", "Journal", "Pièce", "Compte", "Libellé", "Débit", "Crédit"]} rows={preview.slice(0, 50).map((e) => [e.date, e.journal, e.piece, e.compte, e.libelle, dh(e.debit), dh(e.credit)])} numeric={[5, 6]} />
                  <div className="flex gap-2">
                    <button onClick={() => { setEntries([...preview, ...entries]); setPreview(null); toast(`${preview.length} écritures importées`); }} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold">Importer ces écritures</button>
                    <button onClick={() => setPreview(null)} className="px-4 py-2 rounded-lg bg-white border border-slate-200 font-semibold">Annuler</button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Écritures manuelles et importées ({entries.length})</h3>
              {entries.length === 0 ? <p className="text-slate-400">Aucune écriture saisie.</p> : (
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 sticky top-0"><tr>{["Date", "Journal", "Pièce", "Compte", "Libellé", "Débit", "Crédit", "Origine", ""].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {entries.map((e) => (
                        <tr key={e.id}>
                          <td className="px-3 py-2">{e.date}</td><td className="px-3 py-2">{e.journal}</td><td className="px-3 py-2">{e.piece}</td>
                          <td className="px-3 py-2">{e.compte} <span className="text-slate-400">{label(e.compte)}</span></td>
                          <td className="px-3 py-2">{e.libelle}</td><td className="px-3 py-2 text-right">{dh(e.debit)}</td><td className="px-3 py-2 text-right">{dh(e.credit)}</td>
                          <td className="px-3 py-2 text-slate-500">{e.source}</td>
                          <td className="px-3 py-2 text-right">
                            <button onClick={() => { if (window.confirm(`Supprimer toute la pièce ${e.piece} ?`)) { setEntries(entries.filter((x) => x.piece !== e.piece || x.source !== e.source)); toast(`Pièce ${e.piece} supprimée`); } }} className="p-1.5 rounded-lg bg-rose-50 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <p className="text-[11px] text-slate-400">
        Règles automatiques : vente = 3421 / 7111 + 4455 ; encaissement = 5141 ou 5161 / 3421 ; achat = 6111 + 34552 / 4411 ; dépense = compte de charge + 34552 / 5141 ou 5161.
        Les montants saisis dans l&apos;application sont considérés TTC (TVA {Math.round(rate * 100)}%). Faites valider vos états par votre expert-comptable.
      </p>
    </div>
  );
}

function DataTable({ head, rows, numeric = [], foot }: { head: string[]; rows: Cell[][]; numeric?: number[]; foot?: Cell[] }) {
  return (
    <div className="overflow-x-auto max-h-[560px] rounded-xl border border-slate-100">
      <table className="w-full text-left">
        <thead className="bg-slate-50 text-slate-500 sticky top-0"><tr>{head.map((h, i) => <th key={h} className={`px-3 py-2 font-semibold whitespace-nowrap ${numeric.includes(i) ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 ? (
            <tr><td colSpan={head.length} className="px-3 py-6 text-center text-slate-400">Aucune écriture sur cette période.</td></tr>
          ) : rows.map((r, i) => (
            <tr key={i} className="hover:bg-slate-50/60">{r.map((c, j) => <td key={j} className={`px-3 py-1.5 ${numeric.includes(j) ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>
          ))}
        </tbody>
        {foot && <tfoot><tr className="bg-slate-50 font-bold">{foot.map((c, j) => <td key={j} className={`px-3 py-2 ${numeric.includes(j) ? "text-right" : ""}`}>{c}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
}

function CpcTable({ rows }: { rows: Cell[][] }) {
  return (
    <table className="w-full">
      <tbody>
        {rows.map(([k, v], i) => {
          const s = String(k);
          const titre = !s.startsWith("  ") && v === "";
          const total = s.startsWith("Total") || s.startsWith("RÉSULTAT");
          return (
            <tr key={i} className={titre ? "bg-slate-50" : total ? "border-t border-slate-200" : ""}>
              <td className={`px-3 py-1.5 ${titre ? "font-bold text-slate-700 text-[11px] tracking-wide" : total ? "font-bold" : "text-slate-600"}`}>{s}</td>
              <td className={`px-3 py-1.5 text-right tabular-nums ${total ? "font-extrabold text-slate-900" : ""}`}>{v}{v !== "" ? " DH" : ""}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
