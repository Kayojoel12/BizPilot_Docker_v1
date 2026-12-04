"""Schémas Pydantic pour les membres d'entreprise."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class MembreCreate(BaseModel):
    utilisateur_id: UUID
    role_id: UUID
    service_id: UUID | None = None
    poste_id: UUID | None = None


class MembreResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    utilisateur_id: UUID
    email: str
    entreprise_id: UUID
    role_id: UUID
    role_nom: str
    service_id: UUID | None
    poste_id: UUID | None
    statut: str
class ServiceCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=120)
    responsable_membre_id: UUID | None = None


class ServiceUpdate(BaseModel):
    nom: str | None = Field(default=None, min_length=2, max_length=120)
    responsable_membre_id: UUID | None = None


class ServiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    nom: str
    responsable_membre_id: UUID | None

class PosteCreate(BaseModel):
    service_id: UUID
    intitule: str = Field(min_length=2, max_length=120)


class PosteUpdate(BaseModel):
    service_id: UUID | None = None
    intitule: str | None = Field(default=None, min_length=2, max_length=120)


class PosteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    service_id: UUID
    intitule: str
class MembreUpdate(BaseModel):
    service_id: UUID | None = None
    poste_id: UUID | None = None