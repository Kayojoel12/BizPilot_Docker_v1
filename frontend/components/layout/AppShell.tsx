"use client";
import React, { useState, useEffect } from "react";

import Sidebar from "./Sidebar";
import { Header } from "./Header";
import { Toast } from "./Toast";
import { LoginPage } from "@/components/auth/LoginPage";
import { RegisterPage } from "@/components/auth/RegisterPage";
import { DashboardPage } from "@/components/pages/DashboardPage";
import { SalesPage } from "@/components/pages/SalesPage";
import { PurchasesPage } from "@/components/pages/PurchasesPage";
import { StockPage } from "@/components/pages/StockPage";
import { ProductsPage } from "@/components/pages/ProductsPage";
import { ClientsPage } from "@/components/pages/ClientsPage";
import { SuppliersPage } from "@/components/pages/SuppliersPage";
import { ExpensesPage } from "@/components/pages/ExpensesPage";
import { ReportsPage } from "@/components/pages/ReportsPage";
import { TasksPage } from "@/components/pages/TasksPage";
import { NotificationsPage } from "@/components/pages/NotificationsPage";
import { SettingsPage } from "@/components/pages/SettingsPage";
import * as mock from "@/data/mock";
import { api, clearToken } from "@/lib/api";
import type { Entreprise } from "@/lib/api";
import type { SaleRecord, PurchaseRecord, StockItem, StockMovement, ProductItem, ClientItem, SupplierItem, ExpenseItem, NotificationItem, EmployeeMember } from "@/types";

type AuthView = "login" | "register" | "app";

export default function AppShell() {
  const [authView, setAuthView] = useState<AuthView>("login");
  const [activeNav, setActiveNav] = useState("Tableau de bord");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [aiModalOpen, setAiModalOpen] = useState(false);

  const [chartPeriod, setChartPeriod] = useState<"7 derniers jours" | "30 derniers jours">("7 derniers jours");
  const [chartDropdownOpen, setChartDropdownOpen] = useState(false);
  const [hoveredPointIndex, setHoveredPointIndex] = useState(4);
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState("Cette semaine");

  // Données métier (mock conservé pour Dashboard/Stock/Paramètres en attendant leur branchement)
  const [stockList, setStockList] = useState<StockItem[]>(mock.initialStockData);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(mock.initialStockMovements);
  const [productsList, setProductsList] = useState<ProductItem[]>(mock.initialProductsData);
  const [notificationsList, setNotificationsList] = useState<NotificationItem[]>(mock.initialNotificationsData);
  const [employeesList, setEmployeesList] = useState<EmployeeMember[]>(mock.initialEmployees);

  const [workspaceSettings, setWorkspaceSettings] = useState({
    ownerName: "SAA Kayo Joël", ownerEmail: "joel.saa@bizpilot.ma", ownerPhone: "+212 6 61 45 78 90",
    companyName: "BizPilot Intelligence Maroc SARL", ice: "002948571000083", address: "Avenue Mohammed V, Témara, Maroc",
    currency: "DH (MAD)", timezone: "Africa/Casablanca (GMT+1)", tvaRate: "20%",
    alertStock: true, alertSales: true, twoFactorAuth: true,
  });

  // Entreprise active (chargée depuis l'API)
  const [entreprise, setEntreprise] = useState<Entreprise | null>(null);
  const [entrepriseLoading, setEntrepriseLoading] = useState(false);

  const unreadNotifCount = notificationsList.filter((n) => n.unread).length;
  const triggerToast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Charge l'entreprise active dès que l'utilisateur est connecté
  useEffect(() => {
    if (authView !== "app") return;
    setEntrepriseLoading(true);
    (async () => {
      try {
        const list = await api.entreprises.list();
        if (list.length > 0) {
          setEntreprise(list[0]);
          setWorkspaceSettings((prev) => ({
            ...prev,
            companyName: list[0].nom || prev.companyName,
            address: list[0].adresse || prev.address,
            currency: list[0].devise || prev.currency,
          }));
        } else {
          triggerToast("Aucune entreprise trouvée pour ce compte.");
        }
      } catch (err) {
        triggerToast(err instanceof Error ? err.message : "Erreur de chargement des entreprises");
      } finally {
        setEntrepriseLoading(false);
      }
    })();
  }, [authView]);

  // ===== AUTH : LOGIN =====
  if (authView === "login") {
    return (
      <>
        {toastMessage && <Toast message={toastMessage} />}
        <LoginPage
          onLoginSuccess={() => {
            setAuthView("app");
            triggerToast(`Bienvenue !`);
          }}
          onGoToRegister={() => setAuthView("register")}
          triggerToast={triggerToast}
        />
      </>
    );
  }

  // ===== AUTH : REGISTER =====
  if (authView === "register") {
    return (
      <>
        {toastMessage && <Toast message={toastMessage} />}
        <RegisterPage
          onRegisterSuccess={(data) => {
            setWorkspaceSettings({
              ...workspaceSettings,
              ownerName: data.fullName || workspaceSettings.ownerName,
              ownerEmail: data.email || workspaceSettings.ownerEmail,
              ownerPhone: data.phone || workspaceSettings.ownerPhone,
              companyName: data.companyName || workspaceSettings.companyName,
            });
            setAuthView("app");
            triggerToast("Compte BizPilot créé avec succès !");
          }}
          onGoToLogin={() => setAuthView("login")}
          triggerToast={triggerToast}
        />
      </>
    );
  }

  // ===== APP =====
  return (
    <div className="flex min-h-screen bg-[#f4f7fe] font-sans text-slate-800 relative overflow-x-hidden">
      {toastMessage && <Toast message={toastMessage} />}

      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h4 className="text-base font-bold mb-3">BizPilot Intelligence IA</h4>
            <p className="text-xs text-slate-600">Prévision : +14,2% de ventes ce week-end. Réapprovisionnez avant jeudi.</p>
            <div className="mt-5 flex justify-end"><button onClick={() => setAiModalOpen(false)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Fermer</button></div>
          </div>
        </div>
      )}

      {mobileMenuOpen && <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm lg:hidden" />}

      <Sidebar
        activeNav={activeNav}
        setActiveNav={setActiveNav}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        unreadNotifCount={unreadNotifCount}
        onOpenBilling={() => setActiveNav("Paramètres")}
        onLogout={() => {
          clearToken();
          setEntreprise(null);
          setAuthView("login");
          triggerToast("Vous avez été déconnecté.");
        }}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <Header
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          unreadNotifCount={unreadNotifCount}
          ownerName={workspaceSettings.ownerName}
          entrepriseName={entreprise?.nom || "Chargement…"}
          onOpenNotifications={() => setActiveNav("Notifications")}
          onOpenProfile={() => setActiveNav("Paramètres")}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSearchSubmit={() => triggerToast(`Recherche : "${searchQuery}"`)}
        />

        {/* Bandeau entreprise active */}
        {entrepriseLoading ? (
          <div className="px-4 sm:px-8 pt-4 text-xs text-slate-500">Chargement de l&apos;entreprise…</div>
        ) : !entreprise ? (
          <div className="px-4 sm:px-8 pt-4 text-xs text-rose-600">
            Aucune entreprise active. Créez-en une via l&apos;API (<code>/entreprises/</code>).
          </div>
        ) : null}

        {/* --- DASHBOARD (encore mock) --- */}
        {activeNav === "Tableau de bord" && (
          <DashboardPage
            ownerName={workspaceSettings.ownerName}
            stockList={stockList}
            productsList={productsList}
            chartPeriod={chartPeriod}
            setChartPeriod={setChartPeriod}
            chartDropdownOpen={chartDropdownOpen}
            setChartDropdownOpen={setChartDropdownOpen}
            hoveredPointIndex={hoveredPointIndex}
            setHoveredPointIndex={setHoveredPointIndex}
            periodDropdownOpen={periodDropdownOpen}
            setPeriodDropdownOpen={setPeriodDropdownOpen}
            selectedPeriod={selectedPeriod}
            setSelectedPeriod={setSelectedPeriod}
            onOpenAI={() => setAiModalOpen(true)}
            onNavigate={setActiveNav}
          />
        )}

        {/* --- PAGES BRANCHÉES API --- */}
        {activeNav === "Ventes" && entreprise && (
          <SalesPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}
        {activeNav === "Achats" && entreprise && (
          <PurchasesPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}
        {activeNav === "Stock" && (
          <StockPage
            stockList={stockList}
            setStockList={setStockList}
            stockMovements={stockMovements}
            setStockMovements={setStockMovements}
            triggerToast={triggerToast}
          />
        )}
        {activeNav === "Produits" && entreprise && (
          <ProductsPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}
        {activeNav === "Clients" && entreprise && (
          <ClientsPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}
        {activeNav === "Fournisseurs" && entreprise && (
          <SuppliersPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}
        {activeNav === "Dépenses" && entreprise && (
          <ExpensesPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}
        {activeNav === "Tâches" && entreprise && (
          <TasksPage entrepriseId={entreprise.id} triggerToast={triggerToast} />
        )}

        {/* --- PAGES ENCORE MOCK --- */}
        {activeNav === "Rapports" && <ReportsPage />}
        {activeNav === "Notifications" && (
          <NotificationsPage
            notificationsList={notificationsList}
            setNotificationsList={setNotificationsList}
            onNavigate={setActiveNav}
          />
        )}
       {activeNav === "Paramètres" && entreprise && (
  <SettingsPage
    entrepriseId={entreprise.id}
    employeesList={employeesList}
    setEmployeesList={setEmployeesList}
    workspaceSettings={workspaceSettings}
    setWorkspaceSettings={setWorkspaceSettings}
    triggerToast={triggerToast}
  />
)}
      </main>
    </div>
  );
}