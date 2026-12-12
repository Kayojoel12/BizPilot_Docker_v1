
"""Schémas Pydantic pour les abonnements et factures BizPilot."""

from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


STATUTS_ABONNEMENT = {
    "ESSAI",
    "ACTIF",
    "SUSPENDU",
    "RESILIE",
    "EXPIRE",
}

STATUTS_FACTURE = {
    "BROUILLON",
    "EMISE",
    "PAYEE",
    "EN_RETARD",
    "ANNULEE",
}


class AbonnementCreate(BaseModel):
    entreprise_id: UUID
    code_offre: str = Field(min_length=2, max_length=50)
    statut: str = "ESSAI"
    date_debut: date
    date_fin: date | None = None

    @field_validator("code_offre")
    @classmethod
    def valider_code_offre(cls, value: str) -> str:
        value = value.strip().upper()
        if not value:
            raise ValueError("Le code de l'offre est obligatoire.")
        return value

    @field_validator("statut")
    @classmethod
    def valider_statut(cls, value: str) -> str:
        value = value.strip().upper()
        if value not in STATUTS_ABONNEMENT:
            raise ValueError("Statut d'abonnement invalide.")
        return value


class AbonnementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    code_offre: str
    statut: str
    date_debut: date
    date_fin: date | None


class AbonnementUpdate(BaseModel):
    code_offre: str | None = Field(default=None, min_length=2, max_length=50)
    statut: str | None = None
    date_debut: date | None = None
    date_fin: date | None = None

    @field_validator("code_offre")
    @classmethod
    def valider_code_offre(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip().upper()
        if not value:
            raise ValueError("Le code de l'offre est obligatoire.")
        return value

    @field_validator("statut")
    @classmethod
    def valider_statut(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip().upper()
        if value not in STATUTS_ABONNEMENT:
            raise ValueError("Statut d'abonnement invalide.")
        return value


# =====================================================
# FACTURES
# =====================================================

class FactureCreate(BaseModel):
    abonnement_id: UUID
    numero_facture: str = Field(min_length=2, max_length=60)
    montant: float = Field(ge=0)
    date_emission: date | None = None
    statut: str = "BROUILLON"

    @field_validator("numero_facture")
    @classmethod
    def valider_numero(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Le numéro de facture est obligatoire.")
        return value

    @field_validator("statut")
    @classmethod
    def valider_statut_facture(cls, value: str) -> str:
        value = value.strip().upper()
        if value not in STATUTS_FACTURE:
            raise ValueError("Statut de facture invalide.")
        return value


class FactureResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    abonnement_id: UUID
    numero_facture: str
    montant: float
    date_emission: date
    statut: str
