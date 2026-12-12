"""Test isolé des notifications avant expiration."""

from datetime import timedelta
from uuid import uuid4

from sqlalchemy import Date, create_engine, func, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.database import DATABASE_URL
from app.models.entreprise import Abonnement, Entreprise
from app.models.utilisateur import Utilisateur
from app.models.role import RoleEntreprise
from app.models.organisation import MembreEntreprise
from app.models.notification import Notification
from app.services.abonnements import notifier_abonnements_avant_expiration


url_test = make_url(DATABASE_URL).set(database="bizpilot_test_db")
engine_test = create_engine(url_test, pool_pre_ping=True)

identifiant = uuid4().hex[:12]
email = f"proprietaire-rappel-{identifiant}@bizpilot.local"

try:
    with Session(engine_test) as db:
        date_locale = db.execute(
            select(
                func.timezone(
                    "Africa/Casablanca",
                    func.now(),
                ).cast(Date)
            )
        ).scalar_one()

        entreprise = Entreprise(
            nom=f"Entreprise test rappel {identifiant}",
            devise="MAD",
            pays="MA",
            fuseau_horaire="Africa/Casablanca",
        )
        db.add(entreprise)
        db.flush()

        utilisateur = Utilisateur(
            email=email,
            password_hash="HASH_FICTIF_TEST_NON_UTILISABLE",
        )
        db.add(utilisateur)
        db.flush()

        role = RoleEntreprise(
            entreprise_id=entreprise.id,
            nom="PROPRIETAIRE",
            est_systeme=True,
        )
        db.add(role)
        db.flush()

        membre = MembreEntreprise(
            utilisateur_id=utilisateur.id,
            entreprise_id=entreprise.id,
            role_id=role.id,
            statut="ACTIF",
        )
        db.add(membre)

        abonnement = Abonnement(
            entreprise_id=entreprise.id,
            code_offre="TEST_RAPPEL",
            statut="ACTIF",
            date_debut=date_locale,
            date_fin=date_locale + timedelta(days=7),
        )
        db.add(abonnement)
        db.commit()

        abonnement_id = abonnement.id
        utilisateur_id = utilisateur.id

        print("DONNEES DE TEST CREEES")
        print("Entreprise :", entreprise.id)
        print("Abonnement :", abonnement_id)
        print("Proprietaire :", email)
        print("Date de fin :", abonnement.date_fin)

        premiere_execution = notifier_abonnements_avant_expiration(db)

        notifications = db.execute(
            select(Notification).where(
                Notification.utilisateur_id == utilisateur_id,
                Notification.abonnement_id == abonnement_id,
            )
        ).scalars().all()

        db.expire_all()
        abonnement_verifie = db.get(Abonnement, abonnement_id)

        print("\nPremiere execution :", premiere_execution)
        print("Notifications :", len(notifications))
        print("Type :", notifications[0].type if notifications else None)
        print("Statut abonnement :", abonnement_verifie.statut)

        seconde_execution = notifier_abonnements_avant_expiration(db)

        nombre_final = db.execute(
            select(func.count(Notification.id)).where(
                Notification.utilisateur_id == utilisateur_id,
                Notification.abonnement_id == abonnement_id,
            )
        ).scalar_one()

        print("\nDeuxieme execution :", seconde_execution)
        print("Notifications apres repetition :", nombre_final)

        assert premiere_execution == 1
        assert len(notifications) == 1
        assert notifications[0].type == "AVANT_EXPIRATION"
        assert abonnement_verifie.statut == "ACTIF"
        assert seconde_execution == 0
        assert nombre_final == 1

        print("\nTEST RAPPEL J-7 REUSSI")

finally:
    engine_test.dispose()
