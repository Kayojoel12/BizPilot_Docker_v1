
"""Schémas Pydantic pour la gestion des rôles."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class RoleCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=80)
    permissions: list[str] = Field(default_factory=list)


class RoleUpdatePermissions(BaseModel):
    permissions: list[str] = Field(default_factory=list)


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    nom: str
    est_systeme: bool
    permissions: list[str]
