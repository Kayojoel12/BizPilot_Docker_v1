"""Service de gestion des notifications internes BizPilot."""

from uuid import UUID

from sqlalchemy import and_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.organisation import MembreEntreprise
from app.models.role import RoleEntreprise


def notifier_proprietaires(
    db: Session,
    entreprise_id: UUID,
    type_notification: str,
    titre: str,
    message: str,
    cle_deduplication: str,
    abonnement_id: UUID | None = None,
) -> int:
    """Crée une notification pour chaque propriétaire actif, sans doublon."""

    proprietaires = db.execute(
        select(MembreEntreprise.utilisateur_id)
        .join(
            RoleEntreprise,
            and_(
                RoleEntreprise.id == MembreEntreprise.role_id,
                RoleEntreprise.entreprise_id
                == MembreEntreprise.entreprise_id,
            ),
        )
        .where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.statut == "ACTIF",
            RoleEntreprise.nom == "PROPRIETAIRE",
        )
    ).scalars().all()

    nombre_cree = 0

    for utilisateur_id in proprietaires:
        instruction = (
            insert(Notification)
            .values(
                entreprise_id=entreprise_id,
                utilisateur_id=utilisateur_id,
                abonnement_id=abonnement_id,
                type=type_notification,
                titre=titre,
                message=message,
                cle_deduplication=cle_deduplication,
            )
            .on_conflict_do_nothing(
                constraint="uq_notifications_utilisateur_cle"
            )
            .returning(Notification.id)
        )

        resultat = db.execute(instruction)

        if resultat.scalar_one_or_none() is not None:
            nombre_cree += 1

    return nombre_cree
