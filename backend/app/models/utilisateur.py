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


class Utilisateur(Base):
    __tablename__ = "utilisateurs"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    email = Column(String(255), nullable=False, unique=True)
    password_hash = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=TS_NOW)

class RolePlateforme(Base):
    __tablename__ = "roles_plateforme"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    nom = Column(String(80), nullable=False, unique=True)

class RolePlateformeUtilisateur(Base):
    __tablename__ = "roles_plateforme_utilisateurs"
    utilisateur_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id", ondelete="CASCADE"), nullable=False)
    role_plateforme_id = Column(UUID(as_uuid=True), ForeignKey("roles_plateforme.id", ondelete="RESTRICT"), nullable=False)
    __table_args__ = (PrimaryKeyConstraint("utilisateur_id", "role_plateforme_id"),)
