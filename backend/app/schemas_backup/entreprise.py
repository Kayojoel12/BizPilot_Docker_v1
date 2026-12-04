"""Schémas Pydantic pour les entreprises BizPilot."""

import re
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class EntrepriseCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=180)
    secteur: str | None = Field(default=None, max_length=100)
    adresse: str | None = None
    telephone: str | None = Field(default=None, max_length=30)
    devise: str = Field(default="MAD", min_length=3, max_length=3)

    @field_validator("nom")
    @classmethod
    def valider_nom(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Le nom doit contenir au moins 2 caractères.")
        return value

    @field_validator("devise")
    @classmethod
    def valider_devise(cls, value: str) -> str:
        value = value.strip().upper()
        if not re.fullmatch(r"[A-Z]{3}", value):
            raise ValueError("La devise doit être un code de 3 lettres.")
        return value


class EntrepriseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    nom: str
    secteur: str | None
    adresse: str | None
    telephone: str | None
    devise: str
