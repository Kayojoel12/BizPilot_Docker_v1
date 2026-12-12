"""Modèle SQLAlchemy des notifications BizPilot."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


UUID_PK = dict(primary_key=True, server_default=text("gen_random_uuid()"))
TS_NOW = text("CURRENT_TIMESTAMP")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), **UUID_PK)

    entreprise_id = Column(
        UUID(as_uuid=True),
        ForeignKey("entreprises.id", ondelete="CASCADE"),
        nullable=False,
    )

    utilisateur_id = Column(
        UUID(as_uuid=True),
        ForeignKey("utilisateurs.id", ondelete="CASCADE"),
        nullable=False,
    )

    abonnement_id = Column(
        UUID(as_uuid=True),
        ForeignKey("abonnements.id", ondelete="SET NULL"),
        nullable=True,
    )

    type = Column(String(40), nullable=False)
    titre = Column(String(180), nullable=False)
    message = Column(Text, nullable=False)

    cle_deduplication = Column(String(180), nullable=False)

    est_lue = Column(
        Boolean,
        nullable=False,
        server_default=text("false"),
    )

    cree_le = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=TS_NOW,
    )

    lue_le = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint(
            """
            type IN (
                'AVANT_EXPIRATION',
                'EXPIRATION',
                'RENOUVELLEMENT'
            )
            """,
            name="ck_notifications_type",
        ),
        UniqueConstraint(
            "utilisateur_id",
            "cle_deduplication",
            name="uq_notifications_utilisateur_cle",
        ),
        Index(
            "idx_notifications_utilisateur_lecture_date",
            "utilisateur_id",
            "est_lue",
            "cree_le",
        ),
        Index(
            "idx_notifications_entreprise_date",
            "entreprise_id",
            "cree_le",
        ),
    )
