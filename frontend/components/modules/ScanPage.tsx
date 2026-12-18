"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Camera, CameraOff, Download, History, Minus, Plus, Printer, QrCode, ScanLine, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCodeScanner } from "@/lib/useCodeScanner";

export interface ScanProduct { id: string; sku: string; barcode?: string; name: string; stock: number; minStock?: number; scanCount?: number; archived?: boolean }

interface ScanRow { id: number; produit: string; sku: string; quantite: number; stock_apres: number; scanne_par: string | null; scanne_le: string }

export const qrPayloadProduit = (p: { sku: string }) => `BIZPILOT|${p.sku}`;

/** Fenêtre « QR code du produit » : afficher, imprimer l'étiquette, télécharger. */
export function ProductQrModal({ product, onClose }: { product: ScanProduct; onClose: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    void QRCode.toDataURL(qrPayloadProduit(product), { width: 320, margin: 1, errorCorrectionLevel: "M" }).then(setSrc);
  }, [product]);

  const print = () => {
    const w = window.open("", "_blank", "width=420,height=520");
    if (!w) return;
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
    w.document.write(`<html><head><title>Étiquette ${esc(product.sku)}</title></head><body style="font-family:sans-serif;text-align:center;padding:20px">
      <img src="${src}" style="width:240px;height:240px"/><h3 style="margin:8px 0 2px">${esc(product.name)}</h3><p style="margin:0;color:#555">${esc(product.sku)}</p>
      <script>window.onload=function(){window.print();}</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2"><QrCode className="w-4 h-4 text-blue-600" />QR code du produit</h3>
          <button onClick={onClose}><X className="w-4 h-4" /></button>
        </div>
        <div className="flex justify-center">{src ? <img src={src} alt={`QR ${product.sku}`} className="w-56 h-56" /> : <div className="w-56 h-56 bg-slate-100 rounded-xl" />}</div>
        <div className="text-center">
          <p className="font-bold text-slate-800 text-sm">{product.name}</p>
          <p className="text-slate-400">{product.sku}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="p-2 rounded-xl bg-slate-50"><p className="text-slate-500">Stock</p><p className="text-lg font-extrabold">{product.stock}</p></div>
          <div className="p-2 rounded-xl bg-blue-50"><p className="text-slate-500">Nombre de scans</p><p className="text-lg font-extrabold text-blue-700">{product.scanCount ?? 0}</p></div>
        </div>
        <p className="text-slate-500">Scannez ce code dans Ventes › « Vente par scan » : le produit va au panier et le stock baisse à la validation de la vente.</p>
        <div className="flex gap-2">
          <button onClick={print} disabled={!src} className="flex-1 px-3 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center gap-1.5"><Printer className="w-3.5 h-3.5" />Imprimer l&apos;étiquette</button>
          <a href={src} download={`qr_${product.sku}.png`} className="px-3 py-2 rounded-lg bg-slate-100 font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />PNG</a>
        </div>
      </div>
    </div>
  );
}

interface Props {
  entrepriseId: string | null;
  products: ScanProduct[];
  onScanned: () => void;
  toast: (m: string) => void;
}

export default function ScanPage({ entrepriseId, products, onScanned, toast }: Props) {
  const busy = useRef(false);
  const [qty, setQty] = useState(1);
  const [manual, setManual] = useState("");
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const [history, setHistory] = useState<ScanRow[]>([]);

  const loadHistory = useCallback(async () => {
    if (!entrepriseId) return;
    const { data } = await supabase.from("scans_produits").select("*").eq("entreprise_id", entrepriseId).order("scanne_le", { ascending: false }).limit(50);
    setHistory((data ?? []) as ScanRow[]);
  }, [entrepriseId]);
  useEffect(() => { void loadHistory(); }, [loadHistory]);

  const scan = useCallback(async (code: string) => {
    const c = code.trim();
    if (!c || !entrepriseId || busy.current) return;
    busy.current = true;
    const { data, error } = await supabase.rpc("scanner_produit", { eid: entrepriseId, code: c, quantite: qty });
    busy.current = false;
    if (error) {
      setLast({ ok: false, text: error.message });
      toast(error.message);
      return;
    }
    const r = data as { name: string; stock: number; scan_count: number; min_stock: number };
    const msg = `${r.name} : −${qty} → stock ${r.stock} (scan n° ${r.scan_count})`;
    setLast({ ok: true, text: msg + (r.stock <= r.min_stock ? " — stock bas !" : "") });
    toast(msg);
    if (navigator.vibrate) navigator.vibrate(80);
    onScanned();
    void loadHistory();
  }, [entrepriseId, qty, toast, onScanned, loadHistory]);

  // Caméra : le même code n'est compté qu'une fois toutes les 2 secondes (anti-doublon)
  const { videoRef, canvasRef, camera, start, stop } = useCodeScanner(scan, toast);

  const counts = [...products].filter((p) => !p.archived).sort((a, b) => (b.scanCount ?? 0) - (a.scanCount ?? 0));

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><ScanLine className="w-6 h-6 text-blue-600" />Scan QR des produits</h2>
        <p className="text-sm text-slate-500">Chaque scan retire la quantité choisie du stock et compte le nombre de scans du produit.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-4 text-xs">
          <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
            {camera ? (
              <>
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                <div className="absolute inset-10 border-2 border-emerald-400/80 rounded-xl pointer-events-none" />
              </>
            ) : (
              <p className="text-slate-400 flex flex-col items-center gap-2"><Camera className="w-8 h-8" />Caméra arrêtée</p>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {camera ? (
              <button onClick={stop} className="px-4 py-2 rounded-lg bg-slate-800 text-white font-bold flex items-center gap-1.5"><CameraOff className="w-3.5 h-3.5" />Arrêter la caméra</button>
            ) : (
              <button onClick={start} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5"><Camera className="w-3.5 h-3.5" />Scanner avec la caméra</button>
            )}
            <div className="flex items-center gap-1 ml-auto">
              <span className="font-semibold text-slate-600 mr-1">Quantité par scan</span>
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-1.5 rounded-lg bg-slate-100"><Minus className="w-3.5 h-3.5" /></button>
              <span className="w-8 text-center font-extrabold text-sm">{qty}</span>
              <button onClick={() => setQty(Math.min(1000, qty + 1))} className="p-1.5 rounded-lg bg-slate-100"><Plus className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void scan(manual); setManual(""); }} className="flex gap-2">
            <input autoFocus value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Douchette USB ou saisie : code QR, SKU ou code-barres" className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-100 font-bold">Valider</button>
          </form>
          {last && <p className={`p-3 rounded-xl font-semibold ${last.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{last.text}</p>}
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-3 text-xs">
          <h3 className="font-bold text-slate-900 text-sm">Nombre de scans par produit</h3>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {counts.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2">
                <div><p className="font-bold text-slate-800">{p.name}</p><p className="text-slate-400">{p.sku} · stock {p.stock}</p></div>
                <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-bold">{p.scanCount ?? 0} scan(s)</span>
              </div>
            ))}
            {counts.length === 0 && <p className="text-slate-400 py-4">Aucun produit.</p>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-3 text-xs">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2"><History className="w-4 h-4 text-blue-600" />Derniers scans</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500"><tr>{["Date", "Produit", "SKU", "Quantité", "Stock après", "Par"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">Aucun scan pour l&apos;instant.</td></tr> : history.map((h) => (
                <tr key={h.id}>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(h.scanne_le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="px-3 py-2 font-semibold">{h.produit}</td>
                  <td className="px-3 py-2 text-slate-500">{h.sku}</td>
                  <td className="px-3 py-2 text-rose-600 font-bold">−{h.quantite}</td>
                  <td className="px-3 py-2">{h.stock_apres}</td>
                  <td className="px-3 py-2 text-slate-500">{h.scanne_par ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
