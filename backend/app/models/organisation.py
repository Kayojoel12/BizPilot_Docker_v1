
"""Modèles SQLAlchemy BizPilot — Organisation et gestion des membres."""

from sqlalchemy import (
    CheckConstraint,
    Column,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


UUID_PK = {
    "primary_key": True,
    "server_default": text("gen_random_uuid()"),
}


class Service(Base):
    __tablename__ = "services"

    id = Column(UUID(as_uuid=True), **UUID_PK)

    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )

    nom = Column(String(120), nullable=False)

    responsable_membre_id = Column(UUID(as_uuid=True), nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "id",
            "entreprise_id",
            name="uq_services_id_entreprise",
        ),
        UniqueConstraint(
            "entreprise_id",
            "nom",
            name="uq_services_nom_entreprise",
        ),
        ForeignKeyConstraint(
            ["responsable_membre_id", "entreprise_id"],
            [
                "membres_entreprise.id",
                "membres_entreprise.entreprise_id",
            ],
            name="fk_services_responsable_entreprise",
            ondelete="NO ACTION",
            use_alter=True,
        ),
    )


class Poste(Base):
    __tablename__ = "postes"

    id = Column(UUID(as_uuid=True), **UUID_PK)

    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )

    service_id = Column(UUID(as_uuid=True), nullable=False)

    intitule = Column(String(120), nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "id",
            "entreprise_id",
            name="uq_postes_id_entreprise",
        ),
        ForeignKeyConstraint(
            ["service_id", "entreprise_id"],
            ["services.id", "services.entreprise_id"],
            name="fk_postes_service_entreprise",
            ondelete="CASCADE",
        ),
    )


class MembreEntreprise(Base):
    __tablename__ = "membres_entreprise"

    id = Column(UUID(as_uuid=True), **UUID_PK)

    utilisateur_id = Column(
        UUID(as_uuid=True),
        ForeignKey("utilisateurs.id", ondelete="RESTRICT"),
        nullable=False,
    )

    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )

    role_id = Column(UUID(as_uuid=True), nullable=False)
    service_id = Column(UUID(as_uuid=True), nullable=True)
    poste_id = Column(UUID(as_uuid=True), nullable=True)

    statut = Column(
        String(20),
        nullable=False,
        server_default=text("'ACTIF'"),
    )

    __table_args__ = (
        UniqueConstraint(
            "entreprise_id",
            "utilisateur_id",
            name="uq_membre_utilisateur_entreprise",
        ),
        UniqueConstraint(
            "id",
            "entreprise_id",
            name="uq_membres_id_entreprise",
        ),
        CheckConstraint(
            "statut IN ('INVITE','ACTIF','SUSPENDU','RETIRE')",
            name="ck_membres_statut",
        ),
        ForeignKeyConstraint(
            ["role_id", "entreprise_id"],
            ["roles_entreprise.id", "roles_entreprise.entreprise_id"],
            name="fk_membres_role_entreprise",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["service_id", "entreprise_id"],
            ["services.id", "services.entreprise_id"],
            name="fk_membres_service_entreprise",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["poste_id", "entreprise_id"],
            ["postes.id", "postes.entreprise_id"],
            name="fk_membres_poste_entreprise",
            ondelete="RESTRICT",
        ),
        Index(
            "idx_membres_entreprise_entreprise",
            "entreprise_id",
        ),
    )
