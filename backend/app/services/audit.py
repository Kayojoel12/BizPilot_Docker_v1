"""Service centralisé de journalisation des opérations BizPilot."""

from datetime import date, datetime
from decimal import Decimal
from ipaddress import ip_address
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.audit import JournalAudit


CHAMPS_SENSIBLES = {
    "password",
    "mot_de_passe",
    "hashed_password",
    "password_hash",
    "token",
    "access_token",
    "refresh_token",
    "authorization",
    "secret",
    "api_key",
    "cle_secrete",
}

TYPES_ACTEUR = {"UTILISATEUR", "SYSTEME"}


def securiser_donnees(donnees):
    """Convertit les données en JSON compatible et masque les secrets."""

    if donnees is None:
        return None

    if isinstance(donnees, dict):
        resultat = {}

        for cle, valeur in donnees.items():
            cle_normalisee = str(cle).lower()

            if cle_normalisee in CHAMPS_SENSIBLES:
                resultat[cle] = "[MASQUÉ]"
            else:
                resultat[cle] = securiser_donnees(valeur)

        return resultat

    if isinstance(donnees, (list, tuple, set)):
        return [securiser_donnees(element) for element in donnees]

    if isinstance(donnees, UUID):
        return str(donnees)

    if isinstance(donnees, (datetime, date)):
        return donnees.isoformat()

    if isinstance(donnees, Decimal):
        return float(donnees)

    if isinstance(donnees, bytes):
        return "[DONNÉES BINAIRES MASQUÉES]"

    if isinstance(donnees, (str, int, float, bool)):
        return donnees

    return str(donnees)


def enregistrer_audit(
    db: Session,
    acteur_utilisateur_id: UUID | None,
    action: str,
    type_entite: str,
    entite_id: UUID | None = None,
    entreprise_id: UUID | None = None,
    ancienne_valeur: dict | None = None,
    nouvelle_valeur: dict | None = None,
    details: dict | None = None,
    adresse_ip: str | None = None,
    acteur_type: str = "UTILISATEUR",
):
    """
    Prépare une entrée d'audit dans la transaction SQLAlchemy courante.

    UTILISATEUR : un identifiant utilisateur est obligatoire.
    SYSTEME : aucun identifiant utilisateur ne doit être fourni.

    Ne fait volontairement ni commit ni rollback.
    """

    acteur_type = acteur_type.strip().upper()

    if acteur_type not in TYPES_ACTEUR:
        raise ValueError("Type d'acteur invalide.")

    if acteur_type == "UTILISATEUR" and not acteur_utilisateur_id:
        raise ValueError(
            "L'identifiant de l'acteur utilisateur est obligatoire."
        )

    if acteur_type == "SYSTEME" and acteur_utilisateur_id is not None:
        raise ValueError(
            "Un acteur SYSTEME ne doit pas avoir d'identifiant utilisateur."
        )

    if not action or not action.strip():
        raise ValueError("L'action d'audit est obligatoire.")

    if not type_entite or not type_entite.strip():
        raise ValueError("Le type d'entité est obligatoire.")

    if adresse_ip is not None:
        try:
            adresse_ip = str(ip_address(adresse_ip))
        except ValueError:
            raise ValueError("Adresse IP invalide.")

    entree = JournalAudit(
        entreprise_id=entreprise_id,
        acteur_utilisateur_id=acteur_utilisateur_id,
        acteur_type=acteur_type,
        action=action.strip(),
        type_entite=type_entite.strip(),
        entite_id=entite_id,
        ancienne_valeur=securiser_donnees(ancienne_valeur),
        nouvelle_valeur=securiser_donnees(nouvelle_valeur),
        details=securiser_donnees(details),
        adresse_ip=adresse_ip,
    )

    db.add(entree)

    return entree