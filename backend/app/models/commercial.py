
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


class Client(Base):
    __tablename__ = "clients"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(UUID(as_uuid=True), ForeignKey("entreprises.id", ondelete="CASCADE"), nullable=False)
    nom = Column(String(180), nullable=False)
    telephone = Column(String(30))
    email = Column(String(255))

    __table_args__ = (
        UniqueConstraint("id", "entreprise_id", name="uq_clients_id_entreprise"),
        Index("idx_clients_entreprise_nom", "entreprise_id", "nom"),
    )


class Fournisseur(Base):
    __tablename__ = "fournisseurs"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(UUID(as_uuid=True), ForeignKey("entreprises.id", ondelete="CASCADE"), nullable=False)
    nom = Column(String(180), nullable=False)
    telephone = Column(String(30))
    email = Column(String(255))

    __table_args__ = (
        UniqueConstraint("id", "entreprise_id", name="uq_fournisseurs_id_entreprise"),
        Index("idx_fournisseurs_entreprise_nom", "entreprise_id", "nom"),
    )
