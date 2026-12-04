"""Schémas Pydantic pour la gestion des dépenses."""

from datetime import date
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DepenseCreate(BaseModel):
    libelle: str = Field(min_length=2, max_length=180)
    montant: Decimal = Field(ge=0)
    date_depense: date | None = None


class DepenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    creee_par_membre_id: UUID
    libelle: str
    montant: Decimal
    date_depense: date
class DepenseUpdate(BaseModel):
    libelle: str | None = Field(default=None, min_length=2, max_length=180)
    montant: Decimal | None = Field(default=None, ge=0)
    date_depense: date | None = None