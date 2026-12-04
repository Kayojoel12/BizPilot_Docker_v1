
"""Routes de gestion des dépenses BizPilot."""

from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.finance import Depense
from app.models.organisation import MembreEntreprise
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.depense import (
    DepenseCreate,
    DepenseUpdate,
    DepenseResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(tags=["Dépenses"])


def obtenir_adresse_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def obtenir_membre_actif(
    db: Session,
    entreprise_id: UUID,
    utilisateur_id: UUID,
):
    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.utilisateur_id == utilisateur_id,
            MembreEntreprise.statut == "ACTIF",
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=403,
            detail="Aucun membre actif dans cette entreprise.",
        )

    return membre


def construire_reponse_depense(depense: Depense) -> dict:
    return {
        "id": depense.id,
        "entreprise_id": depense.entreprise_id,
        "creee_par_membre_id": depense.creee_par_membre_id,
        "libelle": depense.libelle,
        "montant": depense.montant,
        "date_depense": depense.date_depense,
    }


def valeur_auditable(depense: Depense) -> dict:
    return {
        "libelle": depense.libelle,
        "montant": depense.montant,
        "date_depense": depense.date_depense,
    }


# ==================== CRÉATION ====================

@router.post(
    "/entreprises/{entreprise_id}/depenses/",
    response_model=DepenseResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_depense(
    entreprise_id: UUID,
    donnees: DepenseCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db,
        entreprise_id,
        utilisateur.id,
        "depense.creer",
    )

    membre = obtenir_membre_actif(
        db,
        entreprise_id,
        utilisateur.id,
    )

    libelle = donnees.libelle.strip()

    if not libelle:
        raise HTTPException(
            status_code=400,
            detail="Le libellé ne peut pas être vide.",
        )

    try:
        depense = Depense(
            entreprise_id=entreprise_id,
            creee_par_membre_id=membre.id,
            libelle=libelle,
            montant=donnees.montant.quantize(
                Decimal("0.01"),
                rounding=ROUND_HALF_UP,
            ),
        )

        if donnees.date_depense is not None:
            depense.date_depense = donnees.date_depense

        db.add(depense)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="depense.creer",
            type_entite="depense",
            entite_id=depense.id,
            nouvelle_valeur=valeur_auditable(depense),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(depense)

        return construire_reponse_depense(depense)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de créer cette dépense.",
        )


# ==================== LISTE ====================

@router.get(
    "/entreprises/{entreprise_id}/depenses/",
    response_model=list[DepenseResponse],
)
def lister_depenses(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db,
        entreprise_id,
        utilisateur.id,
        "depense.lire",
    )

    depenses = db.scalars(
        select(Depense)
        .where(Depense.entreprise_id == entreprise_id)
        .order_by(Depense.date_depense.desc())
    ).all()

    return [
        construire_reponse_depense(depense)
        for depense in depenses
    ]


# ==================== DÉTAIL ====================

@router.get(
    "/entreprises/{entreprise_id}/depenses/{depense_id}",
    response_model=DepenseResponse,
)
def obtenir_depense(
    entreprise_id: UUID,
    depense_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db,
        entreprise_id,
        utilisateur.id,
        "depense.lire",
    )

    depense = db.scalar(
        select(Depense).where(
            Depense.id == depense_id,
            Depense.entreprise_id == entreprise_id,
        )
    )

    if depense is None:
        raise HTTPException(
            status_code=404,
            detail="Dépense introuvable.",
        )

    return construire_reponse_depense(depense)


# ==================== MODIFICATION ====================

@router.put(
    "/entreprises/{entreprise_id}/depenses/{depense_id}",
    response_model=DepenseResponse,
)
def modifier_depense(
    entreprise_id: UUID,
    depense_id: UUID,
    donnees: DepenseUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db,
        entreprise_id,
        utilisateur.id,
        "depense.modifier",
    )

    try:
        depense = db.scalar(
            select(Depense)
            .where(
                Depense.id == depense_id,
                Depense.entreprise_id == entreprise_id,
            )
            .with_for_update()
        )

        if depense is None:
            raise HTTPException(
                status_code=404,
                detail="Dépense introuvable.",
            )

        ancienne_valeur = valeur_auditable(depense)
        champs = donnees.model_dump(exclude_unset=True)

        if not champs:
            raise HTTPException(
                status_code=400,
                detail="Aucune donnée à modifier.",
            )

        if "libelle" in champs:
            if champs["libelle"] is None:
                raise HTTPException(
                    status_code=400,
                    detail="Le libellé ne peut pas être vide.",
                )

            libelle = champs["libelle"].strip()

            if not libelle:
                raise HTTPException(
                    status_code=400,
                    detail="Le libellé ne peut pas être vide.",
                )

            depense.libelle = libelle

        if "montant" in champs:
            if champs["montant"] is None:
                raise HTTPException(
                    status_code=400,
                    detail="Le montant ne peut pas être vide.",
                )

            depense.montant = champs["montant"].quantize(
                Decimal("0.01"),
                rounding=ROUND_HALF_UP,
            )

        if "date_depense" in champs:
            if champs["date_depense"] is None:
                raise HTTPException(
                    status_code=400,
                    detail="La date de dépense ne peut pas être vide.",
                )

            depense.date_depense = champs["date_depense"]

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="depense.modifier",
            type_entite="depense",
            entite_id=depense.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=valeur_auditable(depense),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(depense)

        return construire_reponse_depense(depense)

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier cette dépense.",
        )


# ==================== SUPPRESSION ====================

@router.delete(
    "/entreprises/{entreprise_id}/depenses/{depense_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_depense(
    entreprise_id: UUID,
    depense_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db,
        entreprise_id,
        utilisateur.id,
        "depense.supprimer",
    )

    try:
        depense = db.scalar(
            select(Depense)
            .where(
                Depense.id == depense_id,
                Depense.entreprise_id == entreprise_id,
            )
            .with_for_update()
        )

        if depense is None:
            raise HTTPException(
                status_code=404,
                detail="Dépense introuvable.",
            )

        ancienne_valeur = valeur_auditable(depense)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="depense.supprimer",
            type_entite="depense",
            entite_id=depense.id,
            ancienne_valeur=ancienne_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.delete(depense)
        db.commit()

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer cette dépense.",
        )
