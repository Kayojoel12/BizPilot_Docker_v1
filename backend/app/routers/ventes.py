"""Routes de gestion des ventes BizPilot."""

from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.vente import Vente, LigneVente
from app.models.stock import Produit, MouvementStock
from app.models.commercial import Client
from app.models.organisation import MembreEntreprise
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.achat_vente import VenteCreate, VenteResponse
from app.services.audit import enregistrer_audit


router = APIRouter(tags=["Ventes"])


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


def arrondir_montant(valeur: Decimal) -> Decimal:
    return valeur.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def construire_reponse_vente(db: Session, vente: Vente) -> dict:
    lignes = db.scalars(
        select(LigneVente).where(
            LigneVente.vente_id == vente.id
        )
    ).all()

    return {
        "id": vente.id,
        "entreprise_id": vente.entreprise_id,
        "client_id": vente.client_id,
        "creee_par_membre_id": vente.creee_par_membre_id,
        "date_vente": vente.date_vente,
        "montant_total": vente.montant_total,
        "statut": vente.statut,
        "lignes": lignes,
    }


# ==================== CREATION VENTE ====================

@router.post(
    "/entreprises/{entreprise_id}/ventes/",
    response_model=VenteResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_vente(
    entreprise_id: UUID,
    donnees: VenteCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "vente.creer"
    )

    membre = obtenir_membre_actif(
        db, entreprise_id, utilisateur.id
    )

    if donnees.client_id is not None:
        client = db.scalar(
            select(Client).where(
                Client.id == donnees.client_id,
                Client.entreprise_id == entreprise_id,
            )
        )

        if client is None:
            raise HTTPException(
                status_code=404,
                detail="Client introuvable dans cette entreprise.",
            )

    try:
        vente = Vente(
            entreprise_id=entreprise_id,
            client_id=donnees.client_id,
            creee_par_membre_id=membre.id,
            statut="BROUILLON",
            montant_total=Decimal("0.00"),
        )

        db.add(vente)
        db.flush()

        montant_total = Decimal("0.00")

        for ligne in donnees.lignes:
            produit = db.scalar(
                select(Produit).where(
                    Produit.id == ligne.produit_id,
                    Produit.entreprise_id == entreprise_id,
                )
            )

            if produit is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"Produit {ligne.produit_id} introuvable dans cette entreprise.",
                )

            total_ligne = arrondir_montant(
                ligne.quantite * ligne.prix_unitaire
            )

            montant_total += total_ligne

            db.add(
                LigneVente(
                    vente_id=vente.id,
                    produit_id=produit.id,
                    quantite=ligne.quantite,
                    prix_unitaire=ligne.prix_unitaire,
                    total_ligne=total_ligne,
                )
            )

        vente.montant_total = arrondir_montant(montant_total)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="vente.creer",
            type_entite="vente",
            entite_id=vente.id,
            nouvelle_valeur={
                "statut": vente.statut,
                "montant_total": vente.montant_total,
                "client_id": vente.client_id,
            },
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(vente)

        return construire_reponse_vente(db, vente)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de créer cette vente.",
        )
    except Exception:
        db.rollback()
        raise


# ==================== LISTE VENTES ====================

@router.get(
    "/entreprises/{entreprise_id}/ventes/",
    response_model=list[VenteResponse],
)
def lister_ventes(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "vente.lire"
    )

    ventes = db.scalars(
        select(Vente)
        .where(Vente.entreprise_id == entreprise_id)
        .order_by(Vente.date_vente.desc())
    ).all()

    return [
        construire_reponse_vente(db, vente)
        for vente in ventes
    ]


# ==================== DETAIL VENTE ====================

@router.get(
    "/entreprises/{entreprise_id}/ventes/{vente_id}",
    response_model=VenteResponse,
)
def obtenir_vente(
    entreprise_id: UUID,
    vente_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "vente.lire"
    )

    vente = db.scalar(
        select(Vente).where(
            Vente.id == vente_id,
            Vente.entreprise_id == entreprise_id,
        )
    )

    if vente is None:
        raise HTTPException(
            status_code=404,
            detail="Vente introuvable dans cette entreprise.",
        )

    return construire_reponse_vente(db, vente)


# ==================== VALIDATION VENTE ====================

@router.post(
    "/entreprises/{entreprise_id}/ventes/{vente_id}/valider",
    response_model=VenteResponse,
)
def valider_vente(
    entreprise_id: UUID,
    vente_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "vente.modifier"
    )

    membre = obtenir_membre_actif(
        db, entreprise_id, utilisateur.id
    )

    try:
        vente = db.scalar(
            select(Vente)
            .where(
                Vente.id == vente_id,
                Vente.entreprise_id == entreprise_id,
            )
            .with_for_update()
        )

        if vente is None:
            raise HTTPException(
                status_code=404,
                detail="Vente introuvable.",
            )

        if vente.statut != "BROUILLON":
            raise HTTPException(
                status_code=409,
                detail="Seule une vente en BROUILLON peut être validée.",
            )

        lignes = db.scalars(
            select(LigneVente).where(
                LigneVente.vente_id == vente.id
            )
        ).all()

        if not lignes:
            raise HTTPException(
                status_code=409,
                detail="Cette vente ne contient aucune ligne.",
            )

        quantites_par_produit = defaultdict(
            lambda: Decimal("0")
        )

        for ligne in lignes:
            quantites_par_produit[ligne.produit_id] += ligne.quantite

        produits = {}

        for produit_id, quantite_totale in quantites_par_produit.items():
            produit = db.scalar(
                select(Produit)
                .where(
                    Produit.id == produit_id,
                    Produit.entreprise_id == entreprise_id,
                )
                .with_for_update()
            )

            if produit is None:
                raise HTTPException(
                    status_code=404,
                    detail="Un produit de cette vente est introuvable.",
                )

            if produit.quantite_stock < quantite_totale:
                raise HTTPException(
                    status_code=409,
                    detail=f"Stock insuffisant pour le produit {produit.nom}.",
                )

            produits[produit_id] = produit

        for produit_id, quantite_totale in quantites_par_produit.items():
            produit = produits[produit_id]
            produit.quantite_stock -= quantite_totale

            db.add(
                MouvementStock(
                    entreprise_id=entreprise_id,
                    produit_id=produit.id,
                    membre_id=membre.id,
                    type="SORTIE",
                    quantite=quantite_totale,
                )
            )

        ancien_statut = vente.statut
        vente.statut = "VALIDEE"

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="vente.valider",
            type_entite="vente",
            entite_id=vente.id,
            ancienne_valeur={"statut": ancien_statut},
            nouvelle_valeur={"statut": vente.statut},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(vente)

        return construire_reponse_vente(db, vente)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de valider cette vente.",
        )
    except Exception:
        db.rollback()
        raise


# ==================== ANNULATION VENTE ====================

@router.post(
    "/entreprises/{entreprise_id}/ventes/{vente_id}/annuler",
    response_model=VenteResponse,
)
def annuler_vente(
    entreprise_id: UUID,
    vente_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "vente.annuler"
    )

    membre = obtenir_membre_actif(
        db, entreprise_id, utilisateur.id
    )

    try:
        vente = db.scalar(
            select(Vente)
            .where(
                Vente.id == vente_id,
                Vente.entreprise_id == entreprise_id,
            )
            .with_for_update()
        )

        if vente is None:
            raise HTTPException(
                status_code=404,
                detail="Vente introuvable.",
            )

        if vente.statut not in ("BROUILLON", "VALIDEE"):
            raise HTTPException(
                status_code=409,
                detail="Cette vente ne peut pas être annulée.",
            )

        ancien_statut = vente.statut

        if ancien_statut == "VALIDEE":
            lignes = db.scalars(
                select(LigneVente).where(
                    LigneVente.vente_id == vente.id
                )
            ).all()

            quantites_par_produit = defaultdict(
                lambda: Decimal("0")
            )

            for ligne in lignes:
                quantites_par_produit[ligne.produit_id] += ligne.quantite

            for produit_id, quantite_totale in quantites_par_produit.items():
                produit = db.scalar(
                    select(Produit)
                    .where(
                        Produit.id == produit_id,
                        Produit.entreprise_id == entreprise_id,
                    )
                    .with_for_update()
                )

                if produit is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Un produit de cette vente est introuvable.",
                    )

                produit.quantite_stock += quantite_totale

                db.add(
                    MouvementStock(
                        entreprise_id=entreprise_id,
                        produit_id=produit.id,
                        membre_id=membre.id,
                        type="ENTREE",
                        quantite=quantite_totale,
                    )
                )

        vente.statut = "ANNULEE"

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="vente.annuler",
            type_entite="vente",
            entite_id=vente.id,
            ancienne_valeur={"statut": ancien_statut},
            nouvelle_valeur={"statut": vente.statut},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(vente)

        return construire_reponse_vente(db, vente)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible d'annuler cette vente.",
        )
    except Exception:
        db.rollback()
        raise