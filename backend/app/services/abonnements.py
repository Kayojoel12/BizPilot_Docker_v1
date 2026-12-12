"""Gestion automatique des abonnements BizPilot."""

from sqlalchemy import Date, and_, case, cast, column, func, select, table
from sqlalchemy.orm import Session

from app.models.entreprise import Abonnement, Entreprise
from app.services.audit import enregistrer_audit
from app.services.notifications import notifier_proprietaires


STATUTS_EXPIRABLES = {"ACTIF", "ESSAI"}

PG_TIMEZONE_NAMES = table(
    "pg_timezone_names",
    column("name"),
)


def obtenir_date_reference():
    """Construit la date locale de chaque entreprise avec fallback UTC serveur."""

    fuseau_valide = (
        select(1)
        .select_from(PG_TIMEZONE_NAMES)
        .where(PG_TIMEZONE_NAMES.c.name == Entreprise.fuseau_horaire)
        .exists()
    )

    date_locale = cast(
        func.timezone(Entreprise.fuseau_horaire, func.now()),
        Date,
    )

    return case(
        (
            and_(
                Entreprise.fuseau_horaire.is_not(None),
                Entreprise.fuseau_horaire != "",
                fuseau_valide,
            ),
            date_locale,
        ),
        else_=func.current_date(),
    )


def expirer_abonnements_arrives_a_echeance(db: Session) -> int:
    """
    Expire les abonnements ACTIF ou ESSAI selon la date locale
    de leur entreprise.

    Les modifications, notifications et journaux d'audit
    restent atomiques.
    """

    try:
        date_reference = obtenir_date_reference()

        resultats = db.execute(
            select(Abonnement, Entreprise.fuseau_horaire)
            .join(
                Entreprise,
                Entreprise.id == Abonnement.entreprise_id,
            )
            .where(
                Abonnement.statut.in_(STATUTS_EXPIRABLES),
                Abonnement.date_fin.is_not(None),
                Abonnement.date_fin < date_reference,
            )
            .order_by(Abonnement.id)
            .with_for_update(of=Abonnement)
        ).all()

        nombre_expire = 0

        for abonnement, fuseau_horaire in resultats:
            ancien_statut = abonnement.statut
            ancienne_date_fin = abonnement.date_fin

            abonnement.statut = "EXPIRE"
            db.flush()

            enregistrer_audit(
                db=db,
                acteur_utilisateur_id=None,
                acteur_type="SYSTEME",
                entreprise_id=abonnement.entreprise_id,
                action="abonnement.expirer",
                type_entite="abonnement",
                entite_id=abonnement.id,
                ancienne_valeur={
                    "statut": ancien_statut,
                    "date_fin": ancienne_date_fin,
                },
                nouvelle_valeur={
                    "statut": abonnement.statut,
                    "date_fin": abonnement.date_fin,
                },
                details={
                    "origine": "expiration_automatique",
                    "regle": "date_fin < date_locale_entreprise",
                    "fuseau_horaire": fuseau_horaire,
                },
            )

            notifier_proprietaires(
                db=db,
                entreprise_id=abonnement.entreprise_id,
                abonnement_id=abonnement.id,
                type_notification="EXPIRATION",
                titre="Abonnement expiré",
                message=(
                    "Votre abonnement est arrivé à expiration. "
                    "Veuillez le renouveler pour continuer à utiliser "
                    "les services BizPilot."
                ),
                cle_deduplication=(
                    f"abonnement:{abonnement.id}:expiration:"
                    f"{ancienne_date_fin.isoformat()}"
                ),
            )

            nombre_expire += 1

        db.commit()
        return nombre_expire

    except Exception:
        db.rollback()
        raise


def notifier_abonnements_avant_expiration(db: Session) -> int:
    """Notifie les propriétaires exactement 7 jours avant expiration."""

    try:
        date_reference = obtenir_date_reference()

        resultats = db.execute(
            select(Abonnement, Entreprise.fuseau_horaire)
            .join(
                Entreprise,
                Entreprise.id == Abonnement.entreprise_id,
            )
            .where(
                Abonnement.statut.in_(STATUTS_EXPIRABLES),
                Abonnement.date_fin.is_not(None),
                Abonnement.date_fin == date_reference + 7,
            )
            .order_by(Abonnement.id)
            .with_for_update(of=Abonnement)
        ).all()

        nombre_notifications = 0

        for abonnement, fuseau_horaire in resultats:
            nombre_notifications += notifier_proprietaires(
                db=db,
                entreprise_id=abonnement.entreprise_id,
                abonnement_id=abonnement.id,
                type_notification="AVANT_EXPIRATION",
                titre="Votre abonnement expire dans 7 jours",
                message=(
                    "Votre abonnement BizPilot arrive à expiration "
                    "dans 7 jours. Pensez à le renouveler pour "
                    "continuer à profiter de nos services."
                ),
                cle_deduplication=(
                    f"abonnement:{abonnement.id}:avant_expiration:"
                    f"{abonnement.date_fin.isoformat()}"
                ),
            )

        db.commit()
        return nombre_notifications

    except Exception:
        db.rollback()
        raise
