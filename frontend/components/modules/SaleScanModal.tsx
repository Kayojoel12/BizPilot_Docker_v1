"use client";

import React, { useCallback, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, Minus, Plus, ScanLine, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { findProductByCode, useCodeScanner } from "@/lib/useCodeScanner";

export interface CaisseProduct { id: string; sku: string; barcode?: string; name: string; salePrice: number; stock: number; archived?: boolean }

interface CartLine { id: string; sku: string; name: string; unitPrice: number; stock: number; qty: number }

interface Props {
  entrepriseId: string | null;
  products: CaisseProduct[];
  currency: string;
  onClose: () => void;
  /** Appelé après une vente validée (recharger ventes, produits, stock, mouvements). */
  onValidated: (reference: string) => void;
  toast: (m: string) => void;
}

const money = (n: number, cur: string) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${cur}`;

/**
 * Caisse « comme au supermarché » : chaque QR scanné ajoute le produit au panier
 * (scanner deux fois = quantité 2). Le stock n'est retiré de la base qu'au clic sur
 * « Valider la vente », en une seule opération (fonction SQL valider_vente_scan).
 */
export default function SaleScanModal({ entrepriseId, products, currency, onClose, onValidated, toast }: Props) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const cartRef = useRef<CartLine[]>([]);
  cartRef.current = cart;
  const [manual, setManual] = useState("");
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const [client, setClient] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [payment, setPayment] = useState<"Espèces" | "Carte" | "Virement">("Espèces");
  const [saving, setSaving] = useState(false);
  const cur = currency.split(" ")[0] || "DH";

  const addCode = useCallback((code: string) => {
    const p = findProductByCode(products, code);
    if (!p) {
      setLast({ ok: false, text: `Produit inconnu pour le code « ${code} ».` });
      return;
    }
    const inCart = cartRef.current.find((l) => l.id === p.id)?.qty ?? 0;
    if (inCart + 1 > p.stock) {
      setLast({ ok: false, text: `Stock insuffisant pour ${p.name} (reste ${p.stock}).` });
      return;
    }
    setCart((prev) =>
      prev.some((l) => l.id === p.id)
        ? prev.map((l) => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l))
        : [...prev, { id: p.id, sku: p.sku, name: p.name, unitPrice: Number(p.salePrice) || 0, stock: p.stock, qty: 1 }]
    );
    setLast({ ok: true, text: `${p.name} ajouté (${inCart + 1})` });
    if (navigator.vibrate) navigator.vibrate(60);
  }, [products]);

  // Caméra : un même code relu moins de 1,5 s après n'est compté qu'une fois
  const { videoRef, canvasRef, camera, start, stop } = useCodeScanner(addCode, toast, 1500);

  const setQty = (id: string, qty: number) =>
    setCart((prev) => prev.flatMap((l) => (l.id !== id ? [l] : qty <= 0 ? [] : [{ ...l, qty: Math.min(qty, l.stock) }])));

  const total = cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const articles = cart.reduce((s, l) => s + l.qty, 0);

  const valider = async () => {
    if (!entrepriseId || cart.length === 0 || saving) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("valider_vente_scan", {
      eid: entrepriseId,
      lignes: cart.map((l) => ({ id: l.id, qty: l.qty })),
      infos: { client: client.trim(), client_email: clientEmail.trim(), payment_method: payment },
    });
    setSaving(false);
    if (error) {
      setLast({ ok: false, text: error.message });
      toast(error.message);
      return;
    }
    const r = data as { reference: string; amount: number };
    stop();
    onValidated(r.reference);
    toast(`Vente ${r.reference} validée : ${money(Number(r.amount), cur)}. Stock mis à jour.`);
    onClose();
  };

  const close = () => { stop(); onClose(); };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[95vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-100 text-xs">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-base font-bold text-slate-900 flex items-center gap-2"><ScanLine className="w-5 h-5 text-blue-600" />Vente par scan QR</h4>
          <button onClick={close} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X className="w-5 h-5" /></button>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          {/* Lecture des codes */}
          <div className="space-y-3">
            <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
              {camera ? (
                <>
                  <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute inset-8 border-2 border-emerald-400/80 rounded-xl pointer-events-none" />
                </>
              ) : (
                <p className="text-slate-400 flex flex-col items-center gap-2"><Camera className="w-8 h-8" />Caméra arrêtée</p>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>
            {camera ? (
              <button onClick={stop} className="w-full px-4 py-2.5 rounded-lg bg-slate-800 text-white font-bold flex items-center justify-center gap-1.5"><CameraOff className="w-4 h-4" />Arrêter la caméra</button>
            ) : (
              <button onClick={() => void start()} className="w-full px-4 py-2.5 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center gap-1.5"><Camera className="w-4 h-4" />Scanner avec la caméra</button>
            )}
            <form onSubmit={(e) => { e.preventDefault(); if (manual.trim()) addCode(manual.trim()); setManual(""); }} className="flex gap-2">
              <input autoFocus value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Douchette USB ou saisie : QR, SKU ou code-barres" className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-slate-100 font-bold">Ajouter</button>
            </form>
            {last && <p className={`p-3 rounded-xl font-semibold ${last.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{last.text}</p>}
          </div>

          {/* Panier */}
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-100 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {cart.length === 0 && <p className="p-6 text-center text-slate-400">Scannez un produit pour l&apos;ajouter au panier.</p>}
              {cart.map((l) => (
                <div key={l.id} className="flex items-center gap-2 p-2.5">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 truncate">{l.name}</p>
                    <p className="text-slate-400">{l.sku} · {money(l.unitPrice, cur)} · stock {l.stock}</p>
                  </div>
                  <button onClick={() => setQty(l.id, l.qty - 1)} className="p-1.5 rounded-lg bg-slate-100"><Minus className="w-3.5 h-3.5" /></button>
                  <span className="w-7 text-center font-extrabold text-sm">{l.qty}</span>
                  <button onClick={() => setQty(l.id, l.qty + 1)} disabled={l.qty >= l.stock} className="p-1.5 rounded-lg bg-slate-100 disabled:opacity-40"><Plus className="w-3.5 h-3.5" /></button>
                  <span className="w-24 text-right font-bold">{money(l.unitPrice * l.qty, cur)}</span>
                  <button onClick={() => setQty(l.id, 0)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="Client (facultatif)" className="px-3 py-2 rounded-lg border border-slate-200" />
              <input value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} type="email" placeholder="Email client (facultatif)" className="px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div className="flex gap-2">
              {(["Espèces", "Carte", "Virement"] as const).map((m) => (
                <button key={m} onClick={() => setPayment(m)} className={`flex-1 px-3 py-2 rounded-lg font-bold ${payment === m ? "bg-[#07193d] text-white" : "bg-slate-100 text-slate-600"}`}>{m}</button>
              ))}
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
              <span className="text-slate-500">{articles} article(s)</span>
              <span className="text-xl font-extrabold text-slate-900">{money(total, cur)}</span>
            </div>
            <button
              onClick={() => void valider()}
              disabled={cart.length === 0 || saving || !entrepriseId}
              className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-5 h-5" />{saving ? "Validation…" : "Valider la vente"}
            </button>
            <p className="text-slate-400">Le stock est retiré de la base uniquement à la validation. Si un produit n&apos;a plus assez de stock, rien n&apos;est enregistré.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
