"""Schémas Pydantic pour la gestion des produits."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ProduitCreate(BaseModel):
    reference: str | None = Field(default=None, max_length=80)
    nom: str = Field(min_length=2, max_length=180)
    prix_unitaire: float = Field(default=0, ge=0)
    seuil_alerte: float = Field(default=0, ge=0)


class ProduitUpdate(BaseModel):
    reference: str | None = Field(default=None, max_length=80)
    nom: str | None = Field(default=None, min_length=2, max_length=180)
    prix_unitaire: float | None = Field(default=None, ge=0)
    seuil_alerte: float | None = Field(default=None, ge=0)


class ProduitResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    reference: str | None
    nom: str
    prix_unitaire: float
    quantite_stock: float
    seuil_alerte: float