
"""Routes de gestion des membres BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.audit import enregistrer_audit
from app.models.organisation import MembreEntreprise, Service, Poste
from app.models.role import Permission, RoleEntreprise, RolePermission
from app.models.utilisateur import Utilisateur
from app.routers.auth import get_current_user
from app.schemas.organisation import MembreCreate, MembreUpdate, MembreResponse


router = APIRouter(
    prefix="/entreprises/{entreprise_id}/membres",
    tags=["Membres"],
)


def verifier_permission(db, entreprise_id, utilisateur_id, code):
    """Vérifie que l'utilisateur possède une permission dans l'entreprise."""

    autorisation = db.scalar(
        select(MembreEntreprise.id)
        .join(
            RolePermission,
            RolePermission.role_id == MembreEntreprise.role_id,
        )
        .join(
            Permission,
            Permission.id == RolePermission.permission_id,
        )
        .where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.utilisateur_id == utilisateur_id,
            MembreEntreprise.statut == "ACTIF",
            Permission.code == code,
        )
        .limit(1)
    )

    if autorisation is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Accès refusé : permission {code} requise.",
        )


def obtenir_valeurs_membre(membre):
    """Prépare les informations d'un membre pour le journal d'audit."""

    return {
        "utilisateur_id": str(membre.utilisateur_id),
        "role_id": str(membre.role_id),
        "service_id": (
            str(membre.service_id) if membre.service_id else None
        ),
        "poste_id": (
            str(membre.poste_id) if membre.poste_id else None
        ),
        "statut": membre.statut,
    }


def obtenir_reponse_membre(db, membre_id):
    """Construit la réponse API d'un membre."""

    resultat = db.execute(
        select(
            MembreEntreprise.id,
            MembreEntreprise.utilisateur_id,
            Utilisateur.email,
            MembreEntreprise.entreprise_id,
            MembreEntreprise.role_id,
            RoleEntreprise.nom.label("role_nom"),
            MembreEntreprise.service_id,
            MembreEntreprise.poste_id,
            MembreEntreprise.statut,
        )
        .join(
            Utilisateur,
            Utilisateur.id == MembreEntreprise.utilisateur_id,
        )
        .join(
            RoleEntreprise,
            RoleEntreprise.id == MembreEntreprise.role_id,
        )
        .where(MembreEntreprise.id == membre_id)
    ).one()

    return dict(resultat._mapping)


# LISTER LES MEMBRES
@router.get("/", response_model=list[MembreResponse])
def lister_membres(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Liste les membres de l'entreprise."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.lire"
    )

    resultats = db.execute(
        select(
            MembreEntreprise.id,
            MembreEntreprise.utilisateur_id,
            Utilisateur.email,
            MembreEntreprise.entreprise_id,
            MembreEntreprise.role_id,
            RoleEntreprise.nom.label("role_nom"),
            MembreEntreprise.service_id,
            MembreEntreprise.poste_id,
            MembreEntreprise.statut,
        )
        .join(
            Utilisateur,
            Utilisateur.id == MembreEntreprise.utilisateur_id,
        )
        .join(
            RoleEntreprise,
            RoleEntreprise.id == MembreEntreprise.role_id,
        )
        .where(
            MembreEntreprise.entreprise_id == entreprise_id,
        )
        .order_by(Utilisateur.email)
    ).all()

    return [dict(row._mapping) for row in resultats]


# INVITER UN MEMBRE
@router.post(
    "/",
    response_model=MembreResponse,
    status_code=status.HTTP_201_CREATED,
)
def inviter_membre(
    entreprise_id: UUID,
    donnees: MembreCreate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Ajoute un membre avec le statut INVITE."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.inviter"
    )

    utilisateur_cible = db.scalar(
        select(Utilisateur).where(
            Utilisateur.id == donnees.utilisateur_id
        )
    )

    if utilisateur_cible is None:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable.",
        )

    membre_existant = db.scalar(
        select(MembreEntreprise.id).where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.utilisateur_id == donnees.utilisateur_id,
        )
    )

    if membre_existant is not None:
        raise HTTPException(
            status_code=409,
            detail="Cet utilisateur est déjà membre de l'entreprise.",
        )

    role = db.scalar(
        select(RoleEntreprise).where(
            RoleEntreprise.id == donnees.role_id,
            RoleEntreprise.entreprise_id == entreprise_id,
        )
    )

    if role is None:
        raise HTTPException(
            status_code=404,
            detail="Rôle introuvable dans cette entreprise.",
        )

    if role.nom == "PROPRIETAIRE":
        raise HTTPException(
            status_code=400,
            detail="Impossible d'attribuer le rôle PROPRIETAIRE par invitation.",
        )

    if donnees.service_id is not None:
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

    if donnees.poste_id is not None:
        poste = db.scalar(
            select(Poste).where(
                Poste.id == donnees.poste_id,
                Poste.entreprise_id == entreprise_id,
            )
        )

        if poste is None:
            raise HTTPException(
                status_code=404,
                detail="Poste introuvable dans cette entreprise.",
            )

        if donnees.service_id is None or poste.service_id != donnees.service_id:
            raise HTTPException(
                status_code=400,
                detail="Le poste doit appartenir au service sélectionné.",
            )

    nouveau_membre = MembreEntreprise(
        utilisateur_id=donnees.utilisateur_id,
        entreprise_id=entreprise_id,
        role_id=donnees.role_id,
        service_id=donnees.service_id,
        poste_id=donnees.poste_id,
        statut="INVITE",
    )

    try:
        db.add(nouveau_membre)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="membre.inviter",
            type_entite="membre",
            entite_id=nouveau_membre.id,
            nouvelle_valeur={
                **obtenir_valeurs_membre(nouveau_membre),
                "role_nom": role.nom,
            },
        )

        db.commit()

        return obtenir_reponse_membre(db, nouveau_membre.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible d'ajouter ce membre. Vérifie les informations.",
        )

    except Exception:
        db.rollback()
        raise


# MODIFIER L'AFFECTATION D'UN MEMBRE
@router.patch("/{membre_id}", response_model=MembreResponse)
def modifier_affectation_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    donnees: MembreUpdate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Modifie le service et le poste d'un membre."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.modifier"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    nouvelles_donnees = donnees.model_dump(exclude_unset=True)

    if not nouvelles_donnees:
        raise HTTPException(
            status_code=400,
            detail="Aucune modification fournie.",
        )

    champs_autorises = {"service_id", "poste_id"}

    if not set(nouvelles_donnees).issubset(champs_autorises):
        raise HTTPException(
            status_code=400,
            detail="Seuls le service et le poste peuvent être modifiés.",
        )

    ancien_etat = obtenir_valeurs_membre(membre)

    nouveau_service_id = nouvelles_donnees.get(
        "service_id", membre.service_id
    )
    nouveau_poste_id = nouvelles_donnees.get(
        "poste_id", membre.poste_id
    )

    if nouveau_service_id is not None:
        service = db.scalar(
            select(Service).where(
                Service.id == nouveau_service_id,
                Service.entreprise_id == entreprise_id,
            )
        )

        if service is None:
            raise HTTPException(
                status_code=404,
                detail="Service introuvable dans cette entreprise.",
            )

    if nouveau_poste_id is not None:
        poste = db.scalar(
            select(Poste).where(
                Poste.id == nouveau_poste_id,
                Poste.entreprise_id == entreprise_id,
            )
        )

        if poste is None:
            raise HTTPException(
                status_code=404,
                detail="Poste introuvable dans cette entreprise.",
            )

        if nouveau_service_id is None or poste.service_id != nouveau_service_id:
            raise HTTPException(
                status_code=400,
                detail="Le poste doit appartenir au service sélectionné.",
            )

    membre.service_id = nouveau_service_id
    membre.poste_id = nouveau_poste_id

    nouvel_etat = obtenir_valeurs_membre(membre)

    if ancien_etat == nouvel_etat:
        return obtenir_reponse_membre(db, membre.id)

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="membre.modifier_affectation",
            type_entite="membre",
            entite_id=membre.id,
            ancienne_valeur=ancien_etat,
            nouvelle_valeur=nouvel_etat,
        )

        db.commit()

        return obtenir_reponse_membre(db, membre.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier l'affectation du membre.",
        )

    except Exception:
        db.rollback()
        raise


# ACTIVER UN MEMBRE
@router.patch("/{membre_id}/activer", response_model=MembreResponse)
def activer_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Active un membre précédemment invité."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.modifier"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    if membre.statut != "INVITE":
        raise HTTPException(
            status_code=409,
            detail="Ce membre n'est pas en attente d'activation.",
        )

    ancien_etat = {"statut": membre.statut}
    membre.statut = "ACTIF"
    nouvel_etat = {"statut": membre.statut}

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="membre.activer",
            type_entite="membre",
            entite_id=membre.id,
            ancienne_valeur=ancien_etat,
            nouvelle_valeur=nouvel_etat,
        )

        db.commit()

        return obtenir_reponse_membre(db, membre.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible d'activer ce membre.",
        )

    except Exception:
        db.rollback()
        raise


# SUSPENDRE UN MEMBRE
@router.patch("/{membre_id}/suspendre", response_model=MembreResponse)
def suspendre_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Suspend temporairement un membre."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.modifier"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    if membre.statut != "ACTIF":
        raise HTTPException(
            status_code=409,
            detail="Seul un membre actif peut être suspendu.",
        )

    ancien_etat = {"statut": membre.statut}
    membre.statut = "SUSPENDU"
    nouvel_etat = {"statut": membre.statut}

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="membre.suspendre",
            type_entite="membre",
            entite_id=membre.id,
            ancienne_valeur=ancien_etat,
            nouvelle_valeur=nouvel_etat,
        )

        db.commit()

        return obtenir_reponse_membre(db, membre.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de suspendre ce membre.",
        )

    except Exception:
        db.rollback()
        raise


# RETIRER UN MEMBRE
@router.delete("/{membre_id}", status_code=status.HTTP_204_NO_CONTENT)
def retirer_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Retire un membre de l'entreprise."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.supprimer"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    role = db.scalar(
        select(RoleEntreprise).where(
            RoleEntreprise.id == membre.role_id,
            RoleEntreprise.entreprise_id == entreprise_id,
        )
    )

    if role is not None and role.nom == "PROPRIETAIRE":
        raise HTTPException(
            status_code=403,
            detail="Impossible de retirer le propriétaire de l'entreprise.",
        )

    try:
        ancienne_valeur = {
            **obtenir_valeurs_membre(membre),
            "role_nom": role.nom if role else None,
        }

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="membre.supprimer",
            type_entite="membre",
            entite_id=membre.id,
            ancienne_valeur=ancienne_valeur,
        )

        db.delete(membre)
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de retirer ce membre.",
        )

    except Exception:
        db.rollback()
        raise

    return None
"""Routes de gestion des membres BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.organisation import MembreEntreprise, Service, Poste
from app.models.role import Permission, RoleEntreprise, RolePermission
from app.models.utilisateur import Utilisateur
from app.routers.auth import get_current_user
from app.schemas.organisation import MembreCreate, MembreUpdate, MembreResponse

router = APIRouter(
    prefix="/entreprises/{entreprise_id}/membres",
    tags=["Membres"],
)


def verifier_permission(db, entreprise_id, utilisateur_id, code):
    """Vérifie que l'utilisateur possède une permission dans l'entreprise."""

    autorisation = db.scalar(
        select(MembreEntreprise.id)
        .join(
            RolePermission,
            RolePermission.role_id == MembreEntreprise.role_id,
        )
        .join(
            Permission,
            Permission.id == RolePermission.permission_id,
        )
        .where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.utilisateur_id == utilisateur_id,
            MembreEntreprise.statut == "ACTIF",
            Permission.code == code,
        )
        .limit(1)
    )

    if autorisation is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Accès refusé : permission {code} requise.",
        )


@router.get("/", response_model=list[MembreResponse])
def lister_membres(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Liste les membres de l'entreprise."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.lire"
    )

    resultats = db.execute(
        select(
            MembreEntreprise.id,
            MembreEntreprise.utilisateur_id,
            Utilisateur.email,
            MembreEntreprise.entreprise_id,
            MembreEntreprise.role_id,
            RoleEntreprise.nom.label("role_nom"),
            MembreEntreprise.service_id,
            MembreEntreprise.poste_id,
            MembreEntreprise.statut,
        )
        .join(
            Utilisateur,
            Utilisateur.id == MembreEntreprise.utilisateur_id,
        )
        .join(
            RoleEntreprise,
            RoleEntreprise.id == MembreEntreprise.role_id,
        )
        .where(
            MembreEntreprise.entreprise_id == entreprise_id,
        )
        .order_by(Utilisateur.email)
    ).all()

    return [dict(row._mapping) for row in resultats]


@router.post(
    "/",
    response_model=MembreResponse,
    status_code=status.HTTP_201_CREATED,
)

@router.patch("/{membre_id}", response_model=MembreResponse)
def modifier_affectation_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    donnees: MembreUpdate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Modifie le service et le poste d'un membre."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.modifier"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    nouvelles_donnees = donnees.model_dump(exclude_unset=True)

    nouveau_service_id = nouvelles_donnees.get(
        "service_id", membre.service_id
    )
    nouveau_poste_id = nouvelles_donnees.get(
        "poste_id", membre.poste_id
    )

    if nouveau_service_id is not None:
        service = db.scalar(
            select(Service).where(
                Service.id == nouveau_service_id,
                Service.entreprise_id == entreprise_id,
            )
        )
        if service is None:
            raise HTTPException(
                status_code=404,
                detail="Service introuvable dans cette entreprise.",
            )

    if nouveau_poste_id is not None:
        poste = db.scalar(
            select(Poste).where(
                Poste.id == nouveau_poste_id,
                Poste.entreprise_id == entreprise_id,
            )
        )

        if poste is None:
            raise HTTPException(
                status_code=404,
                detail="Poste introuvable dans cette entreprise.",
            )

        if nouveau_service_id is None or poste.service_id != nouveau_service_id:
            raise HTTPException(
                status_code=400,
                detail="Le poste doit appartenir au service sélectionné.",
            )

    for champ, valeur in nouvelles_donnees.items():
        setattr(membre, champ, valeur)

    db.commit()
    db.refresh(membre)

    resultat = db.execute(
        select(
            MembreEntreprise.id,
            MembreEntreprise.utilisateur_id,
            Utilisateur.email,
            MembreEntreprise.entreprise_id,
            MembreEntreprise.role_id,
            RoleEntreprise.nom.label("role_nom"),
            MembreEntreprise.service_id,
            MembreEntreprise.poste_id,
            MembreEntreprise.statut,
        )
        .join(Utilisateur, Utilisateur.id == MembreEntreprise.utilisateur_id)
        .join(RoleEntreprise, RoleEntreprise.id == MembreEntreprise.role_id)
        .where(MembreEntreprise.id == membre_id)
    ).one()

    return dict(resultat._mapping)

def inviter_membre(
    entreprise_id: UUID,
    donnees: MembreCreate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Ajoute un membre avec le statut INVITE."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.inviter"
    )

    utilisateur_cible = db.scalar(
        select(Utilisateur).where(
            Utilisateur.id == donnees.utilisateur_id
        )
    )

    if utilisateur_cible is None:
        raise HTTPException(
            status_code=404,
            detail="Utilisateur introuvable.",
        )

    membre_existant = db.scalar(
        select(MembreEntreprise.id).where(
            MembreEntreprise.entreprise_id == entreprise_id,
            MembreEntreprise.utilisateur_id == donnees.utilisateur_id,
        )
    )

    if membre_existant is not None:
        raise HTTPException(
            status_code=409,
            detail="Cet utilisateur est déjà membre de l'entreprise.",
        )

    role = db.scalar(
        select(RoleEntreprise).where(
            RoleEntreprise.id == donnees.role_id,
            RoleEntreprise.entreprise_id == entreprise_id,
        )
    )

    if role is None:
        raise HTTPException(
            status_code=404,
            detail="Rôle introuvable dans cette entreprise.",
        )

    if role.nom == "PROPRIETAIRE":
        raise HTTPException(
            status_code=400,
            detail="Impossible d'attribuer le rôle PROPRIETAIRE par invitation.",
        )

    if donnees.service_id is not None:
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

    if donnees.poste_id is not None:
        poste = db.scalar(
            select(Poste).where(
                Poste.id == donnees.poste_id,
                Poste.entreprise_id == entreprise_id,
            )
        )

        if poste is None:
            raise HTTPException(
                status_code=404,
                detail="Poste introuvable dans cette entreprise.",
            )

        if donnees.service_id is None or poste.service_id != donnees.service_id:
            raise HTTPException(
                status_code=400,
                detail="Le poste doit appartenir au service sélectionné.",
            )

    nouveau_membre = MembreEntreprise(
        utilisateur_id=donnees.utilisateur_id,
        entreprise_id=entreprise_id,
        role_id=donnees.role_id,
        service_id=donnees.service_id,
        poste_id=donnees.poste_id,
        statut="INVITE",
    )

    try:
        db.add(nouveau_membre)
        db.flush()

        resultat = db.execute(
            select(
                MembreEntreprise.id,
                MembreEntreprise.utilisateur_id,
                Utilisateur.email,
                MembreEntreprise.entreprise_id,
                MembreEntreprise.role_id,
                RoleEntreprise.nom.label("role_nom"),
                MembreEntreprise.service_id,
                MembreEntreprise.poste_id,
                MembreEntreprise.statut,
            )
            .join(
                Utilisateur,
                Utilisateur.id == MembreEntreprise.utilisateur_id,
            )
            .join(
                RoleEntreprise,
                RoleEntreprise.id == MembreEntreprise.role_id,
            )
            .where(MembreEntreprise.id == nouveau_membre.id)
        ).one()

        db.commit()

        return dict(resultat._mapping)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible d'ajouter ce membre. Vérifie les informations.",
        )

@router.patch("/{membre_id}/activer", response_model=MembreResponse)
def activer_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Active un membre précédemment invité."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.modifier"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    if membre.statut != "INVITE":
        raise HTTPException(
            status_code=409,
            detail="Ce membre n'est pas en attente d'activation.",
        )

    membre.statut = "ACTIF"
    db.commit()

    resultat = db.execute(
        select(
            MembreEntreprise.id,
            MembreEntreprise.utilisateur_id,
            Utilisateur.email,
            MembreEntreprise.entreprise_id,
            MembreEntreprise.role_id,
            RoleEntreprise.nom.label("role_nom"),
            MembreEntreprise.service_id,
            MembreEntreprise.poste_id,
            MembreEntreprise.statut,
        )
        .join(Utilisateur, Utilisateur.id == MembreEntreprise.utilisateur_id)
        .join(RoleEntreprise, RoleEntreprise.id == MembreEntreprise.role_id)
        .where(MembreEntreprise.id == membre_id)
    ).one()

    return dict(resultat._mapping)

@router.patch("/{membre_id}/suspendre", response_model=MembreResponse)
def suspendre_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Suspend temporairement un membre."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.modifier"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    if membre.statut != "ACTIF":
        raise HTTPException(
            status_code=409,
            detail="Seul un membre actif peut être suspendu.",
        )

    membre.statut = "SUSPENDU"
    db.commit()

    resultat = db.execute(
        select(
            MembreEntreprise.id,
            MembreEntreprise.utilisateur_id,
            Utilisateur.email,
            MembreEntreprise.entreprise_id,
            MembreEntreprise.role_id,
            RoleEntreprise.nom.label("role_nom"),
            MembreEntreprise.service_id,
            MembreEntreprise.poste_id,
            MembreEntreprise.statut,
        )
        .join(Utilisateur, Utilisateur.id == MembreEntreprise.utilisateur_id)
        .join(RoleEntreprise, RoleEntreprise.id == MembreEntreprise.role_id)
        .where(MembreEntreprise.id == membre_id)
    ).one()

    return dict(resultat._mapping)

@router.delete("/{membre_id}", status_code=status.HTTP_204_NO_CONTENT)
def retirer_membre(
    entreprise_id: UUID,
    membre_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Retire un membre de l'entreprise."""

    verifier_permission(
        db, entreprise_id, utilisateur.id, "membre.supprimer"
    )

    membre = db.scalar(
        select(MembreEntreprise).where(
            MembreEntreprise.id == membre_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        )
    )

    if membre is None:
        raise HTTPException(
            status_code=404,
            detail="Membre introuvable dans cette entreprise.",
        )

    role = db.scalar(
        select(RoleEntreprise).where(
            RoleEntreprise.id == membre.role_id,
            RoleEntreprise.entreprise_id == entreprise_id,
        )
    )

    if role is not None and role.nom == "PROPRIETAIRE":
        raise HTTPException(
            status_code=403,
            detail="Impossible de retirer le propriétaire de l'entreprise.",
        )

    db.delete(membre)
    db.commit()

    return None
