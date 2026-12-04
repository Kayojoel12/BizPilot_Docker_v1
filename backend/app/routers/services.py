
"""Routes de gestion des services BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.organisation import Service, MembreEntreprise, Poste
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.organisation import (
    ServiceCreate,
    ServiceUpdate,
    ServiceResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(
    prefix="/entreprises/{entreprise_id}/services",
    tags=["Services"],
)


def snapshot_service(service: Service) -> dict:
    """Récupère les informations d'un service pour le journal d'audit."""

    return {
        "id": service.id,
        "entreprise_id": service.entreprise_id,
        "nom": service.nom,
        "responsable_membre_id": service.responsable_membre_id,
    }


def obtenir_adresse_ip(request: Request) -> str | None:
    """Récupère l'adresse IP directe du client."""

    if request.client is None:
        return None

    return request.client.host


# CREER UN SERVICE
@router.post(
    "/",
    response_model=ServiceResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_service(
    entreprise_id: UUID,
    donnees: ServiceCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "service.creer")

    nom = donnees.nom.strip()

    if not nom:
        raise HTTPException(status_code=400, detail="Le nom est obligatoire.")

    if donnees.responsable_membre_id is not None:
        responsable = db.scalar(
            select(MembreEntreprise).where(
                MembreEntreprise.id == donnees.responsable_membre_id,
                MembreEntreprise.entreprise_id == entreprise_id,
            )
        )
        if responsable is None:
            raise HTTPException(
                status_code=404,
                detail="Membre responsable introuvable dans cette entreprise.",
            )

    service = Service(
        entreprise_id=entreprise_id,
        nom=nom,
        responsable_membre_id=donnees.responsable_membre_id,
    )

    try:
        db.add(service)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="service.creer",
            type_entite="service",
            entite_id=service.id,
            nouvelle_valeur=snapshot_service(service),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(service)
        return service

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Un service portant ce nom existe déjà dans cette entreprise.",
        )


# LISTER LES SERVICES
@router.get("/", response_model=list[ServiceResponse])
def lister_services(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "service.lire")

    return db.scalars(
        select(Service).where(Service.entreprise_id == entreprise_id)
    ).all()


# MODIFIER UN SERVICE
@router.patch("/{service_id}", response_model=ServiceResponse)
def modifier_service(
    entreprise_id: UUID,
    service_id: UUID,
    donnees: ServiceUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "service.modifier")

    service = db.scalar(
        select(Service).where(
            Service.id == service_id,
            Service.entreprise_id == entreprise_id,
        )
    )

    if service is None:
        raise HTTPException(status_code=404, detail="Service introuvable.")

    ancienne_valeur = snapshot_service(service)
    modifications = donnees.model_dump(exclude_unset=True)

    if "nom" in modifications:
        nom = modifications["nom"]
        if nom is None or not nom.strip():
            raise HTTPException(status_code=400, detail="Le nom est obligatoire.")
        service.nom = nom.strip()

    if "responsable_membre_id" in modifications:
        responsable_id = modifications["responsable_membre_id"]

        if responsable_id is not None:
            responsable = db.scalar(
                select(MembreEntreprise).where(
                    MembreEntreprise.id == responsable_id,
                    MembreEntreprise.entreprise_id == entreprise_id,
                )
            )
            if responsable is None:
                raise HTTPException(
                    status_code=404,
                    detail="Membre responsable introuvable dans cette entreprise.",
                )

        service.responsable_membre_id = responsable_id

    try:
        nouvelle_valeur = snapshot_service(service)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="service.modifier",
            type_entite="service",
            entite_id=service.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=nouvelle_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(service)
        return service

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier ce service. Vérifie son nom.",
        )


# SUPPRIMER UN SERVICE
@router.delete("/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_service(
    entreprise_id: UUID,
    service_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "service.supprimer")

    service = db.scalar(
        select(Service).where(
            Service.id == service_id,
            Service.entreprise_id == entreprise_id,
        )
    )

    if service is None:
        raise HTTPException(status_code=404, detail="Service introuvable.")

    membre_associe = db.scalar(
        select(MembreEntreprise.id).where(
            MembreEntreprise.service_id == service_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    poste_associe = db.scalar(
        select(Poste.id).where(
            Poste.service_id == service_id,
            Poste.entreprise_id == entreprise_id,
        )
    )

    if membre_associe is not None or poste_associe is not None:
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce service : il est encore utilisé par un membre ou un poste.",
        )

    ancienne_valeur = snapshot_service(service)

    try:
        db.delete(service)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="service.supprimer",
            type_entite="service",
            entite_id=service_id,
            ancienne_valeur=ancienne_valeur,
            details={"motif": "Suppression du service"},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce service.",
        )

    return None
