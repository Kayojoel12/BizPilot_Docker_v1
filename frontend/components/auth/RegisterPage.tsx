"use client";
import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { FuturisticRobotSVG } from "@/components/shared/FuturisticRobotSVG";

interface RegisterPageProps {
  onRegisterSuccess: (data: { fullName: string; companyName: string; email: string; phone: string }) => void;
  onGoToLogin: () => void;
  triggerToast: (msg: string) => void;
}

export function RegisterPage({ onRegisterSuccess, onGoToLogin, triggerToast }: RegisterPageProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    fullName: "", companyName: "", email: "", phone: "+212 6 ", password: "", confirmPassword: "",
  });

  return (
    <div className="min-h-screen bg-[#f4f7fe] flex flex-col lg:flex-row font-sans text-slate-800">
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
            <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">Créez votre espace en quelques secondes</h2>
            <p className="text-sm text-blue-100/85 mt-4 leading-relaxed">Rejoignez les entreprises qui pilotent leur activité avec BizPilot Intelligence.</p>
          </div>
        </div>
        <div className="relative z-10 mt-10 flex items-center justify-between gap-4 bg-white/10 border border-white/15 rounded-2xl p-4 backdrop-blur-sm">
          <div className="space-y-1">
            <p className="text-xs font-bold text-cyan-200">Essai gratuit Professionnel</p>
            <p className="text-xs text-blue-100">Toutes les fonctionnalités débloquées pendant 14 jours.</p>
          </div>
          <div className="shrink-0 scale-75 -my-6 -mr-4"><FuturisticRobotSVG /></div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-9 shadow-xl shadow-slate-200/70 border border-slate-100">
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-7">
            <button type="button" onClick={onGoToLogin} className="py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-700">Connexion</button>
            <button type="button" className="py-2 rounded-lg text-xs font-bold bg-white text-blue-600 shadow-xs">Créer un compte</button>
          </div>

          <form onSubmit={(e) => {
            e.preventDefault();
            if (registerForm.password !== registerForm.confirmPassword) { triggerToast("Les mots de passe ne correspondent pas !"); return; }
            onRegisterSuccess({ fullName: registerForm.fullName, companyName: registerForm.companyName, email: registerForm.email, phone: registerForm.phone });
          }} className="space-y-3.5">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">Créer votre espace 🚀</h3>
              <p className="text-xs text-slate-500 mt-1">Démarrez votre essai Professionnel en quelques secondes</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Nom complet *</label><input type="text" required value={registerForm.fullName} onChange={(e) => setRegisterForm({ ...registerForm, fullName: e.target.value })} placeholder="Ex: SAA Kayo Joël" className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" /></div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Nom de l&apos;entreprise *</label><input type="text" required value={registerForm.companyName} onChange={(e) => setRegisterForm({ ...registerForm, companyName: e.target.value })} placeholder="Ex: Atlas Tech SARL" className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Email professionnel *</label><input type="email" required value={registerForm.email} onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })} placeholder="contact@entreprise.ma" className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" /></div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Téléphone</label><input type="text" value={registerForm.phone} onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })} placeholder="+212 6 00 00 00 00" className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Mot de passe *</label><input type={showPassword ? "text" : "password"} required minLength={6} value={registerForm.password} onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })} placeholder="Min. 6 caractères" className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" /></div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Confirmer *</label><input type={showPassword ? "text" : "password"} required minLength={6} value={registerForm.confirmPassword} onChange={(e) => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })} placeholder="Répéter le mot de passe" className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20" /></div>
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] hover:opacity-95 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition cursor-pointer mt-1">Créer mon compte BizPilot</button>
            <p className="text-center text-xs text-slate-500 pt-1">
              Vous avez déjà un compte ?{" "}
              <button type="button" onClick={onGoToLogin} className="font-bold text-blue-600 hover:underline">Se connecter</button>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
