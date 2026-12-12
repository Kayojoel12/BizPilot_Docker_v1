
"""Schémas Pydantic pour les entreprises BizPilot."""

import re
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import pytz

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


class EntrepriseCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=180)
    secteur: str | None = Field(default=None, max_length=100)
    adresse: str | None = None
    telephone: str | None = Field(default=None, max_length=30)
    devise: str = Field(default="MAD", min_length=3, max_length=3)

    pays: str = Field(min_length=2, max_length=2)
    fuseau_horaire: str = Field(min_length=1, max_length=64)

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

    @field_validator("pays")
    @classmethod
    def valider_pays(cls, value: str) -> str:
        value = value.strip().upper()

        if value not in pytz.country_names:
            raise ValueError("Le code pays ISO est invalide.")

        return value

    @field_validator("fuseau_horaire")
    @classmethod
    def valider_fuseau_horaire(cls, value: str) -> str:
        value = value.strip()

        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError("Le fuseau horaire doit être un fuseau IANA valide.")

        return value

    @model_validator(mode="after")
    def verifier_coherence_pays_fuseau(self):
        fuseaux_autorises = pytz.country_timezones.get(self.pays, [])

        if self.fuseau_horaire not in fuseaux_autorises:
            raise ValueError(
                "Le fuseau horaire sélectionné ne correspond pas au pays choisi."
            )

        return self


class EntrepriseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    nom: str
    secteur: str | None
    adresse: str | None
    telephone: str | None
    devise: str
    pays: str | None
    fuseau_horaire: str | None
