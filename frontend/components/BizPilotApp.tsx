"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase, supabaseConfigured, useCloudList } from "@/lib/supabase";
import { ClipboardList, Calculator, ScanLine, QrCode, BrainCircuit, LogOut as LogOutIcon } from "lucide-react";
import { can, canManageTasks, canSeeNav, NO_ACCESS, roleLabel, ROLE_PRESETS, type Access } from "@/lib/access";
import { formatFrDate } from "@/lib/dates";
import TeamPanel from "@/components/modules/TeamPanel";
import InvoicePanel, { type InvoiceRecord } from "@/components/modules/InvoicePanel";
import AuditLogPanel from "@/components/modules/AuditLogPanel";
import InventoryPage, { type InventoryRecord } from "@/components/modules/InventoryPage";
import AccountingPage, { type LedgerEntry } from "@/components/modules/AccountingPage";
import PlatformAdminPage from "@/components/modules/PlatformAdminPage";
import TasksPage, { type TaskItem } from "@/components/modules/TasksPage";
import ScanPage, { ProductQrModal } from "@/components/modules/ScanPage";
import SaleScanModal from "@/components/modules/SaleScanModal";
import IntelligencePage from "@/components/modules/IntelligencePage";
import { PasswordForm, PasswordPrompt } from "@/components/modules/PasswordChange";
import SuperProUpgrade from "@/components/modules/SuperProUpgrade";
import { activites as calcActivites, cartesVentes, courbe, kpis, rapport, repartition, topProduits, type Periode, type PeriodeRapport } from "@/lib/dashboardStats";
import { exportExcel, exportPdf } from "@/lib/exports";
import SubscriptionPanel, { WarningsBanner } from "@/components/modules/SubscriptionPanel";
import {
  LayoutDashboard,
  TrendingUp,
  ShoppingCart,
  Package,
  Box,
  Users,
  Truck,
  Wallet,
  FileBarChart,
  ClipboardCheck,
  Bell,
  Settings,
  Crown,
  Search,
  ChevronDown,
  Calendar,
  ArrowUp,
  AlertTriangle,
  ArrowRight,
  Zap,
  Trophy,
  Sparkles,
  FileText,
  UserPlus,
  Coins,
  Menu,
  X,
  CheckCircle2,
  Plus,
  Download,
  CreditCard,
  Banknote,
  Building2,
  Eye,
  Store,
  Globe,
  MessageCircle,
  Clock,
  Receipt,
  Mail,
  Phone,
  MapPin,
  Check,
  Shield,
  Trash2,
  Edit3,
  Archive,
  Barcode,
  ArrowDownLeft,
  ArrowDown,
  ArrowUpRight,
  SlidersHorizontal,
  UserCheck,
  Lock,
  FileSpreadsheet,
  ExternalLink,
  Layers,
  LogOut,
  EyeOff,
  ArrowLeft,
} from "lucide-react";

// --- TYPES ---
interface NavItem {
  label: string;
  icon: React.ElementType;
  badge?: number;
}

interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  icon: React.ElementType;
  bgColor: string;
  iconColor: string;
}

interface TopProduct {
  rank: number;
  name: string;
  sales: number;
  revenue: string;
  progress: number;
  imageType: "laptop" | "phone" | "mouse";
}

interface ChartPoint {
  day: string;
  value: number;
  formatted: string;
  x: number;
  y: number;
}

type SaleStatus = "Payée" | "En attente" | "Annulée";
type PaymentMethod = "Carte" | "Espèces" | "Virement";

interface SaleRecord {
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
  /** Détail produit par produit (ventes par scan) */
  lignes?: { id?: string; name: string; qty: number; unitPrice: number; total?: number }[];
}

interface CategoryPerformance {
  category: string;
  thisMonth: number;
  thisWeek: number;
  color: string;
}

// 1. ACHATS
interface PurchaseLineItem {
  productName: string;
  qty: number;
  unitPrice: number;
  discountPct: number;
}

interface PurchaseRecord {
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

// 2. STOCK
interface StockMovement {
  id: string;
  date: string;
  product: string;
  type: "Entrée" | "Sortie" | "Ajustement";
  qty: number;
  reason: string;
}

interface StockItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  current: number;
  min: number;
  unitCost: number;
  reorderQty: number;
}

// 3. PRODUITS
type ProductVisualType = "laptop" | "phone" | "mouse" | "monitor" | "router" | "headset";

interface ProductItem {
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
  scanCount?: number;
}

// 4. CLIENTS
interface ClientItem {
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

// 5. FOURNISSEURS
interface SupplierItem {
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

// 6. DÉPENSES
type ExpenseCategory =
  | "Loyer"
  | "Salaires"
  | "Transport"
  | "Électricité"
  | "Fournitures"
  | "Maintenance"
  | "Autres";

interface ExpenseItem {
  id: string;
  label: string;
  category: ExpenseCategory;
  date: string;
  amount: number;
  method: PaymentMethod;
  description: string;
  hasReceipt: boolean;
}

// 8. NOTIFICATIONS
type NotifCategory = "Stock" | "Ventes" | "Achats" | "Paiements" | "Abonnement";
type NotifImportance = "Critique" | "Importante" | "Info";

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  category: NotifCategory;
  importance: NotifImportance;
  targetNav: string;
  unread: boolean;
}

// 9. PARAMÈTRES (Employés & Rôles)
interface EmployeeMember {
  id: string;
  name: string;
  email: string;
  role: "Propriétaire" | "Gestionnaire Stock" | "Commercial" | "Comptable";
  active: boolean;
  poste?: string;
  permissions?: string[];
  invite?: boolean;
  compteCree?: boolean;
}

// --- DONNÉES INITIALES ---
const navItems: NavItem[] = [
  { label: "Tableau de bord", icon: LayoutDashboard },
  { label: "Ventes", icon: TrendingUp },
  { label: "Achats", icon: ShoppingCart },
  { label: "Stock", icon: Package },
  { label: "Inventaire", icon: ClipboardList },
  { label: "Produits", icon: Box },
  { label: "Scan QR", icon: ScanLine },
  { label: "Clients", icon: Users },
  { label: "Fournisseurs", icon: Truck },
  { label: "Dépenses", icon: Wallet },
  { label: "Comptabilité", icon: Calculator },
  { label: "Rapports", icon: FileBarChart },
  { label: "BizPilot IA", icon: BrainCircuit },
  { label: "Tâches", icon: ClipboardCheck },
  { label: "Notifications", icon: Bell },
  { label: "Paramètres", icon: Settings },
];


const initialSalesData: SaleRecord[] = [
  { id: "1", reference: "#V-2026-1205", client: "Ahmed El Mansouri", clientEmail: "a.elmansouri@atlas-tech.ma", initials: "AE", avatarBg: "bg-blue-100 text-blue-700", date: "12 Déc 2026, 14:35", itemsCount: 3, mainProduct: "Laptop Dell Inspiron 15 + Souris Sans Fil", amount: 12450, paymentMethod: "Carte", status: "Payée" },
  { id: "2", reference: "#V-2026-1204", client: "Fatima Zahra Bennani", clientEmail: "fz.bennani@gmail.com", initials: "FB", avatarBg: "bg-emerald-100 text-emerald-700", date: "12 Déc 2026, 11:20", itemsCount: 1, mainProduct: "iPhone 15 128Go Noir", amount: 9800, paymentMethod: "Virement", status: "Payée" },
  { id: "3", reference: "#V-2026-1203", client: "Youssef Alami", clientEmail: "y.alami@marocdesign.ma", initials: "YA", avatarBg: "bg-amber-100 text-amber-700", date: "11 Déc 2026, 17:45", itemsCount: 4, mainProduct: 'Écran 27" 4K + Clavier Mécanique', amount: 5400, paymentMethod: "Virement", status: "En attente" },
  { id: "4", reference: "#V-2026-1202", client: "Salma Idrissi", clientEmail: "salma.idrissi@outlook.fr", initials: "SI", avatarBg: "bg-purple-100 text-purple-700", date: "11 Déc 2026, 15:10", itemsCount: 2, mainProduct: "Casque Bluetooth ANC + Housse", amount: 1850, paymentMethod: "Espèces", status: "Payée" },
  { id: "5", reference: "#V-2026-1201", client: "Karim Tazi", clientEmail: "k.tazi@casalogistics.ma", initials: "KT", avatarBg: "bg-rose-100 text-rose-700", date: "10 Déc 2026, 16:05", itemsCount: 5, mainProduct: "Pack Accessoires Bureau Pro", amount: 3200, paymentMethod: "Carte", status: "Annulée" },
];

const categoryPerformanceData: CategoryPerformance[] = [
  { category: "Ordinateurs", thisMonth: 58400, thisWeek: 16200, color: "#1d63ed" },
  { category: "Smartphones", thisMonth: 39200, thisWeek: 11400, color: "#3b82f6" },
  { category: "Accessoires", thisMonth: 16850, thisWeek: 5100, color: "#6366f1" },
  { category: "Services IT", thisMonth: 9200, thisWeek: 2800, color: "#10b981" },
  { category: "Réseaux", thisMonth: 4800, thisWeek: 1450, color: "#8b5cf6" },
];

const salesChannels = [
  { name: "Boutique physique", percentage: 48, amount: "61 656 DH", icon: Store, barColor: "bg-[#1d63ed]", iconBg: "bg-blue-50 text-blue-600" },
  { name: "Site E-commerce", percentage: 35, amount: "44 958 DH", icon: Globe, barColor: "bg-indigo-500", iconBg: "bg-indigo-50 text-indigo-600" },
  { name: "WhatsApp Business", percentage: 17, amount: "21 836 DH", icon: MessageCircle, barColor: "bg-emerald-500", iconBg: "bg-emerald-50 text-emerald-600" },
];

// Données 1. Achats
const initialPurchasesData: PurchaseRecord[] = [
  {
    id: "1",
    ref: "#A-2026-408",
    supplier: "Atlas Distribution Tech",
    date: "11 Déc 2026",
    deliveryDate: "12 Déc 2026",
    paymentStatus: "Payé",
    receptionStatus: "Reçue",
    lines: [
      { productName: "Laptop Dell Inspiron 15", qty: 10, unitPrice: 5400, discountPct: 5 },
      { productName: 'Écran 27" 4K UHD', qty: 5, unitPrice: 2650, discountPct: 0 },
    ],
    total: 64550,
    notes: "Livraison complète au dépôt central de Témara.",
  },
  {
    id: "2",
    ref: "#A-2026-407",
    supplier: "Maghreb Mobile Supply",
    date: "09 Déc 2026",
    deliveryDate: "14 Déc 2026",
    paymentStatus: "Partiel",
    receptionStatus: "En attente",
    lines: [{ productName: "iPhone 15 128Go Noir", qty: 10, unitPrice: 8200, discountPct: 4 }],
    total: 78720,
    notes: "Acompte de 40 000 DH viré. Solde à la réception.",
  },
  {
    id: "3",
    ref: "#A-2026-406",
    supplier: "Casa Peripherals SARL",
    date: "06 Déc 2026",
    deliveryDate: "07 Déc 2026",
    paymentStatus: "Payé",
    receptionStatus: "Reçue",
    lines: [{ productName: "Souris Sans Fil Pro", qty: 50, unitPrice: 130, discountPct: 0 }],
    total: 6500,
    notes: "Contrôle qualité validé sans anomalie.",
  },
];

// Données 2. Stock
const initialStockData: StockItem[] = [
  { id: "1", sku: "PRD-001", name: "Laptop Dell Inspiron 15", category: "Ordinateurs", current: 18, min: 10, unitCost: 5400, reorderQty: 15 },
  { id: "2", sku: "PRD-002", name: "iPhone 15 128Go Noir", category: "Smartphones", current: 4, min: 8, unitCost: 8200, reorderQty: 12 },
  { id: "3", sku: "PRD-003", name: "Souris Sans Fil Pro", category: "Accessoires", current: 0, min: 15, unitCost: 130, reorderQty: 40 },
  { id: "4", sku: "PRD-004", name: 'Écran 27" 4K UHD', category: "Ordinateurs", current: 12, min: 6, unitCost: 2650, reorderQty: 10 },
  { id: "5", sku: "PRD-005", name: "Routeur Wi-Fi 6 AX3000", category: "Réseaux", current: 3, min: 8, unitCost: 780, reorderQty: 15 },
];

const initialStockMovements: StockMovement[] = [
  { id: "m1", date: "12 Déc, 14:35", product: "Laptop Dell Inspiron 15", type: "Sortie", qty: -2, reason: "Vente #V-2026-1205" },
  { id: "m2", date: "11 Déc, 16:10", product: "Laptop Dell Inspiron 15", type: "Entrée", qty: +10, reason: "Réception Achat #A-2026-408" },
  { id: "m3", date: "10 Déc, 11:00", product: "Souris Sans Fil Pro", type: "Ajustement", qty: -1, reason: "Inventaire physique (article défectueux)" },
  { id: "m4", date: "09 Déc, 09:40", product: "iPhone 15 128Go Noir", type: "Sortie", qty: -3, reason: "Ventes boutique" },
];

// Données 3. Produits
const initialProductsData: ProductItem[] = [
  {
    id: "1",
    sku: "PRD-001",
    barcode: "6111234567890",
    name: "Laptop Dell Inspiron 15",
    category: "Ordinateurs",
    imageType: "laptop",
    description: "PC Portable Intel Core i7, 16 Go RAM, 512 Go SSD NVMe, Écran 15.6 FHD.",
    purchasePrice: 5400,
    salePrice: 6800,
    stock: 18,
    minStock: 10,
    archived: false,
    priceHistory: [
      { date: "01 Oct 2026", purchase: 5600, sale: 7100 },
      { date: "15 Nov 2026", purchase: 5400, sale: 6800 },
    ],
    movements: [
      { date: "12 Déc 2026", label: "Vente #V-2026-1205", delta: "-2" },
      { date: "11 Déc 2026", label: "Achat #A-2026-408", delta: "+10" },
    ],
  },
  {
    id: "2",
    sku: "PRD-002",
    barcode: "6111234567891",
    name: "iPhone 15 128Go Noir",
    category: "Smartphones",
    imageType: "phone",
    description: "Smartphone Apple iPhone 15, Puce A16 Bionic, Double appareil photo 48 Mpx.",
    purchasePrice: 8200,
    salePrice: 9800,
    stock: 4,
    minStock: 8,
    archived: false,
    priceHistory: [{ date: "10 Oct 2026", purchase: 8200, sale: 9800 }],
    movements: [{ date: "12 Déc 2026", label: "Vente #V-2026-1204", delta: "-1" }],
  },
  {
    id: "3",
    sku: "PRD-003",
    barcode: "6111234567892",
    name: "Souris Sans Fil Pro",
    category: "Accessoires",
    imageType: "mouse",
    description: "Souris ergonomique rechargeable Bluetooth & 2.4GHz, capteur 4000 DPI.",
    purchasePrice: 130,
    salePrice: 250,
    stock: 0,
    minStock: 15,
    archived: false,
    priceHistory: [{ date: "05 Sep 2026", purchase: 130, sale: 250 }],
    movements: [{ date: "10 Déc 2026", label: "Ajustement inventaire", delta: "-1" }],
  },
  {
    id: "4",
    sku: "PRD-004",
    barcode: "6111234567893",
    name: 'Écran 27" 4K UHD',
    category: "Ordinateurs",
    imageType: "monitor",
    description: "Moniteur IPS 27 pouces 3840x2160, USB-C 65W, HDR10.",
    purchasePrice: 2650,
    salePrice: 3400,
    stock: 12,
    minStock: 6,
    archived: false,
    priceHistory: [{ date: "12 Nov 2026", purchase: 2650, sale: 3400 }],
    movements: [{ date: "11 Déc 2026", label: "Achat #A-2026-408", delta: "+5" }],
  },
  {
    id: "5",
    sku: "PRD-005",
    barcode: "6111234567894",
    name: "Routeur Wi-Fi 6 AX3000",
    category: "Réseaux",
    imageType: "router",
    description: "Routeur Dual-Band Gigabit Wi-Fi 6 haute performance avec 4 antennes.",
    purchasePrice: 780,
    salePrice: 1150,
    stock: 3,
    minStock: 8,
    archived: false,
    priceHistory: [{ date: "20 Nov 2026", purchase: 780, sale: 1150 }],
    movements: [{ date: "08 Déc 2026", label: "Vente #V-2026-1194", delta: "-2" }],
  },
  {
    id: "6",
    sku: "PRD-006",
    barcode: "6111234567895",
    name: "Casque Bluetooth ANC Pro",
    category: "Accessoires",
    imageType: "headset",
    description: "Casque sans fil à réduction de bruit active, autonomie 35h, micro HD.",
    purchasePrice: 520,
    salePrice: 890,
    stock: 22,
    minStock: 10,
    archived: false,
    priceHistory: [{ date: "01 Déc 2026", purchase: 520, sale: 890 }],
    movements: [{ date: "11 Déc 2026", label: "Vente #V-2026-1202", delta: "-1" }],
  },
  {
    id: "7",
    sku: "PRD-007",
    barcode: "6111234567896",
    name: "MacBook Air M3 13\"",
    category: "Ordinateurs",
    imageType: "laptop",
    description: "Ordinateur portable Apple M3, 16 Go mémoire unifiée, 512 Go SSD.",
    purchasePrice: 11800,
    salePrice: 13900,
    stock: 7,
    minStock: 5,
    archived: false,
    priceHistory: [{ date: "03 Déc 2026", purchase: 11800, sale: 13900 }],
    movements: [{ date: "09 Déc 2026", label: "Achat #A-2026-405", delta: "+7" }],
  },
  {
    id: "8",
    sku: "PRD-008",
    barcode: "6111234567897",
    name: "Samsung Galaxy S24 Ultra",
    category: "Smartphones",
    imageType: "phone",
    description: "Smartphone 256Go Titane Gris, S-Pen intégré, Écran AMOLED 120Hz.",
    purchasePrice: 9400,
    salePrice: 11400,
    stock: 9,
    minStock: 6,
    archived: false,
    priceHistory: [{ date: "04 Déc 2026", purchase: 9400, sale: 11400 }],
    movements: [{ date: "10 Déc 2026", label: "Achat #A-2026-405", delta: "+9" }],
  },
];

// Données 4. Clients
const initialClientsData: ClientItem[] = [
  {
    id: "1",
    name: "Ahmed El Mansouri",
    company: "Atlas Tech SARL",
    email: "a.elmansouri@atlas-tech.ma",
    phone: "+212 6 61 24 89 10",
    address: "42 Boulevard d'Anfa, Quartier Racine",
    city: "Casablanca",
    totalPurchased: 48900,
    totalPaid: 48900,
    balanceDebt: 0,
    invoices: [
      { ref: "#V-2026-1205", date: "12 Déc 2026", amount: 12450, status: "Payée" },
      { ref: "#V-2026-1140", date: "24 Nov 2026", amount: 36450, status: "Payée" },
    ],
  },
  {
    id: "2",
    name: "Youssef Alami",
    company: "Maroc Design Studio",
    email: "y.alami@marocdesign.ma",
    phone: "+212 6 68 90 11 45",
    address: "18 Avenue Hassan II, Secteur 4",
    city: "Témara",
    totalPurchased: 34200,
    totalPaid: 28800,
    balanceDebt: 5400,
    invoices: [
      { ref: "#V-2026-1203", date: "11 Déc 2026", amount: 5400, status: "Impayée" },
      { ref: "#V-2026-1112", date: "15 Nov 2026", amount: 28800, status: "Payée" },
    ],
  },
  {
    id: "3",
    name: "Nadia Berrada",
    company: "Studio Rabat Architecture",
    email: "n.berrada@studio-rabat.ma",
    phone: "+212 6 70 18 44 21",
    address: "9 Rue Patrice Lumumba, Hassan",
    city: "Rabat",
    totalPurchased: 29700,
    totalPaid: 14800,
    balanceDebt: 14900,
    invoices: [
      { ref: "#V-2026-1200", date: "10 Déc 2026", amount: 14900, status: "Impayée" },
      { ref: "#V-2026-1098", date: "02 Nov 2026", amount: 14800, status: "Payée" },
    ],
  },
];

// Données 5. Fournisseurs
const initialSuppliersData: SupplierItem[] = [
  {
    id: "1",
    name: "Atlas Distribution Tech",
    ice: "001584920000045",
    contact: "Rachid Benali",
    email: "commandes@atlas-dist.ma",
    phone: "+212 5 22 48 90 12",
    address: "Zone Industrielle Sidi Maarouf, Lot 14",
    city: "Casablanca",
    suppliedProducts: ["Laptop Dell Inspiron 15", 'Écran 27" 4K UHD', "Stations d'accueil"],
    totalPurchased: 245000,
    totalPaid: 232500,
    debtDue: 12500,
    history: [
      { ref: "#A-2026-408", date: "11 Déc 2026", amount: 64550, status: "Payé" },
      { ref: "#A-2026-389", date: "18 Nov 2026", amount: 42000, status: "Solde 12 500 DH" },
    ],
  },
  {
    id: "2",
    name: "Maghreb Mobile Supply",
    ice: "002194830000018",
    contact: "Siham Tazi",
    email: "b2b@maghrebmobile.ma",
    phone: "+212 5 22 31 74 88",
    address: "75 Boulevard Zerktouni",
    city: "Casablanca",
    suppliedProducts: ["iPhone 15 128Go", "Samsung Galaxy S24", "AirPods Pro"],
    totalPurchased: 198000,
    totalPaid: 159280,
    debtDue: 38720,
    history: [
      { ref: "#A-2026-407", date: "09 Déc 2026", amount: 78720, status: "Partiel (38 720 DH dû)" },
    ],
  },
  {
    id: "3",
    name: "Casa Peripherals SARL",
    ice: "001849302000072",
    contact: "Omar Chraibi",
    email: "contact@casaperipherals.ma",
    phone: "+212 5 37 68 19 04",
    address: "Parc Industriel Ain Atiq",
    city: "Témara",
    suppliedProducts: ["Souris Sans Fil Pro", "Claviers Mécaniques", "Câbles & Hub USB-C"],
    totalPurchased: 54000,
    totalPaid: 54000,
    debtDue: 0,
    history: [
      { ref: "#A-2026-406", date: "06 Déc 2026", amount: 6500, status: "Payé" },
    ],
  },
];

// Données 6. Dépenses
const initialExpensesData: ExpenseItem[] = [
  { id: "1", label: "Loyer Showroom & Dépôt Témara", category: "Loyer", date: "01 Déc 2026", amount: 11000, method: "Virement", description: "Loyer mensuel Décembre 2026 + syndic", hasReceipt: true },
  { id: "2", label: "Salaires Équipe Commerciale & Logistique", category: "Salaires", date: "05 Déc 2026", amount: 24500, method: "Virement", description: "Paie mensuelle 4 collaborateurs", hasReceipt: true },
  { id: "3", label: "Facture Électricité & Fibre Optique", category: "Électricité", date: "07 Déc 2026", amount: 1850, method: "Carte", description: "Redal Électricité + IAM Fibre Pro", hasReceipt: true },
  { id: "4", label: "Livraisons Clients & Transport", category: "Transport", date: "09 Déc 2026", amount: 1450, method: "Espèces", description: "Expéditions express Casablanca / Rabat", hasReceipt: true },
  { id: "5", label: "Cartouches Imprimante & Ramettes A4", category: "Fournitures", date: "10 Déc 2026", amount: 680, method: "Espèces", description: "Fournitures administratives bureau", hasReceipt: false },
  { id: "6", label: "Entretien Climatisation Showroom", category: "Maintenance", date: "11 Déc 2026", amount: 950, method: "Carte", description: "Maintenance préventive trimestrielle", hasReceipt: true },
];

// Données 8. Notifications
const initialNotificationsData: NotificationItem[] = [
  { id: "1", title: "Rupture de stock : Souris Sans Fil Pro", description: "Stock tombé à 0 unité (seuil min : 15). Réapprovisionnement urgent requis.", time: "Il y a 8 min", category: "Stock", importance: "Critique", targetNav: "Stock", unread: true },
  { id: "2", title: "Stock faible : iPhone 15 128Go Noir", description: "Il ne reste plus que 4 unités en entrepôt (seuil min : 8).", time: "Il y a 25 min", category: "Stock", importance: "Importante", targetNav: "Stock", unread: true },
  { id: "3", title: "Nouvelle vente #V-2026-1205 enregistrée", description: "Règlement de 12 450 DH reçu de Ahmed El Mansouri par carte.", time: "Il y a 42 min", category: "Ventes", importance: "Info", targetNav: "Ventes", unread: true },
  { id: "4", title: "Échéance facture client #V-2026-1203", description: "Paiement de 5 400 DH en attente pour Youssef Alami.", time: "Il y a 2 heures", category: "Paiements", importance: "Importante", targetNav: "Clients", unread: true },
  { id: "5", title: "Achat #A-2026-407 en cours de livraison", description: "Maghreb Mobile Supply a expédié 10 iPhone 15.", time: "Hier, 17:15", category: "Achats", importance: "Info", targetNav: "Achats", unread: false },
  { id: "6", title: "Abonnement Professionnel actif", description: "Votre licence BizPilot Intelligence est valide jusqu'au 15/01/2027.", time: "10 Déc 2026", category: "Abonnement", importance: "Info", targetNav: "Paramètres", unread: false },
];

// Données 9. Employés
const initialEmployees: EmployeeMember[] = [
  { id: "1", name: "SAA Kayo Joël", email: "joel.saa@bizpilot.ma", role: "Propriétaire", active: true },
  { id: "2", name: "Meryem Benkirane", email: "m.benkirane@bizpilot.ma", role: "Comptable", active: true },
  { id: "3", name: "Hamza Ouazzani", email: "h.ouazzani@bizpilot.ma", role: "Gestionnaire Stock", active: true },
  { id: "4", name: "Salma Chraibi", email: "s.chraibi@bizpilot.ma", role: "Commercial", active: true },
];

// --- ILLUSTRATIONS PRODUITS & ROBOT ---
/** Évolution par rapport à la période précédente de même durée. */
function Variation({ v }: { v: number | null }) {
  if (v === null) return <span className="opacity-75">Nouvelle période</span>;
  const Icon = v >= 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center gap-1" title="Par rapport à la période précédente">
      <Icon className="w-3.5 h-3.5" />
      {v >= 0 ? "+" : ""}{v.toFixed(1).replace(".", ",")}%
    </span>
  );
}

function ProductThumbnail({
  type,
  customImageUrl,
  alt = "Produit",
  size = "md",
}: {
  type: ProductVisualType;
  customImageUrl?: string;
  alt?: string;
  size?: "sm" | "md" | "lg";
}) {
  const dim = size === "sm" ? "w-6 h-6" : size === "lg" ? "w-10 h-10" : "w-7 h-7";
  const imgDim = size === "sm" ? "w-full h-full" : size === "lg" ? "w-full h-full" : "w-full h-full";

  if (customImageUrl && customImageUrl.trim() !== "") {
    return (
      <img
        src={customImageUrl}
        alt={alt}
        className={`${imgDim} object-cover rounded-xl`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    );
  }

  if (type === "laptop") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <rect x="7" y="9" width="26" height="17" rx="2" fill="#334155" />
        <rect x="9" y="11" width="22" height="13" rx="1" fill="#38bdf8" />
        <path d="M4 27h32l-2 3H6l-2-3z" fill="#94a3b8" />
      </svg>
    );
  }
  if (type === "phone") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <rect x="12" y="5" width="16" height="30" rx="3.5" fill="#1e293b" />
        <rect x="13.5" y="7" width="13" height="26" rx="2.5" fill="#6366f1" />
        <rect x="17" y="8.5" width="6" height="1.5" rx="0.75" fill="#0f172a" />
      </svg>
    );
  }
  if (type === "monitor") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <rect x="5" y="7" width="30" height="20" rx="2.5" fill="#1e293b" />
        <rect x="7.5" y="9.5" width="25" height="15" rx="1" fill="#0ea5e9" />
        <rect x="17" y="27" width="6" height="5" fill="#64748b" />
        <rect x="12" y="32" width="16" height="2.5" rx="1.2" fill="#475569" />
      </svg>
    );
  }
  if (type === "router") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <line x1="12" y1="9" x2="12" y2="21" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="28" y1="9" x2="28" y2="21" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="6" y="21" width="28" height="9" rx="3" fill="#1e293b" />
        <circle cx="12" cy="25.5" r="1.5" fill="#10b981" />
        <circle cx="17" cy="25.5" r="1.5" fill="#38bdf8" />
        <circle cx="22" cy="25.5" r="1.5" fill="#38bdf8" />
      </svg>
    );
  }
  if (type === "headset") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <path d="M10 22V19C10 13.5 14.5 9 20 9C25.5 9 30 13.5 30 19V22" stroke="#334155" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="7" y="20" width="5.5" height="10" rx="2.5" fill="#2563eb" />
        <rect x="27.5" y="20" width="5.5" height="10" rx="2.5" fill="#2563eb" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={dim}>
      <rect x="13" y="8" width="14" height="24" rx="7" fill="#334155" />
      <rect x="19" y="12" width="2" height="5" rx="1" fill="#94a3b8" />
    </svg>
  );
}

function FuturisticRobotSVG() {
  return (
    <svg viewBox="0 0 180 180" className="w-40 h-40 drop-shadow-[0_10px_25px_rgba(56,189,248,0.45)]" fill="none">
      <defs>
        <linearGradient id="robotBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#dbeafe" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
        <linearGradient id="visorGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="50%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <radialGradient id="glowCyan" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="105" cy="95" r="72" fill="url(#glowCyan)" />
      <ellipse cx="105" cy="164" rx="58" ry="12" fill="#1d4ed8" opacity="0.7" />
      <ellipse cx="105" cy="161" rx="46" ry="8" fill="#60a5fa" opacity="0.5" />
      <line x1="105" y1="22" x2="105" y2="38" stroke="#93c5fd" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="105" cy="19" r="5" fill="#38bdf8" />
      <circle cx="105" cy="19" r="2.5" fill="#ffffff" />
      <rect x="62" y="56" width="8" height="20" rx="4" fill="#3b82f6" />
      <rect x="140" y="56" width="8" height="20" rx="4" fill="#3b82f6" />
      <rect x="68" y="36" width="74" height="54" rx="26" fill="url(#robotBody)" />
      <rect x="76" y="47" width="58" height="32" rx="15" fill="url(#visorGrad)" />
      <circle cx="92" cy="63" r="6" fill="#38bdf8" />
      <circle cx="90" cy="61" r="2" fill="#ffffff" />
      <circle cx="118" cy="63" r="6" fill="#38bdf8" />
      <circle cx="116" cy="61" r="2" fill="#ffffff" />
      <path d="M 99 70 Q 105 74 111 70" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M 76 96 C 76 90, 134 90, 134 96 L 128 142 C 127 148, 83 148, 82 142 Z" fill="url(#robotBody)" />
      <circle cx="105" cy="114" r="9" fill="#1e40af" />
      <circle cx="105" cy="114" r="5" fill="#38bdf8" />
      <path d="M 74 102 C 58 106, 54 122, 68 130" stroke="url(#robotBody)" strokeWidth="11" strokeLinecap="round" />
      <path d="M 136 102 C 152 106, 152 122, 138 130" stroke="url(#robotBody)" strokeWidth="11" strokeLinecap="round" />
      <path d="M 55 122 L 96 122 L 102 144 L 61 144 Z" fill="#e2e8f0" />
      <path d="M 61 144 L 116 144 L 112 149 L 57 149 Z" fill="#94a3b8" />
      <circle cx="78" cy="133" r="3" fill="#3b82f6" />
    </svg>
  );
}

// --- APPLICATION PRINCIPALE ---
export default function BizPilotApp() {
  // États Authentification (Login / Register / Authenticated)
  const [authView, setAuthView] = useState<"login" | "register" | "forgot" | "reset" | "app">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [registerForm, setRegisterForm] = useState({
    fullName: "",
    companyName: "",
    email: "",
    phone: "+212 6 ",
    password: "",
    confirmPassword: "",
  });

  const [activeNav, setActiveNav] = useState("Tableau de bord");
  const [selectedPeriod, setSelectedPeriod] = useState("Cette semaine");
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const [chartPeriod, setChartPeriod] = useState<"7 derniers jours" | "30 derniers jours">("7 derniers jours");
  const [chartDropdownOpen, setChartDropdownOpen] = useState(false);
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number>(99);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const cloudError = useCallback((msg: string) => setToastMessage(msg), []);
  const [aiModalOpen, setAiModalOpen] = useState(false);

  // États Ventes
  const cloudSales = useCloudList<SaleRecord>("ventes", cloudError);
  const salesList = cloudSales.list;
  const setSalesList = cloudSales.setList;
  const [salesSearch, setSalesSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Toutes" | SaleStatus>("Toutes");
  const [categoryPeriod, setCategoryPeriod] = useState<"Ce mois" | "Cette semaine">("Ce mois");
  const [newSaleModalOpen, setNewSaleModalOpen] = useState(false);
  const [scanSaleOpen, setScanSaleOpen] = useState(false);
  const [selectedSaleReceipt, setSelectedSaleReceipt] = useState<SaleRecord | null>(null);
  const [newSaleForm, setNewSaleForm] = useState({
    client: "",
    clientEmail: "",
    mainProduct: "Laptop Dell Inspiron 15",
    itemsCount: 1,
    amount: 8500,
    paymentMethod: "Carte" as PaymentMethod,
    status: "Payée" as SaleStatus,
  });

  // États 1. Achats
  const cloudPurchases = useCloudList<PurchaseRecord>("achats", cloudError);
  const purchasesList = cloudPurchases.list;
  const setPurchasesList = cloudPurchases.setList;
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseRecord | null>(null);
  const [newPurchaseModalOpen, setNewPurchaseModalOpen] = useState(false);
  const [purchaseSupplier, setPurchaseSupplier] = useState("Atlas Distribution Tech");
  const [purchaseLines, setPurchaseLines] = useState<PurchaseLineItem[]>([
    { productName: "Laptop Dell Inspiron 15", qty: 2, unitPrice: 5400, discountPct: 0 },
  ]);

  // États 2. Stock
  const cloudStock = useCloudList<StockItem>("stocks", cloudError);
  const stockList = cloudStock.list;
  const setStockList = cloudStock.setList;
  const cloudMovements = useCloudList<StockMovement>("mouvements_stock", cloudError);
  const stockMovements = cloudMovements.list;
  const setStockMovements = cloudMovements.setList;
  const [stockFilter, setStockFilter] = useState<"Tous" | "Disponibles" | "Stock faible" | "Rupture">("Tous");
  const [adjustModalItem, setAdjustModalItem] = useState<StockItem | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(5);
  const [adjustReason, setAdjustReason] = useState("Réapprovisionnement fournisseur");

  // États 3. Produits
  const cloudProducts = useCloudList<ProductItem>("produits", cloudError);
  const productsList = cloudProducts.list;
  const setProductsList = cloudProducts.setList;
  const [productSearch, setProductSearch] = useState("");
  const [showArchivedProducts, setShowArchivedProducts] = useState(false);
  const [productsPage, setProductsPage] = useState(1);
  const productsPerPage = 5;
  const [selectedProductSheet, setSelectedProductSheet] = useState<ProductItem | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [productForm, setProductForm] = useState({
    name: "",
    sku: "",
    barcode: "",
    category: "Ordinateurs",
    imageType: "laptop" as ProductVisualType,
    customImageUrl: "",
    description: "",
    purchasePrice: 1000,
    salePrice: 1400,
    stock: 10,
    minStock: 5,
  });

  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProductForm((prev) => ({ ...prev, customImageUrl: reader.result as string }));
        triggerToast("Image chargée avec succès !");
      }
    };
    reader.readAsDataURL(file);
  };

  // États 4. Clients
  const cloudClients = useCloudList<ClientItem>("clients", cloudError);
  const clientsList = cloudClients.list;
  const setClientsList = cloudClients.setList;
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClientSheet, setSelectedClientSheet] = useState<ClientItem | null>(null);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientItem | null>(null);
  const [clientForm, setClientForm] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    address: "",
    city: "Casablanca",
  });

  // États 5. Fournisseurs
  const cloudSuppliers = useCloudList<SupplierItem>("fournisseurs", cloudError);
  const suppliersList = cloudSuppliers.list;
  const setSuppliersList = cloudSuppliers.setList;
  const [supplierSearch, setSupplierSearch] = useState("");
  const [selectedSupplierSheet, setSelectedSupplierSheet] = useState<SupplierItem | null>(null);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierItem | null>(null);
  const [supplierForm, setSupplierForm] = useState({
    name: "",
    ice: "",
    contact: "",
    email: "",
    phone: "",
    address: "",
    city: "Casablanca",
    suppliedProducts: "",
  });

  // États 6. Dépenses
  const cloudExpenses = useCloudList<ExpenseItem>("depenses", cloudError);
  const expensesList = cloudExpenses.list;
  const setExpensesList = cloudExpenses.setList;
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<"Toutes" | ExpenseCategory>("Toutes");
  const [newExpenseModalOpen, setNewExpenseModalOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    label: "",
    category: "Fournitures" as ExpenseCategory,
    amount: 500,
    method: "Carte" as PaymentMethod,
    description: "",
    hasReceipt: true,
  });

  // États 7. Rapports
  const [reportPeriod, setReportPeriod] = useState<PeriodeRapport>("Ce mois");

  // États 8. Notifications
  const cloudNotifications = useCloudList<NotificationItem>("notifications", cloudError);
  const notificationsList = cloudNotifications.list;
  const setNotificationsList = cloudNotifications.setList;
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<"Toutes" | NotifCategory>("Toutes");
  const [notifStatusFilter, setNotifStatusFilter] = useState<"Toutes" | "Non lues" | "Critiques">("Toutes");

  // États 9. Paramètres
  const [settingsTab, setSettingsTab] = useState<"Profil" | "Entreprise" | "Équipe & Rôles" | "Journal d'audit" | "Préférences" | "Sécurité" | "Facturation">("Profil");
  const cloudEmployees = useCloudList<EmployeeMember>("employes", cloudError);
  const employeesList = cloudEmployees.list;
  const setEmployeesList = cloudEmployees.setList;
  const cloudInvoices = useCloudList<InvoiceRecord>("factures", cloudError);
  const cloudInventories = useCloudList<InventoryRecord>("inventaires", cloudError);
  const cloudLedger = useCloudList<LedgerEntry>("ecritures_comptables", cloudError);
  const cloudTasks = useCloudList<TaskItem>("taches", cloudError);
  const [myEmail, setMyEmail] = useState("");
  const [qrProduct, setQrProduct] = useState<ProductItem | null>(null);
  const [access, setAccess] = useState<Access>(NO_ACCESS);
  // Formule Super Pro validée par l'administration : BizPilot IA + Scan QR
  const [scanActif, setScanActif] = useState(false);
  // Mot de passe défini par le propriétaire : proposer de le changer à la connexion
  const [mdpPropose, setMdpPropose] = useState(false);
  const navVisible = (label: string) => canSeeNav(access, label) && ((label !== "Scan QR" && label !== "BizPilot IA") || scanActif);
  const [newEmployeeName, setNewEmployeeName] = useState("");
  const [newEmployeeEmail, setNewEmployeeEmail] = useState("");
  const [newEmployeeRole, setNewEmployeeRole] = useState<EmployeeMember["role"]>("Commercial");
  const [workspaceSettings, setWorkspaceSettings] = useState({
    ownerName: "SAA Kayo Joël",
    ownerEmail: "joel.saa@bizpilot.ma",
    ownerPhone: "+212 6 61 45 78 90",
    companyName: "BizPilot Intelligence Maroc SARL",
    ice: "002948571000083",
    address: "Avenue Mohammed V, Témara, Maroc",
    currency: "DH (MAD)",
    timezone: "Africa/Casablanca (GMT+1)",
    tvaRate: "20%",
    alertStock: true,
    alertSales: true,
    twoFactorAuth: true,
  });


  const triggerToast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("global-search-input")?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // =========================================================================
  // SUPABASE : authentification, chargement et sauvegarde des données
  // =========================================================================
  const [entrepriseId, setEntrepriseId] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const settingsReady = useRef(false);
  const cloudCollections = [
    { c: cloudSales, initial: initialSalesData },
    { c: cloudPurchases, initial: initialPurchasesData },
    { c: cloudStock, initial: initialStockData },
    { c: cloudMovements, initial: initialStockMovements },
    { c: cloudProducts, initial: initialProductsData },
    { c: cloudClients, initial: initialClientsData },
    { c: cloudSuppliers, initial: initialSuppliersData },
    { c: cloudExpenses, initial: initialExpensesData },
    { c: cloudNotifications, initial: initialNotificationsData },
    { c: cloudEmployees, initial: initialEmployees.map((e) => ({ ...e, poste: "", permissions: ROLE_PRESETS[e.role], invite: false })) },
    { c: cloudInvoices, initial: [] },
    { c: cloudInventories, initial: [] },
    { c: cloudLedger, initial: [] },
    { c: cloudTasks, initial: [] },
  ] as { c: { load: (eid: string) => Promise<unknown[]>; reset: () => void; setList: (v: never[]) => void }; initial: unknown[] }[];

  const loadWorkspace = async (userId: string): Promise<string | null> => {
    const { data: profil, error: profilError } = await supabase.from("utilisateurs").select("*").eq("id", userId).maybeSingle();
    if (profilError || !profil?.entreprise_id) {
      triggerToast("Profil BizPilot introuvable pour ce compte.");
      return null;
    }
    const eid = profil.entreprise_id as string;
    const { data: ent, error: entError } = await supabase.from("entreprises").select("*").eq("id", eid).single();
    if (entError || !ent) {
      triggerToast("Entreprise introuvable : " + (entError?.message ?? ""));
      return null;
    }
    settingsReady.current = false;
    setWorkspaceSettings((prev) => ({
      ...prev,
      ownerName: profil.nom_complet || prev.ownerName,
      ownerEmail: profil.email || prev.ownerEmail,
      ownerPhone: profil.telephone || prev.ownerPhone,
      companyName: ent.nom,
      ice: ent.ice,
      address: ent.adresse,
      currency: ent.devise,
      timezone: ent.fuseau_horaire,
      tvaRate: ent.taux_tva,
      alertStock: ent.alerte_stock,
      alertSales: ent.alerte_ventes,
      twoFactorAuth: ent.double_auth,
    }));
    const { data: acces } = await supabase.rpc("mon_acces");
    const admin = Boolean(acces?.admin_plateforme);
    const proprietaire = Boolean(acces?.proprietaire);
    if (admin) {
      // Le super administrateur a sa propre interface : aucune donnée d'entreprise n'est chargée.
      setMyEmail(String(profil.email ?? ""));
      setAccess({ loaded: true, adminPlateforme: true, proprietaire: false, role: "Super administrateur", poste: "", permissions: [] });
      setEntrepriseId(null);
      setAuthView("app");
      return (profil.nom_complet as string) || (profil.email as string);
    }
    if (ent.suspendue && !admin) {
      await supabase.auth.signOut();
      triggerToast("L'accès à cette entreprise est suspendu. Contactez l'administrateur BizPilot.");
      return null;
    }
    void supabase.auth.getUser().then(({ data }) => setMdpPropose(Boolean(data.user?.user_metadata?.doit_changer_mdp)));
    const [loaded, option] = await Promise.all([
      Promise.all(cloudCollections.map(({ c }) => c.load(eid))),
      supabase.rpc("mon_option_scan"),
    ]);
    setScanActif(Boolean((option.data as { active?: boolean } | null)?.active));
    const equipe = loaded[9] as EmployeeMember[];
    setMyEmail(String(profil.email ?? ""));
    const moi = equipe.find((e) => e.email.toLowerCase() === String(profil.email).toLowerCase());
    setAccess({
      loaded: true,
      adminPlateforme: admin,
      proprietaire,
      role: proprietaire ? "Propriétaire" : moi?.role ?? "Employé",
      poste: moi?.poste ?? "",
      permissions: proprietaire ? [] : moi && moi.active ? moi.permissions ?? [] : [],
    });
    if (proprietaire && ent.demo_initialisee && equipe.some((e) => !e.invite && (!e.permissions || e.permissions.length === 0))) {
      cloudEmployees.setList(equipe.map((e) => (!e.invite && (!e.permissions || e.permissions.length === 0) ? { ...e, permissions: ROLE_PRESETS[e.role] } : e)));
    }
    if (!ent.demo_initialisee && proprietaire) {
      // Premier accès : on remplit l'espace avec les données de démonstration de la maquette.
      cloudCollections.forEach(({ c, initial }, i) => {
        if (loaded[i].length === 0) c.setList(initial as never[]);
      });
      await supabase.from("entreprises").update({ demo_initialisee: true }).eq("id", eid);
    }
    setEntrepriseId(eid);
    setAuthView("app");
    setTimeout(() => { settingsReady.current = true; }, 0);
    return (profil.nom_complet as string) || (profil.email as string);
  };

  useEffect(() => {
    if (!supabaseConfigured) return;
    // Lien de confirmation d'email du type https://site/?token_hash=…&type=email :
    // vérifié ici via le relais /sb, sans passer par supabase.co (bloqué dans certains pays).
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get("token_hash");
    if (tokenHash) {
      const type = (params.get("type") || "email") as "email" | "signup" | "recovery" | "invite" | "magiclink" | "email_change";
      window.history.replaceState(null, "", window.location.pathname);
      void supabase.auth.verifyOtp({ token_hash: tokenHash, type }).then(({ data, error }) => {
        if (error || !data.session) return triggerToast(type === "recovery" ? "Lien de réinitialisation invalide ou expiré : demandez-en un nouveau." : "Lien de confirmation invalide ou expiré. Reconnectez-vous ou réinscrivez-vous.");
        if (type === "recovery") return setAuthView("reset");
        triggerToast("Email confirmé !");
        void loadWorkspace(data.session.user.id);
      });
      return;
    }
    // Lien « mot de passe oublié » au format par défaut de Supabase (#…&type=recovery)
    if (window.location.hash.includes("type=recovery")) {
      setAuthView("reset");
      void supabase.auth.getSession().then(() => window.history.replaceState(null, "", window.location.pathname));
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) void loadWorkspace(data.session.user.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sauvegarde automatique des paramètres (profil + entreprise)
  useEffect(() => {
    if (!entrepriseId || !settingsReady.current) return;
    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getUser();
      const ws = workspaceSettings;
      const [a, b] = await Promise.all([
        supabase.from("entreprises").update({
          nom: ws.companyName, ice: ws.ice, adresse: ws.address, devise: ws.currency,
          fuseau_horaire: ws.timezone, taux_tva: ws.tvaRate, alerte_stock: ws.alertStock,
          alerte_ventes: ws.alertSales, double_auth: ws.twoFactorAuth,
        }).eq("id", entrepriseId),
        data.user
          ? supabase.from("utilisateurs").update({ nom_complet: ws.ownerName, telephone: ws.ownerPhone }).eq("id", data.user.id)
          : Promise.resolve({ error: null }),
      ]);
      if (a.error || b.error) triggerToast("Enregistrement des paramètres échoué.");
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceSettings, entrepriseId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseConfigured) return triggerToast("Supabase n'est pas configuré (frontend/.env.local).");
    setAuthBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
    if (error || !data.user) {
      setAuthBusy(false);
      return triggerToast(error?.message === "Invalid login credentials" ? "Email ou mot de passe incorrect." : error?.message === "Email not confirmed" ? "Confirmez d'abord votre email (lien reçu par mail)." : /fetch|network|load failed/i.test(error?.message ?? "") ? "Serveur injoignable : vérifiez votre connexion Internet puis réessayez." : "Connexion impossible : " + (error?.message ?? ""));
    }
    const name = await loadWorkspace(data.user.id);
    setAuthBusy(false);
    if (name) triggerToast(`Bienvenue, ${name} !`);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (registerForm.password !== registerForm.confirmPassword) {
      triggerToast("Les mots de passe ne correspondent pas !");
      return;
    }
    if (!supabaseConfigured) return triggerToast("Supabase n'est pas configuré (frontend/.env.local).");
    setAuthBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: registerForm.email.trim(),
      password: registerForm.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: registerForm.fullName.trim(),
          company_name: registerForm.companyName.trim(),
          phone: registerForm.phone.trim(),
        },
      },
    });
    if (error || !data.user) {
      setAuthBusy(false);
      return triggerToast("Inscription impossible : " + (error?.message ?? ""));
    }
    if (!data.session) {
      setAuthBusy(false);
      setLoginEmail(registerForm.email.trim());
      setAuthView("login");
      return triggerToast("Compte créé ! Confirmez votre email puis connectez-vous.");
    }
    await loadWorkspace(data.user.id);
    setAuthBusy(false);
    triggerToast("Compte BizPilot créé avec succès !");
  };  const envoyerLienReset = async () => {
    if (!loginEmail.trim()) return triggerToast("Saisissez d'abord votre email, puis cliquez sur « Mot de passe oublié ? ».");
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail.trim(), { redirectTo: window.location.origin });
    if (error) return triggerToast(/after|seconds|rate/i.test(error.message) ? "Un email vient déjà d'être envoyé. Patientez une minute avant de réessayer." : `Envoi impossible : ${error.message}`);
    triggerToast("Un lien de réinitialisation a été envoyé à votre email.");
  };



  const handleLogout = async () => {
    await supabase.auth.signOut();
    settingsReady.current = false;
    setEntrepriseId(null);
    setScanActif(false);
    setMdpPropose(false);
    cloudCollections.forEach(({ c }) => c.reset());
    setAccess(NO_ACCESS);
    setLoginPassword("");
    setAuthView("login");
    triggerToast("Vous avez été déconnecté.");
  };

  useEffect(() => {
    if (access.loaded && !navVisible(activeNav)) {
      setActiveNav(navItems.find((n) => navVisible(n.label))?.label ?? "Paramètres");
    }
  }, [access, activeNav, scanActif]);

  // Suspension immédiate et droits modifiés : vérifiés toutes les 15 s (et au retour sur l'onglet).
  useEffect(() => {
    if (!access.loaded || access.proprietaire || access.adminPlateforme) return;
    const check = async () => {
      const { data, error } = await supabase.rpc("mon_statut");
      if (error || !data) return;
      const st = data as { actif: boolean; entreprise_suspendue: boolean; permissions: string[] };
      if (!st.actif || st.entreprise_suspendue) {
        await handleLogout();
        triggerToast(st.entreprise_suspendue ? "L'accès à cette entreprise est suspendu." : "Votre accès a été suspendu par le propriétaire.");
        return;
      }
      setAccess((prev) => (JSON.stringify(prev.permissions) === JSON.stringify(st.permissions) ? prev : { ...prev, permissions: st.permissions }));
    };
    const id = window.setInterval(check, 15000);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(id); window.removeEventListener("focus", onFocus); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access.loaded, access.proprietaire, access.adminPlateforme]);

  const deleteProduct = (prod: ProductItem) => {
    if (!window.confirm(`Supprimer définitivement « ${prod.name} » du catalogue ? Cette action est enregistrée dans le journal d'audit.`)) return;
    setProductsList(productsList.filter((p) => p.id !== prod.id));
    if (selectedProductSheet?.id === prod.id) setSelectedProductSheet(null);
    triggerToast(`Produit « ${prod.name} » supprimé`);
  };

  const companyInfo = {
    companyName: workspaceSettings.companyName,
    ice: workspaceSettings.ice,
    address: workspaceSettings.address,
    ownerPhone: workspaceSettings.ownerPhone,
    ownerEmail: workspaceSettings.ownerEmail,
    tvaRate: workspaceSettings.tvaRate,
    currency: workspaceSettings.currency,
  };

  const unreadNotifCount = notificationsList.filter((n) => n.unread).length;

  // Filtrage Ventes
  const filteredSales = salesList.filter((sale) => {
    const matchesStatus = statusFilter === "Toutes" || sale.status === statusFilter;
    const q = salesSearch.toLowerCase().trim();
    return (
      matchesStatus &&
      (!q ||
        sale.reference.toLowerCase().includes(q) ||
        sale.client.toLowerCase().includes(q) ||
        sale.mainProduct.toLowerCase().includes(q))
    );
  });

  const handleCreateSale = (e: React.FormEvent) => {
    e.preventDefault();
    const clientName = newSaleForm.client.trim() || "Client comptoir";
    const parts = clientName.split(" ");
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : clientName.slice(0, 2).toUpperCase();
    const created: SaleRecord = {
      id: String(Date.now()),
      reference: `#V-2026-${1206 + salesList.length}`,
      client: clientName,
      clientEmail: newSaleForm.clientEmail.trim(),
      initials,
      avatarBg: "bg-blue-100 text-blue-700",
      date: formatFrDate(new Date(), true),
      itemsCount: Number(newSaleForm.itemsCount) || 1,
      mainProduct: newSaleForm.mainProduct.trim(),
      amount: Number(newSaleForm.amount) || 0,
      paymentMethod: newSaleForm.paymentMethod,
      status: newSaleForm.status,
    };
    setSalesList([created, ...salesList]);
    setNewSaleModalOpen(false);
    triggerToast(`Vente ${created.reference} enregistrée !`);
  };

  const handleExportCSV = () => {
    const headers = ["Reference,Client,Date,Articles,Montant (DH),Paiement,Statut"];
    const rows = filteredSales.map(
      (s) => `"${s.reference}","${s.client}","${s.date}",${s.itemsCount},${s.amount},"${s.paymentMethod}","${s.status}"`
    );
    const encodedUri = encodeURI("data:text/csv;charset=utf-8," + [headers, ...rows].join("\n"));
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "bizpilot_ventes_2026.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast("Export CSV téléchargé !");
  };

  const buildSmoothPath = (points: ChartPoint[]) => {
    if (points.length === 0) return "";
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midX = (p0.x + p1.x) / 2;
      d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  // ---- Tableau de bord : chiffres calculés sur les données réelles de l'entreprise ----
  const monnaie = workspaceSettings.currency.split(" (")[0] || "DH";
  const sansCentimes = /FCFA|XAF|XOF/.test(workspaceSettings.currency);
  const fmtMontant = (n: number) => `${(sansCentimes ? Math.round(n) : n).toLocaleString("fr-FR", { maximumFractionDigits: sansCentimes ? 0 : 2 })} ${monnaie}`;
  const periodeTdb = selectedPeriod as Periode;
  const statsTdb = useMemo(() => kpis(salesList, expensesList, productsList, periodeTdb), [salesList, expensesList, productsList, periodeTdb]);
  const courbeTdb = useMemo(() => courbe(salesList, chartPeriod === "7 derniers jours" ? 7 : 30, fmtMontant),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [salesList, chartPeriod, workspaceSettings.currency]);
  const topTdb = useMemo(() => topProduits(salesList, productsList, periodeTdb), [salesList, productsList, periodeTdb]);
  const repartitionTdb = useMemo(() => repartition(salesList, periodeTdb), [salesList, periodeTdb]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const activitesTdb = useMemo(() => calcActivites(salesList, stockMovements, fmtMontant), [salesList, stockMovements, workspaceSettings.currency]);
  const ventesCartes = useMemo(() => cartesVentes(salesList), [salesList]);
  const rapportData = useMemo(() => rapport(salesList, purchasesList, expensesList, productsList, reportPeriod), [salesList, purchasesList, expensesList, productsList, reportPeriod]);
  const fmtVar = (v: number | null) => (v === null ? "Nouvelle période" : `${v >= 0 ? "+" : ""}${v.toFixed(1).replace(".", ",")}%`);
  const lignesRapport = (): [string, string, string][] => [
    ["Ventes", fmtMontant(rapportData.ventes), fmtVar(rapportData.varVentes)],
    ["Achats fournisseurs", fmtMontant(rapportData.achats), fmtVar(rapportData.varAchats)],
    ["Dépenses et charges", fmtMontant(rapportData.depenses), fmtVar(rapportData.varDepenses)],
    ["Bénéfice net", fmtMontant(rapportData.benefice), fmtVar(rapportData.varBenefice)],
    ["Valeur du stock (prix d'achat)", fmtMontant(rapportData.stockValeur), `${rapportData.stockUnites} unités`],
    ["Créances clients (ventes en attente)", fmtMontant(rapportData.creances), `${rapportData.nbCreances} vente(s)`],
  ];
  const exporterRapport = async (format: "excel" | "pdf") => {
    const titre = `Rapport ${reportPeriod.toLowerCase()} – ${workspaceSettings.companyName}`;
    const marges = rapportData.topMarges.map((m) => [m.name, m.qty, fmtMontant(m.unitaire), fmtMontant(m.marge)]);
    const fichier = `rapport-${reportPeriod.replace(/\s+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;
    if (format === "excel") {
      await exportExcel(`${fichier}.xlsx`, [
        { name: "Synthèse", rows: [["Indicateur", "Montant", "Évolution / détail"], ...lignesRapport()] },
        { name: "Marges par produit", rows: [["Produit", "Quantité vendue", "Marge par unité", "Marge totale"], ...marges] },
      ]);
    } else {
      await exportPdf({
        title: titre,
        subtitle: `Édité le ${new Date().toLocaleDateString("fr-FR")}`,
        company: workspaceSettings.companyName,
        sections: [
          { title: "Synthèse", head: ["Indicateur", "Montant", "Évolution / détail"], body: lignesRapport(), numeric: [1] },
          ...(marges.length ? [{ title: "Produits les plus rentables", head: ["Produit", "Qté", "Marge / unité", "Marge totale"], body: marges, numeric: [1, 2, 3] }] : []),
        ],
      }, `${fichier}.pdf`);
    }
    triggerToast(`Rapport ${format === "excel" ? "Excel" : "PDF"} téléchargé.`);
  };
  const currentChartPoints = courbeTdb.points;
  const activePoint = currentChartPoints[Math.min(hoveredPointIndex, currentChartPoints.length - 1)];
  const smoothLinePath = buildSmoothPath(currentChartPoints);
  const smoothAreaPath = `${smoothLinePath} L ${currentChartPoints[currentChartPoints.length - 1].x} 180 L ${currentChartPoints[0].x} 180 Z`;

  // =========================================================================
  // ÉCRANS AUTHENTIFICATION : LOGIN & REGISTER
  // =========================================================================
  if (authView === "reset") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        {toastMessage && (
          <div role="status" className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 bg-[#07193d] text-white px-4 py-3 rounded-xl shadow-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-sm font-medium">{toastMessage}</span>
          </div>
        )}
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Nouveau mot de passe</h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">Choisissez le mot de passe que vous utiliserez désormais.</p>
          <PasswordForm toast={triggerToast} submitLabel="Enregistrer et continuer" onDone={() => {
            void supabase.auth.getSession().then(({ data }) => {
              if (data.session) void loadWorkspace(data.session.user.id);
              else setAuthView("login");
            });
          }} />
        </div>
      </div>
    );
  }

  if (authView === "login" || authView === "register") {
    return (
      <div className="min-h-screen bg-[#f4f7fe] flex flex-col lg:flex-row font-sans text-slate-800 relative">
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#07193d] text-white px-4 py-3 rounded-xl shadow-xl border border-blue-400/30">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-medium">{toastMessage}</span>
          </div>
        )}

        {/* PANNEAU GAUCHE : IDENTITÉ VISUELLE BIZPILOT */}
        <div className="lg:w-[46%] bg-gradient-to-br from-[#07193d] via-[#091f4d] to-[#1a56db] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00c6ff] via-[#1d63ed] to-[#0044cc] flex items-center justify-center shadow-lg shadow-blue-500/30">
                <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
                  <path
                    d="M10 7H20C23.5 7 26 9.2 26 12.2C26 14.5 24.4 16.3 22.2 17C25 17.7 27 19.8 27 22.8C27 26.3 24.1 29 20 29H10V23.5H19.2C20.7 23.5 21.7 22.7 21.7 21.5C21.7 20.3 20.7 19.5 19.2 19.5H13V15.2H18.6C20 15.2 20.9 14.4 20.9 13.3C20.9 12.2 20 11.5 18.6 11.5H10V7Z"
                    fill="white"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold leading-none tracking-tight text-white">BizPilot</h1>
                <p className="text-sm font-medium text-blue-200 leading-tight mt-0.5">Intelligence</p>
              </div>
            </div>

            <div className="mt-12 max-w-md">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-cyan-200 text-xs font-semibold mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Plateforme de gestion intelligente</span>
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                Transformez vos données en décisions intelligentes
              </h2>
              <p className="text-sm text-blue-100/85 mt-4 leading-relaxed">
                Pilotez vos ventes, achats, stocks, clients, fournisseurs et finances depuis une seule interface moderne et intuitive.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-10 flex items-center justify-between gap-4 bg-white/10 border border-white/15 rounded-2xl p-4 backdrop-blur-sm">
            <div className="space-y-1">
              <p className="text-xs font-bold text-cyan-200">Assistant IA intégré</p>
              <p className="text-xs text-blue-100">Prévisions de chiffre d&apos;affaires et alertes automatiques de rupture de stock.</p>
            </div>
            <div className="shrink-0 scale-75 -my-6 -mr-4">
              <FuturisticRobotSVG />
            </div>
          </div>
        </div>

        {/* PANNEAU DROIT : FORMULAIRE LOGIN OU REGISTER */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-9 shadow-xl shadow-slate-200/70 border border-slate-100">
            {/* Switch Login / Register */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-7">
              <button
                type="button"
                onClick={() => setAuthView("login")}
                className={`py-2 rounded-lg text-xs font-bold transition ${
                  authView === "login" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Connexion
              </button>
              <button
                type="button"
                onClick={() => setAuthView("register")}
                className={`py-2 rounded-lg text-xs font-bold transition ${
                  authView === "register" ? "bg-white text-blue-600 shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Créer un compte
              </button>
            </div>

            {authView === "login" ? (
              <form
                onSubmit={handleLogin}
                className="space-y-4"
              >
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Bon retour parmi nous 👋</h3>
                  <p className="text-xs text-slate-500 mt-1">Connectez-vous pour accéder à votre espace BizPilot</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Adresse email professionnelle</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nom@entreprise.ma"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">Mot de passe</label>
                    <button
                      type="button"
                      onClick={() => void envoyerLienReset()}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between text-xs text-slate-600 cursor-pointer pt-1">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="accent-blue-600 rounded"
                    />
                    <span>Se souvenir de moi</span>
                  </span>
                </label>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] hover:opacity-95 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition cursor-pointer"
                >
                  Se connecter au tableau de bord
                </button>

                <p className="text-center text-xs text-slate-500 pt-2">
                  Pas encore de compte ?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthView("register")}
                    className="font-bold text-blue-600 hover:underline"
                  >
                    Inscrivez-vous gratuitement
                  </button>
                </p>
              </form>
            ) : (
              <form
                onSubmit={handleRegister}
                className="space-y-3.5"
              >
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Créer votre espace 🚀</h3>
                  <p className="text-xs text-slate-500 mt-1">Démarrez votre essai Professionnel en quelques secondes</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nom complet *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.fullName}
                      onChange={(e) => setRegisterForm({ ...registerForm, fullName: e.target.value })}
                      placeholder="Ex: SAA Kayo Joël"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nom de l&apos;entreprise *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.companyName}
                      onChange={(e) => setRegisterForm({ ...registerForm, companyName: e.target.value })}
                      placeholder="Ex: Atlas Tech SARL"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email professionnel *</label>
                    <input
                      type="email"
                      required
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      placeholder="contact@entreprise.ma"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Téléphone</label>
                    <input
                      type="text"
                      value={registerForm.phone}
                      onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })}
                      placeholder="+212 6 00 00 00 00"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mot de passe *</label>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      placeholder="Min. 6 caractères"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Confirmer *</label>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={registerForm.confirmPassword}
                      onChange={(e) => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                      placeholder="Répéter le mot de passe"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] hover:opacity-95 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition cursor-pointer mt-1"
                >
                  Créer mon compte BizPilot
                </button>

                <p className="text-center text-xs text-slate-500 pt-1">
                  Vous avez déjà un compte ?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthView("login")}
                    className="font-bold text-blue-600 hover:underline"
                  >
                    Se connecter
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ===== INTERFACE SUPER ADMINISTRATEUR (séparée de celle des entreprises) =====
  if (access.adminPlateforme) {
    return (
      <div className="min-h-screen bg-[#f4f7fe] font-sans text-slate-800">
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#07193d] text-white px-4 py-3 rounded-xl shadow-xl border border-blue-400/30">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-medium">{toastMessage}</span>
          </div>
        )}
        <header className="bg-[#07193d] text-white px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1d63ed] to-[#1a56db] flex items-center justify-center"><Shield className="w-5 h-5" /></div>
            <div>
              <p className="font-extrabold leading-tight">BizPilot · Console super admin</p>
              <p className="text-[11px] text-blue-200">Gestion de la plateforme SaaS — aucun accès aux données des entreprises</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden sm:block text-blue-100">{myEmail}</span>
            <button onClick={handleLogout} className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 font-semibold flex items-center gap-1.5"><LogOutIcon className="w-3.5 h-3.5" />Déconnexion</button>
          </div>
        </header>
        <PlatformAdminPage toast={triggerToast} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f4f7fe] font-sans text-slate-800 relative overflow-x-hidden">
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#07193d] text-white px-4 py-3 rounded-xl shadow-xl border border-blue-400/30">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-medium">{toastMessage}</span>
        </div>
      )}

      {/* MODAL IA BIZPILOT */}
      {aiModalOpen && (
        <SuperProUpgrade
          proprietaire={access.proprietaire}
          toast={triggerToast}
          onClose={() => setAiModalOpen(false)}
          onOpenIa={() => { setAiModalOpen(false); setActiveNav("BizPilot IA"); }}
        />
      )}

      {/* MOBILE SIDEBAR OVERLAY */}
      {mobileMenuOpen && (
        <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden" />
      )}

      {/* ================= SIDEBAR (IDENTIQUE SUR TOUTES LES PAGES) ================= */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] shrink-0 bg-gradient-to-b from-[#07193d] via-[#091f4d] to-[#061433] text-white flex flex-col justify-between p-5 select-none transition-transform duration-300 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00c6ff] via-[#1d63ed] to-[#0044cc] flex items-center justify-center shadow-lg shadow-blue-500/30">
                <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
                  <path
                    d="M10 7H20C23.5 7 26 9.2 26 12.2C26 14.5 24.4 16.3 22.2 17C25 17.7 27 19.8 27 22.8C27 26.3 24.1 29 20 29H10V23.5H19.2C20.7 23.5 21.7 22.7 21.7 21.5C21.7 20.3 20.7 19.5 19.2 19.5H13V15.2H18.6C20 15.2 20.9 14.4 20.9 13.3C20.9 12.2 20 11.5 18.6 11.5H10V7Z"
                    fill="white"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-[19px] font-bold leading-none tracking-tight text-white">BizPilot</h1>
                <p className="text-[15px] font-medium text-blue-100 leading-tight mt-0.5">Intelligence</p>
              </div>
            </div>
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-[11px] text-slate-300/80 mb-6 leading-relaxed">
            Transformez vos données en décisions intelligentes
          </p>

          <nav className="space-y-1">
            {navItems.filter((item) => navVisible(item.label)).map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.label;
              const dynamicBadge = item.label === "Notifications" ? unreadNotifCount : item.badge;
              return (
                <button
                  key={item.label}
                  onClick={() => {
                    setActiveNav(item.label);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-white shadow-md shadow-blue-950/60"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-[17px] h-[17px] ${isActive ? "text-white" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </div>
                  {dynamicBadge ? (
                    <span className="bg-rose-500 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
                      {dynamicBadge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 rounded-2xl bg-[#0c2352]/90 border border-blue-400/20 p-4 backdrop-blur-sm">
          <div className="flex items-start gap-3 mb-3.5">
            <div className="w-8 h-8 rounded-full bg-amber-400/20 flex items-center justify-center shrink-0 mt-0.5">
              <Crown className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-snug">Votre abonnement Professionnel</p>
              <p className="text-[11px] text-slate-400 mt-1">Expire le 15/01/2027</p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveNav("Paramètres");
              setSettingsTab("Facturation");
            }}
            className="w-full py-2 rounded-xl bg-[#16336e] hover:bg-[#1e428a] text-xs font-semibold text-white transition border border-blue-400/15"
          >
            Gérer mon abonnement
          </button>
          <button
            onClick={() => {
              void handleLogout();
            }}
            className="mt-2.5 w-full py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 transition flex items-center justify-center gap-2 border border-rose-400/20"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* ================= MAIN CONTENT ================= */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* TOP HEADER (IDENTIQUE SUR TOUTES LES PAGES) */}
        <header className="h-20 px-4 sm:px-8 flex items-center justify-between gap-4 border-b border-slate-200/60 bg-white/40 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="global-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    triggerToast(`Recherche globale : "${searchQuery}"`);
                  }
                }}
                placeholder="Rechercher une fonctionnalité...  (Ctrl + K)"
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white border border-slate-200/80 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 shadow-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-5">
            <button
              onClick={() => setActiveNav("Notifications")}
              className="relative p-2 rounded-full hover:bg-white transition"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5 text-slate-600" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <div className="h-6 w-[1px] bg-slate-200" />

            <button
              onClick={() => {
                setActiveNav("Paramètres");
                setSettingsTab("Profil");
              }}
              className="flex items-center gap-3 cursor-pointer text-left"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-slate-800 to-slate-600 text-white font-bold flex items-center justify-center text-sm shadow-sm overflow-hidden border-2 border-white">
                <svg viewBox="0 0 40 40" className="w-full h-full">
                  <rect width="40" height="40" fill="#cbd5e1" />
                  <circle cx="20" cy="15" r="7" fill="#5c3a21" />
                  <path d="M8 38 C8 29, 32 29, 32 38" fill="#1e293b" />
                  <path d="M17 24 L20 31 L23 24 Z" fill="#ffffff" />
                </svg>
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-bold text-slate-800 leading-tight">{workspaceSettings.ownerName}</p>
                <p className="text-xs text-slate-500">{roleLabel(access)}</p>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        </header>

        {access.proprietaire && (
          <WarningsBanner entrepriseId={entrepriseId} onOpen={() => { setActiveNav("Paramètres"); setSettingsTab("Facturation"); }} />
        )}

        {/* ===================================================================== */}
        {/* 0. PAGE TABLEAU DE BORD (AFFICHÉE UNIQUEMENT QUAND activeNav === "Tableau de bord") */}
        {/* ===================================================================== */}
        {activeNav === "Tableau de bord" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight">
                  Bonjour, {workspaceSettings.ownerName} 👋
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Voici un aperçu de votre activité aujourd&apos;hui
                </p>
              </div>

              <div className="relative self-start sm:self-auto">
                <button
                  onClick={() => setPeriodDropdownOpen(!periodDropdownOpen)}
                  title="Période des chiffres, du top produits et de la répartition"
                  className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-xs sm:text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 transition cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span>{selectedPeriod}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>
                {periodDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-44 rounded-xl bg-white shadow-lg border border-slate-100 py-1.5 z-20">
                    {["Aujourd'hui", "Cette semaine", "Ce mois-ci", "Cette année"].map((period) => (
                      <button
                        key={period}
                        onClick={() => {
                          setSelectedPeriod(period);
                          setPeriodDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2 text-xs font-medium hover:bg-blue-50 ${
                          selectedPeriod === period ? "text-blue-600 font-bold bg-blue-50/60" : "text-slate-600"
                        }`}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2b95ff] via-[#1279f5] to-[#005ce6] p-5 text-white shadow-lg shadow-blue-500/20">
                <div className="flex items-start gap-3.5 relative z-10">
                  <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-blue-100">Chiffre d&apos;affaires</p>
                    <p className="text-2xl font-extrabold mt-1 tracking-tight">{fmtMontant(statsTdb.ca)}</p>
                    <div className="flex items-center gap-1 text-xs font-semibold text-cyan-200 mt-2">
                      <Variation v={statsTdb.varCa} />
                    </div>
                  </div>
                </div>
                <svg className="absolute bottom-0 right-0 w-40 h-16 opacity-35" viewBox="0 0 160 64" fill="none">
                  <path d="M0 50 C 30 50, 48 24, 80 34 C 112 44, 130 12, 160 18 L 160 64 L 0 64 Z" fill="url(#waveBlue)" />
                  <defs>
                    <linearGradient id="waveBlue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800 shadow-xs border border-emerald-200/60">
                <div className="flex items-start gap-3.5 relative z-10">
                  <div className="w-11 h-11 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <Coins className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-600">Bénéfice net</p>
                    <p className={`text-2xl font-extrabold mt-1 tracking-tight ${statsTdb.benefice < 0 ? "text-rose-700" : "text-slate-900"}`}>{fmtMontant(statsTdb.benefice)}</p>
                    <div className={`flex items-center gap-1 text-xs font-bold mt-2 ${(statsTdb.varBenefice ?? 0) < 0 ? "text-rose-700" : "text-emerald-700"}`} title="Ventes − coût d'achat des produits vendus par scan − dépenses">
                      <Variation v={statsTdb.varBenefice} />
                    </div>
                  </div>
                </div>
                <svg className="absolute bottom-0 right-0 w-40 h-16 opacity-50" viewBox="0 0 160 64" fill="none">
                  <path d="M0 50 Q 38 25, 76 38 T 160 18" stroke="#059669" strokeWidth="2.5" fill="none" />
                </svg>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#d9e0ff] to-[#c8d3fe] p-5 text-slate-800 shadow-xs border border-indigo-200/60">
                <div className="flex items-start gap-3.5 relative z-10">
                  <div className="w-11 h-11 rounded-full bg-indigo-500/15 flex items-center justify-center shrink-0">
                    <ShoppingCart className="w-5 h-5 text-indigo-700" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-600">Ventes</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight">{statsTdb.nb}</p>
                    <div className={`flex items-center gap-1 text-xs font-bold mt-2 ${(statsTdb.varNb ?? 0) < 0 ? "text-rose-700" : "text-emerald-700"}`}>
                      <Variation v={statsTdb.varNb} />
                    </div>
                  </div>
                </div>
                <svg className="absolute bottom-0 right-0 w-40 h-16 opacity-50" viewBox="0 0 160 64" fill="none">
                  <path d="M0 50 Q 38 28, 76 38 T 160 18" stroke="#2563eb" strokeWidth="2.5" fill="none" />
                </svg>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800 shadow-xs border border-orange-200/70">
                <AlertTriangle className="w-5 h-5 text-orange-500 absolute top-4 right-4" />
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-orange-500/20 flex items-center justify-center shrink-0">
                    <Box className="w-5 h-5 text-orange-700" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-600">Stock faible</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight">
                      {String(stockList.filter((s) => s.current <= s.min).length).padStart(2, "0")} produits
                    </p>
                    <button
                      onClick={() => setActiveNav("Stock")}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/75 hover:bg-white text-xs font-semibold text-orange-700 transition shadow-2xs"
                    >
                      <span>Voir détails</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* CHART + RECENT ACTIVITY */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <FileBarChart className="w-5 h-5 text-blue-600" />
                    <h3 className="text-base font-bold text-slate-800">Évolution des ventes</h3>
                    <span className="text-xs text-slate-400">{fmtMontant(courbeTdb.total)}</span>
                  </div>
                  <div className="relative">
                    <button
                      onClick={() => setChartDropdownOpen(!chartDropdownOpen)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <span>{chartPeriod}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {chartDropdownOpen && (
                      <div className="absolute right-0 mt-1.5 w-40 rounded-xl bg-white shadow-lg border border-slate-100 py-1 z-20">
                        {(["7 derniers jours", "30 derniers jours"] as const).map((opt) => (
                          <button
                            key={opt}
                            onClick={() => {
                              setChartPeriod(opt);
                              setChartDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-xs font-medium hover:bg-blue-50 ${
                              chartPeriod === opt ? "text-blue-600 font-bold" : "text-slate-600"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative w-full pt-4">
                  <svg viewBox="0 0 610 212" className="w-full h-auto overflow-visible">
                    <defs>
                      <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    {courbeTdb.graduations.map((row) => (
                      <g key={row.label}>
                        <text x="38" y={row.y + 4} textAnchor="end" className="fill-slate-400 text-[11px]">{row.label}</text>
                        <line x1="55" y1={row.y} x2="585" y2={row.y} stroke="#f1f5f9" strokeWidth="1" />
                      </g>
                    ))}
                    <line x1={activePoint.x} y1={activePoint.y} x2={activePoint.x} y2={180} stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />
                    <path d={smoothAreaPath} fill="url(#chartFill)" />
                    <path d={smoothLinePath} fill="none" stroke="#1d63ed" strokeWidth="3" />
                    <g transform={`translate(${activePoint.x}, ${Math.max(16, activePoint.y - 26)})`}>
                      <rect x="-42" y="-13" width="84" height="25" rx="8" fill="#e8f0fe" />
                      <text x="0" y="3" textAnchor="middle" className="fill-slate-800 text-[11px] font-bold">{activePoint.formatted}</text>
                    </g>
                    {currentChartPoints.map((pt, idx) => {
                      const isSelected = idx === hoveredPointIndex;
                      return (
                        <g key={idx} className="cursor-pointer" onMouseEnter={() => setHoveredPointIndex(idx)} onClick={() => setHoveredPointIndex(idx)}>
                          <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                          <circle cx={pt.x} cy={pt.y} r={isSelected ? 6 : currentChartPoints.length > 7 ? 2.5 : 4.5} fill="#1d63ed" stroke="#ffffff" strokeWidth={currentChartPoints.length > 7 ? 1.5 : 2.5} />
                          <text x={pt.x} y="202" textAnchor="middle" className={`text-[11px] ${isSelected ? "fill-blue-600 font-bold" : "fill-slate-500 font-medium"}`}>{pt.day}</text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-blue-600" />
                    <h3 className="text-base font-bold text-slate-800">Activité récente</h3>
                  </div>
                  <button onClick={() => setActiveNav("Ventes")} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                    <span>Voir tout</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-4">
                  {activitesTdb.length === 0 && <p className="text-sm text-slate-400">Aucune activité pour le moment : vos ventes et mouvements de stock apparaîtront ici.</p>}
                  {activitesTdb.map((act) => {
                    const Icon = act.type === "vente" ? ShoppingCart : Box;
                    return (
                      <div key={act.id} className="flex items-center justify-between gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className={`w-10 h-10 rounded-full ${act.type === "vente" ? "bg-emerald-50" : "bg-blue-50"} flex items-center justify-center shrink-0`}>
                            <Icon className={`w-4 h-4 ${act.type === "vente" ? "text-emerald-600" : "text-blue-600"}`} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800 truncate">{act.title}</p>
                            <p className="text-xs text-slate-500 truncate">{act.subtitle}</p>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400 whitespace-nowrap">{act.time}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* TOP PRODUITS + RÉPARTITION + AI BANNER */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500" />
                    <h3 className="text-base font-bold text-slate-800">Top produits</h3>
                  </div>
                  <button onClick={() => setActiveNav("Produits")} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                    <span>Voir tout</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-4">
                  {topTdb.length === 0 && <p className="text-sm text-slate-400">Aucune vente sur la période « {selectedPeriod} ».</p>}
                  {topTdb.map((prod) => (
                      <div key={prod.rank} className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">{prod.rank}</span>
                          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                            {prod.imageType || prod.customImageUrl
                              ? <ProductThumbnail type={(prod.imageType ?? "laptop") as ProductVisualType} customImageUrl={prod.customImageUrl} alt={prod.name} />
                              : <Box className="w-5 h-5 text-slate-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">{prod.name}</p>
                            <div className="flex items-center gap-2.5 mt-1">
                              <span className="text-[11px] text-slate-400 whitespace-nowrap">{prod.qty} vendu{prod.qty > 1 ? "s" : ""}</span>
                              <div className="w-full max-w-[110px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-[#1d63ed] rounded-full" style={{ width: `${prod.progress}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-slate-800 whitespace-nowrap">{fmtMontant(prod.ca)}</span>
                      </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-3 bg-white rounded-2xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
                <h3 className="text-base font-bold text-slate-800 mb-4">Répartition par paiement</h3>
                {repartitionTdb.total === 0 ? (
                  <p className="text-sm text-slate-400 my-auto">Aucune vente sur la période « {selectedPeriod} ».</p>
                ) : (
                  <div className="flex items-center justify-between gap-4 my-auto">
                    <div className="relative w-28 h-28 shrink-0">
                      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                        {(() => {
                          const C = 2 * Math.PI * 38; let offset = 0;
                          return repartitionTdb.parts.map((part, i) => {
                            const len = (C * part.montant) / repartitionTdb.total;
                            const el = <circle key={part.label} cx="50" cy="50" r="38" fill="transparent" stroke={["#1d63ed", "#8b5cf6", "#10b981", "#f59e0b"][i % 4]} strokeWidth="12" strokeDasharray={`${len} ${C}`} strokeDashoffset={-offset} />;
                            offset += len; return el;
                          });
                        })()}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-xs font-extrabold text-slate-900 leading-tight">{Math.round(repartitionTdb.total).toLocaleString("fr-FR")}</span>
                        <span className="text-[10px] font-bold text-slate-600">{monnaie}</span>
                      </div>
                    </div>
                    <div className="space-y-3 flex-1">
                      {repartitionTdb.parts.map((part, i) => (
                        <div key={part.label} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2"><span className={`w-2.5 h-2.5 rounded-full ${["bg-[#1d63ed]", "bg-[#8b5cf6]", "bg-emerald-500", "bg-amber-500"][i % 4]}`} /><span className="text-slate-600">{part.label}</span></div>
                          <span className="font-bold text-slate-800">{part.pct}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#07193d] via-[#0d2d75] to-[#1a56db] p-6 text-white flex flex-col justify-between shadow-lg">
                <div className="relative z-10 max-w-[65%]">
                  <h3 className="text-[17px] font-extrabold leading-snug">Passez à la vitesse supérieure</h3>
                  <p className="text-xs text-blue-100/90 mt-2 leading-relaxed">
                    Activez l&apos;IA de BizPilot pour obtenir des prévisions précises et des conseils personnalisés.
                  </p>
                  <button
                    onClick={() => (scanActif ? setActiveNav("BizPilot IA") : setAiModalOpen(true))}
                    className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1d63ed] hover:bg-blue-500 text-xs font-bold text-white shadow-md shadow-blue-950/50 transition cursor-pointer"
                  >
                    <span>{scanActif ? "Ouvrir BizPilot IA" : "Passer à Super Pro"}</span>
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="absolute -right-2 -bottom-2 pointer-events-none">
                  <FuturisticRobotSVG />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* PAGE VENTES (AFFICHÉE UNIQUEMENT QUAND activeNav === "Ventes")       */}
        {/* ===================================================================== */}
        {activeNav === "Ventes" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            {/* Modales Ventes */}
            {scanSaleOpen && (
              <SaleScanModal
                entrepriseId={entrepriseId}
                products={productsList}
                currency={workspaceSettings.currency}
                onClose={() => setScanSaleOpen(false)}
                onValidated={() => {
                  if (!entrepriseId) return;
                  void cloudSales.load(entrepriseId);
                  void cloudProducts.load(entrepriseId);
                  void cloudStock.load(entrepriseId);
                  void cloudMovements.load(entrepriseId);
                }}
                toast={triggerToast}
              />
            )}
            {newSaleModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between mb-5">
                    <h4 className="text-base font-bold text-slate-900">Nouvelle vente</h4>
                    <button onClick={() => setNewSaleModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <form onSubmit={handleCreateSale} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du client <span className="font-normal text-slate-400">(facultatif)</span></label>
                        <input
                          type="text"
                          placeholder="Client comptoir"
                          value={newSaleForm.client}
                          onChange={(e) => setNewSaleForm({ ...newSaleForm, client: e.target.value })}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Email client <span className="font-normal text-slate-400">(facultatif)</span></label>
                        <input
                          type="email"
                          value={newSaleForm.clientEmail}
                          onChange={(e) => setNewSaleForm({ ...newSaleForm, clientEmail: e.target.value })}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Produit(s)</label>
                      <input
                        type="text"
                        required
                        value={newSaleForm.mainProduct}
                        onChange={(e) => setNewSaleForm({ ...newSaleForm, mainProduct: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Articles</label>
                        <input
                          type="number"
                          min={1}
                          value={newSaleForm.itemsCount}
                          onChange={(e) => setNewSaleForm({ ...newSaleForm, itemsCount: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Montant (DH)</label>
                        <input
                          type="number"
                          min={1}
                          value={newSaleForm.amount}
                          onChange={(e) => setNewSaleForm({ ...newSaleForm, amount: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Paiement</label>
                        <select
                          value={newSaleForm.paymentMethod}
                          onChange={(e) => setNewSaleForm({ ...newSaleForm, paymentMethod: e.target.value as PaymentMethod })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                        >
                          <option value="Carte">Carte</option>
                          <option value="Espèces">Espèces</option>
                          <option value="Virement">Virement</option>
                        </select>
                      </div>
                    </div>
                    <div className="pt-3 flex justify-end gap-2">
                      <button type="button" onClick={() => setNewSaleModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">Annuler</button>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Valider la vente</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {selectedSaleReceipt && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h4 className="text-base font-bold text-slate-900">Reçu {selectedSaleReceipt.reference}</h4>
                    <button onClick={() => setSelectedSaleReceipt(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="py-4 space-y-2.5 text-xs">
                    <div className="flex justify-between"><span className="text-slate-500">Client :</span><span className="font-bold">{selectedSaleReceipt.client}</span></div>
                    {selectedSaleReceipt.lignes?.length ? (
                      <table className="w-full">
                        <thead><tr className="text-slate-500 text-left"><th className="font-medium">Produit</th><th className="font-medium text-center">Qté</th><th className="font-medium text-right">P.U.</th><th className="font-medium text-right">Total</th></tr></thead>
                        <tbody>{selectedSaleReceipt.lignes.map((l, i) => (
                          <tr key={i}><td>{l.name}</td><td className="text-center">{l.qty}</td><td className="text-right">{Number(l.unitPrice).toLocaleString("fr-FR")}</td><td className="text-right">{(Number(l.total) || l.qty * l.unitPrice).toLocaleString("fr-FR")}</td></tr>
                        ))}</tbody>
                      </table>
                    ) : (
                      <div className="flex justify-between"><span className="text-slate-500">Articles ({selectedSaleReceipt.itemsCount}) :</span><span>{selectedSaleReceipt.mainProduct}</span></div>
                    )}
                    <div className="flex justify-between"><span className="text-slate-500">Paiement :</span><span>{selectedSaleReceipt.paymentMethod}</span></div>
                    <div className="flex justify-between pt-2 border-t font-bold text-sm"><span>Total TTC :</span><span className="text-blue-600">{selectedSaleReceipt.amount.toLocaleString("fr-FR")} {workspaceSettings.currency.split(" (")[0]}</span></div>
                  </div>
                  <div className="pb-4">
                    <InvoicePanel sale={selectedSaleReceipt} invoices={cloudInvoices.list} setInvoices={cloudInvoices.setList} company={companyInfo} toast={triggerToast} sellerName={workspaceSettings.ownerName} />
                  </div>
                  <div className="flex justify-end">
                    <button onClick={() => setSelectedSaleReceipt(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Fermer</button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Gestion des Ventes</h2>
                <p className="text-sm text-slate-500 mt-0.5">Suivez vos commandes, factures et performances commerciales</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 self-start">
                <button onClick={handleExportCSV} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Download className="w-4 h-4 text-slate-500" />
                  <span>Exporter CSV</span>
                </button>
                {can(access, "Ventes", "ajouter") && (
                  <button onClick={() => (scanActif ? setScanSaleOpen(true) : setAiModalOpen(true))}
                    title={scanActif ? "Vente par scan QR" : "Option Super Pro"} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md ${scanActif ? "bg-emerald-600 text-white shadow-emerald-500/25" : "bg-slate-200 text-slate-600 shadow-none"}`}>
                    <ScanLine className="w-4 h-4" />
                    <span>Vente par scan{!scanActif && " · Super Pro"}</span>
                  </button>
                )}
                <button onClick={() => setNewSaleModalOpen(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md shadow-blue-500/25">
                  <Plus className="w-4 h-4" />
                  <span>Nouvelle vente</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-lg shadow-blue-500/20">
                <p className="text-xs text-blue-100">Ventes du mois (hors annulées)</p>
                <p className="text-2xl font-extrabold mt-1">{fmtMontant(ventesCartes.ca)}</p>
                <p className="text-xs text-cyan-200 mt-2 font-semibold">{ventesCartes.varCa === null ? "Premier mois" : `${fmtVar(ventesCartes.varCa)} vs mois dernier`}</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800">
                <p className="text-xs text-slate-600">Panier moyen</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{fmtMontant(ventesCartes.panier)}</p>
                <p className={`text-xs mt-2 font-bold ${(ventesCartes.varPanier ?? 0) < 0 ? "text-rose-700" : "text-emerald-700"}`}>{fmtVar(ventesCartes.varPanier)}</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#d9e0ff] to-[#c8d3fe] p-5 text-slate-800">
                <p className="text-xs text-slate-600">Ventes payées ce mois</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{ventesCartes.payees}</p>
                <p className={`text-xs mt-2 font-bold ${(ventesCartes.varPayees ?? 0) < 0 ? "text-rose-700" : "text-emerald-700"}`}>{fmtVar(ventesCartes.varPayees)}</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800">
                <p className="text-xs text-slate-600">En attente de paiement ({ventesCartes.nbAttente})</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{fmtMontant(ventesCartes.attente)}</p>
                <button onClick={() => setStatusFilter("En attente")} className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/80 text-xs font-semibold text-orange-700">
                  <span>Filtrer les impayés</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-base font-bold text-slate-800">Performance des ventes par catégorie</h3>
                  <div className="inline-flex rounded-xl bg-slate-100 p-1">
                    {(["Ce mois", "Cette semaine"] as const).map((period) => (
                      <button
                        key={period}
                        onClick={() => setCategoryPeriod(period)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold ${categoryPeriod === period ? "bg-white text-blue-600 shadow-2xs" : "text-slate-500"}`}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  {categoryPerformanceData.map((item) => {
                    const val = categoryPeriod === "Ce mois" ? item.thisMonth : item.thisWeek;
                    const max = categoryPeriod === "Ce mois" ? 65000 : 18000;
                    return (
                      <div key={item.category}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700">{item.category}</span>
                          <span className="font-bold text-slate-900">{val.toLocaleString("fr-FR")} DH</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, (val / max) * 100)}%`, backgroundColor: item.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <h3 className="text-base font-bold text-slate-800 mb-5">Canaux de vente</h3>
                <div className="space-y-4">
                  {salesChannels.map((ch) => {
                    const Icon = ch.icon;
                    return (
                      <div key={ch.name}>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-lg ${ch.iconBg} flex items-center justify-center`}><Icon className="w-3.5 h-3.5" /></div>
                            <span className="text-xs font-bold text-slate-800">{ch.name}</span>
                          </div>
                          <span className="text-xs font-extrabold">{ch.percentage}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${ch.barColor}`} style={{ width: `${ch.percentage}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <h3 className="text-base font-bold text-slate-800">Historique des ventes</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="Rechercher référence, client..."
                    className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  />
                  <div className="inline-flex bg-slate-100 p-1 rounded-xl">
                    {(["Toutes", "Payée", "En attente", "Annulée"] as const).map((tab) => (
                      <button
                        key={tab}
                        onClick={() => setStatusFilter(tab)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold ${statusFilter === tab ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"}`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                      <th className="pb-3">Référence</th>
                      <th className="pb-3">Client</th>
                      <th className="pb-3">Date</th>
                      <th className="pb-3">Articles</th>
                      <th className="pb-3">Montant</th>
                      <th className="pb-3">Paiement</th>
                      <th className="pb-3">Statut</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-slate-50">
                        <td className="py-3.5 font-bold text-blue-600">{sale.reference}</td>
                        <td className="py-3.5 font-bold text-slate-800">{sale.client}</td>
                        <td className="py-3.5 text-slate-500">{sale.date}</td>
                        <td className="py-3.5">{sale.itemsCount} art.</td>
                        <td className="py-3.5 font-extrabold text-slate-900">{sale.amount.toLocaleString("fr-FR")} DH</td>
                        <td className="py-3.5">{sale.paymentMethod}</td>
                        <td className="py-3.5">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            sale.status === "Payée" ? "bg-emerald-50 text-emerald-700" : sale.status === "En attente" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"
                          }`}>
                            {sale.status}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <button onClick={() => setSelectedSaleReceipt(sale)} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white font-semibold">
                            Voir reçu
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 1. PAGE ACHATS                                                        */}
        {/* ===================================================================== */}
        {activeNav === "Achats" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            {/* Modal Nouvel Achat multi-produits avec remises */}
            {newPurchaseModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">Enregistrer un nouvel achat</h4>
                      <p className="text-xs text-slate-500">Sélectionnez un fournisseur, ajoutez plusieurs produits et appliquez des remises</p>
                    </div>
                    <button onClick={() => setNewPurchaseModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Fournisseur *</label>
                      <select
                        value={purchaseSupplier}
                        onChange={(e) => setPurchaseSupplier(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {suppliersList.map((s) => (
                          <option key={s.id} value={s.name}>{s.name} ({s.city})</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">Lignes de produits</label>
                        <button
                          type="button"
                          onClick={() =>
                            setPurchaseLines([
                              ...purchaseLines,
                              { productName: "Souris Sans Fil Pro", qty: 10, unitPrice: 130, discountPct: 0 },
                            ])
                          }
                          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter un produit</span>
                        </button>
                      </div>

                      {purchaseLines.map((line, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                          <div className="col-span-5">
                            <input
                              type="text"
                              value={line.productName}
                              onChange={(e) => {
                                const updated = [...purchaseLines];
                                updated[idx].productName = e.target.value;
                                setPurchaseLines(updated);
                              }}
                              placeholder="Nom du produit"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                          </div>
                          <div className="col-span-2">
                            <input
                              type="number"
                              min={1}
                              value={line.qty}
                              onChange={(e) => {
                                const updated = [...purchaseLines];
                                updated[idx].qty = Number(e.target.value);
                                setPurchaseLines(updated);
                              }}
                              title="Quantité"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              min={1}
                              value={line.unitPrice}
                              onChange={(e) => {
                                const updated = [...purchaseLines];
                                updated[idx].unitPrice = Number(e.target.value);
                                setPurchaseLines(updated);
                              }}
                              title="Prix unitaire DH"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                          </div>
                          <div className="col-span-2 flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={90}
                              value={line.discountPct}
                              onChange={(e) => {
                                const updated = [...purchaseLines];
                                updated[idx].discountPct = Number(e.target.value);
                                setPurchaseLines(updated);
                              }}
                              title="Remise %"
                              className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            {purchaseLines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setPurchaseLines(purchaseLines.filter((_, i) => i !== idx))}
                                className="text-rose-500 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <span className="text-xs text-slate-500">Total net après remises :</span>
                      <span className="text-lg font-extrabold text-blue-600">
                        {purchaseLines
                          .reduce((sum, l) => sum + l.qty * l.unitPrice * (1 - l.discountPct / 100), 0)
                          .toLocaleString("fr-FR")}{" "}
                        DH
                      </span>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button onClick={() => setNewPurchaseModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">
                        Annuler
                      </button>
                      <button
                        onClick={() => {
                          const total = Math.round(
                            purchaseLines.reduce((sum, l) => sum + l.qty * l.unitPrice * (1 - l.discountPct / 100), 0)
                          );
                          const created: PurchaseRecord = {
                            id: String(Date.now()),
                            ref: `#A-2026-${409 + purchasesList.length}`,
                            supplier: purchaseSupplier,
                            date: formatFrDate(new Date()),
                            deliveryDate: formatFrDate(new Date(Date.now() + 4 * 86400000)),
                            paymentStatus: "À régler",
                            receptionStatus: "En attente",
                            lines: purchaseLines,
                            total,
                            notes: "Commande enregistrée depuis BizPilot.",
                          };
                          setPurchasesList([created, ...purchasesList]);
                          setNewPurchaseModalOpen(false);
                          triggerToast(`Achat ${created.ref} enregistré (${total.toLocaleString("fr-FR")} DH)`);
                        }}
                        className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm"
                      >
                        Enregistrer l&apos;achat
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Fiche détaillée Achat */}
            {selectedPurchase && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">Fiche Achat {selectedPurchase.ref}</h4>
                      <p className="text-xs text-slate-500">Fournisseur : {selectedPurchase.supplier}</p>
                    </div>
                    <button onClick={() => setSelectedPurchase(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="py-4 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl">
                      <div><span className="text-slate-400 block">Date commande</span><span className="font-bold">{selectedPurchase.date}</span></div>
                      <div><span className="text-slate-400 block">Livraison prévue</span><span className="font-bold">{selectedPurchase.deliveryDate}</span></div>
                      <div><span className="text-slate-400 block">Statut paiement</span><span className="font-bold text-blue-600">{selectedPurchase.paymentStatus}</span></div>
                      <div><span className="text-slate-400 block">Réception marchandise</span><span className="font-bold text-emerald-600">{selectedPurchase.receptionStatus}</span></div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-700 mb-1.5">Détail des articles commandés :</p>
                      <div className="space-y-1.5">
                        {selectedPurchase.lines.map((l, i) => (
                          <div key={i} className="flex justify-between p-2 rounded-lg border border-slate-100">
                            <span>{l.qty}x {l.productName} {l.discountPct > 0 ? `(-${l.discountPct}%)` : ""}</span>
                            <span className="font-bold">{Math.round(l.qty * l.unitPrice * (1 - l.discountPct / 100)).toLocaleString("fr-FR")} DH</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <p className="text-slate-500 italic">Note : {selectedPurchase.notes}</p>
                    <div className="flex justify-between pt-2 border-t text-sm font-extrabold">
                      <span>Total Dépensé :</span>
                      <span className="text-blue-600">{selectedPurchase.total.toLocaleString("fr-FR")} DH</span>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    {selectedPurchase.receptionStatus !== "Reçue" && (
                      <button
                        onClick={() => {
                          setPurchasesList(purchasesList.map((p) => p.id === selectedPurchase.id ? { ...p, receptionStatus: "Reçue", paymentStatus: "Payé" } : p));
                          setSelectedPurchase(null);
                          triggerToast(`Réception et paiement confirmés pour ${selectedPurchase.ref}`);
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        Confirmer réception complète
                      </button>
                    )}
                    <button onClick={() => setSelectedPurchase(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Fermer</button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Achats & Approvisionnements</h2>
                <p className="text-sm text-slate-500">Gérez les achats effectués, commandes en attente, fournisseurs et réceptions</p>
              </div>
              <button
                onClick={() => setNewPurchaseModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 self-start"
              >
                <Plus className="w-4 h-4" />
                <span>Enregistrer un nouvel achat</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-md">
                <p className="text-xs text-blue-100">Montant total dépensé</p>
                <p className="text-2xl font-extrabold mt-1">
                  {purchasesList.reduce((s, p) => s + p.total, 0).toLocaleString("fr-FR")} DH
                </p>
                <p className="text-xs text-cyan-200 mt-2">{purchasesList.length} commandes enregistrées</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800">
                <p className="text-xs text-slate-600">Achats réceptionnés</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {purchasesList.filter((p) => p.receptionStatus === "Reçue").length} commandes
                </p>
                <p className="text-xs font-semibold text-emerald-700 mt-2">Marchandises intégrées en stock</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800">
                <p className="text-xs text-slate-600">Commandes en attente</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {purchasesList.filter((p) => p.receptionStatus !== "Reçue").length} commande(s)
                </p>
                <p className="text-xs font-semibold text-orange-700 mt-2">Suivi livraison fournisseur actif</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 overflow-x-auto">
              <h3 className="text-base font-bold text-slate-800 mb-4">Historique des commandes fournisseurs</h3>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                    <th className="pb-3">Réf. Achat</th>
                    <th className="pb-3">Fournisseur</th>
                    <th className="pb-3">Date / Livraison</th>
                    <th className="pb-3">Montant</th>
                    <th className="pb-3">Paiement</th>
                    <th className="pb-3">Réception</th>
                    <th className="pb-3 text-right">Fiche détaillée</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchasesList.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 font-bold text-blue-600">{p.ref}</td>
                      <td className="py-3.5 font-bold text-slate-800">{p.supplier}</td>
                      <td className="py-3.5 text-slate-500">{p.date} → {p.deliveryDate}</td>
                      <td className="py-3.5 font-extrabold text-slate-900">{p.total.toLocaleString("fr-FR")} DH</td>
                      <td className="py-3.5">
                        <span className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                          p.paymentStatus === "Payé" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}>
                          {p.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                          p.receptionStatus === "Reçue" ? "bg-blue-50 text-blue-700" : "bg-orange-50 text-orange-700"
                        }`}>
                          {p.receptionStatus}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          onClick={() => setSelectedPurchase(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white font-semibold transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Détails</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 2. PAGE STOCK                                                         */}
        {/* ===================================================================== */}
        {activeNav === "Stock" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            {/* Modal Ajustement de Stock */}
            {adjustModalItem && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold text-slate-900">Ajustement de stock : {adjustModalItem.name}</h4>
                    <button onClick={() => setAdjustModalItem(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="space-y-4 text-xs">
                    <p className="text-slate-500">Quantité actuelle : <strong className="text-slate-900">{adjustModalItem.current} unités</strong></p>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Variation (+ entrée / - sortie)</label>
                      <input
                        type="number"
                        value={adjustDelta}
                        onChange={(e) => setAdjustDelta(Number(e.target.value))}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Motif du mouvement</label>
                      <input
                        type="text"
                        value={adjustReason}
                        onChange={(e) => setAdjustReason(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button onClick={() => setAdjustModalItem(null)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold">Annuler</button>
                      <button
                        onClick={() => {
                          const newQty = Math.max(0, adjustModalItem.current + adjustDelta);
                          setStockList(stockList.map((s) => s.id === adjustModalItem.id ? { ...s, current: newQty } : s));
                          setStockMovements([
                            {
                              id: String(Date.now()),
                              date: formatFrDate(new Date(), true),
                              product: adjustModalItem.name,
                              type: adjustDelta >= 0 ? "Entrée" : "Ajustement",
                              qty: adjustDelta,
                              reason: adjustReason,
                            },
                            ...stockMovements,
                          ]);
                          setAdjustModalItem(null);
                          triggerToast(`Stock mis à jour (${newQty} unités)`);
                        }}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold"
                      >
                        Appliquer l&apos;ajustement
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Surveillance & Gestion des Stocks</h2>
                <p className="text-sm text-slate-500">Valeur totale du stock, niveaux disponibles, alertes et mouvements d&apos;entrée/sortie</p>
              </div>
              <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 self-start">
                {(["Tous", "Disponibles", "Stock faible", "Rupture"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStockFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${stockFilter === tab ? "bg-blue-600 text-white" : "text-slate-600"}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 Indicateurs Stock */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#2b95ff] to-[#005ce6] p-5 text-white shadow-md">
                <p className="text-xs text-blue-100">Valeur totale du stock</p>
                <p className="text-2xl font-extrabold mt-1">
                  {stockList.reduce((sum, i) => sum + i.current * i.unitCost, 0).toLocaleString("fr-FR")} DH
                </p>
                <p className="text-xs text-cyan-200 mt-2">Valorisation au coût d&apos;achat</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800">
                <p className="text-xs text-slate-600">Produits disponibles</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {stockList.filter((i) => i.current > i.min).length} références
                </p>
                <p className="text-xs text-emerald-700 font-bold mt-2">Niveau optimal</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800">
                <p className="text-xs text-slate-600">Stocks faibles</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {stockList.filter((i) => i.current > 0 && i.current <= i.min).length} produits
                </p>
                <p className="text-xs text-orange-700 font-bold mt-2">Réapprovisionnement conseillé</p>
              </div>
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-slate-800">
                <p className="text-xs text-rose-600 font-semibold">Ruptures de stock</p>
                <p className="text-2xl font-extrabold text-rose-700 mt-1">
                  {stockList.filter((i) => i.current === 0).length} produit(s)
                </p>
                <p className="text-xs text-rose-600 mt-2 font-medium">Intervention immédiate requise</p>
              </div>
            </div>

            {/* État des stocks + Mouvements récents */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white rounded-2xl p-6 shadow-xs border border-slate-100 overflow-x-auto">
                <h3 className="text-base font-bold text-slate-800 mb-4">Niveaux de stock par produit</h3>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                      <th className="pb-3">SKU / Produit</th>
                      <th className="pb-3">Disponible</th>
                      <th className="pb-3">Seuil Min.</th>
                      <th className="pb-3">État</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stockList
                      .filter((item) => {
                        if (stockFilter === "Disponibles") return item.current > item.min;
                        if (stockFilter === "Stock faible") return item.current > 0 && item.current <= item.min;
                        if (stockFilter === "Rupture") return item.current === 0;
                        return true;
                      })
                      .map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                                <ProductThumbnail
                                  type={
                                    item.sku === "PRD-001"
                                      ? "laptop"
                                      : item.sku === "PRD-002"
                                      ? "phone"
                                      : item.sku === "PRD-003"
                                      ? "mouse"
                                      : item.sku === "PRD-004"
                                      ? "monitor"
                                      : "router"
                                  }
                                  size="sm"
                                />
                              </div>
                              <div>
                                <p className="font-bold text-slate-800">{item.name}</p>
                                <p className="text-[11px] text-slate-400 font-mono">{item.sku} • {item.category}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 font-extrabold text-slate-900">{item.current} u.</td>
                          <td className="py-3.5 text-slate-500">{item.min} u.</td>
                          <td className="py-3.5">
                            {item.current === 0 ? (
                              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">Rupture</span>
                            ) : item.current <= item.min ? (
                              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">Stock faible</span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">Disponible</span>
                            )}
                          </td>
                          <td className="py-3.5 text-right space-x-2">
                            <button
                              onClick={() => {
                                setAdjustModalItem(item);
                                setAdjustDelta(item.reorderQty);
                                setAdjustReason("Réapprovisionnement rapide");
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-semibold transition"
                            >
                              Ajuster
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-4 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <h3 className="text-base font-bold text-slate-800 mb-4">Mouvements d&apos;entrée & sortie</h3>
                <div className="space-y-3.5">
                  {stockMovements.map((m) => (
                    <div key={m.id} className="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-start gap-2.5">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          m.qty > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                        }`}>
                          {m.qty > 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{m.product}</p>
                          <p className="text-[11px] text-slate-500">{m.reason}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{m.date}</p>
                        </div>
                      </div>
                      <span className={`text-xs font-extrabold ${m.qty > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {m.qty > 0 ? `+${m.qty}` : m.qty}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 3. PAGE PRODUITS                                                      */}
        {/* ===================================================================== */}
        {activeNav === "Produits" && (() => {
          const filteredProducts = productsList
            .filter((p) => p.archived === showArchivedProducts)
            .filter((p) => {
              const q = productSearch.toLowerCase().trim();
              return (
                !q ||
                p.name.toLowerCase().includes(q) ||
                p.sku.toLowerCase().includes(q) ||
                p.barcode.includes(q) ||
                p.category.toLowerCase().includes(q)
              );
            });

          const featuredProducts = filteredProducts.slice(0, 4);
          const totalPages = Math.max(1, Math.ceil(filteredProducts.length / productsPerPage));
          const safePage = Math.min(productsPage, totalPages);
          const startIndex = (safePage - 1) * productsPerPage;
          const paginatedProducts = filteredProducts.slice(startIndex, startIndex + productsPerPage);

          return (
            <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
              {/* Modal Ajout / Modification Produit */}
              {productModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-base font-bold text-slate-900">
                        {editingProduct ? `Modifier : ${editingProduct.name}` : "Nouveau produit au catalogue"}
                      </h4>
                      <button onClick={() => setProductModalOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (editingProduct) {
                          setProductsList(
                            productsList.map((p) =>
                              p.id === editingProduct.id
                                ? {
                                    ...p,
                                    ...productForm,
                                    priceHistory: [
                                      { date: formatFrDate(new Date()), purchase: productForm.purchasePrice, sale: productForm.salePrice },
                                      ...p.priceHistory,
                                    ],
                                  }
                                : p
                            )
                          );
                          triggerToast("Fiche produit mise à jour !");
                        } else {
                          const created: ProductItem = {
                            id: String(Date.now()),
                            ...productForm,
                            sku: productForm.sku || `PRD-00${productsList.length + 1}`,
                            barcode: productForm.barcode || `61112345678${productsList.length + 10}`,
                            archived: false,
                            priceHistory: [{ date: formatFrDate(new Date()), purchase: productForm.purchasePrice, sale: productForm.salePrice }],
                            movements: [{ date: formatFrDate(new Date()), label: "Création fiche", delta: `+${productForm.stock}` }],
                          };
                          setProductsList([created, ...productsList]);
                          setProductsPage(1);
                          triggerToast(`Produit "${created.name}" ajouté !`);
                        }
                        setProductModalOpen(false);
                      }}
                      className="space-y-3 text-xs"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Nom du produit *</label>
                          <input required type="text" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Catégorie</label>
                          <input type="text" value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div className="col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                          <label className="block font-bold text-slate-700 mb-2">Image du produit (Importer un fichier ou coller un lien URL)</label>
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                              <ProductThumbnail
                                type={productForm.imageType}
                                customImageUrl={productForm.customImageUrl}
                                alt={productForm.name || "Aperçu"}
                                size="lg"
                              />
                            </div>
                            <div className="flex-1 w-full space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer transition">
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Choisir une image</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleProductImageUpload}
                                    className="hidden"
                                  />
                                </label>
                                {productForm.customImageUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setProductForm({ ...productForm, customImageUrl: "" })}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold"
                                  >
                                    Retirer l&apos;image
                                  </button>
                                )}
                                <select
                                  value={productForm.imageType}
                                  onChange={(e) => setProductForm({ ...productForm, imageType: e.target.value as ProductVisualType })}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600"
                                  title="Icône par défaut si aucune image"
                                >
                                  <option value="laptop">Icône : Ordinateur</option>
                                  <option value="phone">Icône : Smartphone</option>
                                  <option value="monitor">Icône : Écran</option>
                                  <option value="mouse">Icône : Souris</option>
                                  <option value="router">Icône : Routeur</option>
                                  <option value="headset">Icône : Casque</option>
                                </select>
                              </div>
                              <input
                                type="url"
                                value={productForm.customImageUrl.startsWith("data:") ? "" : productForm.customImageUrl}
                                onChange={(e) => setProductForm({ ...productForm, customImageUrl: e.target.value })}
                                placeholder="Ou collez l'URL d'une image (https://...)"
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                              />
                            </div>
                          </div>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Référence (SKU)</label>
                          <input type="text" value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Code-barres (EAN)</label>
                          <input type="text" value={productForm.barcode} onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Prix d&apos;achat (DH)</label>
                          <input type="number" value={productForm.purchasePrice} onChange={(e) => setProductForm({ ...productForm, purchasePrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Prix de vente (DH)</label>
                          <input type="number" value={productForm.salePrice} onChange={(e) => setProductForm({ ...productForm, salePrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Quantité disponible</label>
                          <input type="number" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Seuil minimum stock</label>
                          <input type="number" value={productForm.minStock} onChange={(e) => setProductForm({ ...productForm, minStock: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                        </div>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Description</label>
                        <textarea rows={2} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setProductModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold">Annuler</button>
                        <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold">Enregistrer</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Fiche détaillée Produit + Historique Prix & Mouvements */}
              {selectedProductSheet && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                          <ProductThumbnail
                            type={selectedProductSheet.imageType}
                            customImageUrl={selectedProductSheet.customImageUrl}
                            alt={selectedProductSheet.name}
                            size="lg"
                          />
                        </div>
                        <div>
                          <h4 className="text-base font-bold text-slate-900">{selectedProductSheet.name}</h4>
                          <p className="text-xs text-slate-500">Réf: {selectedProductSheet.sku} • EAN: {selectedProductSheet.barcode}</p>
                        </div>
                      </div>
                      <button onClick={() => setSelectedProductSheet(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                    </div>
                    <div className="py-4 space-y-4 text-xs">
                      <p className="text-slate-600 bg-slate-50 p-3 rounded-xl">{selectedProductSheet.description}</p>
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="p-2.5 rounded-xl border border-slate-100"><span className="text-slate-400 block">Prix Achat</span><strong className="text-sm">{selectedProductSheet.purchasePrice.toLocaleString("fr-FR")} DH</strong></div>
                        <div className="p-2.5 rounded-xl border border-slate-100"><span className="text-slate-400 block">Prix Vente</span><strong className="text-sm text-blue-600">{selectedProductSheet.salePrice.toLocaleString("fr-FR")} DH</strong></div>
                        <div className="p-2.5 rounded-xl border border-slate-100"><span className="text-slate-400 block">Stock / Min</span><strong className="text-sm">{selectedProductSheet.stock} / {selectedProductSheet.minStock}</strong></div>
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 mb-1.5">Historique des prix :</p>
                        {selectedProductSheet.priceHistory.map((ph, i) => (
                          <div key={i} className="flex justify-between py-1 border-b border-slate-100 text-slate-600">
                            <span>{ph.date}</span>
                            <span>Achat : {ph.purchase.toLocaleString("fr-FR")} DH • Vente : <strong>{ph.sale.toLocaleString("fr-FR")} DH</strong></span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 mb-1.5">Historique des mouvements :</p>
                        {selectedProductSheet.movements.map((mv, i) => (
                          <div key={i} className="flex justify-between py-1 border-b border-slate-100 text-slate-600">
                            <span>{mv.date} — {mv.label}</span>
                            <span className="font-bold text-blue-600">{mv.delta} u.</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button onClick={() => setSelectedProductSheet(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Fermer</button>
                    </div>
                  </div>
                </div>
              )}

              {/* Header de la page Produits */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">Catalogue des Produits</h2>
                  <p className="text-sm text-slate-500">Fiches produits complètes avec visuels, codes-barres, tarifs, seuils et historique</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setProductsPage(1);
                    }}
                    placeholder="Nom, réf, code-barres..."
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                  />
                  <button
                    onClick={() => {
                      setShowArchivedProducts(!showArchivedProducts);
                      setProductsPage(1);
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                      showArchivedProducts ? "bg-slate-800 text-white border-slate-800" : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {showArchivedProducts ? "Voir actifs" : "Voir archivés"}
                  </button>
                  <button
                    onClick={() => {
                      setEditingProduct(null);
                      setProductForm({
                        name: "",
                        sku: `PRD-00${productsList.length + 1}`,
                        barcode: `61112345678${productsList.length + 10}`,
                        category: "Ordinateurs",
                        imageType: "laptop",
                        customImageUrl: "",
                        description: "",
                        purchasePrice: 1200,
                        salePrice: 1650,
                        stock: 10,
                        minStock: 5,
                      });
                      setProductModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ajouter un produit</span>
                  </button>
                </div>
              </div>

              {/* 4 CARTES PRODUITS EN VEDETTE (AVEC LEUR IMAGE RESPECTIVE) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {featuredProducts.map((prod) => (
                  <div key={prod.id} className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/70 border border-slate-200/70 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
                            <ProductThumbnail
                              type={prod.imageType}
                              customImageUrl={prod.customImageUrl}
                              alt={prod.name}
                              size="lg"
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-[11px] font-bold text-slate-600">{prod.sku}</span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-mono">
                                <Barcode className="w-3.5 h-3.5" /> {prod.barcode}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900">{prod.name}</h3>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px] font-semibold shrink-0">{prod.category}</span>
                      </div>

                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{prod.description}</p>

                      <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                        <div><span className="text-slate-400 block">Achat</span><strong>{prod.purchasePrice.toLocaleString("fr-FR")} DH</strong></div>
                        <div><span className="text-slate-400 block">Vente</span><strong className="text-blue-600">{prod.salePrice.toLocaleString("fr-FR")} DH</strong></div>
                        <div><span className="text-slate-400 block">Dispo</span><strong>{prod.stock} u.</strong></div>
                        <div><span className="text-slate-400 block">Seuil min</span><strong>{prod.minStock} u.</strong></div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <button
                        onClick={() => setSelectedProductSheet(prod)}
                        className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Fiche & Historique</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingProduct(prod);
                            setProductForm({
                              name: prod.name,
                              sku: prod.sku,
                              barcode: prod.barcode,
                              category: prod.category,
                              imageType: prod.imageType,
                              customImageUrl: prod.customImageUrl || "",
                              description: prod.description,
                              purchasePrice: prod.purchasePrice,
                              salePrice: prod.salePrice,
                              stock: prod.stock,
                              minStock: prod.minStock,
                            });
                            setProductModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="Modifier"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setProductsList(productsList.map((item) => item.id === prod.id ? { ...item, archived: !item.archived } : item));
                            triggerToast(prod.archived ? "Produit restauré" : "Produit archivé");
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-700"
                          title="Archiver / Restaurer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setQrProduct(prod)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700"
                          title={`QR code (${prod.scanCount ?? 0} scans)`}
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        {can(access, "Produits", "supprimer") && <button
                          onClick={() => deleteProduct(prod)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-600"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* TABLEAU COMPLET DES PRODUITS EN BAS AVEC COLONNE IMAGE + BARRE DE PAGINATION */}
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-800">Liste complète des produits</h3>
                    <p className="text-xs text-slate-400">
                      {filteredProducts.length} produit(s) au total • Page {safePage} sur {totalPages}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                        <th className="pb-3 pr-3">Image</th>
                        <th className="pb-3">Produit & Référence</th>
                        <th className="pb-3">Catégorie</th>
                        <th className="pb-3">Prix Achat</th>
                        <th className="pb-3">Prix Vente</th>
                        <th className="pb-3">Stock</th>
                        <th className="pb-3">Statut</th>
                        <th className="pb-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedProducts.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            Aucun produit trouvé pour cette recherche.
                          </td>
                        </tr>
                      ) : (
                        paginatedProducts.map((prod) => (
                          <tr key={prod.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 pr-3">
                              <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 overflow-hidden">
                                <ProductThumbnail
                                  type={prod.imageType}
                                  customImageUrl={prod.customImageUrl}
                                  alt={prod.name}
                                  size="md"
                                />
                              </div>
                            </td>
                            <td className="py-3.5">
                              <p className="font-bold text-slate-900">{prod.name}</p>
                              <p className="text-[11px] font-mono text-slate-400">{prod.sku} • EAN {prod.barcode}</p>
                            </td>
                            <td className="py-3.5">
                              <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold text-[11px]">
                                {prod.category}
                              </span>
                            </td>
                            <td className="py-3.5 text-slate-600 font-medium">
                              {prod.purchasePrice.toLocaleString("fr-FR")} DH
                            </td>
                            <td className="py-3.5 font-extrabold text-slate-900">
                              {prod.salePrice.toLocaleString("fr-FR")} DH
                            </td>
                            <td className="py-3.5">
                              <span className="font-bold text-slate-800">{prod.stock} u.</span>
                              <span className="text-[11px] text-slate-400 block">Min: {prod.minStock}</span>
                            </td>
                            <td className="py-3.5">
                              {prod.stock === 0 ? (
                                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 font-bold text-[11px]">
                                  Rupture
                                </span>
                              ) : prod.stock <= prod.minStock ? (
                                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-bold text-[11px]">
                                  Stock faible
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                                  En stock
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => setSelectedProductSheet(prod)}
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-semibold transition"
                                  title="Voir la fiche"
                                >
                                  Fiche
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingProduct(prod);
                                    setProductForm({
                                      name: prod.name,
                                      sku: prod.sku,
                                      barcode: prod.barcode,
                                      category: prod.category,
                                      imageType: prod.imageType,
                                      customImageUrl: prod.customImageUrl || "",
                                      description: prod.description,
                                      purchasePrice: prod.purchasePrice,
                                      salePrice: prod.salePrice,
                                      stock: prod.stock,
                                      minStock: prod.minStock,
                                    });
                                    setProductModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                                  title="Modifier"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setProductsList(
                                      productsList.map((item) =>
                                        item.id === prod.id ? { ...item, archived: !item.archived } : item
                                      )
                                    );
                                    triggerToast(prod.archived ? "Produit restauré" : "Produit archivé");
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-700"
                                  title="Archiver / Restaurer"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setQrProduct(prod)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700"
                                  title={`QR code (${prod.scanCount ?? 0} scans)`}
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                </button>
                                {can(access, "Produits", "supprimer") && <button
                                  onClick={() => deleteProduct(prod)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-600"
                                  title="Supprimer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* BARRE DE PAGINATION */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <p className="text-slate-500">
                    Affichage de{" "}
                    <span className="font-bold text-slate-800">
                      {filteredProducts.length === 0 ? 0 : startIndex + 1}
                    </span>{" "}
                    à{" "}
                    <span className="font-bold text-slate-800">
                      {Math.min(startIndex + productsPerPage, filteredProducts.length)}
                    </span>{" "}
                    sur <span className="font-bold text-slate-800">{filteredProducts.length}</span> produits
                  </p>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setProductsPage((p) => Math.max(1, p - 1))}
                      disabled={safePage === 1}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      Précédent
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => setProductsPage(pageNum)}
                        className={`w-8 h-8 rounded-xl font-bold transition ${
                          safePage === pageNum
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      onClick={() => setProductsPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage === totalPages}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      Suivant
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ===================================================================== */}
        {/* 4. PAGE CLIENTS                                                       */}
        {/* ===================================================================== */}
        {activeNav === "Clients" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            {/* Modal Ajout / Modification Client */}
            {clientModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold text-slate-900">{editingClient ? "Modifier le client" : "Ajouter un nouveau client"}</h4>
                    <button onClick={() => setClientModalOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (editingClient) {
                        setClientsList(clientsList.map((c) => c.id === editingClient.id ? { ...c, ...clientForm } : c));
                        triggerToast("Informations client mises à jour");
                      } else {
                        const created: ClientItem = {
                          id: String(Date.now()),
                          ...clientForm,
                          totalPurchased: 0,
                          totalPaid: 0,
                          balanceDebt: 0,
                          invoices: [],
                        };
                        setClientsList([created, ...clientsList]);
                        triggerToast(`Client "${created.name}" ajouté !`);
                      }
                      setClientModalOpen(false);
                    }}
                    className="space-y-3 text-xs"
                  >
                    <div><label className="block font-bold mb-1">Nom complet *</label><input required type="text" value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div><label className="block font-bold mb-1">Entreprise</label><input type="text" value={clientForm.company} onChange={(e) => setClientForm({ ...clientForm, company: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block font-bold mb-1">Téléphone</label><input type="text" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                      <div><label className="block font-bold mb-1">Ville</label><input type="text" value={clientForm.city} onChange={(e) => setClientForm({ ...clientForm, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    </div>
                    <div><label className="block font-bold mb-1">Email</label><input type="email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div><label className="block font-bold mb-1">Adresse complète</label><input type="text" value={clientForm.address} onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button type="button" onClick={() => setClientModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 font-semibold">Annuler</button>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold">Enregistrer</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Fiche détaillée Client */}
            {selectedClientSheet && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{selectedClientSheet.name}</h4>
                      <p className="text-xs text-slate-500">{selectedClientSheet.company} • {selectedClientSheet.address}, {selectedClientSheet.city}</p>
                    </div>
                    <button onClick={() => setSelectedClientSheet(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="py-4 space-y-4 text-xs">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-400 block">Total Achats</span><strong className="text-sm">{selectedClientSheet.totalPurchased.toLocaleString("fr-FR")} DH</strong></div>
                      <div className="p-3 rounded-xl bg-emerald-50"><span className="text-emerald-600 block">Déjà Réglé</span><strong className="text-sm text-emerald-700">{selectedClientSheet.totalPaid.toLocaleString("fr-FR")} DH</strong></div>
                      <div className="p-3 rounded-xl bg-rose-50"><span className="text-rose-600 block">Solde / Dette</span><strong className="text-sm text-rose-700">{selectedClientSheet.balanceDebt.toLocaleString("fr-FR")} DH</strong></div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 mb-2">Historique des factures & transactions :</p>
                      {selectedClientSheet.invoices.length === 0 ? (
                        <p className="text-slate-400">Aucune facture enregistrée.</p>
                      ) : (
                        selectedClientSheet.invoices.map((inv, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 mb-1.5">
                            <div><strong className="text-blue-600">{inv.ref}</strong> <span className="text-slate-400 ml-2">{inv.date}</span></div>
                            <div className="flex items-center gap-2">
                              <strong>{inv.amount.toLocaleString("fr-FR")} DH</strong>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${inv.status === "Payée" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{inv.status}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    {selectedClientSheet.balanceDebt > 0 && (
                      <button
                        onClick={() => {
                          setClientsList(
                            clientsList.map((c) =>
                              c.id === selectedClientSheet.id
                                ? {
                                    ...c,
                                    totalPaid: c.totalPurchased,
                                    balanceDebt: 0,
                                    invoices: c.invoices.map((inv) => ({ ...inv, status: "Payée" })),
                                  }
                                : c
                            )
                          );
                          setSelectedClientSheet(null);
                          triggerToast("Règlement de la dette client enregistré !");
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        Solder la dette ({selectedClientSheet.balanceDebt.toLocaleString("fr-FR")} DH)
                      </button>
                    )}
                    <button onClick={() => setSelectedClientSheet(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Fermer</button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Portefeuille Clients</h2>
                <p className="text-sm text-slate-500">Coordonnées, adresses, historiques d&apos;achats, paiements et suivi des soldes</p>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Rechercher un client..."
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                />
                <button
                  onClick={() => {
                    setEditingClient(null);
                    setClientForm({ name: "", company: "", email: "", phone: "", address: "", city: "Casablanca" });
                    setClientModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Nouveau client</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {clientsList
                .filter((c) => {
                  const q = clientSearch.toLowerCase().trim();
                  return !q || c.name.toLowerCase().includes(q) || c.company.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
                })
                .map((client) => (
                  <div key={client.id} className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {client.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{client.name}</h3>
                            <p className="text-xs text-blue-600 font-medium">{client.company}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setEditingClient(client);
                            setClientForm({
                              name: client.name,
                              company: client.company,
                              email: client.email,
                              phone: client.phone,
                              address: client.address,
                              city: client.city,
                            });
                            setClientModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-slate-500">
                        <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {client.phone}</p>
                        <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {client.email}</p>
                        <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {client.address}, {client.city}</p>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                        <div><span className="text-slate-400 block">Achats</span><strong>{client.totalPurchased.toLocaleString("fr-FR")} DH</strong></div>
                        <div><span className="text-slate-400 block">Réglé</span><strong className="text-emerald-600">{client.totalPaid.toLocaleString("fr-FR")} DH</strong></div>
                        <div>
                          <span className="text-slate-400 block">Solde dû</span>
                          <strong className={client.balanceDebt > 0 ? "text-rose-600" : "text-slate-700"}>
                            {client.balanceDebt.toLocaleString("fr-FR")} DH
                          </strong>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedClientSheet(client)}
                      className="mt-4 w-full py-2 rounded-xl bg-slate-50 hover:bg-blue-600 text-slate-700 hover:text-white text-xs font-bold transition"
                    >
                      Consulter la fiche détaillée
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 5. PAGE FOURNISSEURS                                                  */}
        {/* ===================================================================== */}
        {activeNav === "Fournisseurs" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            {/* Modal Ajout / Modif Fournisseur */}
            {supplierModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold text-slate-900">{editingSupplier ? "Modifier fournisseur" : "Nouveau fournisseur"}</h4>
                    <button onClick={() => setSupplierModalOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const productsArr = supplierForm.suppliedProducts.split(",").map((s) => s.trim()).filter(Boolean);
                      if (editingSupplier) {
                        setSuppliersList(
                          suppliersList.map((s) =>
                            s.id === editingSupplier.id ? { ...s, ...supplierForm, suppliedProducts: productsArr } : s
                          )
                        );
                        triggerToast("Fournisseur mis à jour");
                      } else {
                        const created: SupplierItem = {
                          id: String(Date.now()),
                          ...supplierForm,
                          suppliedProducts: productsArr.length ? productsArr : ["Matériel Informatique"],
                          totalPurchased: 0,
                          totalPaid: 0,
                          debtDue: 0,
                          history: [],
                        };
                        setSuppliersList([created, ...suppliersList]);
                        triggerToast(`Fournisseur "${created.name}" ajouté !`);
                      }
                      setSupplierModalOpen(false);
                    }}
                    className="space-y-3 text-xs"
                  >
                    <div><label className="block font-bold mb-1">Raison sociale *</label><input required type="text" value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block font-bold mb-1">ICE</label><input type="text" value={supplierForm.ice} onChange={(e) => setSupplierForm({ ...supplierForm, ice: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                      <div><label className="block font-bold mb-1">Contact commercial</label><input type="text" value={supplierForm.contact} onChange={(e) => setSupplierForm({ ...supplierForm, contact: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                      <div><label className="block font-bold mb-1">Téléphone</label><input type="text" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                      <div><label className="block font-bold mb-1">Ville</label><input type="text" value={supplierForm.city} onChange={(e) => setSupplierForm({ ...supplierForm, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    </div>
                    <div><label className="block font-bold mb-1">Produits fournis (séparés par virgule)</label><input type="text" value={supplierForm.suppliedProducts} onChange={(e) => setSupplierForm({ ...supplierForm, suppliedProducts: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button type="button" onClick={() => setSupplierModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 font-semibold">Annuler</button>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold">Enregistrer</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Fiche détaillée Fournisseur */}
            {selectedSupplierSheet && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{selectedSupplierSheet.name}</h4>
                      <p className="text-xs text-slate-500">ICE: {selectedSupplierSheet.ice} • Contact: {selectedSupplierSheet.contact}</p>
                    </div>
                    <button onClick={() => setSelectedSupplierSheet(null)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="py-4 space-y-4 text-xs">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-400 block">Total Achats</span><strong>{selectedSupplierSheet.totalPurchased.toLocaleString("fr-FR")} DH</strong></div>
                      <div className="p-3 rounded-xl bg-emerald-50"><span className="text-emerald-600 block">Montant Payé</span><strong className="text-emerald-700">{selectedSupplierSheet.totalPaid.toLocaleString("fr-FR")} DH</strong></div>
                      <div className="p-3 rounded-xl bg-orange-50"><span className="text-orange-600 block">Dette à régler</span><strong className="text-orange-700">{selectedSupplierSheet.debtDue.toLocaleString("fr-FR")} DH</strong></div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 mb-1.5">Produits fournis :</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedSupplierSheet.suppliedProducts.map((sp, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold">{sp}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 mb-1.5">Historique des approvisionnements :</p>
                      {selectedSupplierSheet.history.map((h, idx) => (
                        <div key={idx} className="flex justify-between p-2 rounded-lg border border-slate-100 mb-1">
                          <span><strong className="text-blue-600">{h.ref}</strong> ({h.date})</span>
                          <span><strong>{h.amount.toLocaleString("fr-FR")} DH</strong> — {h.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    {selectedSupplierSheet.debtDue > 0 && (
                      <button
                        onClick={() => {
                          setSuppliersList(
                            suppliersList.map((s) =>
                              s.id === selectedSupplierSheet.id ? { ...s, totalPaid: s.totalPurchased, debtDue: 0 } : s
                            )
                          );
                          setSelectedSupplierSheet(null);
                          triggerToast("Règlement fournisseur enregistré !");
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        Régler la dette ({selectedSupplierSheet.debtDue.toLocaleString("fr-FR")} DH)
                      </button>
                    )}
                    <button onClick={() => setSelectedSupplierSheet(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Fermer</button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Gestion des Fournisseurs</h2>
                <p className="text-sm text-slate-500">Coordonnées, informations commerciales, produits fournis, factures et règlements</p>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={supplierSearch}
                  onChange={(e) => setSupplierSearch(e.target.value)}
                  placeholder="Rechercher fournisseur..."
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                />
                <button
                  onClick={() => {
                    setEditingSupplier(null);
                    setSupplierForm({ name: "", ice: "", contact: "", email: "", phone: "", address: "", city: "Casablanca", suppliedProducts: "" });
                    setSupplierModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajouter fournisseur</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {suppliersList
                .filter((s) => {
                  const q = supplierSearch.toLowerCase().trim();
                  return !q || s.name.toLowerCase().includes(q) || s.contact.toLowerCase().includes(q);
                })
                .map((sup) => (
                  <div key={sup.id} className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">{sup.name}</h3>
                          <p className="text-[11px] font-mono text-slate-400">ICE : {sup.ice}</p>
                        </div>
                        <button
                          onClick={() => {
                            setEditingSupplier(sup);
                            setSupplierForm({
                              name: sup.name,
                              ice: sup.ice,
                              contact: sup.contact,
                              email: sup.email,
                              phone: sup.phone,
                              address: sup.address,
                              city: sup.city,
                              suppliedProducts: sup.suppliedProducts.join(", "),
                            });
                            setSupplierModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 font-medium">Contact : {sup.contact}</p>
                      <div className="mt-2 space-y-1 text-xs text-slate-500">
                        <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {sup.phone}</p>
                        <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {sup.city}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1">
                        {sup.suppliedProducts.map((p, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">{p}</span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between text-xs mb-3">
                        <span className="text-slate-400">Dette fournisseur :</span>
                        <span className={`font-extrabold ${sup.debtDue > 0 ? "text-orange-600" : "text-emerald-600"}`}>
                          {sup.debtDue.toLocaleString("fr-FR")} DH
                        </span>
                      </div>
                      <button
                        onClick={() => setSelectedSupplierSheet(sup)}
                        className="w-full py-2 rounded-xl bg-slate-50 hover:bg-blue-600 text-slate-700 hover:text-white text-xs font-bold transition"
                      >
                        Fiche & Historique approvisionnements
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 6. PAGE DÉPENSES                                                      */}
        {/* ===================================================================== */}
        {activeNav === "Dépenses" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            {newExpenseModalOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold text-slate-900">Enregistrer une dépense</h4>
                    <button onClick={() => setNewExpenseModalOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const created: ExpenseItem = {
                        id: String(Date.now()),
                        label: expenseForm.label,
                        category: expenseForm.category,
                        date: formatFrDate(new Date()),
                        amount: Number(expenseForm.amount),
                        method: expenseForm.method,
                        description: expenseForm.description || "Charge professionnelle",
                        hasReceipt: expenseForm.hasReceipt,
                      };
                      setExpensesList([created, ...expensesList]);
                      setNewExpenseModalOpen(false);
                      triggerToast(`Dépense "${created.label}" enregistrée !`);
                    }}
                    className="space-y-3 text-xs"
                  >
                    <div><label className="block font-bold mb-1">Intitulé *</label><input required type="text" value={expenseForm.label} onChange={(e) => setExpenseForm({ ...expenseForm, label: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold mb-1">Catégorie</label>
                        <select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value as ExpenseCategory })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                          {(["Loyer", "Salaires", "Transport", "Électricité", "Fournitures", "Maintenance", "Autres"] as ExpenseCategory[]).map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div><label className="block font-bold mb-1">Montant (DH) *</label><input required type="number" min={1} value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Moyen de paiement</label>
                      <select value={expenseForm.method} onChange={(e) => setExpenseForm({ ...expenseForm, method: e.target.value as PaymentMethod })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                        <option value="Carte">Carte bancaire</option>
                        <option value="Virement">Virement</option>
                        <option value="Espèces">Espèces</option>
                      </select>
                    </div>
                    <div><label className="block font-bold mb-1">Description</label><input type="text" value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <label className="flex items-center gap-2 pt-1 cursor-pointer">
                      <input type="checkbox" checked={expenseForm.hasReceipt} onChange={(e) => setExpenseForm({ ...expenseForm, hasReceipt: e.target.checked })} className="accent-blue-600" />
                      <span>Justificatif / Facture jointe</span>
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                      <button type="button" onClick={() => setNewExpenseModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 font-semibold">Annuler</button>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold">Enregistrer</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Suivi des Dépenses</h2>
                <p className="text-sm text-slate-500">Loyer, salaires, transport, électricité, fournitures, maintenance et statistiques</p>
              </div>
              <button
                onClick={() => setNewExpenseModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-white text-xs font-bold shadow-md self-start"
              >
                <Plus className="w-4 h-4" />
                <span>Nouvelle dépense</span>
              </button>
            </div>

            {/* Statistiques & Répartition par catégorie */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#07193d] to-[#1a56db] p-6 text-white flex flex-col justify-between">
                <div>
                  <p className="text-xs text-blue-200">Total des dépenses (Décembre 2026)</p>
                  <p className="text-3xl font-extrabold mt-2">
                    {expensesList.reduce((sum, e) => sum + e.amount, 0).toLocaleString("fr-FR")} DH
                  </p>
                  <p className="text-xs text-cyan-200 mt-2">{expensesList.length} opérations enregistrées</p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/15 text-xs flex justify-between">
                  <span className="text-blue-200">Poste principal :</span>
                  <span className="font-bold">Salaires (60.6%)</span>
                </div>
              </div>

              <div className="lg:col-span-8 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <h3 className="text-base font-bold text-slate-800 mb-4">Répartition des dépenses par catégorie</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(["Salaires", "Loyer", "Électricité", "Transport", "Maintenance", "Fournitures"] as ExpenseCategory[]).map((cat) => {
                    const totalCat = expensesList.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);
                    const totalAll = expensesList.reduce((s, e) => s + e.amount, 0) || 1;
                    const pct = Math.round((totalCat / totalAll) * 100);
                    return (
                      <div key={cat}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700">{cat}</span>
                          <span className="font-bold text-slate-900">{totalCat.toLocaleString("fr-FR")} DH ({pct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Table des dépenses avec filtre */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-base font-bold text-slate-800">Journal détaillé des charges</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(["Toutes", "Loyer", "Salaires", "Transport", "Électricité", "Fournitures", "Maintenance"] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setExpenseCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        expenseCategoryFilter === cat ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                    <th className="pb-3">Dépense & Description</th>
                    <th className="pb-3">Catégorie</th>
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Paiement</th>
                    <th className="pb-3">Justificatif</th>
                    <th className="pb-3 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expensesList
                    .filter((e) => expenseCategoryFilter === "Toutes" || e.category === expenseCategoryFilter)
                    .map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50">
                        <td className="py-3.5">
                          <p className="font-bold text-slate-800">{exp.label}</p>
                          <p className="text-[11px] text-slate-400">{exp.description}</p>
                        </td>
                        <td className="py-3.5"><span className="px-2.5 py-1 rounded-full bg-slate-100 font-semibold">{exp.category}</span></td>
                        <td className="py-3.5 text-slate-500">{exp.date}</td>
                        <td className="py-3.5">{exp.method}</td>
                        <td className="py-3.5">
                          {exp.hasReceipt ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold"><FileText className="w-3.5 h-3.5" /> Reçu joint</span>
                          ) : (
                            <span className="text-slate-400">Aucun</span>
                          )}
                        </td>
                        <td className="py-3.5 text-right font-extrabold text-rose-600">-{exp.amount.toLocaleString("fr-FR")} DH</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 7. PAGE RAPPORTS                                                      */}
        {/* ===================================================================== */}
        {activeNav === "Rapports" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Rapports & Analyse Globale</h2>
                <p className="text-sm text-slate-500">Ventes, achats, stocks, dépenses, bénéfices, créances et export PDF / Excel</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200">
                  {(["Ce mois", "Trimestre", "Cette année"] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setReportPeriod(p)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${reportPeriod === p ? "bg-blue-600 text-white" : "text-slate-600"}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => void exporterRapport("excel")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Excel</span>
                </button>
                <button
                  onClick={() => void exporterRapport("pdf")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Download className="w-4 h-4" />
                  <span>Export PDF</span>
                </button>
              </div>
            </div>

            {/* 6 indicateurs synthétiques */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                { label: "Ventes", val: fmtMontant(rapportData.ventes), diff: fmtVar(rapportData.varVentes), color: "text-blue-600", neg: (rapportData.varVentes ?? 0) < 0 },
                { label: "Achats fournisseurs", val: fmtMontant(rapportData.achats), diff: fmtVar(rapportData.varAchats), color: "text-slate-800", neg: false },
                { label: "Dépenses et charges", val: fmtMontant(rapportData.depenses), diff: fmtVar(rapportData.varDepenses), color: "text-rose-600", neg: false },
                { label: "Bénéfice net", val: fmtMontant(rapportData.benefice), diff: fmtVar(rapportData.varBenefice), color: rapportData.benefice < 0 ? "text-rose-600" : "text-emerald-600", neg: (rapportData.varBenefice ?? 0) < 0 },
                { label: "Valeur du stock (prix d'achat)", val: fmtMontant(rapportData.stockValeur), diff: `${rapportData.stockUnites} unités`, color: "text-indigo-600", neg: false },
                { label: "Créances clients", val: fmtMontant(rapportData.creances), diff: `${rapportData.nbCreances} vente(s) en attente`, color: "text-amber-600", neg: false },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
                  <p className="text-xs font-semibold text-slate-400">{kpi.label}</p>
                  <div className="flex items-baseline justify-between mt-2">
                    <p className={`text-2xl font-extrabold ${kpi.color}`}>{kpi.val}</p>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${kpi.neg ? "text-rose-600 bg-rose-50" : "text-slate-600 bg-slate-100"}`}>{kpi.diff}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Produits les plus rentables & Comparatif */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <h3 className="text-base font-bold text-slate-800 mb-4">Produits les plus rentables (Marge nette)</h3>
                <div className="space-y-4 text-xs">
                  {rapportData.topMarges.length === 0 && <p className="text-slate-400">Pas encore de vente avec un prix d&apos;achat connu sur cette période. Les ventes par scan et les ventes dont le libellé est exactement le nom d&apos;un produit sont comptées.</p>}
                  {rapportData.topMarges.map((item) => (
                    <div key={item.name}>
                      <div className="flex justify-between gap-3 mb-1">
                        <span className="font-bold text-slate-800">{item.name} <span className="text-slate-400 font-normal">({item.qty} vendu{item.qty > 1 ? "s" : ""}, {fmtMontant(item.unitaire)} / u.)</span></span>
                        <span className={`font-extrabold whitespace-nowrap ${item.marge < 0 ? "text-rose-600" : "text-emerald-600"}`}>{item.marge >= 0 ? "+" : ""}{fmtMontant(item.marge)}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${item.marge < 0 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${item.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
                <h3 className="text-base font-bold text-slate-800 mb-4">Meilleures périodes commerciales</h3>
                <div className="space-y-3 text-xs">
                  {!rapportData.meilleurJour && <p className="text-slate-400">Pas encore de vente sur cette période.</p>}
                  {rapportData.meilleurJour && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 flex justify-between items-center gap-3">
                      <div><p className="font-bold text-blue-900">Meilleur jour : {rapportData.meilleurJour.nom}</p><p className="text-slate-500">{rapportData.meilleurJour.part}% du chiffre d&apos;affaires de la période</p></div>
                      <span className="font-extrabold text-blue-600 text-sm whitespace-nowrap">{fmtMontant(rapportData.meilleurJour.montant)}</span>
                    </div>
                  )}
                  {rapportData.meilleurCreneau && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center gap-3">
                      <div><p className="font-bold text-slate-800">Créneau le plus actif : {rapportData.meilleurCreneau.nom}</p><p className="text-slate-500">Selon l&apos;heure enregistrée de chaque vente</p></div>
                      <span className="font-extrabold text-slate-800 text-sm whitespace-nowrap">{rapportData.meilleurCreneau.part}% des ventes</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* PAGE TÂCHES                                                           */}
        {/* ===================================================================== */}
        {activeNav === "Tâches" && (
          <TasksPage
            tasks={cloudTasks.list}
            setTasks={cloudTasks.setList}
            employees={employeesList}
            canManage={canManageTasks(access)}
            myEmail={myEmail}
            myName={workspaceSettings.ownerName}
            toast={triggerToast}
          />
        )}

        {/* ===================================================================== */}
        {/* 8. PAGE NOTIFICATIONS                                                 */}
        {/* ===================================================================== */}
        {activeNav === "Notifications" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Centre de Notifications & Alertes</h2>
                <p className="text-sm text-slate-500">Stocks faibles, ruptures, ventes, achats, paiements, échéances et abonnement</p>
              </div>
              <button
                onClick={() => {
                  setNotificationsList(notificationsList.map((n) => ({ ...n, unread: false })));
                  triggerToast("Toutes les notifications ont été marquées comme lues");
                }}
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 self-start"
              >
                Tout marquer comme lu ({unreadNotifCount})
              </button>
            </div>

            {/* Filtres par catégorie et statut */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(["Toutes", "Stock", "Ventes", "Achats", "Paiements", "Abonnement"] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setNotifCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      notifCategoryFilter === cat ? "bg-blue-600 text-white" : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200">
                {(["Toutes", "Non lues", "Critiques"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setNotifStatusFilter(st)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${notifStatusFilter === st ? "bg-slate-900 text-white" : "text-slate-600"}`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {notificationsList
                .filter((n) => notifCategoryFilter === "Toutes" || n.category === notifCategoryFilter)
                .filter((n) => {
                  if (notifStatusFilter === "Non lues") return n.unread;
                  if (notifStatusFilter === "Critiques") return n.importance === "Critique" || n.importance === "Importante";
                  return true;
                })
                .map((notif) => (
                  <div
                    key={notif.id}
                    className={`bg-white rounded-2xl p-5 shadow-xs border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      notif.unread ? "border-blue-300 bg-blue-50/20" : "border-slate-100"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          notif.importance === "Critique"
                            ? "bg-rose-100 text-rose-600"
                            : notif.importance === "Importante"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-blue-100 text-blue-600"
                        }`}
                      >
                        <Bell className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">{notif.category}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              notif.importance === "Critique"
                                ? "bg-rose-50 text-rose-700"
                                : notif.importance === "Importante"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-50 text-slate-500"
                            }`}
                          >
                            {notif.importance}
                          </span>
                          <span className="text-[11px] text-slate-400">{notif.time}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 mt-1">{notif.title}</h4>
                        <p className="text-xs text-slate-600 mt-0.5">{notif.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {notif.unread && (
                        <button
                          onClick={() =>
                            setNotificationsList(notificationsList.map((n) => (n.id === notif.id ? { ...n, unread: false } : n)))
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                        >
                          Marquer lue
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setNotificationsList(notificationsList.map((n) => (n.id === notif.id ? { ...n, unread: false } : n)));
                          setActiveNav(notif.targetNav);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                      >
                        <span>Accéder ({notif.targetNav})</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 9. PAGE PARAMÈTRES                                                    */}
        {/* ===================================================================== */}
        {activeNav === "Inventaire" && (
          <InventoryPage
            stockList={stockList}
            setStockList={setStockList}
            stockMovements={stockMovements}
            setStockMovements={setStockMovements}
            productsList={productsList}
            setProductsList={setProductsList}
            inventories={cloudInventories.list}
            setInventories={cloudInventories.setList}
            toast={triggerToast}
            userLabel={workspaceSettings.ownerName}
            companyName={workspaceSettings.companyName}
          />
        )}

        {activeNav === "Comptabilité" && (
          <AccountingPage
            sales={salesList}
            purchases={purchasesList}
            expenses={expensesList}
            entries={cloudLedger.list}
            setEntries={cloudLedger.setList}
            tvaRate={workspaceSettings.tvaRate}
            companyName={workspaceSettings.companyName}
            companyIce={workspaceSettings.ice}
            toast={triggerToast}
          />
        )}

        {activeNav === "BizPilot IA" && (
          <IntelligencePage
            entrepriseId={entrepriseId}
            proprietaire={access.proprietaire}
            canAdd={can(access, "BizPilot IA", "ajouter")}
            canDelete={can(access, "BizPilot IA", "supprimer")}
            canEditPrices={can(access, "Produits", "modifier")}
            products={productsList}
            currency={workspaceSettings.currency}
            onApplyPrice={(id, price) => {
              setProductsList(productsList.map((p) => p.id === id
                ? { ...p, salePrice: price, priceHistory: [...(p.priceHistory ?? []), { date: formatFrDate(new Date()), purchase: p.purchasePrice, sale: price }] }
                : p));
              triggerToast("Prix de vente mis à jour.");
            }}
            toast={triggerToast}
          />
        )}

        {activeNav === "Scan QR" && (
          <ScanPage
            entrepriseId={entrepriseId}
            products={productsList}
            onScanned={() => { if (entrepriseId) { void cloudProducts.load(entrepriseId); void cloudStock.load(entrepriseId); void cloudMovements.load(entrepriseId); } }}
            toast={triggerToast}
          />
        )}
        {qrProduct && <ProductQrModal product={qrProduct} onClose={() => setQrProduct(null)} />}

        {activeNav === "Paramètres" && (
          <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Paramètres & Administration</h2>
              <p className="text-sm text-slate-500">Profil, entreprise, employés, rôles, permissions, préférences, sécurité et facturation</p>
            </div>

            {/* Sous-navigation Paramètres */}
            <div className="flex flex-wrap gap-2">
              {(["Profil", "Entreprise", "Équipe & Rôles", "Journal d'audit", "Préférences", "Sécurité", "Facturation"] as const).filter((tab) => access.proprietaire || ["Profil", "Préférences", "Sécurité"].includes(tab)).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSettingsTab(tab)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                    settingsTab === tab
                      ? "bg-[#07193d] text-white shadow-xs"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Contenu de la rubrique sélectionnée */}
            <div className={`bg-white rounded-2xl p-6 shadow-xs border border-slate-100 ${settingsTab === "Journal d'audit" ? "max-w-6xl" : "max-w-4xl"}`}>
              {settingsTab === "Profil" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    triggerToast("Profil utilisateur mis à jour !");
                  }}
                  className="space-y-4 text-xs"
                >
                  <h3 className="text-base font-bold text-slate-900">Profil utilisateur</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div><label className="block font-bold mb-1">Nom complet</label><input type="text" value={workspaceSettings.ownerName} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ownerName: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                    <div><label className="block font-bold mb-1">Email de connexion</label><input type="email" value={workspaceSettings.ownerEmail} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ownerEmail: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                    <div><label className="block font-bold mb-1">Téléphone</label><input type="text" value={workspaceSettings.ownerPhone} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ownerPhone: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                    <div><label className="block font-bold mb-1">Rôle & Autorisation</label><input type="text" disabled value={access.proprietaire ? "Propriétaire (Accès Administrateur Total)" : `${roleLabel(access)} — ${access.permissions.filter((p) => !p.includes(":")).join(", ") || "aucune rubrique"}`} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm" /></div>
                  </div>
                  <div className="flex justify-end"><button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold">Enregistrer le profil</button></div>
                </form>
              )}

              {settingsTab === "Entreprise" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    triggerToast("Informations de l'entreprise enregistrées !");
                  }}
                  className="space-y-4 text-xs"
                >
                  <h3 className="text-base font-bold text-slate-900">Informations de l&apos;entreprise</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div><label className="block font-bold mb-1">Raison sociale</label><input type="text" value={workspaceSettings.companyName} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, companyName: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                    <div><label className="block font-bold mb-1">Identifiant Commun (ICE)</label><input type="text" value={workspaceSettings.ice} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, ice: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                    <div className="sm:col-span-2"><label className="block font-bold mb-1">Adresse du siège social</label><input type="text" value={workspaceSettings.address} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, address: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                  </div>
                  <div className="flex justify-end"><button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold">Mettre à jour la société</button></div>
                </form>
              )}

              {settingsTab === "Équipe & Rôles" && (
                <TeamPanel employees={employeesList} setEmployees={setEmployeesList} toast={triggerToast} canManage={access.proprietaire} />
              )}

              {settingsTab === "Journal d'audit" && access.proprietaire && (
                <AuditLogPanel entrepriseId={entrepriseId} toast={triggerToast} />
              )}

              {settingsTab === "Préférences" && (
                <div className="space-y-4 text-xs">
                  <h3 className="text-base font-bold text-slate-900">Préférences générales & Notifications</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1">Devise</label>
                      <select value={workspaceSettings.currency} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, currency: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
                        <option value="DH (MAD)">DH (Dirham Marocain)</option>
                        <option value="FCFA (XAF)">FCFA (XAF, Afrique centrale)</option>
                        <option value="FCFA (XOF)">FCFA (XOF, Afrique de l&apos;Ouest)</option>
                        <option value="EUR (€)">EUR (€)</option>
                        <option value="USD ($)">USD ($)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Fuseau horaire</label>
                      <select value={workspaceSettings.timezone} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, timezone: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
                        <option value="Africa/Casablanca (GMT+1)">Africa/Casablanca (GMT+1)</option>
                        <option value="Africa/Douala (GMT+1)">Africa/Douala (GMT+1)</option>
                        <option value="Africa/Abidjan (GMT+0)">Africa/Abidjan (GMT+0)</option>
                        <option value="Africa/Dakar (GMT+0)">Africa/Dakar (GMT+0)</option>
                        <option value="Africa/Lagos (GMT+1)">Africa/Lagos (GMT+1)</option>
                        <option value="Europe/Paris (GMT+1)">Europe/Paris (GMT+1)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">TVA par défaut</label>
                      <select value={workspaceSettings.tvaRate} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, tvaRate: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
                        <option value="20%">20%</option>
                        <option value="19.25%">19,25% (Cameroun)</option>
                        <option value="18%">18%</option>
                        <option value="14%">14%</option>
                        <option value="10%">10%</option>
                      </select>
                    </div>
                  </div>
                  <div className="pt-2 space-y-2.5">
                    <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 cursor-pointer">
                      <span className="font-semibold">Alertes automatiques de stocks faibles et ruptures</span>
                      <input type="checkbox" checked={workspaceSettings.alertStock} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, alertStock: e.target.checked })} className="accent-blue-600" />
                    </label>
                    <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 cursor-pointer">
                      <span className="font-semibold">Notifications en temps réel des nouvelles ventes</span>
                      <input type="checkbox" checked={workspaceSettings.alertSales} onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, alertSales: e.target.checked })} className="accent-blue-600" />
                    </label>
                  </div>
                  <div className="flex justify-end"><button onClick={() => triggerToast("Préférences enregistrées !")} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold">Sauvegarder</button></div>
                </div>
              )}

              {settingsTab === "Sécurité" && (
                <div className="space-y-4 text-xs">
                  <h3 className="text-base font-bold text-slate-900">Sécurité du compte</h3>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Shield className="w-5 h-5 text-emerald-600" />
                      <div>
                        <p className="font-bold text-emerald-900">Authentification à deux facteurs (2FA)</p>
                        <p className="text-emerald-700">Protège votre espace de travail contre tout accès non autorisé</p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={workspaceSettings.twoFactorAuth}
                      onChange={(e) => {
                        setWorkspaceSettings({ ...workspaceSettings, twoFactorAuth: e.target.checked });
                        triggerToast("Paramètre 2FA mis à jour");
                      }}
                      className="w-4 h-4 accent-emerald-600"
                    />
                  </div>
                  <div className="max-w-md">
                    <h4 className="font-bold text-slate-900 mb-2">Changer mon mot de passe</h4>
                    <PasswordForm toast={triggerToast} />
                  </div>
                </div>
              )}

              {settingsTab === "Facturation" && access.proprietaire && (
                <SubscriptionPanel entrepriseId={entrepriseId} companyName={workspaceSettings.companyName} toast={triggerToast} />
              )}
            </div>
          </div>
        )}
      </main>
      {mdpPropose && authView === "app" && <PasswordPrompt toast={triggerToast} onClose={() => setMdpPropose(false)} />}
    </div>
  );
}