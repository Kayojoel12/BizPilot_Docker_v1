"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { BrainCircuit, Crosshair, MapPin, Plus, RefreshCw, Search, Sparkles, Trash2, Upload, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { pick, readSpreadsheet, toNumber } from "@/lib/exports";
import { parseFrDate, toIsoDate } from "@/lib/dates";
import type { MapPoint } from "./CompetitorMap";

const CompetitorMap = dynamic(() => import("./CompetitorMap"), { ssr: false, loading: () => <div className="h-80 rounded-xl bg-slate-100" /> });

const AI_URL = (process.env.NEXT_PUBLIC_AI_URL ?? "").replace(/\/$/, "");

export interface IaProduct { id: string; sku: string; name: string; salePrice: number; archived?: boolean }

interface Concurrent { id: string; nom: string; categorie: string; latitude: number; longitude: number; source: string; osm_id?: string | null }
interface Releve { id: string; concurrent_id?: string | null; concurrent: string; produit_id?: string | null; produit: string; sku: string; prix: number; latitude?: number | null; longitude?: number | null; date_releve: string; source: string; releve_par?: string | null }
interface OsmResult { osm_id: string; nom: string; categorie: string; latitude: number; longitude: number; distance_m: number }

interface Marche { nb_releves: number; min: number; max: number; mediane: number; fiabilite: number; releves: { concurrent: string; prix: number; distance_m: number | null; age_jours: number }[] }
interface LignePrix { id: string; sku: string; nom: string; prix_achat: number; prix_actuel: number; cout_complet: number; prix_plancher: number; marche: Marche | null; ventes_90j: number; prix_conseille: number; ecart_pct: number | null; marge_nette_pct: number; position: string; strategie: string }
interface Strategie { titre: string; texte: string; priorite: "haute" | "moyenne" | "basse" }
interface ClientRisque { client: string; email: string; risque: number; segment: string; dernier_achat_jours: number; nb_achats: number; total_achats: number; rythme_habituel_jours: number; action: string }
interface Analyse {
  genere_le: string; devise: string; nb_concurrents: number; nb_releves: number;
  prix: { frais: { chiffre_affaires_90j: number; depenses_90j: number; ratio_brut: number }; marge_minimale_pct: number; rayon_m: number; produits: LignePrix[]; strategies: Strategie[] };
  fidelisation: { methode: string; precision_auc: number | null; horizon_jours: number; nb_clients: number; segments: Record<string, number>; ca_clients_a_risque: number; clients: ClientRisque[]; strategies: Strategie[] };
}

interface Props {
  entrepriseId: string | null;
  proprietaire: boolean;
  canAdd: boolean;
  canDelete: boolean;
  canEditPrices: boolean;
  products: IaProduct[];
  currency: string;
  onApplyPrice: (productId: string, price: number) => void;
  toast: (m: string) => void;
}

const CATEGORIES = [
  ["tous", "Tous les commerces"], ["alimentation", "Alimentation / marché"], ["electronique", "Électronique / téléphones"],
  ["mode", "Mode / chaussures"], ["beaute", "Beauté / coiffure"], ["pharmacie", "Pharmacie"],
  ["quincaillerie", "Quincaillerie"], ["restauration", "Restauration"],
] as const;

const PRIO = { haute: "bg-rose-50 border-rose-200 text-rose-800", moyenne: "bg-amber-50 border-amber-200 text-amber-800", basse: "bg-slate-50 border-slate-200 text-slate-700" };
const SEG = { "Champion": "bg-emerald-100 text-emerald-700", "Fidèle": "bg-blue-100 text-blue-700", "Nouveau": "bg-violet-100 text-violet-700", "À risque": "bg-amber-100 text-amber-800", "Perdu": "bg-rose-100 text-rose-700" } as Record<string, string>;
const POS = { "Aligné marché": "bg-blue-100 text-blue-700", "Prix d'attaque": "bg-emerald-100 text-emerald-700", "Premium": "bg-violet-100 text-violet-700", "Différenciation": "bg-amber-100 text-amber-800", "Sans données marché": "bg-slate-100 text-slate-600" } as Record<string, string>;

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }));
const dist = (m: number | null) => (m === null ? "position inconnue" : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);

function getPosition(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("GPS indisponible sur cet appareil."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => reject(new Error("Position refusée : autorisez la localisation dans le navigateur.")),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}

export default function IntelligencePage({ entrepriseId, proprietaire, canAdd, canDelete, canEditPrices, products, currency, onApplyPrice, toast }: Props) {
  const cur = currency.split(" ")[0] || "";
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [rayon, setRayon] = useState(2000);
  const [marge, setMarge] = useState(15);
  const [concurrents, setConcurrents] = useState<Concurrent[]>([]);
  const [releves, setReleves] = useState<Releve[]>([]);
  const [mode, setMode] = useState<"boutique" | "concurrent" | null>(null);
  const [nouveauConcurrent, setNouveauConcurrent] = useState("");
  const [categorie, setCategorie] = useState("tous");
  const [osm, setOsm] = useState<OsmResult[] | null>(null);
  const [busy, setBusy] = useState("");
  const [analyse, setAnalyse] = useState<Analyse | null>(null);
  const [onglet, setOnglet] = useState<"prix" | "fidelisation">("prix");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [form, setForm] = useState({ concurrentId: "", concurrentLibre: "", produitId: "", prix: "", date: toIsoDate(new Date()), gps: null as null | { latitude: number; longitude: number } });
  const fileRef = useRef<HTMLInputElement>(null);

  const charger = useCallback(async () => {
    if (!entrepriseId) return;
    const [e, c, r] = await Promise.all([
      supabase.from("entreprises").select("latitude,longitude,rayon_concurrence_m,marge_minimale").eq("id", entrepriseId).single(),
      supabase.from("concurrents").select("*").eq("entreprise_id", entrepriseId).order("nom"),
      supabase.from("releves_prix").select("*").eq("entreprise_id", entrepriseId).order("date_releve", { ascending: false }).limit(500),
    ]);
    if (e.data) {
      if (e.data.latitude !== null && e.data.longitude !== null) setPosition({ latitude: e.data.latitude, longitude: e.data.longitude });
      setRayon(e.data.rayon_concurrence_m ?? 2000);
      setMarge(Number(e.data.marge_minimale ?? 15));
    }
    if (c.error) toast(`Concurrents : ${c.error.message}`); else setConcurrents((c.data ?? []) as Concurrent[]);
    if (!r.error) setReleves((r.data ?? []).map((x) => ({ ...x, prix: Number(x.prix) })) as Releve[]);
  }, [entrepriseId, toast]);
  useEffect(() => { void charger(); }, [charger]);

  const enregistrerPosition = async (pos: { latitude: number; longitude: number } | null, r = rayon, m = marge) => {
    if (!entrepriseId) return;
    const { error } = await supabase.from("entreprises").update({
      latitude: pos?.latitude ?? null, longitude: pos?.longitude ?? null, rayon_concurrence_m: r, marge_minimale: m,
    }).eq("id", entrepriseId);
    if (error) toast("Enregistrement de la position refusé : seul le propriétaire peut la modifier.");
    else toast("Position et réglages enregistrés.");
  };

  const ajouterConcurrent = async (c: Omit<Concurrent, "id">) => {
    if (!entrepriseId) return null;
    const { data, error } = await supabase.from("concurrents").insert({ ...c, entreprise_id: entrepriseId }).select().single();
    if (error) { toast(error.code === "23505" ? `${c.nom} est déjà dans vos concurrents.` : `Ajout refusé : ${error.message}`); return null; }
    setConcurrents((prev) => [...prev, data as Concurrent].sort((a, b) => a.nom.localeCompare(b.nom)));
    return data as Concurrent;
  };

  const onPick = (lat: number, lon: number) => {
    if (mode === "boutique") {
      const pos = { latitude: lat, longitude: lon };
      setPosition(pos);
      setMode(null);
      void enregistrerPosition(pos);
    } else if (mode === "concurrent") {
      const nom = nouveauConcurrent.trim();
      if (!nom) return toast("Écrivez d'abord le nom du concurrent.");
      setMode(null);
      setNouveauConcurrent("");
      void ajouterConcurrent({ nom, categorie: "", latitude: lat, longitude: lon, source: "manuel" }).then((c) => c && toast(`${c.nom} ajouté sur la carte.`));
    }
  };

  const maPosition = async () => {
    try {
      setBusy("gps");
      const pos = await getPosition();
      setPosition(pos);
      await enregistrerPosition(pos);
    } catch (e) { toast((e as Error).message); } finally { setBusy(""); }
  };

  const appelIa = async (path: string, body: unknown) => {
    if (!AI_URL) throw new Error("Le serveur IA n'est pas encore configuré (NEXT_PUBLIC_AI_URL).");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Session expirée : reconnectez-vous.");
    let res: Response;
    try {
      res = await fetch(`${AI_URL}${path}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch {
      throw new Error("Serveur IA injoignable. S'il était en veille, il redémarre : réessayez dans 30 secondes.");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.detail ?? `Erreur du serveur IA (${res.status}).`);
    return json;
  };

  const chercherOsm = async () => {
    setBusy("osm");
    try {
      const r = await appelIa("/concurrents/osm", { categorie, rayon_m: Math.min(rayon, 10000) });
      setOsm(r.concurrents as OsmResult[]);
      if (!r.concurrents.length) toast("Aucun commerce de ce type sur OpenStreetMap dans ce rayon : ajoutez vos concurrents à la main.");
    } catch (e) { toast((e as Error).message); } finally { setBusy(""); }
  };

  const lancerAnalyse = async () => {
    setBusy("analyse");
    try { setAnalyse(await appelIa("/analyse", {}) as Analyse); }
    catch (e) { toast((e as Error).message); } finally { setBusy(""); }
  };

  const gpsReleve = async () => {
    try { setBusy("gps2"); const pos = await getPosition(); setForm((f) => ({ ...f, gps: pos })); toast("Position du relevé enregistrée."); }
    catch (e) { toast((e as Error).message); } finally { setBusy(""); }
  };

  const ajouterReleve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entrepriseId) return;
    const p = products.find((x) => x.id === form.produitId);
    const c = concurrents.find((x) => x.id === form.concurrentId);
    const prix = toNumber(form.prix);
    if (!p || prix <= 0 || (!c && !form.concurrentLibre.trim())) return toast("Choisissez le produit, le concurrent et un prix.");
    const { data, error } = await supabase.from("releves_prix").insert({
      entreprise_id: entrepriseId, concurrent_id: c?.id ?? null, concurrent: c?.nom ?? form.concurrentLibre.trim(),
      produit_id: p.id, produit: p.name, sku: p.sku, prix, date_releve: form.date,
      latitude: form.gps?.latitude ?? null, longitude: form.gps?.longitude ?? null, source: "terrain",
    }).select().single();
    if (error) return toast(`Relevé refusé : ${error.message}`);
    setReleves((prev) => [{ ...(data as Releve), prix: Number(data.prix) }, ...prev]);
    setForm((f) => ({ ...f, prix: "", gps: null }));
    toast(`Prix de ${p.name} chez ${c?.nom ?? form.concurrentLibre} enregistré.`);
  };

  const importerReleves = async (file: File) => {
    if (!entrepriseId) return;
    try {
      const rows = await readSpreadsheet(file);
      const lignes = rows.map((r) => {
        const sku = String(pick(r, "SKU", "Référence", "Ref", "Code") ?? "").trim();
        const nom = String(pick(r, "Produit", "Article", "Désignation", "Nom") ?? "").trim();
        const p = products.find((x) => (sku && x.sku.toUpperCase() === sku.toUpperCase()) || (nom && x.name.toLowerCase() === nom.toLowerCase()));
        const conc = String(pick(r, "Concurrent", "Magasin", "Boutique", "Enseigne") ?? "").trim();
        const c = concurrents.find((x) => x.nom.toLowerCase() === conc.toLowerCase());
        const lat = toNumber(pick(r, "Latitude", "Lat")), lon = toNumber(pick(r, "Longitude", "Lon", "Lng"));
        const d = parseFrDate(pick(r, "Date", "Date relevé") as string);
        return {
          entreprise_id: entrepriseId, concurrent_id: c?.id ?? null, concurrent: c?.nom ?? conc,
          produit_id: p?.id ?? null, produit: p?.name ?? nom, sku: p?.sku ?? sku,
          prix: toNumber(pick(r, "Prix", "Prix concurrent", "Prix de vente", "Price")),
          latitude: lat || c?.latitude || null, longitude: lon || c?.longitude || null,
          date_releve: d ? toIsoDate(d) : toIsoDate(new Date()), source: "import",
        };
      }).filter((l) => l.prix > 0 && (l.produit || l.sku));
      if (!lignes.length) return toast("Aucune ligne lisible : colonnes attendues Concurrent, Produit ou SKU, Prix (Date, Latitude, Longitude facultatifs).");
      const { error } = await supabase.from("releves_prix").insert(lignes);
      if (error) return toast(`Import refusé : ${error.message}`);
      toast(`${lignes.length} prix concurrent(s) importé(s).`);
      void charger();
    } catch { toast("Fichier illisible : utilisez un CSV ou un Excel (.xlsx)."); }
  };

  const supprimer = async (table: "releves_prix" | "concurrents", id: string) => {
    if (!entrepriseId) return;
    const { data, error } = await supabase.from(table).delete().eq("entreprise_id", entrepriseId).eq("id", id).select("id");
    if (error || !data?.length) return toast("Suppression refusée : droit « Supprimer » nécessaire.");
    if (table === "releves_prix") setReleves((p) => p.filter((r) => r.id !== id)); else setConcurrents((p) => p.filter((c) => c.id !== id));
  };

  const points: MapPoint[] = useMemo(() => [
    ...concurrents.map((c) => ({ id: c.id, nom: c.nom, latitude: c.latitude, longitude: c.longitude, info: c.categorie || c.source })),
    ...(osm ?? []).filter((o) => !concurrents.some((c) => c.osm_id === o.osm_id))
      .map((o) => ({ id: o.osm_id, nom: o.nom, latitude: o.latitude, longitude: o.longitude, info: `${o.categorie} · OpenStreetMap, non ajouté`, couleur: "#94a3b8" })),
  ], [concurrents, osm]);

  const actifs = products.filter((p) => !p.archived);

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><BrainCircuit className="w-6 h-6 text-blue-600" />BizPilot IA</h2>
          <p className="text-sm text-slate-500">Prix conseillés face aux concurrents proches, selon vos coûts, et fidélisation de vos clients.</p>
        </div>
        <button onClick={() => void lancerAnalyse()} disabled={busy === "analyse"} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#7c3aed] text-sm font-bold text-white shadow-md disabled:opacity-60">
          {busy === "analyse" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {busy === "analyse" ? "Analyse en cours…" : "Lancer l'analyse IA"}
        </button>
      </div>
      {!AI_URL && <p className="p-3 rounded-xl bg-amber-50 text-amber-800 font-semibold">Le serveur IA n&apos;est pas encore en ligne : la carte et les relevés fonctionnent, l&apos;analyse sera disponible après sa mise en service.</p>}

      {/* 1. Carte : boutique et concurrents */}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5 mr-auto"><MapPin className="w-4 h-4 text-blue-600" />Ma boutique et mes concurrents</h3>
            {proprietaire && <button onClick={() => void maPosition()} disabled={busy === "gps"} className="px-3 py-2 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1.5"><Crosshair className="w-3.5 h-3.5" />Ma position GPS</button>}
            {proprietaire && <button onClick={() => setMode(mode === "boutique" ? null : "boutique")} className={`px-3 py-2 rounded-lg font-bold ${mode === "boutique" ? "bg-blue-100 text-blue-700" : "bg-slate-100"}`}>Placer sur la carte</button>}
          </div>
          {mode && <p className="p-2 rounded-lg bg-blue-50 text-blue-700 font-semibold">Cliquez sur la carte pour placer {mode === "boutique" ? "votre boutique" : `« ${nouveauConcurrent} »`}.</p>}
          {!position && <p className="p-2 rounded-lg bg-amber-50 text-amber-800 font-semibold">Placez votre boutique (GPS ou clic sur la carte) pour que l&apos;IA sache quels concurrents sont proches.</p>}
          <CompetitorMap centre={position} rayon={rayon} points={points} onPick={mode ? onPick : undefined} />
          {proprietaire && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="font-semibold text-slate-600">Rayon d&apos;analyse
                <select value={rayon} onChange={(e) => { const r = Number(e.target.value); setRayon(r); void enregistrerPosition(position, r); }} className="block mt-1 px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {[500, 1000, 2000, 3000, 5000, 10000].map((r) => <option key={r} value={r}>{r >= 1000 ? `${r / 1000} km` : `${r} m`}</option>)}
                </select>
              </label>
              <label className="font-semibold text-slate-600">Marge nette minimale (%)
                <input type="number" min={0} max={200} value={marge} onChange={(e) => setMarge(Number(e.target.value))} onBlur={() => void enregistrerPosition(position, rayon, marge)} className="block mt-1 w-28 px-3 py-2 rounded-lg border border-slate-200" />
              </label>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-3">
          <h3 className="font-bold text-slate-900 text-sm">Concurrents ({concurrents.length})</h3>
          <div className="flex gap-2">
            <select value={categorie} onChange={(e) => setCategorie(e.target.value)} className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white">
              {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button onClick={() => void chercherOsm()} disabled={!position || busy === "osm"} className="px-3 py-2 rounded-lg bg-slate-800 text-white font-bold flex items-center gap-1.5 disabled:opacity-50">
              {busy === "osm" ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}Chercher autour
            </button>
          </div>
          {osm && osm.length > 0 && (
            <div className="rounded-xl border border-slate-100 max-h-44 overflow-y-auto divide-y divide-slate-100">
              {osm.map((o) => {
                const deja = concurrents.some((c) => c.osm_id === o.osm_id);
                return (
                  <div key={o.osm_id} className="flex items-center gap-2 p-2">
                    <div className="flex-1 min-w-0"><p className="font-bold truncate">{o.nom}</p><p className="text-slate-400">{o.categorie} · {dist(o.distance_m)}</p></div>
                    {canAdd && <button disabled={deja} onClick={() => void ajouterConcurrent({ nom: o.nom, categorie: o.categorie, latitude: o.latitude, longitude: o.longitude, source: "osm", osm_id: o.osm_id })} className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold disabled:opacity-40">{deja ? "Ajouté" : "Ajouter"}</button>}
                  </div>
                );
              })}
            </div>
          )}
          {canAdd && (
            <div className="flex gap-2">
              <input value={nouveauConcurrent} onChange={(e) => setNouveauConcurrent(e.target.value)} placeholder="Concurrent absent de la carte : son nom" className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
              <button onClick={() => { if (!nouveauConcurrent.trim()) return toast("Écrivez le nom du concurrent."); setMode("concurrent"); }} className="px-3 py-2 rounded-lg bg-slate-100 font-bold flex items-center gap-1"><Plus className="w-3.5 h-3.5" />Placer</button>
            </div>
          )}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
            {concurrents.map((c) => (
              <div key={c.id} className="flex items-center gap-2 py-2">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <div className="flex-1 min-w-0"><p className="font-bold truncate">{c.nom}</p><p className="text-slate-400">{c.categorie || c.source} · {releves.filter((r) => r.concurrent_id === c.id).length} prix relevé(s)</p></div>
                {canDelete && <button onClick={() => void supprimer("concurrents", c.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 className="w-3.5 h-3.5" /></button>}
              </div>
            ))}
            {concurrents.length === 0 && <p className="text-slate-400 py-3">Aucun concurrent : cherchez autour de vous ou ajoutez-en à la main.</p>}
          </div>
        </div>
      </div>

      {/* 2. Relevés de prix */}
      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-900 text-sm mr-auto">Prix relevés chez les concurrents ({releves.length})</h3>
          {canAdd && <button onClick={() => fileRef.current?.click()} className="px-3 py-2 rounded-lg bg-slate-100 font-bold flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" />Importer CSV / Excel</button>}
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importerReleves(f); e.target.value = ""; }} />
        </div>
        {canAdd && (
          <form onSubmit={(e) => void ajouterReleve(e)} className="grid grid-cols-2 lg:grid-cols-6 gap-2 items-end">
            <select value={form.produitId} onChange={(e) => setForm({ ...form, produitId: e.target.value })} className="col-span-2 px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Produit…</option>
              {actifs.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku}) — chez moi {fmt(p.salePrice)} {cur}</option>)}
            </select>
            {concurrents.length ? (
              <select value={form.concurrentId} onChange={(e) => setForm({ ...form, concurrentId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">Concurrent…</option>
                {concurrents.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            ) : (
              <input value={form.concurrentLibre} onChange={(e) => setForm({ ...form, concurrentLibre: e.target.value })} placeholder="Concurrent" className="px-3 py-2 rounded-lg border border-slate-200" />
            )}
            <input value={form.prix} onChange={(e) => setForm({ ...form, prix: e.target.value })} inputMode="decimal" placeholder={`Prix (${cur})`} className="px-3 py-2 rounded-lg border border-slate-200" />
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <div className="flex gap-2">
              <button type="button" onClick={() => void gpsReleve()} title="Je suis chez le concurrent : enregistrer ma position" className={`px-3 py-2 rounded-lg font-bold ${form.gps ? "bg-emerald-100 text-emerald-700" : "bg-slate-100"}`}><Crosshair className="w-3.5 h-3.5" /></button>
              <button type="submit" className="flex-1 px-3 py-2 rounded-lg bg-blue-600 text-white font-bold">Ajouter</button>
            </div>
          </form>
        )}
        <p className="text-slate-400">Import : colonnes <b>Concurrent</b>, <b>Produit</b> ou <b>SKU</b>, <b>Prix</b> ; facultatif : Date, Latitude, Longitude. Le bouton GPS sert quand vous êtes sur place chez le concurrent.</p>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 sticky top-0"><tr>{["Date", "Concurrent", "Produit", "Prix", "Source", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {releves.slice(0, 200).map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.date_releve).toLocaleDateString("fr-FR")}</td>
                  <td className="px-3 py-2 font-semibold">{r.concurrent}</td>
                  <td className="px-3 py-2">{r.produit} <span className="text-slate-400">{r.sku}</span></td>
                  <td className="px-3 py-2 font-bold">{fmt(r.prix)} {cur}</td>
                  <td className="px-3 py-2 text-slate-500">{r.source}{r.latitude !== null && r.latitude !== undefined ? " · GPS" : ""}</td>
                  <td className="px-3 py-2">{canDelete && <button onClick={() => void supprimer("releves_prix", r.id)} className="p-1 rounded text-rose-500 hover:bg-rose-50"><Trash2 className="w-3.5 h-3.5" /></button>}</td>
                </tr>
              ))}
              {releves.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">Aucun prix relevé : notez les prix de vos meilleures ventes chez 3 à 5 concurrents proches.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Résultats de l'analyse */}
      {analyse && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(["prix", "fidelisation"] as const).map((o) => (
              <button key={o} onClick={() => setOnglet(o)} className={`px-4 py-2 rounded-xl font-bold ${onglet === o ? "bg-[#07193d] text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
                {o === "prix" ? "Prix et positionnement" : "Fidélisation des clients"}
              </button>
            ))}
            <span className="ml-auto self-center text-slate-400">Analyse du {new Date(analyse.genere_le).toLocaleDateString("fr-FR")}</span>
          </div>

          {onglet === "prix" ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ["CA 90 jours", `${fmt(analyse.prix.frais.chiffre_affaires_90j)} ${cur}`],
                  ["Dépenses 90 jours", `${fmt(analyse.prix.frais.depenses_90j)} ${cur}`],
                  ["Part des frais dans le prix", `${(analyse.prix.frais.ratio_brut * 100).toFixed(0)} %`],
                  ["Relevés utilisés", `${analyse.nb_releves} · ${analyse.nb_concurrents} concurrents`],
                ].map(([k, v]) => <div key={k} className="bg-white rounded-2xl p-4 border border-slate-100"><p className="text-slate-500">{k}</p><p className="text-lg font-extrabold">{v}</p></div>)}
              </div>
              <Strategies items={analyse.prix.strategies} titre="Stratégies face à la concurrence" />
              <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500"><tr>{["Produit", "Mon prix", "Coût complet", "Plancher", "Concurrents (min · médian · max)", "Prix conseillé", "Position", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {analyse.prix.produits.map((l) => (
                      <React.Fragment key={l.id}>
                        <tr className="cursor-pointer hover:bg-slate-50" onClick={() => setOuvert(ouvert === l.id ? null : l.id)}>
                          <td className="px-3 py-2"><p className="font-bold">{l.nom}</p><p className="text-slate-400">{l.sku} · {l.ventes_90j} vendus / 90 j</p></td>
                          <td className={`px-3 py-2 font-semibold ${l.prix_actuel < l.prix_plancher ? "text-rose-600" : ""}`}>{fmt(l.prix_actuel)}</td>
                          <td className="px-3 py-2">{fmt(l.cout_complet)}</td>
                          <td className="px-3 py-2">{fmt(l.prix_plancher)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{l.marche ? `${fmt(l.marche.min)} · ${fmt(l.marche.mediane)} · ${fmt(l.marche.max)} (${l.marche.nb_releves})` : "—"}</td>
                          <td className="px-3 py-2"><p className="font-extrabold text-blue-700 text-sm">{fmt(l.prix_conseille)} {cur}</p>{l.ecart_pct !== null && <p className={l.ecart_pct >= 0 ? "text-emerald-600" : "text-rose-600"}>{l.ecart_pct > 0 ? "+" : ""}{l.ecart_pct} % · marge {l.marge_nette_pct} %</p>}</td>
                          <td className="px-3 py-2"><span className={`px-2 py-1 rounded-full font-bold whitespace-nowrap ${POS[l.position] ?? "bg-slate-100"}`}>{l.position}</span></td>
                          <td className="px-3 py-2">{canEditPrices && l.prix_conseille !== l.prix_actuel && (
                            <button onClick={(e) => { e.stopPropagation(); if (window.confirm(`Passer ${l.nom} de ${fmt(l.prix_actuel)} à ${fmt(l.prix_conseille)} ${cur} ?`)) onApplyPrice(l.id, l.prix_conseille); }} className="px-2 py-1 rounded-lg bg-blue-600 text-white font-bold whitespace-nowrap">Appliquer</button>
                          )}</td>
                        </tr>
                        {ouvert === l.id && (
                          <tr><td colSpan={8} className="px-3 py-3 bg-slate-50">
                            <p className="font-semibold text-slate-700 mb-2">{l.strategie}</p>
                            {l.marche && <div className="flex flex-wrap gap-2">{l.marche.releves.map((r, i) => <span key={i} className="px-2 py-1 rounded-lg bg-white border border-slate-200">{r.concurrent} : <b>{fmt(r.prix)}</b> · {dist(r.distance_m)} · il y a {r.age_jours} j</span>)}</div>}
                            <p className="text-slate-400 mt-2">Coût complet = prix d&apos;achat + part des dépenses. Plancher = prix minimum pour couvrir ce coût avec {analyse.prix.marge_minimale_pct} % de marge. Concurrents dans un rayon de {dist(analyse.prix.rayon_m)}, pondérés par la distance et la fraîcheur du relevé{l.marche ? ` (fiabilité ${Math.round(l.marche.fiabilite * 100)} %)` : ""}.</p>
                          </td></tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                {["Champion", "Fidèle", "Nouveau", "À risque", "Perdu"].map((s) => (
                  <div key={s} className="bg-white rounded-2xl p-4 border border-slate-100"><p className="text-slate-500">{s}</p><p className="text-lg font-extrabold">{analyse.fidelisation.segments[s] ?? 0}</p></div>
                ))}
                <div className="bg-white rounded-2xl p-4 border border-slate-100"><p className="text-slate-500">CA des clients à risque</p><p className="text-lg font-extrabold text-rose-600">{fmt(analyse.fidelisation.ca_clients_a_risque)} {cur}</p></div>
              </div>
              <p className="p-3 rounded-xl bg-blue-50 text-blue-800 flex items-center gap-2"><Users className="w-4 h-4" />
                Méthode : {analyse.fidelisation.methode}{analyse.fidelisation.precision_auc !== null ? ` · fiabilité mesurée ${Math.round(analyse.fidelisation.precision_auc * 100)} %` : ""} · « parti » = pas d&apos;achat depuis {analyse.fidelisation.horizon_jours} jours · {analyse.fidelisation.nb_clients} clients suivis.
              </p>
              <Strategies items={analyse.fidelisation.strategies} titre="Stratégies de fidélisation" />
              <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500"><tr>{["Client", "Risque de départ", "Segment", "Dernier achat", "Achats", "Total", "Action conseillée"].map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {analyse.fidelisation.clients.map((c) => (
                      <tr key={c.client}>
                        <td className="px-3 py-2"><p className="font-bold">{c.client}</p><p className="text-slate-400">{c.email}</p></td>
                        <td className="px-3 py-2 w-40"><div className="h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${c.risque >= 0.5 ? "bg-rose-500" : c.risque >= 0.3 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${Math.round(c.risque * 100)}%` }} /></div><p className="mt-1 font-semibold">{Math.round(c.risque * 100)} %</p></td>
                        <td className="px-3 py-2"><span className={`px-2 py-1 rounded-full font-bold whitespace-nowrap ${SEG[c.segment] ?? ""}`}>{c.segment}</span></td>
                        <td className="px-3 py-2 whitespace-nowrap">il y a {c.dernier_achat_jours} j<p className="text-slate-400">habitude : tous les {c.rythme_habituel_jours} j</p></td>
                        <td className="px-3 py-2">{c.nb_achats}</td>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">{fmt(c.total_achats)} {cur}</td>
                        <td className="px-3 py-2 text-slate-600 min-w-64">{c.action}</td>
                      </tr>
                    ))}
                    {analyse.fidelisation.clients.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">Aucun client nommé dans les ventes : renseignez le nom du client à la caisse.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Strategies({ items, titre }: { items: Strategie[]; titre: string }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-3">
      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-violet-600" />{titre}</h3>
      <div className="grid md:grid-cols-2 gap-3">
        {items.map((s) => (
          <div key={s.titre} className={`p-3 rounded-xl border ${PRIO[s.priorite]}`}>
            <p className="font-bold">{s.titre} <span className="font-normal opacity-70">· priorité {s.priorite}</span></p>
            <p className="mt-1">{s.texte}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
