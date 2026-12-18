"use client";

// Exports PDF / Excel et import Excel (chargés à la demande pour garder l'app légère).

export type Cell = string | number;

export interface PdfSection {
  title?: string;
  head: string[];
  body: Cell[][];
  foot?: Cell[][];
  /** index des colonnes numériques (alignées à droite) */
  numeric?: number[];
}

export interface PdfDoc {
  title: string;
  subtitle?: string;
  company?: string;
  companyLines?: string[];
  sections: PdfSection[];
  landscape?: boolean;
  footerNote?: string;
}

const BLEU: [number, number, number] = [7, 25, 61];

export async function exportPdf(doc: PdfDoc, filename: string) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const pdf = new jsPDF({ orientation: doc.landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const w = pdf.internal.pageSize.getWidth();

  pdf.setFillColor(...BLEU);
  pdf.rect(0, 0, w, 24, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text(doc.title, 12, 11);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  if (doc.subtitle) pdf.text(doc.subtitle, 12, 18);
  if (doc.company) {
    pdf.setFont("helvetica", "bold");
    pdf.text(doc.company, w - 12, 11, { align: "right" });
    pdf.setFont("helvetica", "normal");
    (doc.companyLines ?? []).slice(0, 1).forEach((l) => pdf.text(l, w - 12, 18, { align: "right" }));
  }
  pdf.setTextColor(30, 41, 59);

  let y = 32;
  for (const s of doc.sections) {
    if (s.title) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.text(s.title, 12, y);
      y += 3;
    }
    const columnStyles: Record<number, { halign: "right" }> = {};
    (s.numeric ?? []).forEach((i) => (columnStyles[i] = { halign: "right" }));
    autoTable(pdf, {
      startY: y,
      head: [s.head],
      body: s.body.map((r) => r.map(String)),
      foot: s.foot?.map((r) => r.map(String)),
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 1.8, font: "helvetica" },
      headStyles: { fillColor: [29, 99, 237], textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: [241, 245, 249], textColor: [7, 25, 61], fontStyle: "bold" },
      columnStyles,
      margin: { left: 12, right: 12 },
    });
    // @ts-expect-error propriété ajoutée par jspdf-autotable
    y = (pdf.lastAutoTable?.finalY ?? y) + 9;
  }

  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    const h = pdf.internal.pageSize.getHeight();
    pdf.text(doc.footerNote ?? `Généré par BizPilot Intelligence le ${new Date().toLocaleString("fr-FR")}`, 12, h - 6);
    pdf.text(`Page ${i} / ${pages}`, w - 12, h - 6, { align: "right" });
  }
  pdf.save(filename);
}

export async function exportExcel(filename: string, sheets: { name: string; rows: Cell[][] }[]) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    const widths = (s.rows[0] ?? []).map((_, c) =>
      Math.min(48, Math.max(10, ...s.rows.map((r) => String(r[c] ?? "").length + 2)))
    );
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

/** Lit la première feuille d'un fichier Excel ou CSV et renvoie ses lignes (en-têtes en clés). */
export async function readSpreadsheet(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import("xlsx");
  const data = await file.arrayBuffer();
  const wb = XLSX.read(data, { type: "array", cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "", raw: true });
}

/** Cherche une colonne par plusieurs noms possibles (sans accents ni casse). */
export function pick(row: Record<string, unknown>, ...names: string[]): unknown {
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const keys = Object.keys(row);
  for (const name of names) {
    const k = keys.find((key) => n(key) === n(name));
    if (k !== undefined) return row[k];
  }
  return undefined;
}

export function toNumber(v: unknown): number {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/\s/g, "").replace(",", ".");
  const n = Number(s);
  return isNaN(n) ? 0 : n;
}
