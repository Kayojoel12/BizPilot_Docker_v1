
"""Sécurité et autorisations de la plateforme BizPilot."""

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.utilisateur import (
    Utilisateur,
    RolePlateforme,
    RolePlateformeUtilisateur,
)
from app.routers.auth import get_current_user


def get_current_super_admin(
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Utilisateur:
    """Autorise uniquement les utilisateurs ayant le rôle SUPER_ADMIN."""

    role_super_admin = db.scalar(
        select(RolePlateforme.id)
        .join(
            RolePlateformeUtilisateur,
            RolePlateformeUtilisateur.role_plateforme_id
            == RolePlateforme.id,
        )
        .where(
            RolePlateformeUtilisateur.utilisateur_id == current_user.id,
            RolePlateforme.nom == "SUPER_ADMIN",
        )
        .limit(1)
    )

    if role_super_admin is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé au Super Administrateur.",
        )

    return current_user
