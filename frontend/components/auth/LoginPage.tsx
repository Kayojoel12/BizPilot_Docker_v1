"use client";
import React, { useState } from "react";
import { Mail, Lock, Eye, EyeOff, Sparkles, Loader2 } from "lucide-react";
import { FuturisticRobotSVG } from "@/components/shared/FuturisticRobotSVG";
import { api, setToken } from "@/lib/api";

interface LoginPageProps {
  onLoginSuccess: (email: string) => void;
  onGoToRegister: () => void;
  triggerToast: (msg: string) => void;
}

export function LoginPage({ onLoginSuccess, onGoToRegister, triggerToast }: LoginPageProps) {
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const res = await api.auth.login(loginEmail.trim(), loginPassword);

      // Le backend peut renvoyer access_token ou token
      const token = (res as any).access_token || (res as any).token;
      if (!token) {
        throw new Error("Token absent de la réponse du serveur");
      }

      setToken(token);
      triggerToast("Connexion réussie !");
      onLoginSuccess(loginEmail.trim());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur de connexion";
      triggerToast(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fe] flex flex-col lg:flex-row font-sans text-slate-800">
      {/* PANNEAU GAUCHE */}
      <div className="lg:w-[46%] bg-gradient-to-br from-[#07193d] via-[#091f4d] to-[#1a56db] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00c6ff] via-[#1d63ed] to-[#0044cc] flex items-center justify-center shadow-lg shadow-blue-500/30">
              <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
                <path d="M10 7H20C23.5 7 26 9.2 26 12.2C26 14.5 24.4 16.3 22.2 17C25 17.7 27 19.8 27 22.8C27 26.3 24.1 29 20 29H10V23.5H19.2C20.7 23.5 21.7 22.7 21.7 21.5C21.7 20.3 20.7 19.5 19.2 19.5H13V15.2H18.6C20 15.2 20.9 14.4 20.9 13.3C20.9 12.2 20 11.5 18.6 11.5H10V7Z" fill="white" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold leading-none tracking-tight text-white">BizPilot</h1>
              <p className="text-sm font-medium text-blue-200 leading-tight mt-0.5">Intelligence</p>
            </div>
          </div>
          <div className="mt-12 max-w-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-cyan-200 text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" /><span>Plateforme de gestion intelligente</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">Transformez vos données en décisions intelligentes</h2>
            <p className="text-sm text-blue-100/85 mt-4 leading-relaxed">Pilotez vos ventes, achats, stocks, clients, fournisseurs et finances depuis une seule interface moderne et intuitive.</p>
          </div>
        </div>
        <div className="relative z-10 mt-10 flex items-center justify-between gap-4 bg-white/10 border border-white/15 rounded-2xl p-4 backdrop-blur-sm">
          <div className="space-y-1">
            <p className="text-xs font-bold text-cyan-200">Assistant IA intégré</p>
            <p className="text-xs text-blue-100">Prévisions de chiffre d&apos;affaires et alertes automatiques de rupture de stock.</p>
          </div>
          <div className="shrink-0 scale-75 -my-6 -mr-4"><FuturisticRobotSVG /></div>
        </div>
      </div>

      {/* PANNEAU DROIT */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-9 shadow-xl shadow-slate-200/70 border border-slate-100">
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-7">
            <button type="button" className="py-2 rounded-lg text-xs font-bold bg-white text-blue-600 shadow-xs">Connexion</button>
            <button type="button" onClick={onGoToRegister} className="py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-700">Créer un compte</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
                  autoComplete="email"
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
                <button type="button" onClick={() => triggerToast("Un lien de réinitialisation a été envoyé à votre email.")} className="text-[11px] font-semibold text-blue-600 hover:underline">Mot de passe oublié ?</button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="accent-blue-600 rounded" />
              <span>Se souvenir de moi</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] hover:opacity-95 disabled:opacity-60 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /><span>Connexion…</span></>
              ) : (
                <span>Se connecter au tableau de bord</span>
              )}
            </button>

            <p className="text-center text-xs text-slate-500 pt-2">
              Pas encore de compte ?{" "}
              <button type="button" onClick={onGoToRegister} className="font-bold text-blue-600 hover:underline">Inscrivez-vous gratuitement</button>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}