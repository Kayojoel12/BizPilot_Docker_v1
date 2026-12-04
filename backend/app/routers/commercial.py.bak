
"""Routes de gestion des clients et fournisseurs BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.commercial import Client, Fournisseur
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.commercial import (
    ClientCreate, ClientUpdate, ClientResponse,
    FournisseurCreate, FournisseurUpdate, FournisseurResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(tags=["Clients et fournisseurs"])


def obtenir_adresse_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def snapshot_commercial(entite) -> dict:
    return {
        "id": entite.id,
        "entreprise_id": entite.entreprise_id,
        "nom": entite.nom,
        "telephone": entite.telephone,
        "email": entite.email,
    }


def normaliser_contact(donnees: dict) -> dict:
    for champ in ("nom", "telephone", "email"):
        if champ in donnees and donnees[champ] is not None:
            donnees[champ] = donnees[champ].strip() or None

    if "nom" in donnees and not donnees["nom"]:
        raise HTTPException(status_code=400, detail="Le nom est obligatoire.")

    return donnees


# ==================== CLIENTS ====================

@router.post(
    "/entreprises/{entreprise_id}/clients/",
    response_model=ClientResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_client(
    entreprise_id: UUID,
    donnees: ClientCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "client.creer")

    valeurs = normaliser_contact(donnees.model_dump())
    client = Client(entreprise_id=entreprise_id, **valeurs)

    try:
        db.add(client)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="client.creer",
            type_entite="client",
            entite_id=client.id,
            nouvelle_valeur=snapshot_commercial(client),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(client)
        return client

    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Impossible de créer ce client.")


@router.get(
    "/entreprises/{entreprise_id}/clients/",
    response_model=list[ClientResponse],
)
def lister_clients(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "client.lire")

    return db.scalars(
        select(Client).where(Client.entreprise_id == entreprise_id)
    ).all()


@router.patch(
    "/entreprises/{entreprise_id}/clients/{client_id}",
    response_model=ClientResponse,
)
def modifier_client(
    entreprise_id: UUID,
    client_id: UUID,
    donnees: ClientUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "client.modifier")

    client = db.scalar(
        select(Client).where(
            Client.id == client_id,
            Client.entreprise_id == entreprise_id,
        )
    )

    if client is None:
        raise HTTPException(status_code=404, detail="Client introuvable.")

    ancienne_valeur = snapshot_commercial(client)
    modifications = normaliser_contact(
        donnees.model_dump(exclude_unset=True)
    )

    if not modifications:
        raise HTTPException(status_code=400, detail="Aucune modification fournie.")

    for champ, valeur in modifications.items():
        setattr(client, champ, valeur)

    nouvelle_valeur = snapshot_commercial(client)

    if ancienne_valeur == nouvelle_valeur:
        return client

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="client.modifier",
            type_entite="client",
            entite_id=client.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=nouvelle_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(client)
        return client

    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Impossible de modifier ce client.")


@router.delete(
    "/entreprises/{entreprise_id}/clients/{client_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_client(
    entreprise_id: UUID,
    client_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "client.supprimer")

    client = db.scalar(
        select(Client).where(
            Client.id == client_id,
            Client.entreprise_id == entreprise_id,
        )
    )

    if client is None:
        raise HTTPException(status_code=404, detail="Client introuvable.")

    ancienne_valeur = snapshot_commercial(client)

    try:
        db.delete(client)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="client.supprimer",
            type_entite="client",
            entite_id=client_id,
            ancienne_valeur=ancienne_valeur,
            details={"motif": "Suppression du client"},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce client : il est utilisé dans une vente.",
        )


# ==================== FOURNISSEURS ====================

@router.post(
    "/entreprises/{entreprise_id}/fournisseurs/",
    response_model=FournisseurResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_fournisseur(
    entreprise_id: UUID,
    donnees: FournisseurCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "fournisseur.creer")

    valeurs = normaliser_contact(donnees.model_dump())
    fournisseur = Fournisseur(entreprise_id=entreprise_id, **valeurs)

    try:
        db.add(fournisseur)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="fournisseur.creer",
            type_entite="fournisseur",
            entite_id=fournisseur.id,
            nouvelle_valeur=snapshot_commercial(fournisseur),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(fournisseur)
        return fournisseur

    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Impossible de créer ce fournisseur.")


@router.get(
    "/entreprises/{entreprise_id}/fournisseurs/",
    response_model=list[FournisseurResponse],
)
def lister_fournisseurs(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "fournisseur.lire")

    return db.scalars(
        select(Fournisseur).where(Fournisseur.entreprise_id == entreprise_id)
    ).all()


@router.patch(
    "/entreprises/{entreprise_id}/fournisseurs/{fournisseur_id}",
    response_model=FournisseurResponse,
)
def modifier_fournisseur(
    entreprise_id: UUID,
    fournisseur_id: UUID,
    donnees: FournisseurUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "fournisseur.modifier")

    fournisseur = db.scalar(
        select(Fournisseur).where(
            Fournisseur.id == fournisseur_id,
            Fournisseur.entreprise_id == entreprise_id,
        )
    )

    if fournisseur is None:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable.")

    ancienne_valeur = snapshot_commercial(fournisseur)
    modifications = normaliser_contact(
        donnees.model_dump(exclude_unset=True)
    )

    if not modifications:
        raise HTTPException(status_code=400, detail="Aucune modification fournie.")

    for champ, valeur in modifications.items():
        setattr(fournisseur, champ, valeur)

    nouvelle_valeur = snapshot_commercial(fournisseur)

    if ancienne_valeur == nouvelle_valeur:
        return fournisseur

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="fournisseur.modifier",
            type_entite="fournisseur",
            entite_id=fournisseur.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=nouvelle_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(fournisseur)
        return fournisseur

    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Impossible de modifier ce fournisseur.")


@router.delete(
    "/entreprises/{entreprise_id}/fournisseurs/{fournisseur_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_fournisseur(
    entreprise_id: UUID,
    fournisseur_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "fournisseur.supprimer")

    fournisseur = db.scalar(
        select(Fournisseur).where(
            Fournisseur.id == fournisseur_id,
            Fournisseur.entreprise_id == entreprise_id,
        )
    )

    if fournisseur is None:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable.")

    ancienne_valeur = snapshot_commercial(fournisseur)

    try:
        db.delete(fournisseur)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="fournisseur.supprimer",
            type_entite="fournisseur",
            entite_id=fournisseur_id,
            ancienne_valeur=ancienne_valeur,
            details={"motif": "Suppression du fournisseur"},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce fournisseur : il est utilisé dans un achat.",
        )

