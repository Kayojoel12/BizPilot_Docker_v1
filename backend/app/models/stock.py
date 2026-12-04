
"""Modèles SQLAlchemy BizPilot — alignés sur le schéma PostgreSQL existant."""

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


UUID_PK = dict(primary_key=True, server_default=text("gen_random_uuid()"))
TS_NOW = text("CURRENT_TIMESTAMP")


class Produit(Base):
    __tablename__ = "produits"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )
    reference = Column(String(80))
    nom = Column(String(180), nullable=False)
    prix_unitaire = Column(Numeric(12, 2), nullable=False, server_default=text("0"))
    quantite_stock = Column(Numeric(12, 3), nullable=False, server_default=text("0"))
    seuil_alerte = Column(Numeric(12, 3), nullable=False, server_default=text("0"))

    __table_args__ = (
        UniqueConstraint("id", "entreprise_id", name="uq_produits_id_entreprise"),
        UniqueConstraint("entreprise_id", "reference", name="uq_produits_reference_entreprise"),
        CheckConstraint("prix_unitaire >= 0", name="ck_produits_prix"),
        CheckConstraint("quantite_stock >= 0", name="ck_produits_stock"),
        CheckConstraint("seuil_alerte >= 0", name="ck_produits_seuil"),
        Index("idx_produits_entreprise_nom", "entreprise_id", "nom"),
    )


class MouvementStock(Base):
    __tablename__ = "mouvements_stock"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Clé étrangère simple : conserve la relation produit_id -> produits.id
    produit_id = Column(
        UUID(as_uuid=True),
        ForeignKey("produits.id", ondelete="RESTRICT"),
        nullable=False,
    )

    membre_id = Column(UUID(as_uuid=True), nullable=False)
    type = Column(String(20), nullable=False)
    quantite = Column(Numeric(12, 3), nullable=False)
    cree_le = Column(DateTime(timezone=True), nullable=False, server_default=TS_NOW)

    __table_args__ = (
        CheckConstraint("quantite > 0", name="ck_mouvements_quantite"),
        CheckConstraint(
            "type IN ('ENTREE','SORTIE','AJUSTEMENT')",
            name="ck_mouvements_type",
        ),
        ForeignKeyConstraint(
            ["produit_id", "entreprise_id"],
            ["produits.id", "produits.entreprise_id"],
            name="fk_mouvements_produit_entreprise",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["membre_id", "entreprise_id"],
            ["membres_entreprise.id", "membres_entreprise.entreprise_id"],
            name="fk_mouvements_membre_entreprise",
            ondelete="RESTRICT",
        ),
        Index("idx_mouvements_entreprise_date", "entreprise_id", "cree_le"),
    )
