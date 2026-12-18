"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Eraser, FileText, PenLine, QrCode, Trash2 } from "lucide-react";
import { dh, formatFrDate, parseFrDate } from "@/lib/dates";

export interface InvoiceRecord {
  id: string;
  numero: string;
  venteId: string;
  venteReference: string;
  client: string;
  clientEmail: string;
  date: string;
  mainProduct: string;
  itemsCount: number;
  amountHt: number;
  tvaRate: number;
  amountTva: number;
  amountTtc: number;
  paymentMethod: string;
  status: string;
  withQr: boolean;
  /** "Simple" : entreprise + produits achetés ; "À signer" : zones de signature client et vendeur */
  typeFacture?: "Simple" | "À signer";
  vendeur?: string;
  signatureClient?: string;
  signatureVendeur?: string;
  signeeLe?: string;
}

/** Ligne d'une vente par scan (colonne ventes.lignes) */
export interface SaleLine { id?: string; name: string; qty: number; unitPrice: number; total?: number }

export interface SaleLike {
  id: string;
  reference: string;
  client: string;
  clientEmail: string;
  date: string;
  itemsCount: number;
  mainProduct: string;
  amount: number;
  paymentMethod: string;
  status: string;
  lignes?: SaleLine[];
}

export interface CompanyInfo {
  companyName: string;
  ice: string;
  address: string;
  ownerPhone: string;
  ownerEmail: string;
  tvaRate: string;
  /** Devise des paramètres, ex. « FCFA (XAF) » */
  currency?: string;
}

/** Symbole et code de la devise ; le FCFA s'écrit sans centimes. */
export function devise(company: CompanyInfo) {
  const c = company.currency || "DH (MAD)";
  const symbole = c.split(" (")[0] || "DH";
  const code = (c.match(/\(([^)]+)\)/)?.[1] ?? "MAD").replace("€", "EUR").replace("$", "USD");
  const dec = /FCFA|XAF|XOF/.test(c) ? 0 : 2;
  return { symbole, code, fmt: (n: number) => `${dh(n, dec)} ${symbole}` };
}

export const parseTva = (s: string) => {
  const n = parseFloat(String(s).replace(",", "."));
  return isNaN(n) ? 20 : n;
};

export function qrPayload(inv: InvoiceRecord, company: CompanyInfo): string {
  return [
    `FACTURE ${inv.numero}`,
    `Emetteur: ${company.companyName}`,
    company.ice ? `ICE: ${company.ice}` : "",
    `Client: ${inv.client}`,
    `Date: ${inv.date}`,
    `HT: ${inv.amountHt.toFixed(2)} ${devise(company).code}`,
    `TVA ${inv.tvaRate}%: ${inv.amountTva.toFixed(2)} ${devise(company).code}`,
    `TTC: ${inv.amountTtc.toFixed(2)} ${devise(company).code}`,
    `Vente: ${inv.venteReference}`,
  ].filter(Boolean).join("\n");
}

/** Lignes « produits achetés » : produit, quantité, prix unitaire TTC, total TTC.
 *  Vente par scan : le détail exact de chaque produit. Vente saisie : déduit du libellé. */
export function invoiceLines(inv: InvoiceRecord, company: CompanyInfo, lignes?: SaleLine[]): string[][] {
  const { fmt } = devise(company);
  const detail = (lignes ?? []).filter((l) => l && l.name && Number(l.qty) > 0);
  if (detail.length) {
    return detail.map((l) => {
      const q = Number(l.qty), pu = Number(l.unitPrice) || 0;
      return [l.name, String(q), fmt(pu), fmt(Number(l.total) || pu * q)];
    });
  }
  const names = inv.mainProduct.split(/\s+\+\s+|\s*,\s*/).map((n) => n.trim()).filter(Boolean);
  const qty = Math.max(1, inv.itemsCount);
  if (names.length <= 1) return [[names[0] || "Article", String(qty), fmt(inv.amountTtc / qty), fmt(inv.amountTtc)]];
  // Plusieurs produits saisis à la main sans prix par produit : une ligne par produit si 1 de chaque
  if (names.length === qty) return [...names.map((n) => [n, "1", "", ""]), ["Total des articles", String(qty), "", fmt(inv.amountTtc)]];
  return [[names.join(" + "), String(qty), "", fmt(inv.amountTtc)]];
}

export async function invoicePdf(inv: InvoiceRecord, company: CompanyInfo, lignes?: SaleLine[]) {
  const { fmt } = devise(company);
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const w = pdf.internal.pageSize.getWidth();

  pdf.setFillColor(7, 25, 61);
  pdf.rect(0, 0, w, 34, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text(company.companyName || "Mon entreprise", 14, 14);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  [company.address, company.ice ? `ICE : ${company.ice}` : "", [company.ownerPhone, company.ownerEmail].filter(Boolean).join("  ·  ")]
    .filter(Boolean)
    .forEach((l, i) => pdf.text(l, 14, 20 + i * 4.5));
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.text("FACTURE", w - 14, 15, { align: "right" });
  pdf.setFontSize(10);
  pdf.text(`N° ${inv.numero}`, w - 14, 22, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.text(`Date : ${inv.date}`, w - 14, 28, { align: "right" });

  pdf.setTextColor(30, 41, 59);
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.text("Facturé à", 14, 46);
  pdf.setFont("helvetica", "normal");
  pdf.text(inv.client, 14, 52);
  if (inv.clientEmail) pdf.text(inv.clientEmail, 14, 57);
  pdf.setFont("helvetica", "bold");
  pdf.text("Référence vente", w - 14, 46, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.text(inv.venteReference, w - 14, 52, { align: "right" });
  pdf.text(`Paiement : ${inv.paymentMethod} (${inv.status})`, w - 14, 57, { align: "right" });

  autoTable(pdf, {
    startY: 66,
    head: [["Produits achetés", "Quantité", "Prix unitaire TTC", "Total TTC"]],
    body: invoiceLines(inv, company, lignes),
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 99, 237], textColor: 255 },
    columnStyles: { 1: { halign: "center" }, 2: { halign: "right" }, 3: { halign: "right" } },
    margin: { left: 14, right: 14 },
  });
  // @ts-expect-error propriété ajoutée par jspdf-autotable
  let y = (pdf.lastAutoTable?.finalY ?? 80) + 8;

  const totals: [string, string][] = [
    ["Total HT", fmt(inv.amountHt)],
    [`TVA ${inv.tvaRate}%`, fmt(inv.amountTva)],
    ["Total TTC", fmt(inv.amountTtc)],
  ];
  totals.forEach(([k, v], i) => {
    const last = i === totals.length - 1;
    if (last) {
      pdf.setFillColor(29, 99, 237);
      pdf.rect(w - 84, y - 5, 70, 8, "F");
      pdf.setTextColor(255, 255, 255);
    }
    pdf.setFont("helvetica", last ? "bold" : "normal");
    pdf.text(k, w - 80, y);
    pdf.text(v, w - 17, y, { align: "right" });
    pdf.setTextColor(30, 41, 59);
    y += 8;
  });

  if (inv.vendeur) {
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Vendeur : ${inv.vendeur}`, 14, 62);
  }

  if (inv.withQr) {
    const QRCode = (await import("qrcode")).default;
    const url = await QRCode.toDataURL(qrPayload(inv, company), { margin: 1, width: 300, errorCorrectionLevel: "M" });
    pdf.addImage(url, "PNG", 14, y - 22, 34, 34);
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text("QR code : références et montants de la facture", 14, y + 16);
  }

  const h = pdf.internal.pageSize.getHeight();
  if (inv.typeFacture === "À signer") {
    let top = Math.max(y + 24, h - 78);
    if (top + 42 > h - 24) { pdf.addPage(); top = 24; }
    const bw = (w - 28 - 10) / 2;
    ([
      ["Signature du client", inv.client, inv.signatureClient],
      ["Signature du vendeur", inv.vendeur || company.companyName, inv.signatureVendeur],
    ] as [string, string, string | undefined][]).forEach(([title, name, img], i) => {
      const x = 14 + i * (bw + 10);
      pdf.setDrawColor(148, 163, 184);
      pdf.setLineWidth(0.3);
      pdf.rect(x, top, bw, 42);
      pdf.setTextColor(30, 41, 59);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.text(title, x + 3, top + 5.5);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.text(`Nom : ${name}`, x + 3, top + 11);
      pdf.setTextColor(100, 116, 139);
      pdf.text(i === 0 ? "« Lu et approuvé »" : "Cachet de l'entreprise", x + 3, top + 39);
      if (img) pdf.addImage(img, "PNG", x + 8, top + 13, bw - 16, 22);
    });
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(inv.signeeLe ? `Signée électroniquement le ${inv.signeeLe}` : "Date et signatures :", 14, top - 2);
  }

  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Arrêtée la présente facture à la somme de ${dh(inv.amountTtc)} dirhams TTC.`, 14, h - 18);
  pdf.text("Facture générée par BizPilot Intelligence.", 14, h - 12);
  pdf.save(`Facture_${inv.numero}.pdf`);
}

/** Zone de signature au doigt, au stylet ou à la souris. */
function SignaturePad({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, c.width, c.height);
      img.src = value;
    }
  }, [value]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-700">{label}</span>
        <button type="button" onClick={() => onChange("")} className="text-slate-400 hover:text-rose-600 flex items-center gap-1"><Eraser className="w-3 h-3" />Effacer</button>
      </div>
      <canvas
        ref={ref}
        width={400}
        height={150}
        className="w-full h-24 rounded-lg border border-dashed border-slate-300 bg-white touch-none cursor-crosshair"
        onPointerDown={(e) => {
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const ctx = e.currentTarget.getContext("2d");
          const p = pos(e);
          if (ctx) { ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#0f172a"; ctx.beginPath(); ctx.moveTo(p.x, p.y); }
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = e.currentTarget.getContext("2d");
          const p = pos(e);
          if (ctx) { ctx.lineTo(p.x, p.y); ctx.stroke(); }
        }}
        onPointerUp={(e) => {
          if (!drawing.current) return;
          drawing.current = false;
          onChange(e.currentTarget.toDataURL("image/png"));
        }}
      />
    </div>
  );
}

interface Props {
  sale: SaleLike;
  invoices: InvoiceRecord[];
  setInvoices: (next: InvoiceRecord[]) => void;
  company: CompanyInfo;
  toast: (msg: string) => void;
  /** Nom du vendeur connecté, imprimé sur la facture */
  sellerName?: string;
}

const nowFr = () => new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

export default function InvoicePanel({ sale, invoices, setInvoices, company, toast, sellerName = "" }: Props) {
  const existing = invoices.find((f) => f.venteId === sale.id);
  const [withQr, setWithQr] = useState(true);
  const [type, setType] = useState<"Simple" | "À signer">("Simple");
  const [sigClient, setSigClient] = useState("");
  const [sigVendeur, setSigVendeur] = useState("");
  const [signing, setSigning] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (existing?.withQr) {
      import("qrcode").then((m) => m.default.toDataURL(qrPayload(existing, company), { margin: 1, width: 180 })).then((u) => alive && setQrUrl(u));
    } else setQrUrl(null);
    return () => { alive = false; };
  }, [existing, company]);

  const generate = async () => {
    if (sale.status === "Annulée") {
      toast("Impossible de facturer une vente annulée.");
      return;
    }
    const year = (parseFrDate(sale.date) ?? new Date()).getFullYear();
    const prefix = `F-${year}-`;
    const seq = invoices.filter((f) => f.numero.startsWith(prefix)).map((f) => parseInt(f.numero.slice(prefix.length), 10) || 0);
    const numero = `${prefix}${String((seq.length ? Math.max(...seq) : 0) + 1).padStart(4, "0")}`;
    const rate = parseTva(company.tvaRate);
    const ttc = Number(sale.amount) || 0;
    const ht = Math.round((ttc / (1 + rate / 100)) * 100) / 100;
    const signed = type === "À signer" && !!(sigClient || sigVendeur);
    const inv: InvoiceRecord = {
      id: `fac-${Date.now()}`,
      numero,
      venteId: sale.id,
      venteReference: sale.reference,
      client: sale.client || "Client comptoir",
      clientEmail: sale.clientEmail,
      date: formatFrDate(new Date()),
      mainProduct: sale.mainProduct,
      itemsCount: Number(sale.itemsCount) || 1,
      amountHt: ht,
      tvaRate: rate,
      amountTva: Math.round((ttc - ht) * 100) / 100,
      amountTtc: ttc,
      paymentMethod: sale.paymentMethod,
      status: sale.status,
      withQr,
      typeFacture: type,
      vendeur: sellerName,
      signatureClient: type === "À signer" ? sigClient : "",
      signatureVendeur: type === "À signer" ? sigVendeur : "",
      signeeLe: signed ? nowFr() : "",
    };
    setInvoices([inv, ...invoices]);
    toast(`Facture ${numero} générée${type === "À signer" ? (signed ? " et signée" : " (à signer sur papier)") : ""} !`);
    await invoicePdf(inv, company, sale.lignes);
  };

  const saveSignatures = async () => {
    if (!existing) return;
    if (!sigClient && !sigVendeur) return toast("Faites signer le client et/ou le vendeur dans les cadres.");
    const updated: InvoiceRecord = {
      ...existing,
      typeFacture: "À signer",
      signatureClient: sigClient || existing.signatureClient || "",
      signatureVendeur: sigVendeur || existing.signatureVendeur || "",
      vendeur: existing.vendeur || sellerName,
      signeeLe: nowFr(),
    };
    setInvoices(invoices.map((f) => (f.id === existing.id ? updated : f)));
    setSigning(false);
    toast("Signatures enregistrées sur la facture.");
    await invoicePdf(updated, company, sale.lignes);
  };

  const pads = (
    <div className="grid sm:grid-cols-2 gap-3">
      <SignaturePad label={`Signature du client${sale.client ? ` (${sale.client})` : ""}`} value={sigClient} onChange={setSigClient} />
      <SignaturePad label={`Signature du vendeur${sellerName ? ` (${sellerName})` : ""}`} value={sigVendeur} onChange={setSigVendeur} />
    </div>
  );

  return (
    <div className="mt-1 p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-2.5">
      <div className="flex items-center gap-2 font-bold text-slate-800">
        <FileText className="w-4 h-4 text-blue-600" /> Facture
      </div>
      {existing ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-bold text-slate-800">
                {existing.numero}{" "}
                <span className={`ml-1 px-2 py-0.5 rounded-full font-semibold ${existing.typeFacture === "À signer" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>
                  {existing.typeFacture === "À signer" ? (existing.signeeLe ? "Signée" : "À signer") : "Simple"}
                </span>
              </p>
              <p className="text-slate-500">Émise le {existing.date} · HT {devise(company).fmt(existing.amountHt)} · TVA {devise(company).fmt(existing.amountTva)}{existing.signeeLe ? ` · signée le ${existing.signeeLe}` : ""}</p>
              <div className="flex flex-wrap gap-2 pt-1.5">
                <button onClick={() => invoicePdf(existing, company, sale.lignes)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />PDF</button>
                <button onClick={() => { setSigClient(existing.signatureClient ?? ""); setSigVendeur(existing.signatureVendeur ?? ""); setSigning(!signing); }} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5">
                  <PenLine className="w-3.5 h-3.5" />{existing.signeeLe ? "Re-signer" : "Faire signer"}
                </button>
                <button
                  onClick={() => setInvoices(invoices.map((f) => (f.id === existing.id ? { ...f, withQr: !f.withQr } : f)))}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5"
                >
                  <QrCode className="w-3.5 h-3.5" />{existing.withQr ? "Retirer le QR" : "Ajouter le QR"}
                </button>
                <button
                  onClick={() => {
                    if (!window.confirm(`Supprimer la facture ${existing.numero} ?`)) return;
                    setInvoices(invoices.filter((f) => f.id !== existing.id));
                    toast("Facture supprimée.");
                  }}
                  className="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-600"
                  title="Supprimer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {qrUrl && <img src={qrUrl} alt="QR code de la facture" className="w-20 h-20 rounded-lg border border-slate-200 bg-white" />}
          </div>
          {signing && (
            <div className="space-y-2 p-3 rounded-xl bg-white border border-amber-200">
              {pads}
              <button onClick={saveSignatures} className="w-full px-4 py-2 rounded-lg bg-amber-600 text-white font-bold flex items-center justify-center gap-1.5"><PenLine className="w-3.5 h-3.5" />Enregistrer les signatures</button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {([
              ["Simple", "Informations de l'entreprise et produits achetés"],
              ["À signer", "Avec cadres de signature du client et du vendeur"],
            ] as const).map(([t, d]) => (
              <button key={t} type="button" onClick={() => setType(t)} className={`p-2.5 rounded-xl border text-left ${type === t ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white"}`}>
                <p className="font-bold text-slate-800 flex items-center gap-1.5">{t === "À signer" ? <PenLine className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}Facture {t === "Simple" ? "simple" : "à signer"}</p>
                <p className="text-slate-500 mt-0.5">{d}</p>
              </button>
            ))}
          </div>
          {type === "À signer" && (
            <div className="space-y-1.5">
              {pads}
              <p className="text-slate-400">Signez dans les cadres (doigt, stylet ou souris), ou laissez-les vides pour signer sur la facture imprimée.</p>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={withQr} onChange={(e) => setWithQr(e.target.checked)} className="accent-blue-600" />
              <QrCode className="w-3.5 h-3.5" /> Ajouter un QR code
            </label>
            <button onClick={generate} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Générer la facture
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
