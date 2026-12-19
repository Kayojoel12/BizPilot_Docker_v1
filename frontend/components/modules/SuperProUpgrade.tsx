"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BrainCircuit, CheckCircle2, Clock, Mail, MessageCircle, Phone, ScanLine, Sparkles, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface Contact { nom: string; email: string; telephone: string; whatsapp: string; message: string }
interface Option { active: boolean; demande: string | null; demande_le: string | null }

/** Page « Passer à Super Pro » : BizPilot IA + Scan QR, demande validée par l'administration. */
export default function SuperProUpgrade({ proprietaire, onClose, onOpenIa, toast }: {
  proprietaire: boolean; onClose: () => void; onOpenIa: () => void; toast: (m: string) => void;
}) {
  const [contact, setContact] = useState<Contact | null>(null);
  const [option, setOption] = useState<Option | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, o] = await Promise.all([
      supabase.from("plateforme_contact").select("nom,email,telephone,whatsapp,message").eq("id", 1).maybeSingle(),
      supabase.rpc("mon_option_scan"),
    ]);
    if (c.data) setContact(c.data as Contact);
    if (o.data) setOption(o.data as Option);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const demander = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("demander_super_pro");
    setBusy(false);
    if (error) return toast(error.message);
    toast("Demande Super Pro envoyée : l'administration BizPilot va la valider.");
    void load();
  };

  const wa = contact?.whatsapp.replace(/[^\d]/g, "");
  const avantages: [React.ReactNode, string, string][] = [
    [<BrainCircuit key="a" className="w-4 h-4" />, "BizPilot IA", "Prix conseillé selon vos dépenses et les concurrents autour de vous (carte GPS), stratégies de positionnement et de fidélisation des clients."],
    [<ScanLine key="b" className="w-4 h-4" />, "Scan QR et vente par scan", "QR code sur chaque produit, caisse type supermarché : le stock baisse à la validation de la vente."],
    [<Sparkles key="c" className="w-4 h-4" />, "Activation par l'administration", "Votre demande est vérifiée et validée par l'équipe BizPilot."],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden text-xs max-h-[92vh] overflow-y-auto">
        <div className="relative bg-gradient-to-br from-[#07193d] via-[#0d2d75] to-[#1a56db] p-6 text-white">
          <button onClick={onClose} className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-white/10"><X className="w-5 h-5" /></button>
          <p className="text-[11px] font-bold uppercase tracking-widest text-blue-200">Formule Super Pro</p>
          <h3 className="text-xl font-extrabold mt-1">Passez à la vitesse supérieure</h3>
          <p className="text-blue-100/90 mt-1">BizPilot IA et le scan QR sont réservés aux entreprises Super Pro.</p>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-2.5">
            {avantages.map(([icon, t, d]) => (
              <div key={t} className="flex gap-3">
                <div className="w-8 h-8 shrink-0 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">{icon}</div>
                <div><p className="font-bold text-slate-900">{t}</p><p className="text-slate-500">{d}</p></div>
              </div>
            ))}
          </div>

          {option?.active ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-800 font-bold">
              <CheckCircle2 className="w-4 h-4" /> Super Pro est actif pour votre entreprise.
              <button onClick={onOpenIa} className="ml-auto px-3 py-1.5 rounded-lg bg-emerald-600 text-white">Ouvrir BizPilot IA</button>
            </div>
          ) : option?.demande ? (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-amber-800 font-bold">
              <Clock className="w-4 h-4" /> Demande envoyée{option.demande_le ? ` le ${new Date(option.demande_le).toLocaleDateString("fr-FR")}` : ""} : en attente de validation par l&apos;administration.
            </div>
          ) : proprietaire ? (
            <button onClick={() => void demander()} disabled={busy} className="w-full px-4 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm disabled:opacity-50">{busy ? "…" : "Demander la formule Super Pro"}</button>
          ) : (
            <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">Seul le propriétaire de l&apos;entreprise peut demander Super Pro. Parlez-lui-en, ou contactez l&apos;administration ci-dessous.</p>
          )}

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <p className="font-bold text-slate-900">Contacter {contact?.nom || "l'administration BizPilot"}</p>
            {contact?.message && <p className="text-slate-600">{contact.message}</p>}
            <div className="flex flex-wrap gap-2">
              {contact?.whatsapp && wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Bonjour, je souhaite activer la formule Super Pro de BizPilot.")}`} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1.5"><MessageCircle className="w-3.5 h-3.5" />WhatsApp</a>}
              {contact?.telephone && <a href={`tel:${contact.telephone.replace(/\s/g, "")}`} className="px-3 py-2 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />{contact.telephone}</a>}
              {contact?.email && <a href={`mailto:${contact.email}?subject=${encodeURIComponent("Formule Super Pro BizPilot")}`} className="px-3 py-2 rounded-lg bg-white border border-slate-200 font-semibold flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{contact.email}</a>}
              {contact && !contact.whatsapp && !contact.telephone && !contact.email && <p className="text-slate-400">Coordonnées bientôt disponibles.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
