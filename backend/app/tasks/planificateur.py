"""Planificateur des tâches automatiques BizPilot."""

import logging

from apscheduler.schedulers.blocking import BlockingScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger

from app.database import SessionLocal
from app.services.abonnements import (
    expirer_abonnements_arrives_a_echeance,
    notifier_abonnements_avant_expiration,
)


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

logger = logging.getLogger("bizpilot.scheduler")


def verifier_abonnements() -> None:
    """Expire les abonnements arrivés à échéance."""

    db = SessionLocal()

    try:
        nombre = expirer_abonnements_arrives_a_echeance(db)
        logger.info("%s abonnement(s) expiré(s).", nombre)

    except Exception:
        logger.exception("Erreur pendant la vérification des expirations.")

    finally:
        db.close()


def notifier_avant_expiration() -> None:
    """Envoie les rappels sept jours avant expiration."""

    db = SessionLocal()

    try:
        nombre = notifier_abonnements_avant_expiration(db)
        logger.info("%s notification(s) de rappel créée(s).", nombre)

    except Exception:
        logger.exception("Erreur pendant les rappels avant expiration.")

    finally:
        db.close()


def main() -> None:
    """Démarre le planificateur BizPilot."""

    scheduler = BlockingScheduler(
        timezone="UTC",
        job_defaults={
            "coalesce": True,
            "max_instances": 1,
            "misfire_grace_time": 300,
        },
    )

    scheduler.add_job(
        verifier_abonnements,
        trigger=IntervalTrigger(hours=1, timezone="UTC"),
        id="verification_abonnements",
        name="Expiration automatique des abonnements",
        replace_existing=True,
    )

    scheduler.add_job(
        notifier_avant_expiration,
        trigger=CronTrigger(
            hour=9,
            minute=0,
            timezone="Africa/Casablanca",
        ),
        id="rappel_avant_expiration",
        name="Rappel des abonnements à J-7",
        replace_existing=True,
    )

    logger.info("Planificateur BizPilot démarré.")
    logger.info("Expiration : toutes les heures.")
    logger.info("Rappels : chaque jour à 09 h, heure du Maroc.")

    scheduler.start()


if __name__ == "__main__":
    main()
