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


class Permission(Base):
    __tablename__ = "permissions"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    code = Column(String(100), nullable=False, unique=True)
    description = Column(Text)

class RoleEntreprise(Base):
    __tablename__ = "roles_entreprise"
    id = Column(UUID(as_uuid=True), **UUID_PK)
    entreprise_id = Column(UUID(as_uuid=True), ForeignKey("entreprises.id", ondelete="CASCADE"), nullable=False)
    nom = Column(String(80), nullable=False)
    est_systeme = Column(Boolean, nullable=False, server_default=text("false"))
    __table_args__ = (
        UniqueConstraint("id", "entreprise_id", name="uq_roles_entreprise_id_entreprise"),
        UniqueConstraint("entreprise_id", "nom", name="uq_roles_entreprise_nom"),
    )

class RolePermission(Base):
    __tablename__ = "roles_permissions"
    role_id = Column(UUID(as_uuid=True), ForeignKey("roles_entreprise.id", ondelete="CASCADE"), nullable=False)
    permission_id = Column(UUID(as_uuid=True), ForeignKey("permissions.id", ondelete="RESTRICT"), nullable=False)
    __table_args__ = (PrimaryKeyConstraint("role_id", "permission_id"),)
