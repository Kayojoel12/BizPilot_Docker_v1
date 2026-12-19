"use client";
import React, { useEffect } from "react";
import { Crown, X, LogOut } from "lucide-react";
import { navItems } from "@/data/mock";

interface SidebarProps {
  activeNav: string;
  setActiveNav: (value: string) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (value: boolean) => void;
  unreadNotifCount: number;
  onOpenBilling: () => void;
  onLogout: () => void;
}

export default function Sidebar({
  activeNav,
  setActiveNav,
  mobileMenuOpen,
  setMobileMenuOpen,
  unreadNotifCount,
  onOpenBilling,
  onLogout,
}: SidebarProps) {
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  return (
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
                <path d="M10 7H20C23.5 7 26 9.2 26 12.2C26 14.5 24.4 16.3 22.2 17C25 17.7 27 19.8 27 22.8C27 26.3 24.1 29 20 29H10V23.5H19.2C20.7 23.5 21.7 22.7 21.7 21.5C21.7 20.3 20.7 19.5 19.2 19.5H13V15.2H18.6C20 15.2 20.9 14.4 20.9 13.3C20.9 12.2 20 11.5 18.6 11.5H10V7Z" fill="white" />
              </svg>
            </div>
            <div>
              <h1 className="text-[19px] font-bold leading-none tracking-tight text-white">BizPilot</h1>
              <p className="text-[15px] font-medium text-blue-100 leading-tight mt-0.5">Intelligence</p>
            </div>
          </div>
          <button onClick={() => setMobileMenuOpen(false)} aria-label="Fermer le menu" className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-[11px] text-slate-300/80 mb-6 leading-relaxed">Transformez vos données en décisions intelligentes</p>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.label;
            const dynamicBadge = item.label === "Notifications" ? unreadNotifCount : item.badge;
            return (
              <button
                key={item.label}
                onClick={() => { setActiveNav(item.label); setMobileMenuOpen(false); }}
                aria-current={isActive ? "page" : undefined}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                  isActive ? "bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-white shadow-md shadow-blue-950/60" : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-[17px] h-[17px] ${isActive ? "text-white" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                </div>
                {dynamicBadge ? (
                  <span className="bg-rose-500 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-sm">{dynamicBadge}</span>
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
        <button onClick={onOpenBilling} className="w-full py-2 rounded-xl bg-[#16336e] hover:bg-[#1e428a] text-xs font-semibold text-white transition border border-blue-400/15">
          Gérer mon abonnement
        </button>
        <button
          onClick={onLogout}
          className="mt-2.5 w-full py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 transition flex items-center justify-center gap-2 border border-rose-400/20"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Déconnexion</span>
        </button>
      </div>
    </aside>
  );
}