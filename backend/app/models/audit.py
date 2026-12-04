
"""Modèle SQLAlchemy du journal d'audit BizPilot."""

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Index,
    String,
    text,
)
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.database import Base


UUID_PK = dict(primary_key=True, server_default=text("gen_random_uuid()"))
TS_NOW = text("CURRENT_TIMESTAMP")


class JournalAudit(Base):
    __tablename__ = "journal_audit"

    id = Column(UUID(as_uuid=True), **UUID_PK)

    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="SET NULL"),
        nullable=True,
    )

    acteur_utilisateur_id = Column(
        UUID(as_uuid=True),
        ForeignKey("utilisateurs.id", ondelete="RESTRICT"),
        nullable=False,
    )

    action = Column(String(120), nullable=False)
    type_entite = Column(String(80), nullable=False)
    entite_id = Column(UUID(as_uuid=True), nullable=True)

    # État de l'entité avant et après l'opération
    ancienne_valeur = Column(JSONB, nullable=True)
    nouvelle_valeur = Column(JSONB, nullable=True)

    # Informations complémentaires sur l'opération
    details = Column(JSONB, nullable=True)

    # Adresse IP de l'acteur, IPv4 ou IPv6
    adresse_ip = Column(String(45), nullable=True)

    cree_le = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=TS_NOW,
    )

    __table_args__ = (
        Index("idx_audit_entreprise_date", "entreprise_id", "cree_le"),
    )
