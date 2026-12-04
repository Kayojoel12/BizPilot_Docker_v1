"""Routes de gestion des achats BizPilot."""

from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.achat import Achat, LigneAchat
from app.models.stock import Produit, MouvementStock
from app.models.commercial import Fournisseur
from app.models.organisation import MembreEntreprise
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.achat_vente import AchatCreate, AchatResponse
from app.services.audit import enregistrer_audit


router = APIRouter(tags=["Achats"])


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


def construire_reponse_achat(db: Session, achat: Achat) -> dict:
    lignes = db.scalars(
        select(LigneAchat).where(LigneAchat.achat_id == achat.id)
    ).all()

    return {
        "id": achat.id,
        "entreprise_id": achat.entreprise_id,
        "fournisseur_id": achat.fournisseur_id,
        "cree_par_membre_id": achat.cree_par_membre_id,
        "date_achat": achat.date_achat,
        "montant_total": achat.montant_total,
        "statut": achat.statut,
        "lignes": lignes,
    }


@router.post(
    "/entreprises/{entreprise_id}/achats/",
    response_model=AchatResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_achat(
    entreprise_id: UUID,
    donnees: AchatCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "achat.creer")

    membre = obtenir_membre_actif(db, entreprise_id, utilisateur.id)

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

    try:
        achat = Achat(
            entreprise_id=entreprise_id,
            fournisseur_id=fournisseur.id,
            cree_par_membre_id=membre.id,
            statut="BROUILLON",
            montant_total=Decimal("0.00"),
        )

        db.add(achat)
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

            montant_total += arrondir_montant(
                ligne.quantite * ligne.cout_unitaire
            )

            db.add(
                LigneAchat(
                    achat_id=achat.id,
                    produit_id=produit.id,
                    quantite=ligne.quantite,
                    cout_unitaire=ligne.cout_unitaire,
                )
            )

        achat.montant_total = arrondir_montant(montant_total)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="achat.creer",
            type_entite="achat",
            entite_id=achat.id,
            nouvelle_valeur={
                "statut": achat.statut,
                "montant_total": achat.montant_total,
                "fournisseur_id": fournisseur.id,
            },
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(achat)

        return construire_reponse_achat(db, achat)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de créer cet achat.",
        )
    except Exception:
        db.rollback()
        raise


@router.get(
    "/entreprises/{entreprise_id}/achats/",
    response_model=list[AchatResponse],
)
def lister_achats(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "achat.lire")

    achats = db.scalars(
        select(Achat)
        .where(Achat.entreprise_id == entreprise_id)
        .order_by(Achat.date_achat.desc())
    ).all()

    return [construire_reponse_achat(db, achat) for achat in achats]


@router.get(
    "/entreprises/{entreprise_id}/achats/{achat_id}",
    response_model=AchatResponse,
)
def obtenir_achat(
    entreprise_id: UUID,
    achat_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "achat.lire")

    achat = db.scalar(
        select(Achat).where(
            Achat.id == achat_id,
            Achat.entreprise_id == entreprise_id,
        )
    )

    if achat is None:
        raise HTTPException(status_code=404, detail="Achat introuvable.")

    return construire_reponse_achat(db, achat)


@router.post(
    "/entreprises/{entreprise_id}/achats/{achat_id}/valider",
    response_model=AchatResponse,
)
def valider_achat(
    entreprise_id: UUID,
    achat_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "achat.modifier")

    membre = obtenir_membre_actif(db, entreprise_id, utilisateur.id)

    try:
        achat = db.scalar(
            select(Achat)
            .where(
                Achat.id == achat_id,
                Achat.entreprise_id == entreprise_id,
            )
            .with_for_update()
        )

        if achat is None:
            raise HTTPException(status_code=404, detail="Achat introuvable.")

        if achat.statut != "BROUILLON":
            raise HTTPException(
                status_code=409,
                detail="Seul un achat en BROUILLON peut être validé.",
            )

        lignes = db.scalars(
            select(LigneAchat).where(LigneAchat.achat_id == achat.id)
        ).all()

        if not lignes:
            raise HTTPException(
                status_code=409,
                detail="Cet achat ne contient aucune ligne.",
            )

        for ligne in lignes:
            produit = db.scalar(
                select(Produit)
                .where(
                    Produit.id == ligne.produit_id,
                    Produit.entreprise_id == entreprise_id,
                )
                .with_for_update()
            )

            if produit is None:
                raise HTTPException(
                    status_code=404,
                    detail="Un produit de cet achat est introuvable.",
                )

            produit.quantite_stock += ligne.quantite

            db.add(
                MouvementStock(
                    entreprise_id=entreprise_id,
                    produit_id=produit.id,
                    membre_id=membre.id,
                    type="ENTREE",
                    quantite=ligne.quantite,
                )
            )

        ancien_statut = achat.statut
        achat.statut = "VALIDE"

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="achat.valider",
            type_entite="achat",
            entite_id=achat.id,
            ancienne_valeur={"statut": ancien_statut},
            nouvelle_valeur={"statut": achat.statut},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(achat)

        return construire_reponse_achat(db, achat)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de valider cet achat.",
        )
    except Exception:
        db.rollback()
        raise


@router.post(
    "/entreprises/{entreprise_id}/achats/{achat_id}/annuler",
    response_model=AchatResponse,
)
def annuler_achat(
    entreprise_id: UUID,
    achat_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(db, entreprise_id, utilisateur.id, "achat.annuler")

    membre = obtenir_membre_actif(db, entreprise_id, utilisateur.id)

    try:
        achat = db.scalar(
            select(Achat)
            .where(
                Achat.id == achat_id,
                Achat.entreprise_id == entreprise_id,
            )
            .with_for_update()
        )

        if achat is None:
            raise HTTPException(status_code=404, detail="Achat introuvable.")

        if achat.statut not in ("BROUILLON", "VALIDE"):
            raise HTTPException(
                status_code=409,
                detail="Cet achat ne peut pas être annulé.",
            )

        ancien_statut = achat.statut

        if ancien_statut == "VALIDE":
            lignes = db.scalars(
                select(LigneAchat).where(LigneAchat.achat_id == achat.id)
            ).all()

            for ligne in lignes:
                produit = db.scalar(
                    select(Produit)
                    .where(
                        Produit.id == ligne.produit_id,
                        Produit.entreprise_id == entreprise_id,
                    )
                    .with_for_update()
                )

                if produit is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Un produit de cet achat est introuvable.",
                    )

                if produit.quantite_stock < ligne.quantite:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Stock insuffisant pour annuler l'achat : {produit.nom}.",
                    )

                produit.quantite_stock -= ligne.quantite

                db.add(
                    MouvementStock(
                        entreprise_id=entreprise_id,
                        produit_id=produit.id,
                        membre_id=membre.id,
                        type="SORTIE",
                        quantite=ligne.quantite,
                    )
                )

        achat.statut = "ANNULE"

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="achat.annuler",
            type_entite="achat",
            entite_id=achat.id,
            ancienne_valeur={"statut": ancien_statut},
            nouvelle_valeur={"statut": achat.statut},
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(achat)

        return construire_reponse_achat(db, achat)

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible d'annuler cet achat.",
        )
    except Exception:
        db.rollback()
        raise