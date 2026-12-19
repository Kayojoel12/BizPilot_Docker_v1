import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.depenses import router as depenses_router
from app.database import test_connection, SessionLocal
from app.routers.auth import router as auth_router
from app.routers.entreprises import router as entreprises_router
from app.routers.services import router as services_router
from app.routers.postes import router as postes_router
from app.routers.membres import router as membres_router
from app.routers.roles import router as roles_router
from app.core.permissions import initialiser_permissions
from app.routers.produits import router as produits_router
from app.routers.commercial import router as commercial_router
from app.routers.achats import router as achats_router
from app.routers.taches import router as taches_router
from app.routers.ventes import router as ventes_router
from app.routers.platform_admin import router as platform_admin_router
from app.routers.notifications import router as notifications_router
from app.routers.produit_fournisseur import router as produit_fournisseur_router


app = FastAPI(
    title="BizPilot Intelligence API",
    description="API de gestion et d'analyse pour BizPilot",
    version="0.1.0",
)


@app.on_event("startup")
def demarrer_application():
    db = SessionLocal()
    try:
        initialiser_permissions(db)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://localhost:3001"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth_router)
app.include_router(entreprises_router)
app.include_router(membres_router)
app.include_router(roles_router)
app.include_router(services_router)
app.include_router(postes_router)
app.include_router(produits_router)
app.include_router(commercial_router)
app.include_router(achats_router)
app.include_router(ventes_router)
app.include_router(depenses_router)
app.include_router(taches_router)
app.include_router(notifications_router)
app.include_router(platform_admin_router)
app.include_router(produit_fournisseur_router)


@app.get("/", tags=["Accueil"])
def root():
    return {
        "message": "Bienvenue sur l'API BizPilot Intelligence"
    }


@app.get("/health", tags=["Santé"])
def health_check():
    return {
        "status": "ok",
        "application": "BizPilot API"
    }


@app.get("/health/database", tags=["Base de données"])
def database_health():
    try:
        test_connection()
        return {
            "status": "success",
            "database": "PostgreSQL connecté"
        }
    except Exception:
        return {
            "status": "error",
            "database": "Connexion PostgreSQL échouée"
        }
