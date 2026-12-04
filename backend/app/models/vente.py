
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


class Vente(Base):
    __tablename__ = "ventes"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False
    )
    client_id = Column(UUID(as_uuid=True))
    creee_par_membre_id = Column(UUID(as_uuid=True), nullable=False)
    date_vente = Column(DateTime(timezone=True), nullable=False, server_default=TS_NOW)
    montant_total = Column(Numeric(12, 2), nullable=False, server_default=text("0"))
    statut = Column(String(20), nullable=False, server_default=text("'BROUILLON'"))

    __table_args__ = (
        CheckConstraint("montant_total >= 0", name="ck_ventes_montant"),
        CheckConstraint(
            "statut IN ('BROUILLON','VALIDEE','ANNULEE')",
            name="ck_ventes_statut"
        ),
        ForeignKeyConstraint(
            ["client_id", "entreprise_id"],
            ["clients.id", "clients.entreprise_id"],
            name="fk_ventes_client_entreprise",
            ondelete="RESTRICT"
        ),
        ForeignKeyConstraint(
            ["creee_par_membre_id", "entreprise_id"],
            ["membres_entreprise.id", "membres_entreprise.entreprise_id"],
            name="fk_ventes_membre_entreprise",
            ondelete="RESTRICT"
        ),
        Index("idx_ventes_entreprise_date", "entreprise_id", "date_vente"),
    )


class LigneVente(Base):
    __tablename__ = "lignes_vente"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    vente_id = Column(
        UUID(as_uuid=True),
        ForeignKey("ventes.id", ondelete="CASCADE"),
        nullable=False
    )
    produit_id = Column(
        UUID(as_uuid=True),
        ForeignKey("produits.id", ondelete="RESTRICT"),
        nullable=False
    )
    quantite = Column(Numeric(12, 3), nullable=False)
    prix_unitaire = Column(Numeric(12, 2), nullable=False)
    total_ligne = Column(Numeric(12, 2), nullable=False)

    __table_args__ = (
        CheckConstraint("quantite > 0", name="ck_lignes_vente_quantite"),
        CheckConstraint("prix_unitaire >= 0", name="ck_lignes_vente_prix"),
        CheckConstraint("total_ligne >= 0", name="ck_lignes_vente_total"),
        Index("idx_lignes_vente_vente", "vente_id"),
    )
