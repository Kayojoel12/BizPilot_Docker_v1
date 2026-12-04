"""Schémas Pydantic pour les clients et fournisseurs."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ClientCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=180)
    telephone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)


class ClientUpdate(BaseModel):
    nom: str | None = Field(default=None, min_length=2, max_length=180)
    telephone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)


class ClientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    nom: str
    telephone: str | None
    email: str | None


class FournisseurCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=180)
    telephone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)


class FournisseurUpdate(BaseModel):
    nom: str | None = Field(default=None, min_length=2, max_length=180)
    telephone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)


class FournisseurResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    nom: str
    telephone: str | None
    email: str | None