"""Schémas Pydantic pour la gestion des tâches."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TacheCreate(BaseModel):
    assignee_a_membre_id: UUID
    titre: str = Field(min_length=2, max_length=180)
    priorite: str = "NORMALE"
    date_limite: date | None = None


class TacheUpdate(BaseModel):
    assignee_a_membre_id: UUID | None = None
    titre: str | None = Field(default=None, min_length=2, max_length=180)
    priorite: str | None = None
    statut: str | None = None
    date_limite: date | None = None


class TacheResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    entreprise_id: UUID
    assignee_par_membre_id: UUID
    assignee_a_membre_id: UUID
    titre: str
    priorite: str
    statut: str
    date_limite: date | None


class CommentaireCreate(BaseModel):
    contenu: str = Field(min_length=1, max_length=5000)


class CommentaireResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tache_id: UUID
    auteur_membre_id: UUID
    contenu: str
    cree_le: datetime