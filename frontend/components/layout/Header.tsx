"use client";
import React from "react";
import { Search, Bell, Menu, ChevronDown, Building2 } from "lucide-react";

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  unreadNotifCount: number;
  ownerName: string;
  entrepriseName: string;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onOpenMobileMenu: () => void;
  onSearchSubmit: () => void;
}

export function Header({
  searchQuery,
  setSearchQuery,
  unreadNotifCount,
  ownerName,
  entrepriseName,
  onOpenNotifications,
  onOpenProfile,
  onOpenMobileMenu,
  onSearchSubmit,
}: HeaderProps) {
  return (
    <header className="h-20 px-4 sm:px-8 flex items-center justify-between gap-4 border-b border-slate-200/60 bg-white/40 backdrop-blur-md sticky top-0 z-30">
      {/* Recherche */}
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <button
          onClick={onOpenMobileMenu}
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
              if (e.key === "Enter" && searchQuery.trim()) onSearchSubmit();
            }}
            placeholder="Rechercher une fonctionnalité...  (Ctrl + K)"
            className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white border border-slate-200/80 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 shadow-xs"
          />
        </div>
      </div>

      {/* Entreprise active (à droite, avant les notifications) */}
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700">
        <Building2 className="w-3.5 h-3.5 shrink-0" />
        <span className="text-xs font-semibold truncate max-w-[180px]">
          {entrepriseName || "Chargement…"}
        </span>
      </div>

      {/* Actions à droite */}
      <div className="flex items-center gap-4 sm:gap-5">
        <button
          onClick={onOpenNotifications}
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

        <button onClick={onOpenProfile} className="flex items-center gap-3 cursor-pointer text-left">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-slate-800 to-slate-600 text-white font-bold flex items-center justify-center text-sm shadow-sm overflow-hidden border-2 border-white">
            <svg viewBox="0 0 40 40" className="w-full h-full">
              <rect width="40" height="40" fill="#cbd5e1" />
              <circle cx="20" cy="15" r="7" fill="#5c3a21" />
              <path d="M8 38 C8 29, 32 29, 32 38" fill="#1e293b" />
              <path d="M17 24 L20 31 L23 24 Z" fill="#ffffff" />
            </svg>
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-bold text-slate-800 leading-tight">{ownerName}</p>
            <p className="text-xs text-slate-500">Propriétaire</p>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-400" />
        </button>
      </div>
    </header>
  );
}