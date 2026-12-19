"use client";
import React from "react";
import { TrendingUp, Coins, ShoppingCart, Box, ArrowUp, ArrowRight, FileBarChart, ChevronDown, Zap, Trophy, Sparkles, Calendar, AlertTriangle } from "lucide-react";
import { ProductThumbnail } from "@/components/shared/ProductThumbnail";
import { FuturisticRobotSVG } from "@/components/shared/FuturisticRobotSVG";
import { activities, topProducts, chartDataByPeriod } from "@/data/mock";
import { buildSmoothPath } from "@/lib/utils";
import type { StockItem, ProductItem, ChartPoint } from "@/types";

interface DashboardPageProps {
  ownerName: string;
  stockList: StockItem[];
  productsList: ProductItem[];
  chartPeriod: "7 derniers jours" | "30 derniers jours";
  setChartPeriod: (v: "7 derniers jours" | "30 derniers jours") => void;
  chartDropdownOpen: boolean;
  setChartDropdownOpen: (v: boolean) => void;
  hoveredPointIndex: number;
  setHoveredPointIndex: (v: number) => void;
  periodDropdownOpen: boolean;
  setPeriodDropdownOpen: (v: boolean) => void;
  selectedPeriod: string;
  setSelectedPeriod: (v: string) => void;
  onOpenAI: () => void;
  onNavigate: (nav: string) => void;
}

export function DashboardPage({
  ownerName, stockList, productsList, chartPeriod, setChartPeriod,
  chartDropdownOpen, setChartDropdownOpen, hoveredPointIndex, setHoveredPointIndex,
  periodDropdownOpen, setPeriodDropdownOpen, selectedPeriod, setSelectedPeriod,
  onOpenAI, onNavigate,
}: DashboardPageProps) {
  const currentChartPoints = chartDataByPeriod[chartPeriod];
  const activePoint = currentChartPoints[hoveredPointIndex] || currentChartPoints[4];
  const smoothLinePath = buildSmoothPath(currentChartPoints);
  const smoothAreaPath = `${smoothLinePath} L ${currentChartPoints[currentChartPoints.length - 1].x} 180 L ${currentChartPoints[0].x} 180 Z`;

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight">Bonjour, {ownerName} 👋</h2>
          <p className="text-sm text-slate-500 mt-0.5">Voici un aperçu de votre activité aujourd&apos;hui</p>
        </div>
        <div className="relative self-start sm:self-auto">
          <button onClick={() => setPeriodDropdownOpen(!periodDropdownOpen)} className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-xs sm:text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 transition cursor-pointer">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>{selectedPeriod}</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>
          {periodDropdownOpen && (
            <div className="absolute right-0 mt-2 w-44 rounded-xl bg-white shadow-lg border border-slate-100 py-1.5 z-20">
              {["Aujourd'hui", "Cette semaine", "Ce mois-ci", "Cette année"].map((period) => (
                <button key={period} onClick={() => { setSelectedPeriod(period); setPeriodDropdownOpen(false); }} className={`w-full text-left px-4 py-2 text-xs font-medium hover:bg-blue-50 ${selectedPeriod === period ? "text-blue-600 font-bold bg-blue-50/60" : "text-slate-600"}`}>
                  {period}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2b95ff] via-[#1279f5] to-[#005ce6] p-5 text-white shadow-lg shadow-blue-500/20">
          <div className="flex items-start gap-3.5 relative z-10">
            <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0"><TrendingUp className="w-5 h-5 text-white" /></div>
            <div>
              <p className="text-xs font-medium text-blue-100">Chiffre d&apos;affaires</p>
              <p className="text-2xl font-extrabold mt-1 tracking-tight">128 450 DH</p>
              <div className="flex items-center gap-1 text-xs font-semibold text-cyan-200 mt-2"><ArrowUp className="w-3.5 h-3.5" /><span>+12.5%</span></div>
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#c3f5e4] to-[#a9eed7] p-5 text-slate-800 shadow-xs border border-emerald-200/60">
          <div className="flex items-start gap-3.5 relative z-10">
            <div className="w-11 h-11 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0"><Coins className="w-5 h-5 text-emerald-700" /></div>
            <div>
              <p className="text-xs font-medium text-slate-600">Bénéfice net</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight">32 800 DH</p>
              <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 mt-2"><ArrowUp className="w-3.5 h-3.5" /><span>+18.7%</span></div>
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#d9e0ff] to-[#c8d3fe] p-5 text-slate-800 shadow-xs border border-indigo-200/60">
          <div className="flex items-start gap-3.5 relative z-10">
            <div className="w-11 h-11 rounded-full bg-indigo-500/15 flex items-center justify-center shrink-0"><ShoppingCart className="w-5 h-5 text-indigo-700" /></div>
            <div>
              <p className="text-xs font-medium text-slate-600">Ventes</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight">248</p>
              <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 mt-2"><ArrowUp className="w-3.5 h-3.5" /><span>+6.1%</span></div>
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffdfc8] to-[#ffd2b3] p-5 text-slate-800 shadow-xs border border-orange-200/70">
          <AlertTriangle className="w-5 h-5 text-orange-500 absolute top-4 right-4" />
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-orange-500/20 flex items-center justify-center shrink-0"><Box className="w-5 h-5 text-orange-700" /></div>
            <div>
              <p className="text-xs font-medium text-slate-600">Stock faible</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight">{String(stockList.filter((s) => s.current <= s.min).length).padStart(2, "0")} produits</p>
              <button onClick={() => onNavigate("Stock")} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/75 hover:bg-white text-xs font-semibold text-orange-700 transition shadow-2xs">
                <span>Voir détails</span><ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5"><FileBarChart className="w-5 h-5 text-blue-600" /><h3 className="text-base font-bold text-slate-800">Évolution des ventes</h3></div>
            <div className="relative">
              <button onClick={() => setChartDropdownOpen(!chartDropdownOpen)} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50">
                <span>{chartPeriod}</span><ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              {chartDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-40 rounded-xl bg-white shadow-lg border border-slate-100 py-1 z-20">
                  {(["7 derniers jours", "30 derniers jours"] as const).map((opt) => (
                    <button key={opt} onClick={() => { setChartPeriod(opt); setChartDropdownOpen(false); }} className={`w-full text-left px-3.5 py-2 text-xs font-medium hover:bg-blue-50 ${chartPeriod === opt ? "text-blue-600 font-bold" : "text-slate-600"}`}>{opt}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="relative w-full pt-4">
            <svg viewBox="0 0 610 212" className="w-full h-auto overflow-visible">
              <defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" /><stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" /></linearGradient></defs>
              {[{ y: 24, label: "100k" }, { y: 63, label: "75k" }, { y: 102, label: "50k" }, { y: 141, label: "25k" }, { y: 180, label: "0" }].map((row) => (
                <g key={row.label}><text x="38" y={row.y + 4} textAnchor="end" className="fill-slate-400 text-[11px]">{row.label}</text><line x1="55" y1={row.y} x2="585" y2={row.y} stroke="#f1f5f9" strokeWidth="1" /></g>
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
                  <g key={pt.day} className="cursor-pointer" onMouseEnter={() => setHoveredPointIndex(idx)} onClick={() => setHoveredPointIndex(idx)}>
                    <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                    <circle cx={pt.x} cy={pt.y} r={isSelected ? 6 : 4.5} fill="#1d63ed" stroke="#ffffff" strokeWidth="2.5" />
                    <text x={pt.x} y="202" textAnchor="middle" className={`text-[11px] ${isSelected ? "fill-blue-600 font-bold" : "fill-slate-500 font-medium"}`}>{pt.day}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2"><Zap className="w-5 h-5 text-blue-600" /><h3 className="text-base font-bold text-slate-800">Activité récente</h3></div>
            <button onClick={() => onNavigate("Ventes")} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"><span>Voir tout</span><ArrowRight className="w-3.5 h-3.5" /></button>
          </div>
          <div className="space-y-4">
            {activities.map((act) => {
              const Icon = act.icon;
              return (
                <div key={act.id} className="flex items-center justify-between gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition">
                  <div className="flex items-center gap-3.5">
                    <div className={`w-10 h-10 rounded-full ${act.bgColor} flex items-center justify-center shrink-0`}><Icon className={`w-4 h-4 ${act.iconColor}`} /></div>
                    <div><p className="text-sm font-semibold text-slate-800">{act.title}</p><p className="text-xs text-slate-500">{act.subtitle}</p></div>
                  </div>
                  <span className="text-xs text-slate-400 whitespace-nowrap">{act.time}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-500" /><h3 className="text-base font-bold text-slate-800">Top produits</h3></div>
            <button onClick={() => onNavigate("Produits")} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"><span>Voir tout</span><ArrowRight className="w-3.5 h-3.5" /></button>
          </div>
          <div className="space-y-4">
            {topProducts.map((prod) => {
              const matchedProduct = productsList.find((p) => p.name.toLowerCase().includes(prod.name.toLowerCase()) || prod.name.toLowerCase().includes(p.name.toLowerCase()));
              return (
                <div key={prod.rank} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">{prod.rank}</span>
                    <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                      <ProductThumbnail type={matchedProduct?.imageType || prod.imageType} customImageUrl={matchedProduct?.customImageUrl} alt={prod.name} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 truncate">{prod.name}</p>
                      <div className="flex items-center gap-2.5 mt-1">
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">{prod.sales} ventes</span>
                        <div className="w-full max-w-[110px] h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-[#1d63ed] rounded-full" style={{ width: `${prod.progress}%` }} /></div>
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-slate-800 whitespace-nowrap">{prod.revenue}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
          <h3 className="text-base font-bold text-slate-800 mb-4">Répartition des ventes</h3>
          <div className="flex items-center justify-between gap-4 my-auto">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#1d63ed" strokeWidth="12" strokeDasharray="124 239" strokeDashoffset="0" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#8b5cf6" strokeWidth="12" strokeDasharray="76 239" strokeDashoffset="-126" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#10b981" strokeWidth="12" strokeDasharray="36 239" strokeDashoffset="-204" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs font-extrabold text-slate-900 leading-tight">128 450</span><span className="text-[10px] font-bold text-slate-600">DH</span>
              </div>
            </div>
            <div className="space-y-3 flex-1">
              <div className="flex items-center justify-between text-xs"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#1d63ed]" /><span className="text-slate-600">Produits</span></div><span className="font-bold text-slate-800">52%</span></div>
              <div className="flex items-center justify-between text-xs"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6]" /><span className="text-slate-600">Services</span></div><span className="font-bold text-slate-800">32%</span></div>
              <div className="flex items-center justify-between text-xs"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /><span className="text-slate-600">Autres</span></div><span className="font-bold text-slate-800">16%</span></div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#07193d] via-[#0d2d75] to-[#1a56db] p-6 text-white flex flex-col justify-between shadow-lg">
          <div className="relative z-10 max-w-[65%]">
            <h3 className="text-[17px] font-extrabold leading-snug">Passez à la vitesse supérieure</h3>
            <p className="text-xs text-blue-100/90 mt-2 leading-relaxed">Activez l&apos;IA de BizPilot pour obtenir des prévisions précises et des conseils personnalisés.</p>
            <button onClick={onOpenAI} className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1d63ed] hover:bg-blue-500 text-xs font-bold text-white shadow-md shadow-blue-950/50 transition cursor-pointer"><span>Découvrir l&apos;IA</span><Sparkles className="w-3.5 h-3.5" /></button>
          </div>
          <div className="absolute -right-2 -bottom-2 pointer-events-none"><FuturisticRobotSVG /></div>
        </div>
      </div>
    </div>
  );
}