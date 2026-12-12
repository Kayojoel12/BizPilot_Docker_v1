
"""Routes d'administration de la plateforme BizPilot."""

from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.platform_security import get_current_super_admin
from app.models.utilisateur import Utilisateur
from app.models.entreprise import Entreprise, Abonnement, Facture
from app.models.audit import JournalAudit
from app.schemas.abonnement import (
    AbonnementCreate,
    AbonnementResponse,
    AbonnementUpdate,
    FactureCreate,
    FactureResponse,
)
from app.services.audit import enregistrer_audit


router = APIRouter(
    prefix="/plateforme/admin",
    tags=["Administration plateforme"],
    dependencies=[Depends(get_current_super_admin)],
)


# =====================================================
# CONSTANTES ET REGLES METIER
# =====================================================

TRANSITIONS_ABONNEMENT = {
    "ESSAI": {"ACTIF", "SUSPENDU", "RESILIE", "EXPIRE"},
    "ACTIF": {"SUSPENDU", "RESILIE", "EXPIRE"},
    "SUSPENDU": {"ACTIF", "RESILIE", "EXPIRE"},
    "RESILIE": set(),
    "EXPIRE": set(),
}

STATUTS_ABONNEMENT_DEFINITIFS = {"RESILIE", "EXPIRE"}

TRANSITIONS_FACTURE = {
    "BROUILLON": {"EMISE", "ANNULEE"},
    "EMISE": {"PAYEE", "EN_RETARD", "ANNULEE"},
    "EN_RETARD": {"PAYEE", "ANNULEE"},
    "PAYEE": set(),
    "ANNULEE": set(),
}


# =====================================================
# FONCTIONS UTILITAIRES
# =====================================================

def obtenir_adresse_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def valeur_abonnement(abonnement: Abonnement) -> dict:
    return {
        "code_offre": abonnement.code_offre,
        "statut": abonnement.statut,
        "date_debut": abonnement.date_debut,
        "date_fin": abonnement.date_fin,
    }


def valeur_facture(facture: Facture) -> dict:
    return {
        "abonnement_id": str(facture.abonnement_id),
        "numero_facture": facture.numero_facture,
        "montant": str(facture.montant),
        "date_emission": facture.date_emission.isoformat(),
        "statut": facture.statut,
    }


# =====================================================
# ENTREPRISES
# =====================================================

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


# =====================================================
# LISTE DES ABONNEMENTS
# =====================================================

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
        .join(
            Entreprise,
            Entreprise.id == Abonnement.entreprise_id,
        )
        .order_by(Abonnement.date_debut.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]


# =====================================================
# CREATION D'UN ABONNEMENT
# =====================================================

@router.post(
    "/abonnements",
    response_model=AbonnementResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_abonnement(
    donnees: AbonnementCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_super_admin),
):
    entreprise = db.get(Entreprise, donnees.entreprise_id)

    if entreprise is None:
        raise HTTPException(
            status_code=404,
            detail="Entreprise introuvable.",
        )

    abonnement_existant = db.scalar(
        select(Abonnement.id).where(
            Abonnement.entreprise_id == donnees.entreprise_id
        )
    )

    if abonnement_existant is not None:
        raise HTTPException(
            status_code=409,
            detail=(
                "Cette entreprise possède déjà un abonnement. "
                "Modifiez l'abonnement existant."
            ),
        )

    if (
        donnees.date_fin is not None
        and donnees.date_fin < donnees.date_debut
    ):
        raise HTTPException(
            status_code=400,
            detail="La date de fin ne peut pas précéder la date de début.",
        )

    try:
        abonnement = Abonnement(
            entreprise_id=donnees.entreprise_id,
            code_offre=donnees.code_offre,
            statut=donnees.statut,
            date_debut=donnees.date_debut,
            date_fin=donnees.date_fin,
        )

        db.add(abonnement)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise.id,
            action="abonnement.creer",
            type_entite="abonnement",
            entite_id=abonnement.id,
            nouvelle_valeur=valeur_abonnement(abonnement),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(abonnement)

        return abonnement

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                "Cette entreprise possède déjà un abonnement "
                "ou les données sont incompatibles."
            ),
        )


# =====================================================
# MODIFICATION ET RENOUVELLEMENT D'UN ABONNEMENT
# =====================================================

@router.patch(
    "/abonnements/{abonnement_id}",
    response_model=AbonnementResponse,
)
def modifier_abonnement(
    abonnement_id: UUID,
    donnees: AbonnementUpdate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_super_admin),
):
    try:
        abonnement = db.scalar(
            select(Abonnement)
            .where(Abonnement.id == abonnement_id)
            .with_for_update()
        )

        if abonnement is None:
            raise HTTPException(
                status_code=404,
                detail="Abonnement introuvable.",
            )

        champs = donnees.model_dump(exclude_unset=True)

        if not champs:
            raise HTTPException(
                status_code=400,
                detail="Aucune donnée à modifier.",
            )

        if abonnement.statut in STATUTS_ABONNEMENT_DEFINITIFS:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Cet abonnement est définitif "
                    f"({abonnement.statut}). "
                    "Une procédure spécifique sera nécessaire "
                    "pour une éventuelle réactivation."
                ),
            )

        ancienne_valeur = valeur_abonnement(abonnement)

        nouveau_statut = champs.get("statut")

        if "statut" in champs:
            if nouveau_statut is None:
                raise HTTPException(
                    status_code=400,
                    detail="Le statut ne peut pas être vide.",
                )

            transitions_autorisees = TRANSITIONS_ABONNEMENT.get(
                abonnement.statut,
                set(),
            )

            if nouveau_statut != abonnement.statut:
                if nouveau_statut not in transitions_autorisees:
                    raise HTTPException(
                        status_code=400,
                        detail=(
                            f"Transition impossible : {abonnement.statut} "
                            f"vers {nouveau_statut}."
                        ),
                    )

        if "code_offre" in champs:
            if champs["code_offre"] is None:
                raise HTTPException(
                    status_code=400,
                    detail="Le code de l'offre ne peut pas être vide.",
                )

            abonnement.code_offre = champs["code_offre"]

        if "date_debut" in champs:
            if champs["date_debut"] is None:
                raise HTTPException(
                    status_code=400,
                    detail="La date de début ne peut pas être vide.",
                )

            abonnement.date_debut = champs["date_debut"]

        if "date_fin" in champs:
            abonnement.date_fin = champs["date_fin"]

        if "statut" in champs:
            abonnement.statut = nouveau_statut

        if (
            abonnement.date_fin is not None
            and abonnement.date_fin < abonnement.date_debut
        ):
            raise HTTPException(
                status_code=400,
                detail="La date de fin ne peut pas précéder la date de début.",
            )

        db.flush()

        nouvelle_valeur = valeur_abonnement(abonnement)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=abonnement.entreprise_id,
            action="abonnement.modifier",
            type_entite="abonnement",
            entite_id=abonnement.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=nouvelle_valeur,
            details={
                "operation": (
                    "renouvellement"
                    if (
                        "date_debut" in champs
                        or "date_fin" in champs
                    )
                    else "modification"
                )
            },
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(abonnement)

        return abonnement

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier cet abonnement.",
        )


# =====================================================
# LISTE DES FACTURES
# =====================================================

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
        .join(
            Abonnement,
            Abonnement.id == Facture.abonnement_id,
        )
        .join(
            Entreprise,
            Entreprise.id == Abonnement.entreprise_id,
        )
        .order_by(Facture.date_emission.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]


# =====================================================
# CREATION D'UNE FACTURE D'ABONNEMENT
# =====================================================

@router.post(
    "/factures",
    response_model=FactureResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_facture(
    donnees: FactureCreate,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_super_admin),
):
    abonnement = db.get(Abonnement, donnees.abonnement_id)

    if abonnement is None:
        raise HTTPException(
            status_code=404,
            detail="Abonnement introuvable.",
        )

    try:
        facture = Facture(
            abonnement_id=donnees.abonnement_id,
            numero_facture=donnees.numero_facture,
            montant=donnees.montant,
            statut=donnees.statut,
        )

        if donnees.date_emission is not None:
            facture.date_emission = donnees.date_emission

        db.add(facture)
        db.flush()
        db.refresh(facture)

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=abonnement.entreprise_id,
            action="facture.abonnement.creer",
            type_entite="facture_abonnement",
            entite_id=facture.id,
            nouvelle_valeur=valeur_facture(facture),
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(facture)

        return facture

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                "Impossible de créer la facture. "
                "Vérifie que le numéro n'est pas déjà utilisé."
            ),
        )


# =====================================================
# CHANGEMENT DU STATUT D'UNE FACTURE
# =====================================================

@router.post(
    "/factures/{facture_id}/statut",
    response_model=FactureResponse,
)
def changer_statut_facture(
    facture_id: UUID,
    nouveau_statut: str,
    request: Request,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_super_admin),
):
    nouveau_statut = nouveau_statut.strip().upper()

    if nouveau_statut not in TRANSITIONS_FACTURE:
        raise HTTPException(
            status_code=400,
            detail="Statut de facture invalide.",
        )

    try:
        facture = db.scalar(
            select(Facture)
            .where(Facture.id == facture_id)
            .with_for_update()
        )

        if facture is None:
            raise HTTPException(
                status_code=404,
                detail="Facture introuvable.",
            )

        ancien_statut = facture.statut

        statuts_autorises = TRANSITIONS_FACTURE.get(
            ancien_statut,
            set(),
        )

        if nouveau_statut not in statuts_autorises:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Transition impossible : {ancien_statut} "
                    f"vers {nouveau_statut}."
                ),
            )

        ancienne_valeur = valeur_facture(facture)

        facture.statut = nouveau_statut

        db.flush()
        db.refresh(facture)

        abonnement = db.get(Abonnement, facture.abonnement_id)

        if abonnement is None:
            raise HTTPException(
                status_code=404,
                detail="Abonnement associé introuvable.",
            )

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=abonnement.entreprise_id,
            action="facture.abonnement.changer_statut",
            type_entite="facture_abonnement",
            entite_id=facture.id,
            ancienne_valeur=ancienne_valeur,
            nouvelle_valeur=valeur_facture(facture),
            details={
                "ancien_statut": ancien_statut,
                "nouveau_statut": nouveau_statut,
            },
            adresse_ip=obtenir_adresse_ip(request),
        )

        db.commit()
        db.refresh(facture)

        return facture

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier le statut de cette facture.",
        )


# =====================================================
# JOURNAL D'AUDIT
# =====================================================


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
            JournalAudit.acteur_type,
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
        .outerjoin(
            Utilisateur,
            Utilisateur.id == JournalAudit.acteur_utilisateur_id,
        )
        .order_by(JournalAudit.cree_le.desc())
        .limit(limit)
        .offset(offset)
    )

    return [dict(row) for row in resultat.mappings().all()]
