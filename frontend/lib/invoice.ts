import type { Vente, Client, Produit } from "@/lib/api";

// ===== TYPES =====
export type InvoiceStatus = "brouillon" | "validee" | "payee" | "annulee";

export interface InvoiceLine {
  produit_id: string;
  nom: string;
  quantite: number;
  prix_unitaire: number;
  total: number;
}

export interface Invoice {
  id: string;
  reference: string;
  client_id: string;
  client_nom: string;
  client_email: string;
  client_telephone: string;
  date: string;
  echeance: string;
  statut: InvoiceStatus;
  lignes: InvoiceLine[];
  sous_total: number;
  tva: number;
  total: number;
}

// ===== CONSTANTES =====
export const TVA_RATE = 0.2; // 20% Maroc
export const PAYMENT_DAYS = 30; // échéance à 30 jours

// ===== CALCULS =====
export function computeTotals(lignes: InvoiceLine[]): { sousTotal: number; tva: number; total: number } {
  const sousTotal = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0);
  const tva = Math.round(sousTotal * TVA_RATE * 100) / 100;
  return {
    sousTotal: Math.round(sousTotal * 100) / 100,
    tva,
    total: Math.round((sousTotal + tva) * 100) / 100,
  };
}

// ===== MAPPING API → INVOICE =====
export function mapVenteToInvoice(v: Vente, clients: Client[], produits: Produit[]): Invoice {
  const client = clients.find((c) => c.id === v.client_id);
  const lignes: InvoiceLine[] = (v.lignes || []).map((l) => {
    const p = produits.find((x) => x.id === l.produit_id);
    const qte = parseFloat(l.quantite) || 0;
    const pu = parseFloat(l.prix_unitaire) || 0;
    return {
      produit_id: l.produit_id,
      nom: p?.nom || "Produit",
      quantite: qte,
      prix_unitaire: pu,
      total: Math.round(qte * pu * 100) / 100,
    };
  });
  const { sousTotal, tva, total } = computeTotals(lignes);
  const dateVente = new Date(v.date_vente);
  const echeance = new Date(dateVente.getTime() + PAYMENT_DAYS * 86400000);

  return {
    id: v.id,
    reference: `FAC-${v.id.slice(0, 8).toUpperCase()}`,
    client_id: v.client_id,
    client_nom: client?.nom || "Client inconnu",
    client_email: client?.email || "",
    client_telephone: client?.telephone || "",
    date: dateVente.toLocaleDateString("fr-FR"),
    echeance: echeance.toLocaleDateString("fr-FR"),
    statut: (v.statut as InvoiceStatus) || "brouillon",
    lignes,
    sous_total: sousTotal,
    tva,
    total,
  };
}

// ===== HELPERS D'AFFICHAGE =====
export function statusLabel(status: InvoiceStatus): string {
  return {
    brouillon: "Brouillon",
    validee: "Validée",
    payee: "Payée",
    annulee: "Annulée",
  }[status];
}

export function statusColor(status: InvoiceStatus): string {
  return {
    brouillon: "bg-slate-100 text-slate-700",
    validee: "bg-blue-50 text-blue-700",
    payee: "bg-emerald-50 text-emerald-700",
    annulee: "bg-rose-50 text-rose-700",
  }[status];
}

export function isOverdue(invoice: Invoice): boolean {
  if (invoice.statut === "payee" || invoice.statut === "annulee") return false;
  const [d, m, y] = invoice.echeance.split("/").map(Number);
  return new Date(y, m - 1, d) < new Date();
}