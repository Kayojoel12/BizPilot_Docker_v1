"use client";

import React, { useState } from "react";
import { Bricolage_Grotesque, IBM_Plex_Mono } from "next/font/google";
import { ArrowLeft, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { PasswordForm } from "./PasswordChange";

const grotesque = Bricolage_Grotesque({ subsets: ["latin"], weight: ["400", "500", "700", "800"], display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"], display: "swap" });

export type AuthMode = "login" | "register" | "forgot" | "reset";

export interface RegisterData { fullName: string; companyName: string; email: string; phone: string; password: string }

interface Props {
  mode: AuthMode;
  setMode: (m: AuthMode) => void;
  busy: boolean;
  initialEmail?: string;
  onLogin: (email: string, password: string) => void;
  onRegister: (data: RegisterData) => void;
  onPasswordReset: () => void;
  toast: (m: string) => void;
}

/** Ticket de caisse d'exemple : il s'imprime une fois à l'ouverture de la page. */
const TICKET = [
  ["Riz parfumé 5 kg", "2", "7 000"],
  ["Huile végétale 1 L", "1", "2 500"],
  ["Savon de Marseille", "3", "1 500"],
];

function Ticket() {
  return (
    <div className={`${mono.className} bp-ticket relative w-[300px] text-[12.5px] leading-[1.55] text-[#1b2433]`} aria-hidden="true">
      <div className="bp-ticket-paper bg-[#f6f7f9] px-6 pt-6 pb-8 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)]">
        <p className="text-center font-semibold">BOUTIQUE AKWA</p>
        <p className="text-center text-[#5b6577]">Douala · Vente par scan</p>
        <div className="my-3 border-t border-dashed border-[#9aa4b5]" />
        {TICKET.map(([nom, qte, total], i) => (
          <div key={nom} className="bp-line flex justify-between gap-3" style={{ animationDelay: `${0.35 + i * 0.35}s` }}>
            <span className="truncate">{nom}</span>
            <span className="shrink-0 tabular-nums">×{qte} {total}</span>
          </div>
        ))}
        <div className="bp-line my-3 border-t border-dashed border-[#9aa4b5]" style={{ animationDelay: "1.4s" }} />
        <div className="bp-line flex justify-between font-semibold" style={{ animationDelay: "1.55s" }}>
          <span>TOTAL</span><span className="tabular-nums">11 000 FCFA</span>
        </div>
        <div className="bp-line mt-4 flex items-center gap-2 text-[#15803d]" style={{ animationDelay: "1.9s" }}>
          <span className="inline-block h-2 w-2 rounded-full bg-[#16a34a]" />
          <span>Stock mis à jour : riz 48 → 46</span>
        </div>
      </div>
      {/* bord dentelé du ticket */}
      <svg className="block w-full" height="10" viewBox="0 0 300 10" preserveAspectRatio="none">
        <path d="M0 0 H300 V2 L290 10 L280 2 L270 10 L260 2 L250 10 L240 2 L230 10 L220 2 L210 10 L200 2 L190 10 L180 2 L170 10 L160 2 L150 10 L140 2 L130 10 L120 2 L110 10 L100 2 L90 10 L80 2 L70 10 L60 2 L50 10 L40 2 L30 10 L20 2 L10 10 L0 2 Z" fill="#f6f7f9" />
      </svg>
    </div>
  );
}

const inputCls = "w-full rounded-lg border border-[#cfd8e6] bg-white px-3.5 py-2.5 text-[15px] text-[#0f172a] placeholder:text-[#94a0b4] focus:border-[#1d63ed] focus:outline-none focus:ring-4 focus:ring-[#1d63ed]/15";
const labelCls = "mb-1.5 block text-[13px] font-medium text-[#334155]";

function Champ({ label, children, action }: { label: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between"><label className={labelCls}>{label}</label>{action}</div>
      {children}
    </div>
  );
}

function BoutonPrincipal({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={busy}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d63ed] py-3 text-[15px] font-bold text-white transition-colors hover:bg-[#1552cc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d63ed] disabled:opacity-60">
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}{children}
    </button>
  );
}

export default function AuthScreen({ mode, setMode, busy, initialEmail = "", onLogin, onRegister, onPasswordReset, toast }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [voir, setVoir] = useState(false);
  const [reg, setReg] = useState<RegisterData & { confirm: string }>({ fullName: "", companyName: "", email: "", phone: "", password: "", confirm: "" });
  const [envoi, setEnvoi] = useState<"idle" | "busy" | "sent">("idle");

  const envoyerLien = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi("busy");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    if (error) {
      setEnvoi("idle");
      return toast(/after|seconds|rate/i.test(error.message) ? "Un email vient déjà d'être envoyé. Patientez une minute avant de réessayer." : `Envoi impossible : ${error.message}`);
    }
    setEnvoi("sent");
  };

  const inscrire = (e: React.FormEvent) => {
    e.preventDefault();
    if (reg.password !== reg.confirm) return toast("Les deux mots de passe ne correspondent pas.");
    const { confirm: _c, ...data } = reg;
    void _c;
    onRegister(data);
  };

  const titres: Record<AuthMode, [string, string]> = {
    login: ["Connexion", "Retrouvez vos ventes, votre stock et votre équipe."],
    register: ["Créer votre boutique", "Votre espace est prêt en une minute. Vous en serez le propriétaire."],
    forgot: ["Mot de passe oublié", "Recevez par email un lien pour en choisir un nouveau."],
    reset: ["Nouveau mot de passe", "Choisissez le mot de passe que vous utiliserez désormais."],
  };

  return (
    <div className={`${grotesque.className} min-h-screen bg-[#eef2f8] text-[#0f172a] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]`}>
      <style>{`
        @keyframes bp-print { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }
        @keyframes bp-in { from { opacity: 0; } to { opacity: 1; } }
        .bp-ticket { animation: bp-print 1.1s cubic-bezier(.3,.7,.2,1) both; }
        .bp-line { animation: bp-in .25s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .bp-ticket, .bp-line { animation: none; } }
      `}</style>

      {/* Côté marque */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-[#07193d] px-6 py-7 text-white sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1d63ed]">
            <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none"><path d="M10 7H20C23.5 7 26 9.2 26 12.2C26 14.5 24.4 16.3 22.2 17C25 17.7 27 19.8 27 22.8C27 26.3 24.1 29 20 29H10V23.5H19.2C20.7 23.5 21.7 22.7 21.7 21.5C21.7 20.3 20.7 19.5 19.2 19.5H13V15.2H18.6C20 15.2 20.9 14.4 20.9 13.3C20.9 12.2 20 11.5 18.6 11.5H10V7Z" fill="white" /><rect x="10" y="7" width="4" height="22" fill="white" /></svg>
          </div>
          <span className="text-lg font-bold tracking-tight">BizPilot</span>
        </div>

        <div className="mt-8 lg:mt-10 2xl:grid 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-center 2xl:gap-12">
          <div className="max-w-[30rem]">
            <h1 className="text-[2rem] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[2.6rem] xl:text-[3.4rem]">
              Chaque vente encaissée, le stock suit.
            </h1>
            <p className="mt-4 hidden max-w-[26rem] text-[17px] leading-relaxed text-[#b9c7e4] sm:block">
              Caisse par scan, stock, factures et équipe : BizPilot tient les comptes de votre boutique, au Cameroun comme ailleurs.
            </p>
          </div>
          <div className="mt-10 hidden -rotate-2 lg:block 2xl:mt-0"><Ticket /></div>
        </div>

        <p className="mt-8 hidden text-sm text-[#8094bd] lg:block">Montants en FCFA, DH, euros ou dollars, selon votre pays.</p>
      </section>

      {/* Formulaire */}
      <section className="flex items-start justify-center px-5 py-8 sm:px-10 lg:items-center lg:py-12">
        <div className="w-full max-w-[420px]">
          {(mode === "login" || mode === "register") && (
            <div className="mb-8 flex gap-6 border-b border-[#cfd8e6]" role="tablist">
              {([["login", "Se connecter"], ["register", "Créer un compte"]] as const).map(([m, l]) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                  className={`-mb-px border-b-2 pb-3 text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:text-[#1d63ed] ${mode === m ? "border-[#1d63ed] text-[#0f172a]" : "border-transparent text-[#64748b] hover:text-[#0f172a]"}`}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {mode === "forgot" && (
            <button type="button" onClick={() => { setMode("login"); setEnvoi("idle"); }} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#1d63ed] hover:underline">
              <ArrowLeft className="h-4 w-4" />Retour à la connexion
            </button>
          )}

          <h2 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.01em]">{titres[mode][0]}</h2>
          <p className="mb-7 mt-1.5 text-[15px] text-[#64748b]">{titres[mode][1]}</p>

          {mode === "login" && (
            <form onSubmit={(e) => { e.preventDefault(); onLogin(email, password); }} className="space-y-4">
              <Champ label="Email">
                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@boutique.com" className={inputCls} />
              </Champ>
              <Champ label="Mot de passe" action={<button type="button" onClick={() => setMode("forgot")} className="text-[13px] font-medium text-[#1d63ed] hover:underline">Mot de passe oublié ?</button>}>
                <div className="relative">
                  <input type={voir ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} pr-11`} />
                  <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748b] hover:text-[#0f172a]">
                    {voir ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Champ>
              <div className="pt-2"><BoutonPrincipal busy={busy}>Se connecter</BoutonPrincipal></div>
              <p className="pt-2 text-center text-sm text-[#64748b]">Employé d&apos;une boutique ? Utilisez l&apos;email et le mot de passe donnés par le propriétaire.</p>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={inscrire} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Champ label="Votre nom"><input required autoComplete="name" value={reg.fullName} onChange={(e) => setReg({ ...reg, fullName: e.target.value })} className={inputCls} /></Champ>
                <Champ label="Nom de la boutique"><input required autoComplete="organization" value={reg.companyName} onChange={(e) => setReg({ ...reg, companyName: e.target.value })} className={inputCls} /></Champ>
              </div>
              <Champ label="Email"><input type="email" required autoComplete="email" value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} placeholder="vous@boutique.com" className={inputCls} /></Champ>
              <Champ label="Téléphone (facultatif)"><input type="tel" autoComplete="tel" value={reg.phone} onChange={(e) => setReg({ ...reg, phone: e.target.value })} placeholder="+237 6 00 00 00 00" className={inputCls} /></Champ>
              <div className="grid gap-4 sm:grid-cols-2">
                <Champ label="Mot de passe"><input type="password" required minLength={8} autoComplete="new-password" value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} placeholder="8 caractères min." className={inputCls} /></Champ>
                <Champ label="Confirmer"><input type="password" required minLength={8} autoComplete="new-password" value={reg.confirm} onChange={(e) => setReg({ ...reg, confirm: e.target.value })} className={inputCls} /></Champ>
              </div>
              <div className="pt-2"><BoutonPrincipal busy={busy}>Créer mon compte</BoutonPrincipal></div>
              <p className="pt-1 text-center text-sm text-[#64748b]">Un email de confirmation vous sera envoyé.</p>
            </form>
          )}

          {mode === "forgot" && (envoi === "sent" ? (
            <div className="rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] p-5 text-[15px]">
              <p className="flex items-center gap-2 font-bold text-[#15803d]"><MailCheck className="h-5 w-5" />Email envoyé</p>
              <p className="mt-2 text-[#334155]">Si un compte existe pour <strong>{email.trim()}</strong>, vous allez recevoir un lien. Ouvrez-le sur cet appareil pour choisir un nouveau mot de passe. Pensez à regarder dans les spams.</p>
            </div>
          ) : (
            <form onSubmit={(e) => void envoyerLien(e)} className="space-y-4">
              <Champ label="Email du compte">
                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@boutique.com" className={inputCls} />
              </Champ>
              <div className="pt-2"><BoutonPrincipal busy={envoi === "busy"}>Envoyer le lien</BoutonPrincipal></div>
            </form>
          ))}

          {mode === "reset" && (
            <div className="text-[15px]">
              <PasswordForm toast={toast} onDone={onPasswordReset} submitLabel="Enregistrer et continuer" />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
