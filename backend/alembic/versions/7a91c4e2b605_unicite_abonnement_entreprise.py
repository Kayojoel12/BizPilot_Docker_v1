"""Un abonnement maximum par entreprise."""

from typing import Sequence, Union

from alembic import op

# Identifiants de migration
revision: str = "7a91c4e2b605"
down_revision: Union[str, Sequence[str], None] = "3d0d1e880433"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_abonnements_entreprise",
        "abonnements",
        ["entreprise_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_abonnements_entreprise",
        "abonnements",
        type_="unique",
    )