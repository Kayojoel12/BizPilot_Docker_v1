"""Modèle SQLAlchemy du journal d'audit BizPilot."""

from sqlalchemy import (
    CheckConstraint,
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
        nullable=True,
    )

    acteur_type = Column(
        String(20),
        nullable=False,
        server_default=text("'UTILISATEUR'"),
    )

    action = Column(String(120), nullable=False)
    type_entite = Column(String(80), nullable=False)
    entite_id = Column(UUID(as_uuid=True), nullable=True)

    ancienne_valeur = Column(JSONB, nullable=True)
    nouvelle_valeur = Column(JSONB, nullable=True)
    details = Column(JSONB, nullable=True)

    adresse_ip = Column(String(45), nullable=True)

    cree_le = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=TS_NOW,
    )

    __table_args__ = (
        Index("idx_audit_entreprise_date", "entreprise_id", "cree_le"),
        CheckConstraint(
            """
            (
                acteur_type = 'UTILISATEUR'
                AND acteur_utilisateur_id IS NOT NULL
            )
            OR
            (
                acteur_type = 'SYSTEME'
                AND acteur_utilisateur_id IS NULL
            )
            """,
            name="ck_journal_audit_acteur_coherent",
        ),
        CheckConstraint(
            "acteur_type IN ('UTILISATEUR', 'SYSTEME')",
            name="ck_journal_audit_acteur_type",
        ),
    )