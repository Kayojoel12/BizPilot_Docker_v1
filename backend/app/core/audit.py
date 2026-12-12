
"""Compatibilité historique avec le service centralisé d'audit."""

from app.services.audit import (
    CHAMPS_SENSIBLES,
    enregistrer_audit,
    securiser_donnees,
)

__all__ = [
    "CHAMPS_SENSIBLES",
    "enregistrer_audit",
    "securiser_donnees",
]
