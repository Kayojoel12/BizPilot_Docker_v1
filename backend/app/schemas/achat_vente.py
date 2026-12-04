"""Schémas Pydantic pour les achats et les ventes."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


# LIGNES D'ACHAT

class LigneAchatCreate(BaseModel):
    produit_id: UUID
    quantite: Decimal = Field(gt=0)
    cout_unitaire: Decimal = Field(ge=0)


class LigneAchatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    produit_id: UUID
    quantite: Decimal
    cout_unitaire: Decimal


# ACHATS

class AchatCreate(BaseModel):
    fournisseur_id: UUID
    lignes: list[LigneAchatCreate] = Field(min_length=1)


class AchatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    fournisseur_id: UUID
    cree_par_membre_id: UUID
    date_achat: datetime
    montant_total: Decimal
    statut: str
    lignes: list[LigneAchatResponse]


# LIGNES DE VENTE

class LigneVenteCreate(BaseModel):
    produit_id: UUID
    quantite: Decimal = Field(gt=0)
    prix_unitaire: Decimal = Field(ge=0)


class LigneVenteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    produit_id: UUID
    quantite: Decimal
    prix_unitaire: Decimal
    total_ligne: Decimal


# VENTES

class VenteCreate(BaseModel):
    client_id: UUID | None = None
    lignes: list[LigneVenteCreate] = Field(min_length=1)


class VenteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    client_id: UUID | None
    creee_par_membre_id: UUID
    date_vente: datetime
    montant_total: Decimal
    statut: str
    lignes: list[LigneVenteResponse]