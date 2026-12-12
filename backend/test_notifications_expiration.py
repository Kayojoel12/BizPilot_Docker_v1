"""Test isolé de l'expiration et des notifications BizPilot."""

from datetime import timedelta
from uuid import uuid4

from sqlalchemy import create_engine, func, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.database import DATABASE_URL
from app.models.entreprise import Abonnement, Entreprise
from app.models.utilisateur import Utilisateur
from app.models.role import RoleEntreprise
from app.models.organisation import MembreEntreprise
from app.models.notification import Notification
from app.models.audit import JournalAudit
from app.services.abonnements import expirer_abonnements_arrives_a_echeance


# Connexion explicitement limitée à la base de test.
url_test = make_url(DATABASE_URL).set(database="bizpilot_test_db")
engine_test = create_engine(url_test, pool_pre_ping=True)

identifiant_test = uuid4().hex[:12]
email_test = f"proprietaire-test-{identifiant_test}@bizpilot.local"

try:
    with Session(engine_test) as db:
        # Date locale calculée directement par PostgreSQL.
        date_locale = db.execute(
            select(
                func.timezone(
                    "Africa/Casablanca",
                    func.now(),
                ).cast(__import__("sqlalchemy").Date)
            )
        ).scalar_one()

        entreprise = Entreprise(
            nom=f"Entreprise test notifications {identifiant_test}",
            devise="MAD",
            pays="MA",
            fuseau_horaire="Africa/Casablanca",
        )
        db.add(entreprise)
        db.flush()

        utilisateur = Utilisateur(
            email=email_test,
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
            code_offre="TEST_NOTIFICATION",
            statut="ACTIF",
            date_debut=date_locale - timedelta(days=30),
            date_fin=date_locale - timedelta(days=1),
        )
        db.add(abonnement)
        db.commit()

        entreprise_id = entreprise.id
        abonnement_id = abonnement.id
        utilisateur_id = utilisateur.id

        print("DONNEES DE TEST CREEES")
        print("Entreprise :", entreprise_id)
        print("Abonnement :", abonnement_id)
        print("Proprietaire :", email_test)

        # Première exécution : expiration et notification.
        nombre_expire = expirer_abonnements_arrives_a_echeance(db)
        print("\nPremiere execution :", nombre_expire, "expiration(s)")

        db.expire_all()

        abonnement_verifie = db.get(Abonnement, abonnement_id)
        notifications = db.execute(
            select(Notification).where(
                Notification.utilisateur_id == utilisateur_id,
                Notification.abonnement_id == abonnement_id,
            )
        ).scalars().all()

        audits = db.execute(
            select(JournalAudit).where(
                JournalAudit.entite_id == abonnement_id,
                JournalAudit.action == "abonnement.expirer",
            )
        ).scalars().all()

        print("Statut apres execution :", abonnement_verifie.statut)
        print("Notifications creees :", len(notifications))
        print("Journaux d'audit :", len(audits))

        if notifications:
            print("Type notification :", notifications[0].type)
            print("Titre :", notifications[0].titre)

        if audits:
            print("Acteur audit :", audits[0].acteur_type)
            print("Utilisateur audit :", audits[0].acteur_utilisateur_id)

        # Deuxième exécution : aucun doublon attendu.
        seconde_execution = expirer_abonnements_arrives_a_echeance(db)

        notifications_apres = db.execute(
            select(func.count(Notification.id)).where(
                Notification.utilisateur_id == utilisateur_id,
                Notification.abonnement_id == abonnement_id,
            )
        ).scalar_one()

        print("\nDeuxieme execution :", seconde_execution, "expiration(s)")
        print("Notifications apres repetition :", notifications_apres)

        assert abonnement_verifie.statut == "EXPIRE"
        assert len(notifications) == 1
        assert len(audits) == 1
        assert audits[0].acteur_type == "SYSTEME"
        assert audits[0].acteur_utilisateur_id is None
        assert seconde_execution == 0
        assert notifications_apres == 1

        print("\nTEST REUSSI")

finally:
    engine_test.dispose()
