"""BizPilot IA : prix conseillés face à la concurrence proche et fidélisation des clients."""
from __future__ import annotations

import asyncio
import logging
import os
from datetime import date

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import osm
from .pricing import analyser_prix
from .retention import analyser_retention
from .supa import SUPABASE_ANON_KEY, SUPABASE_URL, Supa

app = FastAPI(title="BizPilot IA", version="1.0.0")
log = logging.getLogger("bizpilot-ia")


@app.exception_handler(Exception)
async def erreur_interne(_: Request, exc: Exception):
    log.exception("Erreur interne")
    return JSONResponse(status_code=500, content={"detail": f"Erreur interne du serveur IA ({type(exc).__name__})."})


@app.exception_handler(httpx.HTTPError)
async def supabase_injoignable(_: Request, exc: httpx.HTTPError):
    log.exception("Appel Supabase en échec")
    return JSONResponse(status_code=502, content={"detail": f"Supabase injoignable depuis le serveur IA ({type(exc).__name__})."})

origins = [o.strip() for o in os.getenv(
    "CORS_ORIGINS", "https://bizpilot-intelligence.netlify.app,http://localhost:3000,http://localhost:3001").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"],
                   allow_headers=["Authorization", "Content-Type"])


async def session(authorization: str = Header(default="")):
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Connexion requise.")
    s = Supa(authorization[7:])
    try:
        user = await s.user()
        ent = await s.entreprise(user["id"])
        if not await s.rpc("a_permission", {"eid": ent["id"], "modules": ["BizPilot IA"]}):
            raise HTTPException(403, "Vous n'avez pas le droit « BizPilot IA ».")
        if not await s.rpc("option_scan_active", {"eid": ent["id"]}):
            raise HTTPException(403, "BizPilot IA est réservé à la formule Super Pro, validée par l'administration.")
        yield s, ent
    finally:
        await s.close()


@app.get("/health")
def health():
    return {"status": "ok", "service": "BizPilot IA"}


@app.get("/health/supabase")
async def health_supabase():
    """Diagnostic : le serveur IA joint-il Supabase avec sa configuration ?"""
    out = {
        "url_configuree": SUPABASE_URL.startswith("https://"),
        "cle_configuree": bool(SUPABASE_ANON_KEY),
        "cle_longueur": len(SUPABASE_ANON_KEY),
        "cle_caracteres_valides": SUPABASE_ANON_KEY.isascii() and SUPABASE_ANON_KEY.isprintable(),
    }
    try:
        async with httpx.AsyncClient(timeout=15) as c:
            r = await c.get(f"{SUPABASE_URL}/auth/v1/health", headers={"apikey": SUPABASE_ANON_KEY})
        out["supabase"] = r.status_code
    except Exception as e:  # diagnostic : ne jamais planter
        out["supabase"] = f"erreur {type(e).__name__}"
    return out


class OsmRequest(BaseModel):
    categorie: str = Field(default="tous")
    rayon_m: int | None = Field(default=None, ge=100, le=10000)


@app.post("/concurrents/osm")
async def concurrents_osm(body: OsmRequest, ctx=Depends(session)):
    _, ent = ctx
    if ent.get("latitude") is None or ent.get("longitude") is None:
        raise HTTPException(400, "Placez d'abord votre boutique sur la carte.")
    rayon = body.rayon_m or int(ent.get("rayon_concurrence_m") or 2000)
    try:
        return {"rayon_m": rayon, "concurrents": await osm.concurrents_proches(
            float(ent["latitude"]), float(ent["longitude"]), min(rayon, 10000), body.categorie)}
    except RuntimeError as e:
        raise HTTPException(503, str(e))


@app.post("/analyse")
async def analyse(ctx=Depends(session)):
    s, ent = ctx
    eid = ent["id"]
    produits, ventes, depenses, clients, releves, concurrents = await asyncio.gather(
        s.table("produits", eid, "id,sku,name,purchase_price,sale_price,stock,archived"),
        s.table("ventes", eid, "client,client_email,date,created_at,amount,status,items_count,main_product,lignes"),
        s.table("depenses", eid, "date,created_at,amount,category"),
        s.table("clients", eid, "name,balance_debt"),
        s.table("releves_prix", eid),
        s.table("concurrents", eid),
    )
    today = date.today()
    # Calculs (réseau de neurones compris) hors de la boucle réseau
    prix, fidelisation = await asyncio.gather(
        asyncio.to_thread(analyser_prix, produits, ventes, depenses, releves, concurrents, ent, today),
        asyncio.to_thread(analyser_retention, ventes, clients, today),
    )
    return {
        "genere_le": today.isoformat(),
        "devise": ent.get("devise", ""),
        "position": {"latitude": ent.get("latitude"), "longitude": ent.get("longitude")},
        "nb_concurrents": len(concurrents),
        "nb_releves": len(releves),
        "prix": prix,
        "fidelisation": fidelisation,
    }
