"""Modèles SQLAlchemy BizPilot — alignés sur le schéma PostgreSQL existant."""
from sqlalchemy import (
    Boolean, CHAR, CheckConstraint, Column, Date, DateTime, ForeignKey,
    ForeignKeyConstraint, Index, Numeric, PrimaryKeyConstraint, String,
    Text, UniqueConstraint, text
)
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base

UUID_PK = dict(primary_key=True, server_default=text("gen_random_uuid()"))
TS_NOW = text("CURRENT_TIMESTAMP")
DATE_TODAY = text("CURRENT_DATE")


class Tache(Base):
    __tablename__ = "taches"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(UUID(as_uuid=True), ForeignKey("entreprises.id", ondelete="CASCADE"), nullable=False)
    assignee_par_membre_id = Column(UUID(as_uuid=True), nullable=False)
    assignee_a_membre_id = Column(UUID(as_uuid=True), nullable=False)
    titre = Column(String(180), nullable=False)
    priorite = Column(String(20), nullable=False, server_default=text("'NORMALE'"))
    statut = Column(String(20), nullable=False, server_default=text("'A_FAIRE'"))
    date_limite = Column(Date)
    __table_args__ = (
        CheckConstraint("priorite IN ('BASSE','NORMALE','HAUTE','URGENTE')", name="ck_taches_priorite"),
        CheckConstraint("statut IN ('A_FAIRE','EN_COURS','TERMINEE','BLOQUEE')", name="ck_taches_statut"),
        ForeignKeyConstraint(["assignee_par_membre_id", "entreprise_id"], ["membres_entreprise.id", "membres_entreprise.entreprise_id"], name="fk_taches_auteur_entreprise", ondelete="RESTRICT"),
        ForeignKeyConstraint(["assignee_a_membre_id", "entreprise_id"], ["membres_entreprise.id", "membres_entreprise.entreprise_id"], name="fk_taches_destinataire_entreprise", ondelete="RESTRICT"),
        Index("idx_taches_entreprise_statut", "entreprise_id", "statut"),
    )

class CommentaireTache(Base):
    __tablename__ = "commentaires_taches"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    tache_id = Column(UUID(as_uuid=True), ForeignKey("taches.id", ondelete="CASCADE"), nullable=False)
    auteur_membre_id = Column(UUID(as_uuid=True), ForeignKey("membres_entreprise.id", ondelete="RESTRICT"), nullable=False)
    contenu = Column(Text, nullable=False)
    cree_le = Column(DateTime(timezone=True), nullable=False, server_default=TS_NOW)

class HistoriqueTache(Base):
    __tablename__ = "historique_taches"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    tache_id = Column(UUID(as_uuid=True), ForeignKey("taches.id", ondelete="CASCADE"), nullable=False)
    modifie_par_membre_id = Column(UUID(as_uuid=True), ForeignKey("membres_entreprise.id", ondelete="RESTRICT"), nullable=False)
    ancien_statut = Column(String(20))
    nouveau_statut = Column(String(20), nullable=False)
    modifie_le = Column(DateTime(timezone=True), nullable=False, server_default=TS_NOW)
