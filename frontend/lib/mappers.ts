import type { Vente, Achat, Produit, Client, Fournisseur, Depense } from "@/lib/api";
import type { SaleRecord, PurchaseRecord, ProductItem, ClientItem, SupplierItem, ExpenseItem } from "@/types";

const PAY_STATUS: Record<string, "Payée" | "En attente" | "Annulée"> = {
  validee: "Payée", valider: "Payée", payee: "Payée", payé: "Payée",
  annulee: "Annulée", annuler: "Annulée", en_attente: "En attente", brouillon: "En attente",
};

export function mapVente(v: Vente, clients: Client[]): SaleRecord {
  const client = clients.find((c) => c.id === v.client_id);
  const nom = client?.nom || "Client inconnu";
  const parts = nom.trim().split(" ");
  const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : nom.slice(0, 2).toUpperCase();
  return {
    id: v.id, reference: `#V-${v.id.slice(0, 8).toUpperCase()}`,
    client: nom, clientEmail: client?.email || "", initials,
    avatarBg: "bg-blue-100 text-blue-700",
    date: new Date(v.date_vente).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }),
    itemsCount: v.lignes?.length || 0,
    mainProduct: v.lignes?.length ? `${v.lignes.length} article(s)` : "—",
    amount: parseFloat(v.montant_total || "0"),
    paymentMethod: "Carte",
    status: PAY_STATUS[v.statut] || "En attente",
  };
}

export function mapAchat(a: Achat, fournisseurs: Fournisseur[]): PurchaseRecord {
  const f = fournisseurs.find((x) => x.id === a.fournisseur_id);
  return {
    id: a.id, ref: `#A-${a.id.slice(0, 8).toUpperCase()}`,
    supplier: f?.nom || "Fournisseur inconnu",
    date: new Date(a.date_achat).toLocaleDateString("fr-FR"),
    deliveryDate: new Date(a.date_achat).toLocaleDateString("fr-FR"),
    paymentStatus: a.statut === "validee" ? "Payé" : a.statut === "annulee" ? "À régler" : "Partiel",
    receptionStatus: a.statut === "validee" ? "Reçue" : "En attente",
    lines: (a.lignes || []).map((l) => ({ productName: l.produit_id, qty: parseFloat(l.quantite), unitPrice: parseFloat(l.cout_unitaire), discountPct: 0 })),
    total: parseFloat(a.montant_total || "0"), notes: "",
  };
}

export function mapProduit(p: Produit): ProductItem {
  return {
    id: p.id, sku: p.reference, barcode: p.reference, name: p.nom,
    category: "Divers", imageType: "laptop", description: "",
    purchasePrice: p.prix_unitaire * 0.8, salePrice: p.prix_unitaire,
    stock: p.quantite_stock, minStock: p.seuil_alerte,
    archived: false, priceHistory: [], movements: [],
  };
}

export function mapClient(c: Client): ClientItem {
  return {
    id: c.id, name: c.nom, company: "", email: c.email, phone: c.telephone,
    address: "", city: "", totalPurchased: 0, totalPaid: 0, balanceDebt: 0, invoices: [],
  };
}

export function mapFournisseur(f: Fournisseur): SupplierItem {
  return {
    id: f.id, name: f.nom, ice: "", contact: "", email: f.email, phone: f.telephone,
    address: "", city: "", suppliedProducts: [], totalPurchased: 0, totalPaid: 0, debtDue: 0, history: [],
  };
}

export function mapDepense(d: Depense): ExpenseItem {
  const catMap: Record<string, any> = {
    loyer: "Loyer", salaires: "Salaires", transport: "Transport",
    electricite: "Électricité", fournitures: "Fournitures", maintenance: "Maintenance",
  };
  return {
    id: d.id, label: d.libelle, category: catMap[d.categorie?.toLowerCase()] || "Autres",
    date: new Date(d.date).toLocaleDateString("fr-FR"),
    amount: d.montant, method: "Carte", description: "", hasReceipt: true,
  };
}