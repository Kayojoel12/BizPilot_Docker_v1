# BizPilot Intelligence — environnement Docker V1

Cette base de projet suit les choix retenus :
- Frontend : Next.js + TypeScript
- Backend : Python + FastAPI
- Base de données : PostgreSQL 16
- ORM et migrations : SQLAlchemy + Alembic
- Architecture : monolithe modulaire, trois services Docker

## Prérequis
- Docker Desktop (Windows/macOS) ou Docker Engine + plugin Docker Compose (Linux)
- Au moins 4 Go de RAM disponibles conseillés

## Démarrage
1. Copie `.env.example` vers `.env`.
2. Remplace `POSTGRES_PASSWORD` par un mot de passe long et unique.
3. Depuis le dossier `BizPilot_Docker_V1`, lance :

```bash
docker compose up --build
```

4. Ouvre :
- Interface : http://localhost:3000
- Documentation API : http://localhost:8000/docs
- Santé API : http://localhost:8000/health

## Commandes utiles

Arrêter les conteneurs sans supprimer les données :
```bash
docker compose down
```

Voir les journaux :
```bash
docker compose logs -f
```

Reconstruire :
```bash
docker compose up --build
```

Supprimer aussi le volume PostgreSQL (ATTENTION : efface les données locales) :
```bash
docker compose down -v
```

## Connexion PostgreSQL depuis un outil sur ton ordinateur
- Hôte : `localhost`
- Port : `5432`
- Base : valeur de `POSTGRES_DB` dans `.env`
- Utilisateur : valeur de `POSTGRES_USER` dans `.env`
- Mot de passe : valeur de `POSTGRES_PASSWORD` dans `.env`

Depuis le conteneur backend, l'hôte PostgreSQL est `postgres`, pas `localhost`.

## Important
- Ne publie jamais le fichier `.env` sur GitHub.
- Ce projet est un environnement de développement local, pas une configuration de production.
- Le script SQL du MLD n'est pas exécuté automatiquement : il doit être revu et aligné avec les modèles avant l'initialisation. Pour la suite, privilégier Alembic pour versionner les évolutions de schéma.
