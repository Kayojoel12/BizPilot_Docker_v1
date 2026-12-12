
"""Routes de gestion des associations produits-fournisseurs BizPilot."""

from uuid import UUID
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.produit_fournisseur import ProduitFournisseur
from app.models.stock import Produit
from app.models.commercial import Fournisseur
from app.models.organisation import MembreEntreprise
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.produit_fournisseur import (
    ProduitFournisseurCreate,
    ProduitFournisseurUpdate,
    ProduitFournisseurResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(tags=["Produits-Fournisseurs"])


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


def obtenir_adresse_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def arrondir_prix(valeur: float) -> Decimal:
    return Decimal(str(valeur)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def obtenir_produit(
    db: Session,
    entreprise_id: UUID,
    produit_id: UUID,
):
    produit = db.scalar(
        select(Produit).where(
            Produit.id == produit_id,
            Produit.entreprise_id == entreprise_id,
        )
    )

    if produit is None:
        raise HTTPException(
            status_code=404,
            detail="Produit introuvable dans cette entreprise.",
        )

    return produit


def construire_snapshot(association: ProduitFournisseur) -> dict:
    return {
        "id": association.id,
        "produit_id": association.produit_id,
        "fournisseur_id": association.fournisseur_id,
        "reference_fournisseur": association.reference_fournisseur,
        "prix_achat": association.prix_achat,
        "delai_livraison_jours": association.delai_livraison_jours,
        "est_actif": association.est_actif,
    }


# ASSOCIER UN FOURNISSEUR A UN PRODUIT
@router.post(
    "/entreprises/{entreprise_id}/produits/{produit_id}/fournisseurs/",
    response_model=ProduitFournisseurResponse,
    status_code=status.HTTP_201_CREATED,
)
def associer_fournisseur(
    entreprise_id: UUID,
    produit_id: UUID,
    donnees: ProduitFournisseurCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "produit.modifier"
    )

    obtenir_membre_actif(db, entreprise_id, utilisateur.id)

    try:
        produit = obtenir_produit(db, entreprise_id, produit_id)

        fournisseur = db.scalar(
            select(Fournisseur).where(
                Fournisseur.id == donnees.fournisseur_id,
                Fournisseur.entreprise_id == entreprise_id,
            )
        )

        if fournisseur is None:
            raise HTTPException(
                status_code=404,
                detail="Fournisseur introuvable dans cette entreprise.",
            )

        existante = db.scalar(
            select(ProduitFournisseur).where(
                ProduitFournisseur.entreprise_id == entreprise_id,
                ProduitFournisseur.produit_id == produit.id,
                ProduitFournisseur.fournisseur_id == fournisseur.id,
            )
        )

        if existante is not None:
            raise HTTPException(
                status_code=409,
                detail="Ce fournisseur est déjà associé à ce produit.",
            )

        association = ProduitFournisseur(
            entreprise_id=entreprise_id,
            produit_id=produit.id,
            fournisseur_id=fournisseur.id,
            reference_fournisseur=donnees.reference_fournisseur,
            prix_achat=arrondir_prix(donnees.prix_achat),
            delai_livraison_jours=donnees.delai_livraison_jours,
            est_actif=True,
        )

        db.add(association)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="produit_fournisseur.associer",
            type_entite="produit_fournisseur",
            entite_id=association.id,
            nouvelle_valeur=construire_snapshot(association),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(association)

        return association

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de créer cette association.",
        )
    except Exception:
        db.rollback()
        raise


# LISTER LES FOURNISSEURS D'UN PRODUIT
@router.get(
    "/entreprises/{entreprise_id}/produits/{produit_id}/fournisseurs/",
    response_model=list[ProduitFournisseurResponse],
)
def lister_fournisseurs_produit(
    entreprise_id: UUID,
    produit_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "produit.lire"
    )

    obtenir_produit(db, entreprise_id, produit_id)

    return db.scalars(
        select(ProduitFournisseur)
        .where(
            ProduitFournisseur.entreprise_id == entreprise_id,
            ProduitFournisseur.produit_id == produit_id,
        )
        .order_by(ProduitFournisseur.cree_le.desc())
    ).all()


# MODIFIER UNE ASSOCIATION
@router.patch(
    "/entreprises/{entreprise_id}/produits/{produit_id}/fournisseurs/{association_id}",
    response_model=ProduitFournisseurResponse,
)
def modifier_association(
    entreprise_id: UUID,
    produit_id: UUID,
    association_id: UUID,
    donnees: ProduitFournisseurUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "produit.modifier"
    )

    obtenir_membre_actif(db, entreprise_id, utilisateur.id)

    try:
        association = db.scalar(
            select(ProduitFournisseur).where(
                ProduitFournisseur.id == association_id,
                ProduitFournisseur.entreprise_id == entreprise_id,
                ProduitFournisseur.produit_id == produit_id,
            )
        )

        if association is None:
            raise HTTPException(
                status_code=404,
                detail="Association introuvable.",
            )

        ancienne_valeur = construire_snapshot(association)

        modifications = donnees.model_dump(exclude_unset=True)

        if not modifications:
            raise HTTPException(
                status_code=400,
                detail="Aucune modification fournie.",
            )

        if "prix_achat" in modifications and modifications["prix_achat"] is not None:
            modifications["prix_achat"] = arrondir_prix(
                modifications["prix_achat"]
            )

        for champ, valeur in modifications.items():
            setattr(association, champ, valeur)

        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="produit_fournisseur.modifier",
            type_entite="produit_fournisseur",
            entite_id=association.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=construire_snapshot(association),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(association)

        return association

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier cette association.",
        )
    except Exception:
        db.rollback()
        raise


# SUPPRIMER UNE ASSOCIATION
@router.delete(
    "/entreprises/{entreprise_id}/produits/{produit_id}/fournisseurs/{association_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_association(
    entreprise_id: UUID,
    produit_id: UUID,
    association_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "produit.modifier"
    )

    obtenir_membre_actif(db, entreprise_id, utilisateur.id)

    try:
        association = db.scalar(
            select(ProduitFournisseur).where(
                ProduitFournisseur.id == association_id,
                ProduitFournisseur.entreprise_id == entreprise_id,
                ProduitFournisseur.produit_id == produit_id,
            )
        )

        if association is None:
            raise HTTPException(
                status_code=404,
                detail="Association introuvable.",
            )

        ancienne_valeur = construire_snapshot(association)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="produit_fournisseur.supprimer",
            type_entite="produit_fournisseur",
            entite_id=association.id,
            ancienne_valeur=ancienne_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.delete(association)
        db.commit()

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise
