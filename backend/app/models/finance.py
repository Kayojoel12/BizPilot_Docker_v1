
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


class Depense(Base):
    __tablename__ = "depenses"

    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(UUID(as_uuid=True), ForeignKey("entreprises.id", ondelete="CASCADE"), nullable=False)
    creee_par_membre_id = Column(UUID(as_uuid=True), nullable=False)
    libelle = Column(String(180), nullable=False)
    montant = Column(Numeric(12, 2), nullable=False)
    date_depense = Column(Date, nullable=False, server_default=DATE_TODAY)

    __table_args__ = (
        CheckConstraint("montant >= 0", name="ck_depenses_montant"),
        ForeignKeyConstraint(
            ["creee_par_membre_id", "entreprise_id"],
            ["membres_entreprise.id", "membres_entreprise.entreprise_id"],
            name="fk_depenses_membre_entreprise",
            ondelete="RESTRICT"
        ),
        Index("idx_depenses_entreprise_date", "entreprise_id", "date_depense"),
    )
