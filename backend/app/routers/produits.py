
"""Routes de gestion des produits BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.stock import Produit, MouvementStock
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.produit import (
    ProduitCreate,
    ProduitUpdate,
    ProduitResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(
    prefix="/entreprises/{entreprise_id}/produits",
    tags=["Produits"],
)


def snapshot_produit(produit: Produit) -> dict:
    """Récupère les informations d'un produit pour le journal d'audit."""

    return {
        "id": produit.id,
        "entreprise_id": produit.entreprise_id,
        "reference": produit.reference,
        "nom": produit.nom,
        "prix_unitaire": produit.prix_unitaire,
        "quantite_stock": produit.quantite_stock,
        "seuil_alerte": produit.seuil_alerte,
    }


def obtenir_adresse_ip(request: Request) -> str | None:
    """Récupère l'adresse IP directe du client."""

    if request.client is None:
        return None

    return request.client.host


# CREER UN PRODUIT
@router.post(
    "/",
    response_model=ProduitResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_produit(
    entreprise_id: UUID,
    donnees: ProduitCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "produit.creer")

    nom = donnees.nom.strip()

    if not nom:
        raise HTTPException(status_code=400, detail="Le nom est obligatoire.")

    reference = donnees.reference.strip() if donnees.reference else None
    if reference == "":
        reference = None

    produit = Produit(
        entreprise_id=entreprise_id,
        reference=reference,
        nom=nom,
        prix_unitaire=donnees.prix_unitaire,
        seuil_alerte=donnees.seuil_alerte,
    )

    try:
        db.add(produit)

        # Générer l'identifiant du produit avant de créer son audit.
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="produit.creer",
            type_entite="produit",
            entite_id=produit.id,
            nouvelle_valeur=snapshot_produit(produit),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(produit)

        return produit

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Cette référence existe déjà dans cette entreprise.",
        )


# LISTER LES PRODUITS
@router.get("/", response_model=list[ProduitResponse])
def lister_produits(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "produit.lire")

    return db.scalars(
        select(Produit).where(Produit.entreprise_id == entreprise_id)
    ).all()


# MODIFIER UN PRODUIT
@router.patch("/{produit_id}", response_model=ProduitResponse)
def modifier_produit(
    entreprise_id: UUID,
    produit_id: UUID,
    donnees: ProduitUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "produit.modifier")

    produit = db.scalar(
        select(Produit).where(
            Produit.id == produit_id,
            Produit.entreprise_id == entreprise_id,
        )
    )

    if produit is None:
        raise HTTPException(status_code=404, detail="Produit introuvable.")

    # Conserver l'état avant modification.
    ancienne_valeur = snapshot_produit(produit)

    modifications = donnees.model_dump(exclude_unset=True)

    if "nom" in modifications:
        nom = modifications["nom"]
        if nom is None or not nom.strip():
            raise HTTPException(status_code=400, detail="Le nom est obligatoire.")
        produit.nom = nom.strip()

    if "reference" in modifications:
        reference = modifications["reference"]
        produit.reference = reference.strip() if reference else None

    if "prix_unitaire" in modifications:
        produit.prix_unitaire = modifications["prix_unitaire"]

    if "seuil_alerte" in modifications:
        produit.seuil_alerte = modifications["seuil_alerte"]

    try:
        # Conserver l'état après modification.
        nouvelle_valeur = snapshot_produit(produit)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="produit.modifier",
            type_entite="produit",
            entite_id=produit.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=nouvelle_valeur,
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(produit)

        return produit

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier le produit. Vérifie sa référence.",
        )


# SUPPRIMER UN PRODUIT
@router.delete("/{produit_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_produit(
    entreprise_id: UUID,
    produit_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "produit.supprimer")

    produit = db.scalar(
        select(Produit).where(
            Produit.id == produit_id,
            Produit.entreprise_id == entreprise_id,
        )
    )

    if produit is None:
        raise HTTPException(status_code=404, detail="Produit introuvable.")

    mouvement = db.scalar(
        select(MouvementStock.id).where(
            MouvementStock.produit_id == produit_id,
            MouvementStock.entreprise_id == entreprise_id,
        )
    )

    if mouvement is not None:
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce produit : il possède des mouvements de stock.",
        )

    # Conserver les informations avant la suppression.
    ancienne_valeur = snapshot_produit(produit)

    try:
        db.delete(produit)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="produit.supprimer",
            type_entite="produit",
            entite_id=produit_id,
            ancienne_valeur=ancienne_valeur,
            details={"motif": "Suppression du produit"},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce produit : il est utilisé dans un achat ou une vente.",
        )

    return None
