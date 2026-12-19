"use client";

import React, { useState } from "react";
import { KeyRound } from "lucide-react";
import { supabase } from "@/lib/supabase";

/** Formulaire « nouveau mot de passe » de la personne connectée. */
export function PasswordForm({ onDone, toast, submitLabel = "Changer le mot de passe" }: { onDone?: () => void; toast: (m: string) => void; submitLabel?: string }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (p1.length < 8) return toast("Le mot de passe doit faire au moins 8 caractères.");
    if (p1 !== p2) return toast("Les deux mots de passe ne correspondent pas.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: p1, data: { doit_changer_mdp: false } });
    setBusy(false);
    if (error) return toast(/same|different/i.test(error.message) ? "Choisissez un mot de passe différent de l'actuel." : `Changement impossible : ${error.message}`);
    setP1(""); setP2("");
    toast("Mot de passe changé.");
    onDone?.();
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3 text-xs">
      <div><label className="block font-bold mb-1">Nouveau mot de passe</label><input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} placeholder="8 caractères minimum" className="w-full px-3.5 py-2 rounded-xl border border-slate-200" /></div>
      <div><label className="block font-bold mb-1">Confirmer le mot de passe</label><input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Répéter le mot de passe" className="w-full px-3.5 py-2 rounded-xl border border-slate-200" /></div>
      <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-50">{busy ? "…" : submitLabel}</button>
    </form>
  );
}

/** Proposé à la connexion quand le mot de passe a été défini par le propriétaire. */
export function PasswordPrompt({ onClose, toast }: { onClose: () => void; toast: (m: string) => void }) {
  const garder = async () => {
    await supabase.auth.updateUser({ data: { doit_changer_mdp: false } });
    toast("Mot de passe conservé. Vous pourrez le changer dans Paramètres › Sécurité.");
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2"><KeyRound className="w-5 h-5 text-blue-600" />Votre mot de passe</h3>
        <p className="text-slate-600">Votre mot de passe a été défini par le propriétaire de l&apos;entreprise. Vous pouvez le remplacer par un mot de passe que vous seul connaissez, ou le garder.</p>
        <PasswordForm toast={toast} onDone={onClose} submitLabel="Changer maintenant" />
        <div className="flex gap-2 pt-1 border-t border-slate-100">
          <button onClick={() => void garder()} className="flex-1 px-3 py-2 rounded-xl bg-slate-100 font-bold">Garder ce mot de passe</button>
          <button onClick={onClose} className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 font-semibold">Plus tard</button>
        </div>
      </div>
    </div>
  );
}
