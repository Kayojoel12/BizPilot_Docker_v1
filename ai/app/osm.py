"""Géomatique : commerces concurrents autour de l'entreprise via OpenStreetMap (Overpass)."""
from __future__ import annotations

import httpx

from .util import haversine_m

OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

# Catégories proposées dans l'interface -> filtres OpenStreetMap
CATEGORIES: dict[str, list[str]] = {
    "tous": ['["shop"]'],
    "alimentation": ['["shop"~"supermarket|convenience|grocery|general|greengrocer|butcher|bakery|beverages"]', '["amenity"="marketplace"]'],
    "electronique": ['["shop"~"electronics|mobile_phone|computer|hifi|appliance"]'],
    "mode": ['["shop"~"clothes|shoes|boutique|fashion_accessories|bag|jewelry"]'],
    "beaute": ['["shop"~"beauty|cosmetics|hairdresser|perfumery"]'],
    "pharmacie": ['["amenity"="pharmacy"]', '["shop"="chemist"]'],
    "quincaillerie": ['["shop"~"hardware|doityourself|trade|paint"]'],
    "restauration": ['["amenity"~"restaurant|fast_food|cafe"]'],
}


def _query(lat: float, lon: float, rayon: int, categorie: str) -> str:
    filtres = CATEGORIES.get(categorie, CATEGORIES["tous"])
    parts = []
    for f in filtres:
        parts.append(f"node{f}(around:{rayon},{lat},{lon});")
        parts.append(f"way{f}(around:{rayon},{lat},{lon});")
    return f"[out:json][timeout:25];({''.join(parts)});out center 200;"


async def concurrents_proches(lat: float, lon: float, rayon: int, categorie: str = "tous") -> list[dict]:
    q = _query(lat, lon, rayon, categorie)
    erreurs: list[str] = []
    elements = None
    # Serveurs publics parfois surchargés : deux tours sur les miroirs avant d'abandonner
    async with httpx.AsyncClient(timeout=45, headers={"User-Agent": "BizPilot-IA/1.0", "Accept": "application/json"}) as client:
        for url in OVERPASS_URLS * 2:
            try:
                r = await client.post(url, data={"data": q})
                if r.status_code == 200 and "json" in r.headers.get("content-type", ""):
                    elements = r.json().get("elements", [])
                    break
                erreurs.append(f"{url.split('/')[2]} HTTP {r.status_code}")
            except Exception as e:  # serveur suivant
                erreurs.append(f"{url.split('/')[2]} {type(e).__name__}")
    if elements is None:
        raise RuntimeError("OpenStreetMap ne répond pas pour le moment, réessayez dans une minute ("
                           + ", ".join(erreurs[-3:]) + "). Vous pouvez aussi ajouter vos concurrents à la main.")

    out = []
    for el in elements:
        tags = el.get("tags", {})
        elat = el.get("lat") or (el.get("center") or {}).get("lat")
        elon = el.get("lon") or (el.get("center") or {}).get("lon")
        if elat is None or elon is None:
            continue
        nom = tags.get("name") or tags.get("brand") or ""
        out.append({
            "osm_id": f"{el['type']}/{el['id']}",
            "nom": nom or "(sans nom)",
            "categorie": tags.get("shop") or tags.get("amenity") or "",
            "latitude": elat,
            "longitude": elon,
            "distance_m": round(haversine_m(lat, lon, elat, elon)),
        })
    out.sort(key=lambda c: c["distance_m"])
    return out
