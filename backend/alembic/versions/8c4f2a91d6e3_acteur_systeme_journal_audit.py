"""Ajout du type d'acteur SYSTEME au journal d'audit."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "8c4f2a91d6e3"
down_revision: Union[str, Sequence[str], None] = "7a91c4e2b605"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Les anciennes entrées restent des actions d'utilisateurs.
    op.add_column(
        "journal_audit",
        sa.Column(
            "acteur_type",
            sa.String(length=20),
            nullable=False,
            server_default="UTILISATEUR",
        ),
    )

    # Autoriser les opérations automatiques sans utilisateur humain.
    op.alter_column(
        "journal_audit",
        "acteur_utilisateur_id",
        existing_type=sa.UUID(),
        nullable=True,
    )

    # Garantir la cohérence entre le type d'acteur et son identifiant.
    op.create_check_constraint(
        "ck_journal_audit_acteur_coherent",
        "journal_audit",
        """
        (
            acteur_type = 'UTILISATEUR'
            AND acteur_utilisateur_id IS NOT NULL
        )
        OR
        (
            acteur_type = 'SYSTEME'
            AND acteur_utilisateur_id IS NULL
        )
        """,
    )

    # Limiter les valeurs possibles.
    op.create_check_constraint(
        "ck_journal_audit_acteur_type",
        "journal_audit",
        "acteur_type IN ('UTILISATEUR', 'SYSTEME')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_journal_audit_acteur_type",
        "journal_audit",
        type_="check",
    )

    op.drop_constraint(
        "ck_journal_audit_acteur_coherent",
        "journal_audit",
        type_="check",
    )

    # La migration inverse exige qu'aucune entrée SYSTEME ne subsiste.
    op.alter_column(
        "journal_audit",
        "acteur_utilisateur_id",
        existing_type=sa.UUID(),
        nullable=False,
    )

    op.drop_column("journal_audit", "acteur_type")