// Chiffres du tableau de bord calculés à partir des vraies données de l'entreprise
// (ventes, dépenses, produits, mouvements de stock), jamais de valeurs fixes.
import { parseFrDate } from "./dates";

export type Periode = "Aujourd'hui" | "Cette semaine" | "Ce mois-ci" | "Cette année";

interface Ligne { id?: string; name: string; qty: number; unitPrice: number; total?: number }
export interface VenteLike { id: string; reference: string; client: string; date: string; itemsCount: number; mainProduct: string; amount: number; paymentMethod: string; status: string; lignes?: Ligne[] }
export interface DepenseLike { date: string; amount: number }
export interface ProduitLike { id: string; name: string; purchasePrice: number; imageType: string; customImageUrl?: string }
export interface MouvementLike { id: string; date: string; product: string; type: string; qty: number; reason: string }

const jour = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const valide = (v: VenteLike) => v.status !== "Annulée";

/** [début, fin[ de la période en cours et de la période précédente de même longueur. */
export function bornes(p: Periode, now = new Date()) {
  const t = jour(now);
  let debut: Date, prevDebut: Date;
  if (p === "Aujourd'hui") { debut = t; prevDebut = new Date(t.getTime() - 86400000); }
  else if (p === "Cette semaine") {
    const lundi = new Date(t); lundi.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    debut = lundi; prevDebut = new Date(lundi); prevDebut.setDate(lundi.getDate() - 7);
  } else if (p === "Ce mois-ci") { debut = new Date(t.getFullYear(), t.getMonth(), 1); prevDebut = new Date(t.getFullYear(), t.getMonth() - 1, 1); }
  else { debut = new Date(t.getFullYear(), 0, 1); prevDebut = new Date(t.getFullYear() - 1, 0, 1); }
  // période précédente comparée à durée égale (ex. 1er → 18 du mois dernier)
  const ecoule = now.getTime() - debut.getTime();
  return { debut, fin: now, prevDebut, prevFin: new Date(prevDebut.getTime() + ecoule) };
}

const dans = (s: string, a: Date, b: Date) => { const d = parseFrDate(s); return !!d && d >= a && d <= b; };

/** Variation en % ; null quand la période précédente est vide (pas de comparaison possible). */
const variation = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

function coutAchat(v: VenteLike, prixAchat: Map<string, number>) {
  return (v.lignes ?? []).reduce((s, l) => s + (prixAchat.get(String(l.id)) ?? 0) * (Number(l.qty) || 0), 0);
}

export function kpis(ventes: VenteLike[], depenses: DepenseLike[], produits: ProduitLike[], p: Periode, now = new Date()) {
  const b = bornes(p, now);
  const prixAchat = new Map(produits.map((x) => [String(x.id), Number(x.purchasePrice) || 0]));
  const calc = (a: Date, z: Date) => {
    const vs = ventes.filter((v) => valide(v) && dans(v.date, a, z));
    const ca = vs.reduce((s, v) => s + (Number(v.amount) || 0), 0);
    const dep = depenses.filter((d) => dans(d.date, a, z)).reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const cout = vs.reduce((s, v) => s + coutAchat(v, prixAchat), 0);
    return { ca, nb: vs.length, benefice: ca - cout - dep };
  };
  const cur = calc(b.debut, b.fin), prev = calc(b.prevDebut, b.prevFin);
  return {
    ca: cur.ca, nb: cur.nb, benefice: cur.benefice,
    varCa: variation(cur.ca, prev.ca), varNb: variation(cur.nb, prev.nb),
    varBenefice: prev.benefice !== 0 ? ((cur.benefice - prev.benefice) / Math.abs(prev.benefice)) * 100 : null,
  };
}

export interface PointCourbe { day: string; value: number; formatted: string; x: number; y: number }

const JOURS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

/** Chiffre d'affaires par jour sur 7 ou 30 jours, mis à l'échelle du graphique (x 55→577, y 180→24). */
export function courbe(ventes: VenteLike[], nbJours: 7 | 30, fmt: (n: number) => string, now = new Date()) {
  const t = jour(now);
  const jours = Array.from({ length: nbJours }, (_, i) => { const d = new Date(t); d.setDate(t.getDate() - (nbJours - 1 - i)); return d; });
  const totaux = jours.map(() => 0);
  for (const v of ventes) {
    if (!valide(v)) continue;
    const d = parseFrDate(v.date); if (!d) continue;
    const i = Math.round((jour(d).getTime() - jours[0].getTime()) / 86400000);
    if (i >= 0 && i < nbJours) totaux[i] += Number(v.amount) || 0;
  }
  const max = Math.max(...totaux);
  const pas = echelle(max);
  const haut = pas * 4;
  const points: PointCourbe[] = jours.map((d, i) => ({
    day: nbJours === 7 ? JOURS[d.getDay()] : (i % 5 === 0 || i === nbJours - 1 ? String(d.getDate()) : ""),
    value: totaux[i],
    formatted: fmt(totaux[i]),
    x: 55 + (522 * i) / (nbJours - 1),
    y: 180 - (156 * totaux[i]) / haut,
  }));
  const graduations = [4, 3, 2, 1, 0].map((k) => ({ y: 180 - 39 * k, label: court(pas * k) }));
  return { points, graduations, total: totaux.reduce((s, n) => s + n, 0) };
}

/** Pas « rond » de graduation (1, 2, 2,5 ou 5 × 10ⁿ) pour 4 intervalles. */
function echelle(max: number) {
  if (max <= 0) return 250;
  const brut = max / 4, p = 10 ** Math.floor(Math.log10(brut));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut) ?? 10 * p;
}
const court = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(Math.round(n)));

/** Les produits les plus vendus (quantités), à partir du détail des ventes par scan ou du libellé. */
export function topProduits(ventes: VenteLike[], produits: ProduitLike[], p: Periode, now = new Date()) {
  const b = bornes(p, now);
  const agg = new Map<string, { name: string; qty: number; ca: number; id?: string }>();
  const add = (key: string, name: string, qty: number, ca: number, id?: string) => {
    const e = agg.get(key) ?? { name, qty: 0, ca: 0, id };
    e.qty += qty; e.ca += ca; agg.set(key, e);
  };
  for (const v of ventes) {
    if (!valide(v) || !dans(v.date, b.debut, b.fin)) continue;
    if (v.lignes?.length) {
      for (const l of v.lignes) add(String(l.id ?? l.name).toLowerCase(), l.name, Number(l.qty) || 0, Number(l.total) || (Number(l.unitPrice) || 0) * (Number(l.qty) || 0), l.id ? String(l.id) : undefined);
    } else if (v.mainProduct) {
      add(v.mainProduct.trim().toLowerCase(), v.mainProduct.trim(), Number(v.itemsCount) || 1, Number(v.amount) || 0);
    }
  }
  const liste = [...agg.values()].sort((a, z) => z.qty - a.qty || z.ca - a.ca).slice(0, 3);
  const maxQ = liste[0]?.qty || 1;
  return liste.map((e, i) => {
    const prod = produits.find((x) => (e.id && String(x.id) === e.id) || x.name.toLowerCase() === e.name.toLowerCase());
    return { rank: i + 1, name: e.name, qty: e.qty, ca: e.ca, progress: Math.max(6, Math.round((e.qty / maxQ) * 100)), imageType: prod?.imageType, customImageUrl: prod?.customImageUrl };
  });
}

/** Répartition du chiffre d'affaires par moyen de paiement. */
export function repartition(ventes: VenteLike[], p: Periode, now = new Date()) {
  const b = bornes(p, now);
  const m = new Map<string, number>();
  for (const v of ventes) if (valide(v) && dans(v.date, b.debut, b.fin)) m.set(v.paymentMethod || "Autre", (m.get(v.paymentMethod || "Autre") ?? 0) + (Number(v.amount) || 0));
  const total = [...m.values()].reduce((s, n) => s + n, 0);
  return { total, parts: [...m.entries()].sort((a, z) => z[1] - a[1]).map(([label, montant]) => ({ label, montant, pct: total ? Math.round((montant / total) * 100) : 0 })) };
}

export interface Activite { id: string; type: "vente" | "stock"; title: string; subtitle: string; time: string; quand: number }

/** « Il y a 5 min », « Hier, 14:35 », « 12 Déc » … */
export function ilYa(d: Date, now = new Date()) {
  const min = Math.round((now.getTime() - d.getTime()) / 60000);
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  if (min < 24 * 60 && d.getDate() === now.getDate()) return `Il y a ${Math.round(min / 60)} h`;
  const hier = new Date(now); hier.setDate(now.getDate() - 1);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (d.toDateString() === hier.toDateString()) return `Hier, ${hm}`;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

/** Les 4 derniers événements : ventes et mouvements de stock. */
export function activites(ventes: VenteLike[], mouvements: MouvementLike[], fmt: (n: number) => string, now = new Date()): Activite[] {
  const items: Activite[] = [];
  for (const v of ventes) {
    const d = parseFrDate(v.date); if (!d) continue;
    items.push({ id: `v-${v.id}`, type: "vente", title: v.status === "Annulée" ? "Vente annulée" : `Vente ${fmt(Number(v.amount) || 0)}`, subtitle: `${v.reference} · ${v.client || "Client comptoir"}`, time: ilYa(d, now), quand: d.getTime() });
  }
  for (const m of mouvements) {
    if (m.reason === "Vente par scan") continue; // déjà comptée dans la vente
    const d = parseFrDate(m.date); if (!d) continue;
    items.push({ id: `m-${m.id}`, type: "stock", title: `Stock : ${m.type.toLowerCase()} de ${m.qty}`, subtitle: `${m.product}${m.reason ? ` · ${m.reason}` : ""}`, time: ilYa(d, now), quand: d.getTime() });
  }
  return items.sort((a, z) => z.quand - a.quand).slice(0, 4);
}

// ---------------------------------------------------------------------------
// Page Ventes : cartes du haut (mois en cours)
// ---------------------------------------------------------------------------
export function cartesVentes(ventes: VenteLike[], now = new Date()) {
  const b = bornes("Ce mois-ci", now);
  const du = (a: Date, z: Date) => ventes.filter((v) => valide(v) && dans(v.date, a, z));
  const cur = du(b.debut, b.fin), prev = du(b.prevDebut, b.prevFin);
  const somme = (l: VenteLike[]) => l.reduce((s, v) => s + (Number(v.amount) || 0), 0);
  const ca = somme(cur), caPrev = somme(prev);
  const panier = cur.length ? ca / cur.length : 0, panierPrev = prev.length ? caPrev / prev.length : 0;
  const payees = cur.filter((v) => v.status === "Payée").length, payeesPrev = prev.filter((v) => v.status === "Payée").length;
  const attente = ventes.filter((v) => v.status === "En attente");
  return {
    ca, varCa: variation(ca, caPrev),
    panier, varPanier: variation(panier, panierPrev),
    payees, varPayees: variation(payees, payeesPrev),
    attente: somme(attente), nbAttente: attente.length,
  };
}

// ---------------------------------------------------------------------------
// Page Rapports
// ---------------------------------------------------------------------------
export type PeriodeRapport = "Ce mois" | "Trimestre" | "Cette année";

function bornesRapport(p: PeriodeRapport, now = new Date()) {
  if (p === "Ce mois") return bornes("Ce mois-ci", now);
  if (p === "Cette année") return bornes("Cette année", now);
  const t = jour(now), q = Math.floor(t.getMonth() / 3);
  const debut = new Date(t.getFullYear(), q * 3, 1), prevDebut = new Date(t.getFullYear(), q * 3 - 3, 1);
  return { debut, fin: now, prevDebut, prevFin: new Date(prevDebut.getTime() + (now.getTime() - debut.getTime())) };
}

export interface AchatLike { date: string; total: number }
export interface ProduitStock extends ProduitLike { stock: number; salePrice?: number }

export function rapport(ventes: VenteLike[], achats: AchatLike[], depenses: DepenseLike[], produits: ProduitStock[], p: PeriodeRapport, now = new Date()) {
  const b = bornesRapport(p, now);
  const prixAchat = new Map(produits.map((x) => [String(x.id), Number(x.purchasePrice) || 0]));
  const parNom = new Map(produits.map((x) => [x.name.trim().toLowerCase(), x]));
  const calc = (a: Date, z: Date) => {
    const vs = ventes.filter((v) => valide(v) && dans(v.date, a, z));
    const ca = vs.reduce((s, v) => s + (Number(v.amount) || 0), 0);
    const ach = achats.filter((x) => dans(x.date, a, z)).reduce((s, x) => s + (Number(x.total) || 0), 0);
    const dep = depenses.filter((d) => dans(d.date, a, z)).reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const cout = vs.reduce((s, v) => s + coutAchat(v, prixAchat), 0);
    return { ca, ach, dep, benefice: ca - cout - dep, vs };
  };
  const cur = calc(b.debut, b.fin), prev = calc(b.prevDebut, b.prevFin);

  // Marge par produit : prix de vente − prix d'achat, sur les ventes détaillées (scan)
  // ou sur les ventes saisies dont le libellé correspond exactement à un produit.
  const marges = new Map<string, { name: string; qty: number; marge: number }>();
  const addMarge = (name: string, qty: number, marge: number) => {
    const k = name.toLowerCase(), e = marges.get(k) ?? { name, qty: 0, marge: 0 };
    e.qty += qty; e.marge += marge; marges.set(k, e);
  };
  for (const v of cur.vs) {
    if (v.lignes?.length) {
      for (const l of v.lignes) {
        const q = Number(l.qty) || 0, pu = Number(l.unitPrice) || 0;
        addMarge(l.name, q, (Number(l.total) || pu * q) - (prixAchat.get(String(l.id)) ?? 0) * q);
      }
    } else {
      const prod = parNom.get(v.mainProduct.trim().toLowerCase());
      if (prod) { const q = Number(v.itemsCount) || 1; addMarge(prod.name, q, (Number(v.amount) || 0) - (Number(prod.purchasePrice) || 0) * q); }
    }
  }
  const topMarges = [...marges.values()].filter((m) => m.qty > 0).sort((a, z) => z.marge - a.marge).slice(0, 5);
  const maxMarge = Math.max(1, ...topMarges.map((m) => m.marge));

  // Jours de la semaine et créneaux horaires qui pèsent le plus
  const parJour = Array(7).fill(0) as number[], parCreneau = new Map<string, number>();
  let avecHeure = 0;
  for (const v of cur.vs) {
    const d = parseFrDate(v.date); if (!d) continue;
    parJour[d.getDay()] += Number(v.amount) || 0;
    if (d.getHours() || d.getMinutes()) {
      avecHeure++;
      const h = d.getHours(), c = h < 12 ? "Matin (avant 12 h)" : h < 15 ? "Midi (12 h – 15 h)" : h < 19 ? "Après-midi (15 h – 19 h)" : "Soir (après 19 h)";
      parCreneau.set(c, (parCreneau.get(c) ?? 0) + 1);
    }
  }
  const NOMS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const iJour = parJour.indexOf(Math.max(...parJour));
  const creneau = [...parCreneau.entries()].sort((a, z) => z[1] - a[1])[0];

  const stockValeur = produits.reduce((s, x) => s + (Number(x.stock) || 0) * (Number(x.purchasePrice) || 0), 0);
  const stockUnites = produits.reduce((s, x) => s + (Number(x.stock) || 0), 0);
  const attente = ventes.filter((v) => v.status === "En attente");

  return {
    ventes: cur.ca, varVentes: variation(cur.ca, prev.ca),
    achats: cur.ach, varAchats: variation(cur.ach, prev.ach),
    depenses: cur.dep, varDepenses: variation(cur.dep, prev.dep),
    benefice: cur.benefice, varBenefice: prev.benefice !== 0 ? ((cur.benefice - prev.benefice) / Math.abs(prev.benefice)) * 100 : null,
    stockValeur, stockUnites,
    creances: attente.reduce((s, v) => s + (Number(v.amount) || 0), 0), nbCreances: attente.length,
    nbVentes: cur.vs.length,
    topMarges: topMarges.map((m) => ({ ...m, unitaire: m.qty ? m.marge / m.qty : 0, pct: Math.max(4, Math.round((Math.max(0, m.marge) / maxMarge) * 100)) })),
    meilleurJour: cur.ca > 0 ? { nom: NOMS[iJour], montant: parJour[iJour], part: Math.round((parJour[iJour] / cur.ca) * 100) } : null,
    meilleurCreneau: creneau && avecHeure ? { nom: creneau[0], part: Math.round((creneau[1] / avecHeure) * 100) } : null,
  };
}
