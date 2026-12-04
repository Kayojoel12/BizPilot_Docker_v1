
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


class Achat(Base):
    __tablename__ = "achats"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False
    )
    fournisseur_id = Column(UUID(as_uuid=True), nullable=False)
    cree_par_membre_id = Column(UUID(as_uuid=True), nullable=False)
    date_achat = Column(DateTime(timezone=True), nullable=False, server_default=TS_NOW)
    montant_total = Column(Numeric(12, 2), nullable=False, server_default=text("0"))
    statut = Column(String(20), nullable=False, server_default=text("'BROUILLON'"))

    __table_args__ = (
        CheckConstraint("montant_total >= 0", name="ck_achats_montant"),
        CheckConstraint(
            "statut IN ('BROUILLON','VALIDE','ANNULE')",
            name="ck_achats_statut"
        ),
        ForeignKeyConstraint(
            ["fournisseur_id", "entreprise_id"],
            ["fournisseurs.id", "fournisseurs.entreprise_id"],
            name="fk_achats_fournisseur_entreprise",
            ondelete="RESTRICT"
        ),
        ForeignKeyConstraint(
            ["cree_par_membre_id", "entreprise_id"],
            ["membres_entreprise.id", "membres_entreprise.entreprise_id"],
            name="fk_achats_membre_entreprise",
            ondelete="RESTRICT"
        ),
        Index("idx_achats_entreprise_date", "entreprise_id", "date_achat"),
    )


class LigneAchat(Base):
    __tablename__ = "lignes_achat"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    achat_id = Column(
        UUID(as_uuid=True),
        ForeignKey("achats.id", ondelete="CASCADE"),
        nullable=False
    )
    produit_id = Column(
        UUID(as_uuid=True),
        ForeignKey("produits.id", ondelete="RESTRICT"),
        nullable=False
    )
    quantite = Column(Numeric(12, 3), nullable=False)
    cout_unitaire = Column(Numeric(12, 2), nullable=False)

    __table_args__ = (
        CheckConstraint("quantite > 0", name="ck_lignes_achat_quantite"),
        CheckConstraint("cout_unitaire >= 0", name="ck_lignes_achat_cout"),
        Index("idx_lignes_achat_achat", "achat_id"),
    )
