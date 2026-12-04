"""Service centralisé de journalisation des opérations BizPilot."""

from datetime import date, datetime
from decimal import Decimal
from ipaddress import ip_address
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.audit import JournalAudit


# Champs sensibles qui ne doivent jamais être journalisés.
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


def securiser_donnees(valeur):
    """Convertit les données en valeurs compatibles JSON et masque les secrets."""

    if isinstance(valeur, dict):
        resultat = {}

        for cle, contenu in valeur.items():
            cle_texte = str(cle)
            cle_normalisee = cle_texte.lower()

            if cle_normalisee in CHAMPS_SENSIBLES:
                resultat[cle_texte] = "[MASQUÉ]"
            else:
                resultat[cle_texte] = securiser_donnees(contenu)

        return resultat

    if isinstance(valeur, (list, tuple, set)):
        return [securiser_donnees(element) for element in valeur]

    if isinstance(valeur, UUID):
        return str(valeur)

    if isinstance(valeur, datetime):
        return valeur.isoformat()

    if isinstance(valeur, date):
        return valeur.isoformat()

    if isinstance(valeur, Decimal):
        return str(valeur)

    if isinstance(valeur, bytes):
        return valeur.decode("utf-8", errors="replace")

    if valeur is None or isinstance(valeur, (str, int, float, bool)):
        return valeur

    return str(valeur)


def enregistrer_audit(
    db: Session,
    acteur_utilisateur_id,
    action: str,
    type_entite: str,
    entite_id=None,
    entreprise_id=None,
    ancienne_valeur=None,
    nouvelle_valeur=None,
    details=None,
    adresse_ip=None,
):
    """
    Ajoute une opération au journal d'audit.

    Ne fait ni commit ni rollback :
    la transaction est contrôlée par le routeur appelant.
    """

    if acteur_utilisateur_id is None:
        raise ValueError("L'identifiant de l'acteur est obligatoire.")

    if not isinstance(action, str) or not action.strip():
        raise ValueError("L'action d'audit est obligatoire.")

    if not isinstance(type_entite, str) or not type_entite.strip():
        raise ValueError("Le type d'entité est obligatoire.")

    ip_validee = None

    if adresse_ip:
        ip_validee = str(ip_address(adresse_ip))

    journal = JournalAudit(
        acteur_utilisateur_id=acteur_utilisateur_id,
        entreprise_id=entreprise_id,
        action=action.strip(),
        type_entite=type_entite.strip(),
        entite_id=entite_id,
        ancienne_valeur=securiser_donnees(ancienne_valeur),
        nouvelle_valeur=securiser_donnees(nouvelle_valeur),
        details=securiser_donnees(details),
        adresse_ip=ip_validee,
    )

    db.add(journal)

    return journal
