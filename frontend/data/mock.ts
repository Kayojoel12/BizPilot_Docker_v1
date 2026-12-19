import {
  LayoutDashboard, TrendingUp, ShoppingCart, Package, Box, Users, Truck,
  Wallet, FileBarChart, ClipboardCheck, Bell, Settings, UserPlus, FileText,
} from "lucide-react";
import type {
  NavItem, ActivityItem, TopProduct, ChartPoint, SaleRecord, CategoryPerformance,
  PurchaseRecord, StockItem, StockMovement, ProductItem, ClientItem, SupplierItem,
  ExpenseItem, NotificationItem, EmployeeMember,
} from "@/types";

export const navItems: NavItem[] = [
  { label: "Tableau de bord", icon: LayoutDashboard },
  { label: "Ventes", icon: TrendingUp },
  { label: "Achats", icon: ShoppingCart },
  { label: "Stock", icon: Package },
  { label: "Produits", icon: Box },
  { label: "Clients", icon: Users },
  { label: "Fournisseurs", icon: Truck },
  { label: "Dépenses", icon: Wallet },
  { label: "Rapports", icon: FileBarChart },
  { label: "Tâches", icon: ClipboardCheck },
  { label: "Notifications", icon: Bell },
  { label: "Paramètres", icon: Settings },
];

export const activities: ActivityItem[] = [
  { id: "1", title: "Nouvelle vente", subtitle: "#V-2026-1205", time: "Il y a 5 min", icon: ShoppingCart, bgColor: "bg-emerald-50", iconColor: "text-emerald-600" },
  { id: "2", title: "Stock mis à jour", subtitle: "Produit: Laptop Dell", time: "Il y a 12 min", icon: Box, bgColor: "bg-blue-50", iconColor: "text-blue-600" },
  { id: "3", title: "Nouveau client", subtitle: "Ahmed El Mansouri", time: "Il y a 20 min", icon: UserPlus, bgColor: "bg-purple-50", iconColor: "text-purple-600" },
  { id: "4", title: "Paiement reçu", subtitle: "12 450 DH", time: "Il y a 30 min", icon: FileText, bgColor: "bg-orange-50", iconColor: "text-orange-600" },
];

export const topProducts: TopProduct[] = [
  { rank: 1, name: "Laptop Dell Inspiron", sales: 245, revenue: "48 900 DH", progress: 82, imageType: "laptop" },
  { rank: 2, name: "iPhone 15", sales: 189, revenue: "37 800 DH", progress: 65, imageType: "phone" },
  { rank: 3, name: "Souris Sans Fil", sales: 120, revenue: "12 000 DH", progress: 40, imageType: "mouse" },
];

export const chartDataByPeriod: Record<string, ChartPoint[]> = {
  "7 derniers jours": [
    { day: "Lun", value: 32500, formatted: "32 500 DH", x: 55, y: 128 },
    { day: "Mar", value: 53100, formatted: "53 100 DH", x: 142, y: 95 },
    { day: "Mer", value: 66800, formatted: "66 800 DH", x: 229, y: 73 },
    { day: "Jeu", value: 57900, formatted: "57 900 DH", x: 316, y: 87 },
    { day: "Ven", value: 82450, formatted: "82 450 DH", x: 403, y: 48 },
    { day: "Sam", value: 68200, formatted: "68 200 DH", x: 490, y: 71 },
    { day: "Dim", value: 88900, formatted: "88 900 DH", x: 577, y: 38 },
  ],
  "30 derniers jours": [
    { day: "Lun", value: 45000, formatted: "45 000 DH", x: 55, y: 108 },
    { day: "Mar", value: 61200, formatted: "61 200 DH", x: 142, y: 82 },
    { day: "Mer", value: 54000, formatted: "54 000 DH", x: 229, y: 94 },
    { day: "Jeu", value: 78500, formatted: "78 500 DH", x: 316, y: 54 },
    { day: "Ven", value: 91200, formatted: "91 200 DH", x: 403, y: 34 },
    { day: "Sam", value: 84000, formatted: "84 000 DH", x: 490, y: 46 },
    { day: "Dim", value: 95400, formatted: "95 400 DH", x: 577, y: 27 },
  ],
};

export const initialSalesData: SaleRecord[] = [
  { id: "1", reference: "#V-2026-1205", client: "Ahmed El Mansouri", clientEmail: "a.elmansouri@atlas-tech.ma", initials: "AE", avatarBg: "bg-blue-100 text-blue-700", date: "12 Déc 2026, 14:35", itemsCount: 3, mainProduct: "Laptop Dell Inspiron 15 + Souris Sans Fil", amount: 12450, paymentMethod: "Carte", status: "Payée" },
  { id: "2", reference: "#V-2026-1204", client: "Fatima Zahra Bennani", clientEmail: "fz.bennani@gmail.com", initials: "FB", avatarBg: "bg-emerald-100 text-emerald-700", date: "12 Déc 2026, 11:20", itemsCount: 1, mainProduct: "iPhone 15 128Go Noir", amount: 9800, paymentMethod: "Virement", status: "Payée" },
  { id: "3", reference: "#V-2026-1203", client: "Youssef Alami", clientEmail: "y.alami@marocdesign.ma", initials: "YA", avatarBg: "bg-amber-100 text-amber-700", date: "11 Déc 2026, 17:45", itemsCount: 4, mainProduct: 'Écran 27" 4K + Clavier Mécanique', amount: 5400, paymentMethod: "Virement", status: "En attente" },
  { id: "4", reference: "#V-2026-1202", client: "Salma Idrissi", clientEmail: "salma.idrissi@outlook.fr", initials: "SI", avatarBg: "bg-purple-100 text-purple-700", date: "11 Déc 2026, 15:10", itemsCount: 2, mainProduct: "Casque Bluetooth ANC + Housse", amount: 1850, paymentMethod: "Espèces", status: "Payée" },
  { id: "5", reference: "#V-2026-1201", client: "Karim Tazi", clientEmail: "k.tazi@casalogistics.ma", initials: "KT", avatarBg: "bg-rose-100 text-rose-700", date: "10 Déc 2026, 16:05", itemsCount: 5, mainProduct: "Pack Accessoires Bureau Pro", amount: 3200, paymentMethod: "Carte", status: "Annulée" },
];

export const categoryPerformanceData: CategoryPerformance[] = [
  { category: "Ordinateurs", thisMonth: 58400, thisWeek: 16200, color: "#1d63ed" },
  { category: "Smartphones", thisMonth: 39200, thisWeek: 11400, color: "#3b82f6" },
  { category: "Accessoires", thisMonth: 16850, thisWeek: 5100, color: "#6366f1" },
  { category: "Services IT", thisMonth: 9200, thisWeek: 2800, color: "#10b981" },
  { category: "Réseaux", thisMonth: 4800, thisWeek: 1450, color: "#8b5cf6" },
];

export const salesChannels = [
  { name: "Boutique physique", percentage: 48, amount: "61 656 DH", icon: "Store", barColor: "bg-[#1d63ed]", iconBg: "bg-blue-50 text-blue-600" },
  { name: "Site E-commerce", percentage: 35, amount: "44 958 DH", icon: "Globe", barColor: "bg-indigo-500", iconBg: "bg-indigo-50 text-indigo-600" },
  { name: "WhatsApp Business", percentage: 17, amount: "21 836 DH", icon: "MessageCircle", barColor: "bg-emerald-500", iconBg: "bg-emerald-50 text-emerald-600" },
];

export const initialPurchasesData: PurchaseRecord[] = [
  { id: "1", ref: "#A-2026-408", supplier: "Atlas Distribution Tech", date: "11 Déc 2026", deliveryDate: "12 Déc 2026", paymentStatus: "Payé", receptionStatus: "Reçue", lines: [ { productName: "Laptop Dell Inspiron 15", qty: 10, unitPrice: 5400, discountPct: 5 }, { productName: 'Écran 27" 4K UHD', qty: 5, unitPrice: 2650, discountPct: 0 } ], total: 64550, notes: "Livraison complète au dépôt central de Témara." },
  { id: "2", ref: "#A-2026-407", supplier: "Maghreb Mobile Supply", date: "09 Déc 2026", deliveryDate: "14 Déc 2026", paymentStatus: "Partiel", receptionStatus: "En attente", lines: [{ productName: "iPhone 15 128Go Noir", qty: 10, unitPrice: 8200, discountPct: 4 }], total: 78720, notes: "Acompte de 40 000 DH viré. Solde à la réception." },
  { id: "3", ref: "#A-2026-406", supplier: "Casa Peripherals SARL", date: "06 Déc 2026", deliveryDate: "07 Déc 2026", paymentStatus: "Payé", receptionStatus: "Reçue", lines: [{ productName: "Souris Sans Fil Pro", qty: 50, unitPrice: 130, discountPct: 0 }], total: 6500, notes: "Contrôle qualité validé sans anomalie." },
];

export const initialStockData: StockItem[] = [
  { id: "1", sku: "PRD-001", name: "Laptop Dell Inspiron 15", category: "Ordinateurs", current: 18, min: 10, unitCost: 5400, reorderQty: 15 },
  { id: "2", sku: "PRD-002", name: "iPhone 15 128Go Noir", category: "Smartphones", current: 4, min: 8, unitCost: 8200, reorderQty: 12 },
  { id: "3", sku: "PRD-003", name: "Souris Sans Fil Pro", category: "Accessoires", current: 0, min: 15, unitCost: 130, reorderQty: 40 },
  { id: "4", sku: "PRD-004", name: 'Écran 27" 4K UHD', category: "Ordinateurs", current: 12, min: 6, unitCost: 2650, reorderQty: 10 },
  { id: "5", sku: "PRD-005", name: "Routeur Wi-Fi 6 AX3000", category: "Réseaux", current: 3, min: 8, unitCost: 780, reorderQty: 15 },
];

export const initialStockMovements: StockMovement[] = [
  { id: "m1", date: "12 Déc, 14:35", product: "Laptop Dell Inspiron 15", type: "Sortie", qty: -2, reason: "Vente #V-2026-1205" },
  { id: "m2", date: "11 Déc, 16:10", product: "Laptop Dell Inspiron 15", type: "Entrée", qty: +10, reason: "Réception Achat #A-2026-408" },
  { id: "m3", date: "10 Déc, 11:00", product: "Souris Sans Fil Pro", type: "Ajustement", qty: -1, reason: "Inventaire physique (article défectueux)" },
  { id: "m4", date: "09 Déc, 09:40", product: "iPhone 15 128Go Noir", type: "Sortie", qty: -3, reason: "Ventes boutique" },
];

export const initialProductsData: ProductItem[] = [
  { id: "1", sku: "PRD-001", barcode: "6111234567890", name: "Laptop Dell Inspiron 15", category: "Ordinateurs", imageType: "laptop", description: "PC Portable Intel Core i7, 16 Go RAM, 512 Go SSD NVMe, Écran 15.6 FHD.", purchasePrice: 5400, salePrice: 6800, stock: 18, minStock: 10, archived: false, priceHistory: [ { date: "01 Oct 2026", purchase: 5600, sale: 7100 }, { date: "15 Nov 2026", purchase: 5400, sale: 6800 } ], movements: [ { date: "12 Déc 2026", label: "Vente #V-2026-1205", delta: "-2" }, { date: "11 Déc 2026", label: "Achat #A-2026-408", delta: "+10" } ] },
  { id: "2", sku: "PRD-002", barcode: "6111234567891", name: "iPhone 15 128Go Noir", category: "Smartphones", imageType: "phone", description: "Smartphone Apple iPhone 15, Puce A16 Bionic, Double appareil photo 48 Mpx.", purchasePrice: 8200, salePrice: 9800, stock: 4, minStock: 8, archived: false, priceHistory: [{ date: "10 Oct 2026", purchase: 8200, sale: 9800 }], movements: [{ date: "12 Déc 2026", label: "Vente #V-2026-1204", delta: "-1" }] },
  { id: "3", sku: "PRD-003", barcode: "6111234567892", name: "Souris Sans Fil Pro", category: "Accessoires", imageType: "mouse", description: "Souris ergonomique rechargeable Bluetooth & 2.4GHz, capteur 4000 DPI.", purchasePrice: 130, salePrice: 250, stock: 0, minStock: 15, archived: false, priceHistory: [{ date: "05 Sep 2026", purchase: 130, sale: 250 }], movements: [{ date: "10 Déc 2026", label: "Ajustement inventaire", delta: "-1" }] },
  { id: "4", sku: "PRD-004", barcode: "6111234567893", name: 'Écran 27" 4K UHD', category: "Ordinateurs", imageType: "monitor", description: "Moniteur IPS 27 pouces 3840x2160, USB-C 65W, HDR10.", purchasePrice: 2650, salePrice: 3400, stock: 12, minStock: 6, archived: false, priceHistory: [{ date: "12 Nov 2026", purchase: 2650, sale: 3400 }], movements: [{ date: "11 Déc 2026", label: "Achat #A-2026-408", delta: "+5" }] },
  { id: "5", sku: "PRD-005", barcode: "6111234567894", name: "Routeur Wi-Fi 6 AX3000", category: "Réseaux", imageType: "router", description: "Routeur Dual-Band Gigabit Wi-Fi 6 haute performance avec 4 antennes.", purchasePrice: 780, salePrice: 1150, stock: 3, minStock: 8, archived: false, priceHistory: [{ date: "20 Nov 2026", purchase: 780, sale: 1150 }], movements: [{ date: "08 Déc 2026", label: "Vente #V-2026-1194", delta: "-2" }] },
  { id: "6", sku: "PRD-006", barcode: "6111234567895", name: "Casque Bluetooth ANC Pro", category: "Accessoires", imageType: "headset", description: "Casque sans fil à réduction de bruit active, autonomie 35h, micro HD.", purchasePrice: 520, salePrice: 890, stock: 22, minStock: 10, archived: false, priceHistory: [{ date: "01 Déc 2026", purchase: 520, sale: 890 }], movements: [{ date: "11 Déc 2026", label: "Vente #V-2026-1202", delta: "-1" }] },
  { id: "7", sku: "PRD-007", barcode: "6111234567896", name: "MacBook Air M3 13\"", category: "Ordinateurs", imageType: "laptop", description: "Ordinateur portable Apple M3, 16 Go mémoire unifiée, 512 Go SSD.", purchasePrice: 11800, salePrice: 13900, stock: 7, minStock: 5, archived: false, priceHistory: [{ date: "03 Déc 2026", purchase: 11800, sale: 13900 }], movements: [{ date: "09 Déc 2026", label: "Achat #A-2026-405", delta: "+7" }] },
  { id: "8", sku: "PRD-008", barcode: "6111234567897", name: "Samsung Galaxy S24 Ultra", category: "Smartphones", imageType: "phone", description: "Smartphone 256Go Titane Gris, S-Pen intégré, Écran AMOLED 120Hz.", purchasePrice: 9400, salePrice: 11400, stock: 9, minStock: 6, archived: false, priceHistory: [{ date: "04 Déc 2026", purchase: 9400, sale: 11400 }], movements: [{ date: "10 Déc 2026", label: "Achat #A-2026-405", delta: "+9" }] },
];

export const initialClientsData: ClientItem[] = [
  { id: "1", name: "Ahmed El Mansouri", company: "Atlas Tech SARL", email: "a.elmansouri@atlas-tech.ma", phone: "+212 6 61 24 89 10", address: "42 Boulevard d'Anfa, Quartier Racine", city: "Casablanca", totalPurchased: 48900, totalPaid: 48900, balanceDebt: 0, invoices: [ { ref: "#V-2026-1205", date: "12 Déc 2026", amount: 12450, status: "Payée" }, { ref: "#V-2026-1140", date: "24 Nov 2026", amount: 36450, status: "Payée" } ] },
  { id: "2", name: "Youssef Alami", company: "Maroc Design Studio", email: "y.alami@marocdesign.ma", phone: "+212 6 68 90 11 45", address: "18 Avenue Hassan II, Secteur 4", city: "Témara", totalPurchased: 34200, totalPaid: 28800, balanceDebt: 5400, invoices: [ { ref: "#V-2026-1203", date: "11 Déc 2026", amount: 5400, status: "Impayée" }, { ref: "#V-2026-1112", date: "15 Nov 2026", amount: 28800, status: "Payée" } ] },
  { id: "3", name: "Nadia Berrada", company: "Studio Rabat Architecture", email: "n.berrada@studio-rabat.ma", phone: "+212 6 70 18 44 21", address: "9 Rue Patrice Lumumba, Hassan", city: "Rabat", totalPurchased: 29700, totalPaid: 14800, balanceDebt: 14900, invoices: [ { ref: "#V-2026-1200", date: "10 Déc 2026", amount: 14900, status: "Impayée" }, { ref: "#V-2026-1098", date: "02 Nov 2026", amount: 14800, status: "Payée" } ] },
];

export const initialSuppliersData: SupplierItem[] = [
  { id: "1", name: "Atlas Distribution Tech", ice: "001584920000045", contact: "Rachid Benali", email: "commandes@atlas-dist.ma", phone: "+212 5 22 48 90 12", address: "Zone Industrielle Sidi Maarouf, Lot 14", city: "Casablanca", suppliedProducts: ["Laptop Dell Inspiron 15", 'Écran 27" 4K UHD', "Stations d'accueil"], totalPurchased: 245000, totalPaid: 232500, debtDue: 12500, history: [ { ref: "#A-2026-408", date: "11 Déc 2026", amount: 64550, status: "Payé" }, { ref: "#A-2026-389", date: "18 Nov 2026", amount: 42000, status: "Solde 12 500 DH" } ] },
  { id: "2", name: "Maghreb Mobile Supply", ice: "002194830000018", contact: "Siham Tazi", email: "b2b@maghrebmobile.ma", phone: "+212 5 22 31 74 88", address: "75 Boulevard Zerktouni", city: "Casablanca", suppliedProducts: ["iPhone 15 128Go", "Samsung Galaxy S24", "AirPods Pro"], totalPurchased: 198000, totalPaid: 159280, debtDue: 38720, history: [ { ref: "#A-2026-407", date: "09 Déc 2026", amount: 78720, status: "Partiel (38 720 DH dû)" } ] },
  { id: "3", name: "Casa Peripherals SARL", ice: "001849302000072", contact: "Omar Chraibi", email: "contact@casaperipherals.ma", phone: "+212 5 37 68 19 04", address: "Parc Industriel Ain Atiq", city: "Témara", suppliedProducts: ["Souris Sans Fil Pro", "Claviers Mécaniques", "Câbles & Hub USB-C"], totalPurchased: 54000, totalPaid: 54000, debtDue: 0, history: [ { ref: "#A-2026-406", date: "06 Déc 2026", amount: 6500, status: "Payé" } ] },
];

export const initialExpensesData: ExpenseItem[] = [
  { id: "1", label: "Loyer Showroom & Dépôt Témara", category: "Loyer", date: "01 Déc 2026", amount: 11000, method: "Virement", description: "Loyer mensuel Décembre 2026 + syndic", hasReceipt: true },
  { id: "2", label: "Salaires Équipe Commerciale & Logistique", category: "Salaires", date: "05 Déc 2026", amount: 24500, method: "Virement", description: "Paie mensuelle 4 collaborateurs", hasReceipt: true },
  { id: "3", label: "Facture Électricité & Fibre Optique", category: "Électricité", date: "07 Déc 2026", amount: 1850, method: "Carte", description: "Redal Électricité + IAM Fibre Pro", hasReceipt: true },
  { id: "4", label: "Livraisons Clients & Transport", category: "Transport", date: "09 Déc 2026", amount: 1450, method: "Espèces", description: "Expéditions express Casablanca / Rabat", hasReceipt: true },
  { id: "5", label: "Cartouches Imprimante & Ramettes A4", category: "Fournitures", date: "10 Déc 2026", amount: 680, method: "Espèces", description: "Fournitures administratives bureau", hasReceipt: false },
  { id: "6", label: "Entretien Climatisation Showroom", category: "Maintenance", date: "11 Déc 2026", amount: 950, method: "Carte", description: "Maintenance préventive trimestrielle", hasReceipt: true },
];

export const initialNotificationsData: NotificationItem[] = [
  { id: "1", title: "Rupture de stock : Souris Sans Fil Pro", description: "Stock tombé à 0 unité (seuil min : 15). Réapprovisionnement urgent requis.", time: "Il y a 8 min", category: "Stock", importance: "Critique", targetNav: "Stock", unread: true },
  { id: "2", title: "Stock faible : iPhone 15 128Go Noir", description: "Il ne reste plus que 4 unités en entrepôt (seuil min : 8).", time: "Il y a 25 min", category: "Stock", importance: "Importante", targetNav: "Stock", unread: true },
  { id: "3", title: "Nouvelle vente #V-2026-1205 enregistrée", description: "Règlement de 12 450 DH reçu de Ahmed El Mansouri par carte.", time: "Il y a 42 min", category: "Ventes", importance: "Info", targetNav: "Ventes", unread: true },
  { id: "4", title: "Échéance facture client #V-2026-1203", description: "Paiement de 5 400 DH en attente pour Youssef Alami.", time: "Il y a 2 heures", category: "Paiements", importance: "Importante", targetNav: "Clients", unread: true },
  { id: "5", title: "Achat #A-2026-407 en cours de livraison", description: "Maghreb Mobile Supply a expédié 10 iPhone 15.", time: "Hier, 17:15", category: "Achats", importance: "Info", targetNav: "Achats", unread: false },
  { id: "6", title: "Abonnement Professionnel actif", description: "Votre licence BizPilot Intelligence est valide jusqu'au 15/01/2027.", time: "10 Déc 2026", category: "Abonnement", importance: "Info", targetNav: "Paramètres", unread: false },
];

export const initialEmployees: EmployeeMember[] = [
  { id: "1", name: "SAA Kayo Joël", email: "joel.saa@bizpilot.ma", role: "Propriétaire", active: true },
  { id: "2", name: "Meryem Benkirane", email: "m.benkirane@bizpilot.ma", role: "Comptable", active: true },
  { id: "3", name: "Hamza Ouazzani", email: "h.ouazzani@bizpilot.ma", role: "Gestionnaire Stock", active: true },
  { id: "4", name: "Salma Chraibi", email: "s.chraibi@bizpilot.ma", role: "Commercial", active: true },
];