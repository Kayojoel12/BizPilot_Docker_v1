"""Préparation des données de test BizPilot."""

import os
from datetime import date, timedelta
from sqlalchemy.engine import make_url

url = make_url(os.environ["DATABASE_URL"])
os.environ["DATABASE_URL"] = url.set(
    database="bizpilot_test_db"
).render_as_string(hide_password=False)

from app.database import SessionLocal
from app.models.entreprise import Entreprise, Abonnement

db = SessionLocal()

try:
    aujourd_hui = date.today()

    scenarios = [
        ("Test expiration ACTIF", "ACTIF", aujourd_hui - timedelta(days=1), "Africa/Casablanca"),
        ("Test expiration ESSAI", "ESSAI", aujourd_hui - timedelta(days=2), "Europe/Paris"),
        ("Test date égale", "ACTIF", aujourd_hui, "Africa/Casablanca"),
        ("Test date future", "ACTIF", aujourd_hui + timedelta(days=5), "Africa/Casablanca"),
        ("Test résilié", "RESILIE", aujourd_hui - timedelta(days=3), "Africa/Casablanca"),
        ("Test déjà expiré", "EXPIRE", aujourd_hui - timedelta(days=4), "Africa/Casablanca"),
        ("Test date nulle", "ACTIF", None, "Africa/Casablanca"),
        ("Test fuseau nul", "ACTIF", aujourd_hui - timedelta(days=1), None),
    ]

    for nom, statut, date_fin, fuseau in scenarios:
        entreprise = Entreprise(
            nom=nom,
            fuseau_horaire=fuseau,
        )
        db.add(entreprise)
        db.flush()

        abonnement = Abonnement(
            entreprise_id=entreprise.id,
            code_offre="TEST",
            statut=statut,
            date_debut=aujourd_hui - timedelta(days=30),
            date_fin=date_fin,
        )
        db.add(abonnement)

    db.commit()
    print("8 scénarios de test créés avec succès.")

except Exception:
    db.rollback()
    raise

finally:
    db.close()
