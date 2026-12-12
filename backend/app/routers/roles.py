
"""Routes de gestion des rôles BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.audit import enregistrer_audit
from app.models.role import Permission, RoleEntreprise, RolePermission
from app.models.organisation import MembreEntreprise
from app.routers.auth import get_current_user
from app.routers.membres import verifier_permission
from app.schemas.role import RoleCreate, RoleUpdatePermissions


router = APIRouter(
    prefix="/entreprises/{entreprise_id}/roles",
    tags=["Rôles"],
)


def obtenir_permissions_role(db: Session, role_id: UUID):
    """Récupère les codes des permissions d'un rôle."""

    return db.scalars(
        select(Permission.code)
        .join(
            RolePermission,
            RolePermission.permission_id == Permission.id,
        )
        .where(RolePermission.role_id == role_id)
        .order_by(Permission.code)
    ).all()


def verifier_permissions_existantes(db: Session, codes: list[str]):
    """Vérifie que toutes les permissions demandées existent."""

    permissions = db.scalars(
        select(Permission).where(Permission.code.in_(codes))
    ).all()

    codes_trouves = {permission.code for permission in permissions}
    codes_invalides = set(codes) - codes_trouves

    if codes_invalides:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Certaines permissions sont inconnues.",
                "permissions_invalides": sorted(codes_invalides),
            },
        )

    return permissions, codes_trouves


# CREER UN ROLE
@router.post("/", status_code=status.HTTP_201_CREATED)
def creer_role(
    entreprise_id: UUID,
    donnees: RoleCreate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "role.creer"
    )

    nom = donnees.nom.strip().upper()

    if not nom:
        raise HTTPException(
            status_code=400,
            detail="Le nom est obligatoire.",
        )

    if nom == "PROPRIETAIRE":
        raise HTTPException(
            status_code=400,
            detail="Le rôle PROPRIETAIRE est réservé au système.",
        )

    role_existant = db.scalar(
        select(RoleEntreprise.id).where(
            RoleEntreprise.entreprise_id == entreprise_id,
            RoleEntreprise.nom == nom,
        )
    )

    if role_existant is not None:
        raise HTTPException(
            status_code=409,
            detail="Ce rôle existe déjà dans cette entreprise.",
        )

    permissions, codes_trouves = verifier_permissions_existantes(
        db, donnees.permissions
    )

    nouveau_role = RoleEntreprise(
        entreprise_id=entreprise_id,
        nom=nom,
        est_systeme=False,
    )

    try:
        db.add(nouveau_role)
        db.flush()

        for permission in permissions:
            db.add(
                RolePermission(
                    role_id=nouveau_role.id,
                    permission_id=permission.id,
                )
            )

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="role.creer",
            type_entite="role",
            entite_id=nouveau_role.id,
            nouvelle_valeur={
                "nom": nouveau_role.nom,
                "permissions": sorted(codes_trouves),
                "est_systeme": False,
            },
        )

        db.commit()
        db.refresh(nouveau_role)

        return {
            "id": nouveau_role.id,
            "entreprise_id": nouveau_role.entreprise_id,
            "nom": nouveau_role.nom,
            "est_systeme": nouveau_role.est_systeme,
            "permissions": sorted(codes_trouves),
        }

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de créer ce rôle.",
        )

    except Exception:
        db.rollback()
        raise


# LISTER LES ROLES
@router.get("/")
def lister_roles(
    entreprise_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "role.lire"
    )

    roles = db.scalars(
        select(RoleEntreprise)
        .where(RoleEntreprise.entreprise_id == entreprise_id)
        .order_by(RoleEntreprise.nom)
    ).all()

    resultat = []

    for role in roles:
        permissions = obtenir_permissions_role(db, role.id)

        resultat.append({
            "id": role.id,
            "entreprise_id": role.entreprise_id,
            "nom": role.nom,
            "est_systeme": role.est_systeme,
            "permissions": permissions,
        })

    return resultat


# MODIFIER LES PERMISSIONS D'UN ROLE
@router.patch("/{role_id}/permissions")
def modifier_permissions_role(
    entreprise_id: UUID,
    role_id: UUID,
    donnees: RoleUpdatePermissions,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "role.modifier"
    )

    role = db.scalar(
        select(RoleEntreprise).where(
            RoleEntreprise.id == role_id,
            RoleEntreprise.entreprise_id == entreprise_id,
        )
    )

    if role is None:
        raise HTTPException(
            status_code=404,
            detail="Rôle introuvable dans cette entreprise.",
        )

    if role.est_systeme:
        raise HTTPException(
            status_code=403,
            detail="Les rôles système ne peuvent pas être modifiés.",
        )

    permissions, codes_trouves = verifier_permissions_existantes(
        db, donnees.permissions
    )

    try:
        anciennes_permissions = obtenir_permissions_role(
            db, role.id
        )

        permissions_ajoutees = sorted(
            set(codes_trouves) - set(anciennes_permissions)
        )

        permissions_retirees = sorted(
            set(anciennes_permissions) - set(codes_trouves)
        )
        db.query(RolePermission).filter(
            RolePermission.role_id == role.id
        ).delete(synchronize_session=False)

        for permission in permissions:
            db.add(
                RolePermission(
                    role_id=role.id,
                    permission_id=permission.id,
                )
            )

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="role.modifier_permissions",
            type_entite="role",
            entite_id=role.id,
            ancienne_valeur={
                "nom": role.nom,
                "permissions": sorted(anciennes_permissions),
            },
            nouvelle_valeur={
                "nom": role.nom,
                "permissions": sorted(codes_trouves),
            },
            details={
                "permissions_ajoutees": permissions_ajoutees,
                "permissions_retirees": permissions_retirees,
            },
        )

        db.commit()

        return {
            "message": "Permissions du rôle mises à jour.",
            "role_id": role.id,
            "nom": role.nom,
            "permissions": sorted(codes_trouves),
        }

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de modifier les permissions.",
        )

    except Exception:
        db.rollback()
        raise


# SUPPRIMER UN ROLE
@router.delete(
    "/{role_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def supprimer_role(
    entreprise_id: UUID,
    role_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    verifier_permission(
        db, entreprise_id, utilisateur.id, "role.supprimer"
    )

    role = db.scalar(
        select(RoleEntreprise).where(
            RoleEntreprise.id == role_id,
            RoleEntreprise.entreprise_id == entreprise_id,
        )
    )

    if role is None:
        raise HTTPException(
            status_code=404,
            detail="Rôle introuvable dans cette entreprise.",
        )

    if role.est_systeme:
        raise HTTPException(
            status_code=403,
            detail="Les rôles système ne peuvent pas être supprimés.",
        )

    membre_utilise_role = db.scalar(
        select(MembreEntreprise.id).where(
            MembreEntreprise.role_id == role_id,
            MembreEntreprise.entreprise_id == entreprise_id,
        ).limit(1)
    )

    if membre_utilise_role is not None:
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce rôle : il est encore attribué à un membre.",
        )

    try:
        permissions_role = obtenir_permissions_role(
            db, role.id
        )

        ancienne_valeur = {
            "nom": role.nom,
            "permissions": sorted(permissions_role),
            "est_systeme": role.est_systeme,
        }

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise_id,
            action="role.supprimer",
            type_entite="role",
            entite_id=role.id,
            ancienne_valeur=ancienne_valeur,
        )

        db.delete(role)
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce rôle.",
        )

    except Exception:
        db.rollback()
        raise

    return None
