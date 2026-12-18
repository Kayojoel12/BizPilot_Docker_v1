"""Prix conseillé par produit : coûts de l'entreprise + prix des concurrents proches.

1. Coût complet unitaire = prix d'achat + part des dépenses de fonctionnement.
   La part des dépenses est le ratio « dépenses / chiffre d'affaires » des 90 derniers jours
   (loyer, salaires, transport… répartis sur chaque dirham vendu).
2. Prix plancher = le plus petit prix qui couvre ce coût et garde la marge minimale voulue.
3. Prix du marché = relevés de prix chez les concurrents, pondérés par la proximité
   (un concurrent à 200 m compte plus qu'un à 5 km) et par la fraîcheur du relevé.
4. Position choisie selon le plancher, le marché et la vitesse de vente du produit.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import date, timedelta

from .util import haversine_m, norm_key, num, parse_date

FENETRE_JOURS = 90
DEMI_VIE_RELEVE_JOURS = 60  # un relevé de 2 mois compte moitié moins
DISTANCE_REF_M = 500        # un concurrent à 500 m compte moitié moins qu'un voisin direct


def _weighted_quantile(values: list[float], weights: list[float], q: float) -> float:
    pairs = sorted(zip(values, weights))
    total = sum(w for _, w in pairs)
    acc = 0.0
    for v, w in pairs:
        acc += w
        if acc >= q * total:
            return v
    return pairs[-1][0]


def ratio_frais(ventes: list[dict], depenses: list[dict], today: date) -> dict:
    debut = today - timedelta(days=FENETRE_JOURS)
    ca = sum(num(v.get("amount")) for v in ventes
             if v.get("status") != "Annulée" and (parse_date(v.get("date"), v.get("created_at")) or today) >= debut)
    frais = sum(num(d.get("amount")) for d in depenses
                if (parse_date(d.get("date"), d.get("created_at")) or today) >= debut)
    ratio = frais / ca if ca > 0 else 0.0
    return {"chiffre_affaires_90j": round(ca, 2), "depenses_90j": round(frais, 2),
            "ratio": round(min(ratio, 0.8), 4), "ratio_brut": round(ratio, 4)}


def _ventes_par_produit(ventes: list[dict], today: date) -> dict[str, float]:
    """Unités vendues par produit sur 90 jours (lignes des ventes par scan, sinon produit principal)."""
    debut = today - timedelta(days=FENETRE_JOURS)
    q: dict[str, float] = defaultdict(float)
    for v in ventes:
        if v.get("status") == "Annulée":
            continue
        if (parse_date(v.get("date"), v.get("created_at")) or today) < debut:
            continue
        lignes = v.get("lignes") or []
        if lignes:
            for l in lignes:
                q["id:" + str(l.get("id"))] += num(l.get("qty"))
        elif v.get("main_product"):
            q["nom:" + norm_key(v["main_product"])] += num(v.get("items_count"), 1)
    return q


def _releves_du_produit(p: dict, releves: list[dict]) -> list[dict]:
    sku = (p.get("sku") or "").strip().upper()
    nom = norm_key(p.get("name") or "")
    return [r for r in releves
            if (r.get("produit_id") and r["produit_id"] == p.get("id"))
            or (sku and (r.get("sku") or "").strip().upper() == sku)
            or (nom and norm_key(r.get("produit") or "") == nom)]


def marche(releves: list[dict], lat: float | None, lon: float | None, rayon: int,
           concurrents: dict[str, dict], today: date) -> dict | None:
    vals, poids, details = [], [], []
    for r in releves:
        prix = num(r.get("prix"), -1)
        if prix <= 0:
            continue
        rlat, rlon = r.get("latitude"), r.get("longitude")
        c = concurrents.get(str(r.get("concurrent_id") or ""))
        if (rlat is None or rlon is None) and c:
            rlat, rlon = c.get("latitude"), c.get("longitude")
        dist = None
        if lat is not None and lon is not None and rlat is not None and rlon is not None:
            dist = haversine_m(lat, lon, float(rlat), float(rlon))
            if dist > rayon:
                continue
        age = max(0, (today - (parse_date(r.get("date_releve")) or today)).days)
        w_temps = 0.5 ** (age / DEMI_VIE_RELEVE_JOURS)
        w_dist = 1.0 / (1.0 + dist / DISTANCE_REF_M) if dist is not None else 0.3  # sans position : moins fiable
        w = w_temps * w_dist
        vals.append(prix)
        poids.append(w)
        details.append({"concurrent": r.get("concurrent") or (c or {}).get("nom") or "?", "prix": prix,
                        "distance_m": round(dist) if dist is not None else None, "age_jours": age})
    if not vals:
        return None
    return {
        "nb_releves": len(vals),
        "min": min(vals),
        "max": max(vals),
        "p25": _weighted_quantile(vals, poids, 0.25),
        "mediane": _weighted_quantile(vals, poids, 0.5),
        "p75": _weighted_quantile(vals, poids, 0.75),
        "moyenne_ponderee": round(sum(v * w for v, w in zip(vals, poids)) / sum(poids), 2),
        "fiabilite": round(min(1.0, sum(poids) / 3), 2),  # ~3 relevés frais et proches = fiable
        "releves": sorted(details, key=lambda d: (d["distance_m"] is None, d["distance_m"] or 0))[:10],
    }


def _arrondi(prix: float) -> float:
    """Prix « psychologique » simple : au multiple de 5 (ou 0,5 sous 20)."""
    if prix < 20:
        return round(math.ceil(prix * 2) / 2, 2)
    return float(math.ceil(prix / 5) * 5)


def analyser_prix(produits: list[dict], ventes: list[dict], depenses: list[dict], releves: list[dict],
                  concurrents_rows: list[dict], entreprise: dict, today: date | None = None) -> dict:
    today = today or date.today()
    lat, lon = entreprise.get("latitude"), entreprise.get("longitude")
    rayon = int(entreprise.get("rayon_concurrence_m") or 2000)
    marge_min = num(entreprise.get("marge_minimale"), 15) / 100
    frais = ratio_frais(ventes, depenses, today)
    ratio = frais["ratio"]
    concurrents = {str(c.get("id")): c for c in concurrents_rows}
    vendus = _ventes_par_produit(ventes, today)

    actifs = [p for p in produits if not p.get("archived")]
    vitesse = {p["id"]: vendus.get("id:" + str(p["id"]), 0) + vendus.get("nom:" + norm_key(p.get("name") or ""), 0)
               for p in actifs}
    tri = sorted(vitesse.values())
    seuil_haut = tri[int(len(tri) * 2 / 3)] if tri else 0

    lignes = []
    for p in actifs:
        achat = num(p.get("purchase_price"))
        actuel = num(p.get("sale_price"))
        denom = 1 - ratio - marge_min
        plancher = achat / denom if denom > 0.05 else achat * 2
        cout_complet = achat + actuel * ratio
        m = marche(_releves_du_produit(p, releves), lat, lon, rayon, concurrents, today)
        v = vitesse.get(p["id"], 0)
        rapide = v > 0 and v >= seuil_haut

        if not m:
            conseil = max(actuel, plancher)
            position, strategie = "Sans données marché", (
                "Aucun relevé de prix concurrent proche : relevez au moins 3 prix chez les concurrents de la carte. "
                + ("Le prix actuel ne couvre pas vos coûts : remontez-le au plancher." if actuel < plancher else
                   "Prix actuel conservé, il couvre vos coûts."))
        elif plancher > m["max"]:
            conseil = plancher
            position, strategie = "Différenciation", (
                f"Vos coûts ({plancher:.0f} minimum) dépassent le prix le plus haut du marché ({m['max']:.0f}). "
                "Ne jouez pas la guerre des prix : mettez en avant service, garantie, livraison ou qualité, "
                "et cherchez un fournisseur moins cher ou réduisez vos frais fixes.")
        elif plancher > m["mediane"]:
            conseil = max(plancher, m["p75"])
            position, strategie = "Premium", (
                "Vos coûts sont au-dessus de la moitié des concurrents : positionnez-vous haut de gamme "
                "(présentation, conseil, service après-vente) plutôt que sur le prix.")
        elif rapide:
            conseil = max(plancher, m["mediane"])
            position, strategie = "Aligné marché", (
                "Produit qui se vend bien : alignez-vous sur le prix médian du quartier pour garder la marge "
                "sans donner aux clients une raison d'aller ailleurs.")
        else:
            conseil = max(plancher, min(m["p25"], m["mediane"] * 0.97))
            position, strategie = "Prix d'attaque", (
                "Produit qui se vend peu : passez légèrement sous la plupart des concurrents pour attirer les "
                "clients du quartier, tout en restant au-dessus de votre plancher de coûts.")

        conseil = _arrondi(conseil)
        marge = (conseil - cout_complet) / conseil if conseil else 0
        lignes.append({
            "id": p["id"], "sku": p.get("sku", ""), "nom": p.get("name", ""),
            "prix_achat": achat, "prix_actuel": actuel,
            "cout_complet": round(cout_complet, 2), "prix_plancher": round(plancher, 2),
            "marche": m, "ventes_90j": v,
            "prix_conseille": conseil, "ecart_pct": round((conseil - actuel) / actuel * 100, 1) if actuel else None,
            "marge_nette_pct": round(marge * 100, 1),
            "position": position, "strategie": strategie,
        })

    lignes.sort(key=lambda l: (l["marche"] is None, -abs(l["ecart_pct"] or 0)))
    return {"frais": frais, "marge_minimale_pct": round(marge_min * 100, 1), "rayon_m": rayon,
            "produits": lignes, "strategies": strategies_positionnement(lignes, frais, lat is not None)}


def strategies_positionnement(lignes: list[dict], frais: dict, a_position: bool) -> list[dict]:
    s: list[dict] = []
    avec_marche = [l for l in lignes if l["marche"]]
    if not a_position:
        s.append({"titre": "Placez votre boutique sur la carte", "priorite": "haute",
                  "texte": "Sans votre position GPS, l'IA ne peut pas savoir quels concurrents sont vraiment proches."})
    if len(avec_marche) < max(3, len(lignes) // 3):
        s.append({"titre": "Relevez les prix des concurrents", "priorite": "haute",
                  "texte": f"Seulement {len(avec_marche)} produit(s) sur {len(lignes)} ont des prix concurrents. "
                           "Visitez les 3 à 5 concurrents les plus proches et notez les prix de vos meilleures ventes."})
    if frais["ratio_brut"] > 0.35:
        s.append({"titre": "Réduisez vos frais fixes", "priorite": "haute",
                  "texte": f"Vos dépenses représentent {frais['ratio_brut'] * 100:.0f} % de votre chiffre d'affaires sur 90 jours. "
                           "Chaque prix doit les absorber : renégociez loyer, transport ou abonnements avant de baisser vos prix."})
    sous_plancher = [l for l in lignes if l["prix_actuel"] < l["prix_plancher"]]
    if sous_plancher:
        noms = ", ".join(l["nom"] for l in sous_plancher[:4])
        s.append({"titre": "Arrêtez de vendre à perte", "priorite": "haute",
                  "texte": f"{len(sous_plancher)} produit(s) sont vendus sous leur coût complet ({noms}…). Remontez-les au prix plancher."})
    prem = [l for l in avec_marche if l["position"] in ("Premium", "Différenciation")]
    if prem:
        s.append({"titre": "Misez sur le service plutôt que le prix", "priorite": "moyenne",
                  "texte": f"Sur {len(prem)} produit(s) vous ne pouvez pas être le moins cher : livraison, conseil, garantie, "
                           "paiement mobile money ou crédit maîtrisé justifient un prix plus haut."})
    attaque = [l for l in avec_marche if l["position"] == "Prix d'attaque"]
    if attaque:
        s.append({"titre": "Produits d'appel", "priorite": "moyenne",
                  "texte": f"Utilisez {min(3, len(attaque))} produit(s) à prix d'attaque en vitrine ou sur WhatsApp pour faire "
                           "venir les clients du quartier, puis proposez les produits à meilleure marge."})
    s.append({"titre": "Surveillez le marché chaque mois", "priorite": "basse",
              "texte": "Les relevés de plus de 2 mois comptent moitié moins : refaites un tour des concurrents chaque mois."})
    return s
