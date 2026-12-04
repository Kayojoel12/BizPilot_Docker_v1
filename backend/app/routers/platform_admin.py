from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.platform_security import get_current_super_admin

from app.models.utilisateur import Utilisateur
from app.models.entreprise import Entreprise, Abonnement, Facture
from app.models.audit import JournalAudit


router = APIRouter(
    prefix="/plateforme/admin",
    tags=["Administration plateforme"],
    dependencies=[Depends(get_current_super_admin)],
)


@router.get("/entreprises")
def lister_entreprises(
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    resultat = db.execute(
        select(
            Entreprise.id,
            Entreprise.nom,
            Entreprise.secteur,
            Entreprise.adresse,
            Entreprise.telephone,
            Entreprise.devise,
            Entreprise.created_at,
        )
        .order_by(Entreprise.created_at.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]


@router.get("/abonnements")
def lister_abonnements(
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    resultat = db.execute(
        select(
            Abonnement.id,
            Abonnement.entreprise_id,
            Entreprise.nom.label("entreprise"),
            Abonnement.code_offre,
            Abonnement.statut,
            Abonnement.date_debut,
            Abonnement.date_fin,
        )
        .join(Entreprise, Entreprise.id == Abonnement.entreprise_id)
        .order_by(Abonnement.date_debut.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]


@router.get("/factures")
def lister_factures(
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    resultat = db.execute(
        select(
            Facture.id,
            Facture.abonnement_id,
            Abonnement.entreprise_id,
            Entreprise.nom.label("entreprise"),
            Facture.numero_facture,
            Facture.montant,
            Facture.date_emission,
            Facture.statut,
        )
        .join(Abonnement, Abonnement.id == Facture.abonnement_id)
        .join(Entreprise, Entreprise.id == Abonnement.entreprise_id)
        .order_by(Facture.date_emission.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]


@router.get("/audit")
def consulter_journal_audit(
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    resultat = db.execute(
        select(
            JournalAudit.id,
            JournalAudit.entreprise_id,
            Entreprise.nom.label("entreprise"),
            JournalAudit.acteur_utilisateur_id,
            Utilisateur.email.label("acteur"),
            JournalAudit.action,
            JournalAudit.type_entite,
            JournalAudit.entite_id,
            JournalAudit.ancienne_valeur,
            JournalAudit.nouvelle_valeur,
            JournalAudit.details,
            JournalAudit.adresse_ip,
            JournalAudit.cree_le,
        )
        .outerjoin(
            Entreprise,
            Entreprise.id == JournalAudit.entreprise_id,
        )
        .join(
            Utilisateur,
            Utilisateur.id == JournalAudit.acteur_utilisateur_id,
        )
        .order_by(JournalAudit.cree_le.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]