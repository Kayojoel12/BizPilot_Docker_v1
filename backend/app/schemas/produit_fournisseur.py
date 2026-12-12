
"""Schémas Pydantic pour les associations produits-fournisseurs."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ProduitFournisseurCreate(BaseModel):
    fournisseur_id: UUID
    reference_fournisseur: str | None = Field(default=None, max_length=100)
    prix_achat: float = Field(ge=0)
    delai_livraison_jours: int | None = Field(default=None, ge=0)


class ProduitFournisseurUpdate(BaseModel):
    reference_fournisseur: str | None = Field(default=None, max_length=100)
    prix_achat: float | None = Field(default=None, ge=0)
    delai_livraison_jours: int | None = Field(default=None, ge=0)
    est_actif: bool | None = None


class ProduitFournisseurResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    produit_id: UUID
    fournisseur_id: UUID
    reference_fournisseur: str | None
    prix_achat: float
    delai_livraison_jours: int | None
    est_actif: bool
