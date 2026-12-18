"""Accès Supabase avec le jeton de l'utilisateur : la RLS limite les données à son entreprise
et à ses droits. Le serveur IA n'a aucune clé secrète."""
from __future__ import annotations

import os

import httpx
from fastapi import HTTPException

# strip() : une valeur collée dans Render peut garder un retour à la ligne ou des espaces
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_ANON_KEY = "".join(os.getenv("SUPABASE_ANON_KEY", "").split())


class Supa:
    def __init__(self, token: str):
        if not SUPABASE_URL or not SUPABASE_ANON_KEY:
            raise HTTPException(500, "Serveur IA mal configuré (SUPABASE_URL / SUPABASE_ANON_KEY).")
        self.headers = {"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"}
        self.client = httpx.AsyncClient(base_url=SUPABASE_URL, headers=self.headers, timeout=30)

    async def close(self):
        await self.client.aclose()

    async def user(self) -> dict:
        r = await self.client.get("/auth/v1/user")
        if r.status_code != 200:
            raise HTTPException(401, "Session expirée : reconnectez-vous.")
        return r.json()

    async def rpc(self, fn: str, args: dict):
        r = await self.client.post(f"/rest/v1/rpc/{fn}", json=args)
        if r.status_code >= 400:
            raise HTTPException(r.status_code if r.status_code < 500 else 502, r.json().get("message", r.text))
        return r.json()

    async def table(self, name: str, eid: str, select: str = "*", limit: int = 20000) -> list[dict]:
        r = await self.client.get(f"/rest/v1/{name}", params={
            "select": select, "entreprise_id": f"eq.{eid}", "limit": str(limit)})
        if r.status_code >= 400:
            raise HTTPException(502, f"Lecture {name} impossible : {r.text[:200]}")
        return r.json()

    async def entreprise(self, user_id: str) -> dict:
        r = await self.client.get("/rest/v1/utilisateurs", params={"select": "entreprise_id", "id": f"eq.{user_id}"})
        rows = r.json() if r.status_code == 200 else []
        if not rows or not rows[0].get("entreprise_id"):
            raise HTTPException(403, "Aucune entreprise liée à ce compte.")
        eid = rows[0]["entreprise_id"]
        r = await self.client.get("/rest/v1/entreprises", params={"select": "*", "id": f"eq.{eid}"})
        rows = r.json() if r.status_code == 200 else []
        if not rows:
            raise HTTPException(403, "Entreprise introuvable.")
        return rows[0]
