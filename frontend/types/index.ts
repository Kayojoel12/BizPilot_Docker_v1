import React from "react";

export interface NavItem {
  label: string;
  icon: React.ElementType;
  badge?: number;
}

export interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  icon: React.ElementType;
  bgColor: string;
  iconColor: string;
}

export interface TopProduct {
  rank: number;
  name: string;
  sales: number;
  revenue: string;
  progress: number;
  imageType: "laptop" | "phone" | "mouse";
}

export interface ChartPoint {
  day: string;
  value: number;
  formatted: string;
  x: number;
  y: number;
}

export type SaleStatus = "Payée" | "En attente" | "Annulée";
export type PaymentMethod = "Carte" | "Espèces" | "Virement";

export interface SaleRecord {
  id: string;
  reference: string;
  client: string;
  clientEmail: string;
  initials: string;
  avatarBg: string;
  date: string;
  itemsCount: number;
  mainProduct: string;
  amount: number;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
}

export interface CategoryPerformance {
  category: string;
  thisMonth: number;
  thisWeek: number;
  color: string;
}

export interface PurchaseLineItem {
  productName: string;
  qty: number;
  unitPrice: number;
  discountPct: number;
}

export interface PurchaseRecord {
  id: string;
  ref: string;
  supplier: string;
  date: string;
  deliveryDate: string;
  paymentStatus: "Payé" | "Partiel" | "À régler";
  receptionStatus: "Reçue" | "En attente" | "Partielle";
  lines: PurchaseLineItem[];
  total: number;
  notes: string;
}

export interface StockMovement {
  id: string;
  date: string;
  product: string;
  type: "Entrée" | "Sortie" | "Ajustement";
  qty: number;
  reason: string;
}

export interface StockItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  current: number;
  min: number;
  unitCost: number;
  reorderQty: number;
}

export type ProductVisualType = "laptop" | "phone" | "mouse" | "monitor" | "router" | "headset";

export interface ProductItem {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  imageType: ProductVisualType;
  description: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  customImageUrl?: string;
  archived: boolean;
  priceHistory: { date: string; purchase: number; sale: number }[];
  movements: { date: string; label: string; delta: string }[];
}

export interface ClientItem {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  totalPurchased: number;
  totalPaid: number;
  balanceDebt: number;
  invoices: { ref: string; date: string; amount: number; status: "Payée" | "Impayée" }[];
}

export interface SupplierItem {
  id: string;
  name: string;
  ice: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  suppliedProducts: string[];
  totalPurchased: number;
  totalPaid: number;
  debtDue: number;
  history: { ref: string; date: string; amount: number; status: string }[];
}

export type ExpenseCategory =
  | "Loyer"
  | "Salaires"
  | "Transport"
  | "Électricité"
  | "Fournitures"
  | "Maintenance"
  | "Autres";

export interface ExpenseItem {
  id: string;
  label: string;
  category: ExpenseCategory;
  date: string;
  amount: number;
  method: PaymentMethod;
  description: string;
  hasReceipt: boolean;
}

export type NotifCategory = "Stock" | "Ventes" | "Achats" | "Paiements" | "Abonnement";
export type NotifImportance = "Critique" | "Importante" | "Info";

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  category: NotifCategory;
  importance: NotifImportance;
  targetNav: string;
  unread: boolean;
}

export interface EmployeeMember {
  id: string;
  name: string;
  email: string;
  role: "Propriétaire" | "Gestionnaire Stock" | "Commercial" | "Comptable";
  active: boolean;
}