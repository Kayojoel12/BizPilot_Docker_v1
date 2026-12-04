
"""Routes de gestion des postes BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.audit import enregistrer_audit
from app.models.organisation import Poste, Service, MembreEntreprise
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.organisation import PosteCreate, PosteUpdate, PosteResponse


router = APIRouter(
    prefix="/entreprises/{entreprise_id}/postes",
    tags=["Postes"],
)


def obtenir_valeurs_poste(poste: Poste) -> dict:
    """Prépare les données d'un poste pour le journal d'audit."""

    return {
        "intitule": poste.intitule,
        "service_id": str(poste.service_id),
    }


# CREER UN POSTE
@router.post(
    "/",
    response_model=PosteResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_poste(
    entreprise_id: UUID,
    donnees: PosteCreate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "poste.creer"
    )

    intitule = donnees.intitule.strip()

    if not intitule:
        raise HTTPException(
            status_code=400,
            detail="L'intitulé est obligatoire.",
        )

    service = db.scalar(
        select(Service).where(
            Service.id == donnees.service_id,
            Service.entreprise_id == entreprise_id,
        )
    )

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Service introuvable dans cette entreprise.",
        )

    poste = Poste(
        entreprise_id=entreprise_id,
        service_id=donnees.service_id,
        intitule=intitule,
    )

    try:
        db.add(poste)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="poste.creer",
            type_entite="poste",
            entite_id=poste.id,
            nouvelle_valeur=obtenir_valeurs_poste(poste),
        )

        db.commit()
        db.refresh(poste)

        return poste

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de créer ce poste.",
        )

    except Exception:
        db.rollback()
        raise


# LISTER LES POSTES
@router.get("/", response_model=list[PosteResponse])
def lister_postes(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "poste.lire"
    )

    return db.scalars(
        select(Poste)
        .where(Poste.entreprise_id == entreprise_id)
        .order_by(Poste.intitule)
    ).all()


# MODIFIER UN POSTE
@router.patch("/{poste_id}", response_model=PosteResponse)
def modifier_poste(
    entreprise_id: UUID,
    poste_id: UUID,
    donnees: PosteUpdate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "poste.modifier"
    )

    poste = db.scalar(
        select(Poste).where(
            Poste.id == poste_id,
            Poste.entreprise_id == entreprise_id,
        )
    )

    if poste is None:
        raise HTTPException(
            status_code=404,
            detail="Poste introuvable.",
        )

    modifications = donnees.model_dump(exclude_unset=True)

    if not modifications:
        raise HTTPException(
            status_code=400,
            detail="Aucune modification fournie.",
        )

    ancienne_valeur = obtenir_valeurs_poste(poste)

    if "intitule" in modifications:
        intitule = modifications["intitule"]

        if intitule is None or not intitule.strip():
            raise HTTPException(
                status_code=400,
                detail="L'intitulé est obligatoire.",
            )

        poste.intitule = intitule.strip()

    if "service_id" in modifications:
        service_id = modifications["service_id"]

        if service_id is None:
            raise HTTPException(
                status_code=400,
                detail="Le service est obligatoire.",
            )

        service = db.scalar(
            select(Service).where(
                Service.id == service_id,
                Service.entreprise_id == entreprise_id,
            )
        )

        if service is None:
            raise HTTPException(
                status_code=404,
                detail="Service introuvable dans cette entreprise.",
            )

        poste.service_id = service_id

    nouvelle_valeur = obtenir_valeurs_poste(poste)

    if ancienne_valeur == nouvelle_valeur:
        return poste

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="poste.modifier",
            type_entite="poste",
            entite_id=poste.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=nouvelle_valeur,
        )

        db.commit()
        db.refresh(poste)

        return poste

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier ce poste.",
        )

    except Exception:
        db.rollback()
        raise


# SUPPRIMER UN POSTE
@router.delete(
    "/{poste_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_poste(
    entreprise_id: UUID,
    poste_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "poste.supprimer"
    )

    poste = db.scalar(
        select(Poste).where(
            Poste.id == poste_id,
            Poste.entreprise_id == entreprise_id,
        )
    )

    if poste is None:
        raise HTTPException(
            status_code=404,
            detail="Poste introuvable.",
        )

    membre_associe = db.scalar(
        select(MembreEntreprise.id).where(
            MembreEntreprise.poste_id == poste_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        ).limit(1)
    )

    if membre_associe is not None:
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce poste : il est encore attribué à un membre.",
        )

    try:
        ancienne_valeur = obtenir_valeurs_poste(poste)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="poste.supprimer",
            type_entite="poste",
            entite_id=poste.id,
            ancienne_valeur=ancienne_valeur,
        )

        db.delete(poste)
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce poste.",
        )

    except Exception:
        db.rollback()
        raise

    return None
