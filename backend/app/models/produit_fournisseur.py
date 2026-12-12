
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class ProduitFournisseur(Base):
    __tablename__ = "produits_fournisseurs"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )

    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )

    produit_id = Column(UUID(as_uuid=True), nullable=False)
    fournisseur_id = Column(UUID(as_uuid=True), nullable=False)

    reference_fournisseur = Column(String(100))
    prix_achat = Column(Numeric(12, 2), nullable=False)
    delai_livraison_jours = Column(Integer)
    est_actif = Column(Boolean, nullable=False, server_default=text("true"))

    cree_le = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    __table_args__ = (
        UniqueConstraint(
            "entreprise_id",
            "produit_id",
            "fournisseur_id",
            name="uq_produit_fournisseur",
        ),
        ForeignKeyConstraint(
            ["produit_id", "entreprise_id"],
            ["produits.id", "produits.entreprise_id"],
            name="fk_pf_produit_entreprise",
            ondelete="CASCADE",
        ),
        ForeignKeyConstraint(
            ["fournisseur_id", "entreprise_id"],
            ["fournisseurs.id", "fournisseurs.entreprise_id"],
            name="fk_pf_fournisseur_entreprise",
            ondelete="CASCADE",
        ),
        CheckConstraint(
            "prix_achat >= 0",
            name="ck_pf_prix_achat",
        ),
        CheckConstraint(
            "delai_livraison_jours IS NULL OR delai_livraison_jours >= 0",
            name="ck_pf_delai_livraison",
        ),
        Index(
            "idx_pf_entreprise_produit",
            "entreprise_id",
            "produit_id",
        ),
        Index(
            "idx_pf_entreprise_fournisseur",
            "entreprise_id",
            "fournisseur_id",
        ),
    )
