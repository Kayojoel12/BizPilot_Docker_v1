
"""Gestion de la sécurité : mots de passe Argon2 et tokens JWT."""

import os
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
from pwdlib import PasswordHash


# Configuration JWT
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = "HS256"
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = 30
JWT_ISSUER = "bizpilot-api"

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY n'est pas configurée")


# Gestion des mots de passe avec Argon2
password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Retourne le hash Argon2 d'un mot de passe."""
    if not password:
        raise ValueError("Le mot de passe ne peut pas être vide")

    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    """Vérifie un mot de passe par rapport à son hash."""
    if not password or not hashed_password:
        return False

    return password_hash.verify(password, hashed_password)


# Gestion des tokens JWT
def create_access_token(
    user_id: UUID | str,
    expires_delta: timedelta | None = None,
) -> str:
    """Crée un token JWT d'accès pour un utilisateur."""

    now = datetime.now(timezone.utc)
    expires_at = now + (
        expires_delta
        or timedelta(minutes=JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    payload: dict[str, Any] = {
        "sub": str(user_id),
        "iss": JWT_ISSUER,
        "iat": now,
        "exp": expires_at,
        "type": "access",
    }

    return jwt.encode(
        payload,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> dict[str, Any]:
    """Vérifie et décode un token JWT d'accès."""

    payload = jwt.decode(
        token,
        JWT_SECRET_KEY,
        algorithms=[JWT_ALGORITHM],
        issuer=JWT_ISSUER,
        options={
            "require": ["exp", "iat", "sub", "iss"],
        },
    )

    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Type de token invalide")

    try:
        UUID(payload["sub"])
    except (ValueError, TypeError, AttributeError):
        raise jwt.InvalidTokenError("Identifiant utilisateur invalide")

    return payload
