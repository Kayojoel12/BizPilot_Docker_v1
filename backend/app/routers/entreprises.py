
"""Routes de gestion des entreprises BizPilot."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import enregistrer_audit
from app.core.permissions import PERMISSIONS
from app.database import get_db
from app.models.entreprise import Entreprise
from app.models.organisation import MembreEntreprise
from app.models.role import Permission, RoleEntreprise, RolePermission
from app.routers.auth import get_current_user
from app.schemas.entreprise import EntrepriseCreate, EntrepriseResponse


router = APIRouter(
    prefix="/entreprises",
    tags=["Entreprises"],
)


@router.post(
    "/",
    response_model=EntrepriseResponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_entreprise(
    donnees: EntrepriseCreate,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Crée une entreprise et attribue tous les droits à son propriétaire."""

    permissions = db.scalars(
        select(Permission).where(
            Permission.code.in_(list(PERMISSIONS.keys()))
        )
    ).all()

    if len(permissions) != len(PERMISSIONS):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Les permissions BizPilot ne sont pas toutes initialisées.",
        )

    try:
        # 1. Création de l'entreprise
        entreprise = Entreprise(
            nom=donnees.nom,
            secteur=donnees.secteur,
            adresse=donnees.adresse,
            telephone=donnees.telephone,
            devise=donnees.devise,
            pays=donnees.pays,
            fuseau_horaire=donnees.fuseau_horaire,
        )

        db.add(entreprise)
        db.flush()

        # 2. Création du rôle propriétaire
        role_proprietaire = RoleEntreprise(
            entreprise_id=entreprise.id,
            nom="PROPRIETAIRE",
            est_systeme=True,
        )

        db.add(role_proprietaire)
        db.flush()

        # 3. Attribution des permissions
        db.add_all(
            [
                RolePermission(
                    role_id=role_proprietaire.id,
                    permission_id=permission.id,
                )
                for permission in permissions
            ]
        )

        # 4. Création du membre propriétaire
        membre = MembreEntreprise(
            utilisateur_id=utilisateur.id,
            entreprise_id=entreprise.id,
            role_id=role_proprietaire.id,
            statut="ACTIF",
        )

        db.add(membre)
        db.flush()

        # 5. Journalisation
        enregistrer_audit(
            db=db,
            acteur_utilisateur_id=utilisateur.id,
            entreprise_id=entreprise.id,
            action="entreprise.creer",
            type_entite="entreprise",
            entite_id=entreprise.id,
            nouvelle_valeur={
                "nom": entreprise.nom,
                "secteur": entreprise.secteur,
                "adresse": entreprise.adresse,
                "telephone": entreprise.telephone,
                "devise": entreprise.devise,
                "pays": entreprise.pays,
                "fuseau_horaire": entreprise.fuseau_horaire,
            },
            details={
                "role_proprietaire_id": str(role_proprietaire.id),
                "role_proprietaire": role_proprietaire.nom,
                "membre_proprietaire_id": str(membre.id),
                "nombre_permissions": len(permissions),
            },
        )

        db.commit()
        db.refresh(entreprise)

        return entreprise

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Impossible de créer l'entreprise "
                "à cause d'un conflit de données."
            ),
        )

    except Exception:
        db.rollback()
        raise


@router.get(
    "/",
    response_model=list[EntrepriseResponse],
)
def lister_mes_entreprises(
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    """Liste les entreprises auxquelles l'utilisateur appartient activement."""

    return db.scalars(
        select(Entreprise)
        .join(
            MembreEntreprise,
            MembreEntreprise.entreprise_id == Entreprise.id,
        )
        .where(
            MembreEntreprise.utilisateur_id == utilisateur.id,
            MembreEntreprise.statut == "ACTIF",
        )
        .order_by(Entreprise.nom)
    ).all()
