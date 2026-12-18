# BizPilot : interface, Supabase et hébergement

## Ce qui est en place
- **Site en ligne** : https://bizpilot-intelligence.netlify.app (Netlify, gratuit)
- **Interface** : `frontend/components/BizPilotApp.tsx` est la maquette
  `bizpilot_intelligence_dashboard.tsx` à l'identique. Seules les données ont changé :
  elles viennent de Supabase au lieu d'être écrites dans le code.
- **Base Supabase** : projet `bizpilot` (réf. `yqwrbwkvnqxugkkasccj`, région Paris).
  Le schéma est dans `supabase/migrations/20261217180000_bizpilot_schema.sql` :
  `entreprises`, `utilisateurs`, `membres_entreprise`, `ventes`, `achats`, `stocks`,
  `mouvements_stock`, `produits`, `clients`, `fournisseurs`, `depenses`,
  `notifications`, `employes`. La RLS est activée sur toutes les tables : chaque
  entreprise ne voit que ses propres données, et un visiteur non connecté ne voit rien.
- **Inscription** : un compte créé depuis l'écran « Créer un compte » reçoit automatiquement
  son entreprise et le rôle Propriétaire. Au premier accès, l'espace est rempli avec les
  données de démonstration de la maquette ; tu peux ensuite les modifier ou les supprimer.

## Où sont les clés (jamais sur Git)
- `frontend/.env.local` : URL Supabase + clé *publishable* (publique, protégée par la RLS).
- `.env` (racine) : `SUPABASE_DB_PASSWORD`, le mot de passe de la base.
- Ces deux fichiers sont ignorés par `.gitignore`, comme `backups/`.

## Les étapes à faire toi-même
1. **Adresse du site dans Supabase** (sinon les liens des emails mènent à localhost) :
   Supabase → projet `bizpilot` → Authentication → URL Configuration →
   *Site URL* = `https://bizpilot-intelligence.netlify.app` → Save.
2. **Confirmation des emails** : par défaut, Supabase envoie un email de confirmation
   à chaque inscription, et son service d'email gratuit est limité à quelques messages
   par heure. Deux choix :
   - la garder (plus sûr) : la personne clique le lien reçu, puis se connecte ;
   - ou la couper pendant les tests : Authentication → Sign In / Providers → Email →
     décocher *Confirm email*.
3. **Créer ton compte** sur https://bizpilot-intelligence.netlify.app → « Créer un compte ».

## Remettre en ligne après une modification
```powershell
cd frontend
npm run build
```
Ensuite, glisse le dossier `frontend/out` sur la page du projet dans Netlify
(Deploys → zone « Drag and drop »).
Pour un déploiement automatique, relie plutôt le dépôt GitHub au projet Netlify :
le fichier `frontend/netlify.toml` est prêt (base `frontend`, publication `out`).
Ajoute alors `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` dans
Netlify → Project configuration → Environment variables.

## Le backend FastAPI
Le site n'en a plus besoin : il parle directement à Supabase. Le dossier `backend/`
et `docker-compose.yml` restent disponibles pour le développement local.

## Rôles et nouvelles rubriques (version du 17/12/2026)
- **Admin plateforme** (ton compte inscrit dans `admins_plateforme`) : rubrique « Administration » = toutes les entreprises,
  statistiques, suspension/réactivation, journal d'audit global. Il ne voit pas le détail des ventes des clients.
  Ajouter un autre admin (SQL Editor de Supabase) :
  `insert into admins_plateforme (utilisateur_id) select id from auth.users where email = 'email@exemple.com';`
- **Propriétaire** : toutes les rubriques + Paramètres > Équipe & Rôles (postes, permissions, espaces employés)
  et Paramètres > Journal d'audit de son entreprise.
- **Employé** : uniquement les rubriques cochées par le propriétaire. Les droits sont vérifiés par la base (RLS).
  Pour créer son espace : le propriétaire l'ajoute dans Équipe & Rôles, l'employé s'inscrit avec le même email
  et **confirme son email** (garder « Confirm email » activé dans Supabase pour que personne ne puisse
  se faire passer pour lui).
- **Nouvelles rubriques** : Inventaire (comptage, écarts, ajustement automatique du stock, import/export Excel/PDF),
  Comptabilité (journal, grand livre, balance, CPC, TVA par semestre/trimestre/année, saisie d'écritures,
  import Excel/CSV, exports PDF/Excel), factures PDF avec QR code (bouton « Reçu » d'une vente),
  suppression des produits.

## Tâches, abonnements et avertissements (17/12/2026, suite)
- **Tâches** : le propriétaire, ou un collaborateur à qui il coche « Gestion des tâches », crée des tâches
  pour une personne ou pour tout un poste. Chaque collaborateur ne voit que ses propres tâches (vérifié par la base)
  et ne peut changer que le statut et son commentaire.
- **Vente au comptoir** : le nom et l'email du client sont facultatifs (« Client comptoir » par défaut).
- **Protections** : la fiche du propriétaire (poste Gérant) ne peut être ni supprimée ni privée de ses droits ;
  le dernier super admin ne peut pas être retiré ; l'entreprise d'un admin ne peut pas être suspendue.
- **Abonnement** : prix de base + prix par poste collaborateur actif (propriétaire non compté).
  Par défaut : essai 30 jours, 199 DH + 49 DH/poste ; le super admin modifie formule, statut, prix et date de fin
  dans Administration › Abonnements.
- **Super admin** : entreprises connectées (24 h / 30 j), abonnements et revenu mensuel, entreprises suspendues,
  classement des meilleures entreprises, entreprises à risque, avertissements (Information / Avertissement /
  Dernier avertissement, affichés au propriétaire), postes et utilisateurs de toutes les entreprises.

## Interfaces séparées, droits détaillés et scan QR (17/12/2026, soir)
- **Super admin** : un compte inscrit dans la table `admins_plateforme` (Supabase) ouvre uniquement la
  « Console super admin » (entreprises, abonnements, avertissements, postes, audit). Il ne voit aucune rubrique
  d'entreprise. Pour gérer une boutique, utiliser un autre compte (autre email) comme propriétaire.
- **Propriétaire** : toutes les rubriques de son entreprise ; il prépare l'espace de chaque collaborateur.
- **Droits par fonctionnalité** (Paramètres › Équipe & Rôles › Permissions) : Voir / Ajouter / Modifier /
  Supprimer, contrôlés par la base. Bouton **Suspendre** : accès coupé immédiatement côté base, déconnexion
  automatique de l'employé en moins de 15 secondes.
- **Scan QR** : chaque produit a son QR code (bouton QR dans Produits, impression d'étiquette). La rubrique
  « Scan QR » (caméra, douchette USB ou saisie) retire la quantité du stock, enregistre un mouvement « Sortie »
  et compte le nombre de scans par produit. Droit nécessaire : « Scan QR » (ou Modifier sur Produits/Stock).

## Factures simples ou à signer (18/12/2026)
Dans Ventes › Reçu › Facture, deux choix :
- **Facture simple** : informations de l'entreprise, client, vendeur et produits achetés, totaux HT/TVA/TTC.
- **Facture à signer** : en plus, deux cadres « Signature du client » (« Lu et approuvé ») et « Signature du
  vendeur » (cachet). On peut signer à l'écran (doigt, stylet, souris) ou laisser vide pour signer sur papier ;
  le bouton « Faire signer » permet d'ajouter les signatures plus tard. Les signatures sont enregistrées dans Supabase.

## Accès depuis l'étranger (Cameroun…) et vente par scan (18/12/2026)
- **Relais Supabase** : en ligne, le site n'appelle plus `*.supabase.co` directement mais `/sb/...`
  sur son propre domaine ; Netlify transmet à Supabase (`frontend/public/_redirects`, copié dans `out/`).
  Il suffit donc que le site Netlify soit joignable pour se connecter, même si un opérateur bloque supabase.co.
  En local (localhost) l'adresse directe est gardée. Pour couper le relais : `NEXT_PUBLIC_SUPABASE_PROXY=off`.
- **Email de confirmation sans supabase.co** : Supabase › Authentication › Emails › *Confirm signup*,
  remplacer le lien par :
  `<a href="https://bizpilot-intelligence.netlify.app/?token_hash={{ .TokenHash }}&type=email">Confirmer mon email</a>`
  Le site vérifie lui-même le lien. Ajouter aussi `https://bizpilot-intelligence.netlify.app` dans
  Authentication › URL Configuration › *Redirect URLs*.
- **Devise / fuseau / TVA** : FCFA (XAF, XOF), Africa/Douala, Abidjan, Dakar, Lagos, TVA 19,25 % et 18 %.
- **Vente par scan** (Ventes › « Vente par scan ») : chaque QR scanné (caméra, douchette ou saisie) ajoute
  le produit au panier ; scanner deux fois = quantité 2. Le stock n'est retiré qu'au clic sur
  « Valider la vente » : la fonction SQL `valider_vente_scan` vérifie le stock, le retire, enregistre les
  mouvements « Sortie » et la vente (détail des lignes dans `ventes.lignes`), tout ou rien.
  Migration : `supabase/migrations/20261218120000_vente_par_scan.sql`. Droit nécessaire : « Ventes : ajouter ».

## BizPilot IA : concurrence, prix conseillés et fidélisation (19/12/2026)
Rubrique **BizPilot IA** (droit « BizPilot IA », plus Ajouter / Supprimer pour les relevés et concurrents).
- **Carte** (OpenStreetMap) : le propriétaire place sa boutique (bouton GPS ou clic), choisit le rayon
  d'analyse (500 m à 10 km) et sa marge nette minimale. « Chercher autour » liste les commerces proches
  trouvés sur OpenStreetMap ; on ajoute ceux qui sont de vrais concurrents, ou on en place à la main.
- **Relevés de prix** : saisis sur le terrain (bouton GPS quand on est chez le concurrent) ou importés en
  CSV/Excel (colonnes Concurrent, Produit ou SKU, Prix ; facultatif Date, Latitude, Longitude).
- **Analyse IA** (serveur Python, dossier `ai/`) :
  - *Prix* : coût complet = prix d'achat + part des dépenses des 90 derniers jours ; prix plancher = coût +
    marge minimale ; prix du marché = relevés dans le rayon, pondérés par la distance et la fraîcheur.
    Position conseillée : Aligné marché, Prix d'attaque, Premium ou Différenciation, avec la stratégie.
    Bouton « Appliquer » pour changer le prix de vente (droit Produits : Modifier).
  - *Fidélisation* : réseau de neurones (perceptron multicouche 32-16-8, scikit-learn) entraîné sur
    l'historique de l'entreprise pour estimer le risque de départ de chaque client ; segments Champion,
    Fidèle, Nouveau, À risque, Perdu, avec une action par client. Sous 20 clients nommés : score RFM.
  - Le serveur lit les données avec le jeton de la personne connectée : la RLS s'applique, aucune clé
    secrète n'est stockée sur le serveur IA.
- Migration : `supabase/migrations/20261219090000_bizpilot_ia_concurrence.sql`.
- Tests : `cd ai` puis `python -m pytest tests`.

### Mettre le serveur IA en ligne (Render)
1. Pousser le dépôt sur GitHub (le fichier `render.yaml` est à la racine).
2. Render → New → Blueprint → choisir le dépôt → coller `SUPABASE_ANON_KEY` (la clé publique, la même
   que `NEXT_PUBLIC_SUPABASE_ANON_KEY`) → Apply. L'adresse ressemble à `https://bizpilot-ia.onrender.com`.
3. Mettre cette adresse dans `frontend/.env.local` : `NEXT_PUBLIC_AI_URL=https://bizpilot-ia.onrender.com`,
   puis reconstruire et redéployer le site (`npm run build`, puis `frontend/out` sur Netlify).
Offre gratuite : le serveur s'endort après 15 min sans visite, le premier appel prend ~30 à 50 s.
