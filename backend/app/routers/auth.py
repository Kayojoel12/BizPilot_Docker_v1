
"""Routes d'authentification BizPilot."""

from uuid import UUID

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import enregistrer_audit
from app.core.security import (
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.database import get_db
from app.models.utilisateur import Utilisateur
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(
    prefix="/auth",
    tags=["Authentification"],
)

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Utilisateur:
    """Identifie l'utilisateur à partir de son token JWT."""

    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Authentification requise",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
        user_id = UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Token invalide ou expiré",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.get(Utilisateur, user_id)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Utilisateur introuvable",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    """Crée un compte utilisateur et retourne un token JWT."""

    existing_user = db.scalar(
        select(Utilisateur).where(Utilisateur.email == data.email)
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Cette adresse email est déjà utilisée",
        )

    user = Utilisateur(
        email=data.email,
        password_hash=hash_password(data.password),
    )

    try:
        db.add(user)
        db.flush()

        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=user.id,
            action="auth.inscription",
            type_entite="utilisateur",
            entite_id=user.id,
            nouvelle_valeur={
                "email": user.email,
            },
            details={
                "methode": "inscription",
            },
        )

        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Cette adresse email est déjà utilisée",
        )
    except Exception:
        db.rollback()
        raise

    token = create_access_token(user.id)

    return TokenResponse(
        access_token=token,
        expires_in=JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/login", response_model=TokenResponse)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    """Authentifie un utilisateur et retourne un token JWT."""

    user = db.scalar(
        select(Utilisateur).where(Utilisateur.email == data.email)
    )

    if user is None or not verify_password(
        data.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=401,
            detail="Email ou mot de passe incorrect",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=user.id,
            action="auth.connexion",
            type_entite="utilisateur",
            entite_id=user.id,
            details={
                "methode": "mot_de_passe",
            },
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    token = create_access_token(user.id)

    return TokenResponse(
        access_token=token,
        expires_in=JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: Utilisateur = Depends(get_current_user),
):
    """Retourne les informations de l'utilisateur connecté."""

    return current_user
