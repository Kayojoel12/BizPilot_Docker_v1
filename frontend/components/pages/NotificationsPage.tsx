"use client";
import React, { useState } from "react";
import { Bell, AlertTriangle, Info, CheckCircle2 } from "lucide-react";
import type { NotificationItem, NotifCategory } from "@/types";

interface NotificationsPageProps {
  notificationsList: NotificationItem[];
  setNotificationsList: (v: NotificationItem[]) => void;
  onNavigate: (nav: string) => void;
}

export function NotificationsPage({ notificationsList, setNotificationsList, onNavigate }: NotificationsPageProps) {
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<"Toutes" | NotifCategory>("Toutes");
  const [notifStatusFilter, setNotifStatusFilter] = useState<"Toutes" | "Non lues" | "Critiques">("Toutes");

  const filtered = notificationsList.filter((n) => {
    const catOk = notifCategoryFilter === "Toutes" || n.category === notifCategoryFilter;
    const statusOk = notifStatusFilter === "Toutes" || (notifStatusFilter === "Non lues" && n.unread) || (notifStatusFilter === "Critiques" && n.importance === "Critique");
    return catOk && statusOk;
  });

  const markAllRead = () => { setNotificationsList(notificationsList.map((n) => ({ ...n, unread: false }))); };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div><h2 className="text-2xl font-extrabold text-slate-900">Notifications</h2><p className="text-sm text-slate-500">Alertes et rappels de votre activité</p></div>
        <button onClick={markAllRead} className="self-start px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700">Tout marquer comme lu</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["Toutes", "Stock", "Ventes", "Achats", "Paiements", "Abonnement"] as const).map((c) => (
          <button key={c} onClick={() => setNotifCategoryFilter(c as any)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${notifCategoryFilter === c ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{c}</button>
        ))}
        <div className="w-px bg-slate-200 mx-1" />
        {(["Toutes", "Non lues", "Critiques"] as const).map((s) => (
          <button key={s} onClick={() => setNotifStatusFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${notifStatusFilter === s ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{s}</button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-2">
        {filtered.length === 0 ? <p className="text-sm text-slate-500 text-center py-6">Aucune notification.</p> : filtered.map((n) => (
          <div key={n.id} onClick={() => { onNavigate(n.targetNav); setNotificationsList(notificationsList.map((x) => x.id === n.id ? { ...x, unread: false } : x)); }} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${n.unread ? "bg-blue-50/40 border-blue-100" : "bg-white border-slate-100 hover:bg-slate-50"}`}>
            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${n.importance === "Critique" ? "bg-rose-100 text-rose-600" : n.importance === "Importante" ? "bg-amber-100 text-amber-600" : "bg-blue-100 text-blue-600"}`}>
              {n.importance === "Critique" ? <AlertTriangle className="w-4 h-4" /> : n.importance === "Importante" ? <Bell className="w-4 h-4" /> : <Info className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold text-slate-800">{n.title}</p>{n.unread && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}</div>
              <p className="text-xs text-slate-500 mt-0.5">{n.description}</p>
              <div className="flex items-center gap-2 mt-1.5"><span className="text-[10px] text-slate-400">{n.time}</span><span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">{n.category}</span></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}