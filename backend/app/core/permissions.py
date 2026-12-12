"""Permissions de référence de BizPilot."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.role import Permission


PERMISSIONS = {
    "entreprise.lire": "Consulter les informations de l'entreprise",
    "entreprise.modifier": "Modifier les informations de l'entreprise",

    "membre.lire": "Consulter les membres",
    "membre.inviter": "Inviter un membre",
    "membre.modifier": "Modifier un membre",
    "membre.supprimer": "Retirer un membre",

    "role.lire": "Consulter les rôles",
    "role.creer": "Créer un rôle",
    "role.modifier": "Modifier un rôle",
    "role.supprimer": "Supprimer un rôle",

    "service.lire": "Consulter les services",
    "service.creer": "Créer un service",
    "service.modifier": "Modifier un service",
    "service.supprimer": "Supprimer un service",

    "produit.lire": "Consulter les produits",
    "produit.creer": "Créer un produit",
    "produit.modifier": "Modifier un produit",
    "produit.supprimer": "Supprimer un produit",

    "stock.lire": "Consulter le stock",
    "stock.entree": "Enregistrer une entrée de stock",
    "stock.sortie": "Enregistrer une sortie de stock",
    "stock.ajuster": "Ajuster le stock",

    "vente.lire": "Consulter les ventes",
    "vente.creer": "Créer une vente",
    "vente.modifier": "Modifier une vente",
    "vente.annuler": "Annuler une vente",

    "achat.lire": "Consulter les achats",
    "achat.creer": "Créer un achat",
    "achat.modifier": "Modifier un achat",
    "achat.annuler": "Annuler un achat",

    "depense.lire": "Consulter les dépenses",
    "depense.creer": "Créer une dépense",
    "depense.modifier": "Modifier une dépense",
    "depense.supprimer": "Supprimer une dépense",

    "tache.lire": "Consulter les tâches",
    "tache.creer": "Créer une tâche",
    "tache.modifier": "Modifier une tâche",
    "tache.supprimer": "Supprimer une tâche",
    "tache.attribuer": "Attribuer une tâche à un membre",
    "tache.suivre": "Suivre l'avancement des tâches",

    "poste.lire": "Consulter les postes",
    "poste.creer": "Créer un poste",
    "poste.modifier": "Modifier un poste",
    "poste.supprimer": "Supprimer un poste",

    "client.lire": "Consulter les clients",
    "client.creer": "Créer un client",
    "client.modifier": "Modifier un client",
    "client.supprimer": "Supprimer un client",

    "fournisseur.lire": "Consulter les fournisseurs",
    "fournisseur.creer": "Créer un fournisseur",
    "fournisseur.modifier": "Modifier un fournisseur",
    "fournisseur.supprimer": "Supprimer un fournisseur",
}


def initialiser_permissions(db: Session) -> None:
    """Insère les permissions manquantes sans créer de doublons."""

    permissions_existantes = set(
        db.scalars(select(Permission.code)).all()
    )

    permissions_a_creer = [
        Permission(code=code, description=description)
        for code, description in PERMISSIONS.items()
        if code not in permissions_existantes
    ]

    if permissions_a_creer:
        db.add_all(permissions_a_creer)
        db.flush()
