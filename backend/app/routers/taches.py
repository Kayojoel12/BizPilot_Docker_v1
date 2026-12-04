"""Routes de gestion des tâches BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.organisation import MembreEntreprise
from app.models.tache import Tache, HistoriqueTache, CommentaireTache
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.tache import (
    TacheCreate,
    TacheUpdate,
    TacheResponse,
    CommentaireCreate,
    CommentaireResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(tags=["Tâches"])

PRIORITES = {"BASSE", "NORMALE", "HAUTE", "URGENTE"}
STATUTS = {"A_FAIRE", "EN_COURS", "TERMINEE", "BLOQUEE"}


def obtenir_adresse_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def obtenir_membre_actif(db: Session, entreprise_id: UUID, utilisateur_id: UUID):
    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.utilisateur_id == utilisateur_id,
            MembreEntreprise.statut == "ACTIF",
        )
    )
    if membre is None:
        raise HTTPException(403, "Aucun membre actif dans cette entreprise.")
    return membre


def obtenir_membre_destinataire(db: Session, entreprise_id: UUID, membre_id: UUID):
    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.statut == "ACTIF",
        )
    )
    if membre is None:
        raise HTTPException(404, "Le membre destinataire est introuvable ou inactif.")
    return membre


def valeurs_tache(tache: Tache) -> dict:
    return {
        "titre": tache.titre,
        "assignee_par_membre_id": str(tache.assignee_par_membre_id),
        "assignee_a_membre_id": str(tache.assignee_a_membre_id),
        "priorite": tache.priorite,
        "statut": tache.statut,
        "date_limite": tache.date_limite.isoformat() if tache.date_limite else None,
    }


def obtenir_tache(db: Session, entreprise_id: UUID, tache_id: UUID):
    tache = db.scalar(
        select(Tache).where(
            Tache.id == tache_id,
            Tache.entreprise_id == entreprise_id,
        )
    )
    if tache is None:
        raise HTTPException(404, "Tâche introuvable.")
    return tache


@router.post(
    "/entreprises/{entreprise_id}/taches/",
    response_model=TacheResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_tache(
    entreprise_id: UUID,
    donnees: TacheCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.creer")
    auteur = obtenir_membre_actif(db, entreprise_id, utilisateur.id)

    if donnees.priorite not in PRIORITES:
        raise HTTPException(422, "Priorité invalide.")

    obtenir_membre_destinataire(db, entreprise_id, donnees.assignee_a_membre_id)

    tache = Tache(
        entreprise_id=entreprise_id,
        assignee_par_membre_id=auteur.id,
        assignee_a_membre_id=donnees.assignee_a_membre_id,
        titre=donnees.titre.strip(),
        priorite=donnees.priorite,
        statut="A_FAIRE",
        date_limite=donnees.date_limite,
    )

    try:
        db.add(tache)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            action="tache.creer",
            type_entite="tache",
            entite_id=tache.id,
            entreprise_id=entreprise_id,
            nouvelle_valeur=valeurs_tache(tache),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(tache)
        return tache
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Impossible de créer cette tâche.")


@router.get(
    "/entreprises/{entreprise_id}/taches/",
    response_model=list[TacheResponse],
)
def lister_taches(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.lire")
    return list(
        db.scalars(
            select(Tache)
            .where(Tache.entreprise_id == entreprise_id)
            .order_by(Tache.id.desc())
        ).all()
    )


@router.get(
    "/entreprises/{entreprise_id}/taches/{tache_id}",
    response_model=TacheResponse,
)
def lire_tache(
    entreprise_id: UUID,
    tache_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.lire")
    return obtenir_tache(db, entreprise_id, tache_id)


@router.patch(
    "/entreprises/{entreprise_id}/taches/{tache_id}",
    response_model=TacheResponse,
)
def modifier_tache(
    entreprise_id: UUID,
    tache_id: UUID,
    donnees: TacheUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.modifier")
    auteur = obtenir_membre_actif(db, entreprise_id, utilisateur.id)
    tache = obtenir_tache(db, entreprise_id, tache_id)

    ancien_etat = valeurs_tache(tache)
    modifications = donnees.model_dump(exclude_unset=True)

    if "titre" in modifications and modifications["titre"] is not None:
        tache.titre = modifications["titre"].strip()

    if "priorite" in modifications and modifications["priorite"] is not None:
        if modifications["priorite"] not in PRIORITES:
            raise HTTPException(422, "Priorité invalide.")
        tache.priorite = modifications["priorite"]

    if "statut" in modifications and modifications["statut"] is not None:
        nouveau_statut = modifications["statut"]
        if nouveau_statut not in STATUTS:
            raise HTTPException(422, "Statut invalide.")

        if nouveau_statut != tache.statut:
            db.add(
                HistoriqueTache(
                    tache_id=tache.id,
                    modifie_par_membre_id=auteur.id,
                    ancien_statut=tache.statut,
                    nouveau_statut=nouveau_statut,
                )
            )
            tache.statut = nouveau_statut

    if "assignee_a_membre_id" in modifications:
        if modifications["assignee_a_membre_id"] is None:
            raise HTTPException(422, "Le destinataire est obligatoire.")
        obtenir_membre_destinataire(
            db, entreprise_id, modifications["assignee_a_membre_id"]
        )
        tache.assignee_a_membre_id = modifications["assignee_a_membre_id"]

    if "date_limite" in modifications:
        tache.date_limite = modifications["date_limite"]

    nouvelle_valeur = valeurs_tache(tache)

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            action="tache.modifier",
            type_entite="tache",
            entite_id=tache.id,
            entreprise_id=entreprise_id,
            ancienne_valeur=ancien_etat,
            nouvelle_valeur=nouvelle_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )
        db.commit()
        db.refresh(tache)
        return tache
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Impossible de modifier cette tâche.")


@router.delete(
    "/entreprises/{entreprise_id}/taches/{tache_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_tache(
    entreprise_id: UUID,
    tache_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.supprimer")
    tache = obtenir_tache(db, entreprise_id, tache_id)
    ancienne_valeur = valeurs_tache(tache)

    enregistrer_audit(
        db=db,
        acteur_utilisateur_id=utilisateur.id,
        action="tache.supprimer",
        type_entite="tache",
        entite_id=tache.id,
        entreprise_id=entreprise_id,
        ancienne_valeur=ancienne_valeur,
        adresse_ip=obtenir_adresse_ip(request),
    )

    db.delete(tache)
    db.commit()


@router.post(
    "/entreprises/{entreprise_id}/taches/{tache_id}/commentaires/",
    response_model=CommentaireResponse,
    status_code=status.HTTP_201_CREATED,
)
def ajouter_commentaire(
    entreprise_id: UUID,
    tache_id: UUID,
    donnees: CommentaireCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.modifier")
    auteur = obtenir_membre_actif(db, entreprise_id, utilisateur.id)
    obtenir_tache(db, entreprise_id, tache_id)

    commentaire = CommentaireTache(
        tache_id=tache_id,
        auteur_membre_id=auteur.id,
        contenu=donnees.contenu.strip(),
    )

    try:
        db.add(commentaire)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            action="tache.commentaire.ajouter",
            type_entite="tache",
            entite_id=tache_id,
            entreprise_id=entreprise_id,
            nouvelle_valeur={"commentaire_id": str(commentaire.id)},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(commentaire)
        return commentaire
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Impossible d'ajouter ce commentaire.")


@router.get(
    "/entreprises/{entreprise_id}/taches/{tache_id}/commentaires/",
    response_model=list[CommentaireResponse],
)
def lister_commentaires(
    entreprise_id: UUID,
    tache_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "tache.lire")
    obtenir_tache(db, entreprise_id, tache_id)

    return list(
        db.scalars(
            select(CommentaireTache)
            .where(CommentaireTache.tache_id == tache_id)
            .order_by(CommentaireTache.cree_le.asc())
        ).all()
    )