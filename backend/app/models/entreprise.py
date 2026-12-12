
"""Modèles SQLAlchemy BizPilot — alignés sur le schéma PostgreSQL existant."""

from sqlalchemy import (
    Boolean,
    CHAR,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    PrimaryKeyConstraint,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


UUID_PK = dict(primary_key=True, server_default=text("gen_random_uuid()"))
TS_NOW = text("CURRENT_TIMESTAMP")
DATE_TODAY = text("CURRENT_DATE")


class Entreprise(Base):
    __tablename__ = "entreprises"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    nom = Column(String(180), nullable=False)
    secteur = Column(String(100))
    adresse = Column(Text)
    telephone = Column(String(30))
    devise = Column(CHAR(3), nullable=False, server_default=text("'MAD'"))

    # Informations géographiques internationales
    pays = Column(String(2), nullable=True)
    fuseau_horaire = Column(String(64), nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=TS_NOW,
    )


class Abonnement(Base):
    __tablename__ = "abonnements"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )
    code_offre = Column(String(50), nullable=False)
    statut = Column(String(20), nullable=False)
    date_debut = Column(Date, nullable=False)
    date_fin = Column(Date)

    __table_args__ = (
        CheckConstraint(
            "date_fin IS NULL OR date_fin >= date_debut",
            name="ck_abonnements_dates",
        ),
        CheckConstraint(
            "statut IN ('ESSAI','ACTIF','SUSPENDU','RESILIE','EXPIRE')",
            name="ck_abonnements_statut",
        ),
        UniqueConstraint(
            "entreprise_id",
            name="uq_abonnements_entreprise",
        ),
    )


class Facture(Base):
    __tablename__ = "factures"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    abonnement_id = Column(
        UUID(as_uuid=True),
        ForeignKey("abonnements.id", ondelete="RESTRICT"),
        nullable=False,
    )
    numero_facture = Column(String(60), nullable=False, unique=True)
    montant = Column(Numeric(12, 2), nullable=False)
    date_emission = Column(
        Date,
        nullable=False,
        server_default=DATE_TODAY,
    )
    statut = Column(String(20), nullable=False)

    __table_args__ = (
        CheckConstraint(
            "montant >= 0",
            name="ck_factures_montant",
        ),
        CheckConstraint(
            "statut IN ('BROUILLON','EMISE','PAYEE','EN_RETARD','ANNULEE')",
            name="ck_factures_statut",
        ),
        Index(
            "idx_factures_abonnement_date",
            "abonnement_id",
            "date_emission",
        ),
    )
