import os
from sqlalchemy import text, select
from sqlalchemy.engine import make_url

url = make_url(os.environ["DATABASE_URL"])
os.environ["DATABASE_URL"] = url.set(
    database="bizpilot_test_db"
).render_as_string(hide_password=False)

from app.database import SessionLocal, engine
from app.models.entreprise import Entreprise, Abonnement
from app.models.audit import JournalAudit
from app.services.abonnements import expirer_abonnements_arrives_a_echeance

with engine.connect() as connection:
    base = connection.execute(text("SELECT current_database()")).scalar_one()

if base != "bizpilot_test_db":
    raise RuntimeError(f"Base incorrecte : {base}")

db = SessionLocal()

try:
    nombre = expirer_abonnements_arrives_a_echeance(db)
    print(f"Base utilisée : {base}")
    print(f"Abonnements expirés : {nombre}")

    resultats = db.execute(
        select(Entreprise.nom, Abonnement.statut)
        .join(Abonnement, Abonnement.entreprise_id == Entreprise.id)
        .order_by(Entreprise.nom)
    ).all()

    for nom, statut in resultats:
        print(f"{nom} : {statut}")

    audits = db.execute(
        select(JournalAudit).where(
            JournalAudit.action == "abonnement.expirer"
        )
    ).scalars().all()

    print(f"Journaux d'expiration : {len(audits)}")
    for audit in audits:
        print(
            f"Audit : acteur={audit.acteur_type}, "
            f"utilisateur={audit.acteur_utilisateur_id}"
        )

finally:
    db.close()
