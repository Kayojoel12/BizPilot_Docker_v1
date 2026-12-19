BIZPILOT INTELLIGENCE — FRONTEND COMPLET (MODE DEMONSTRATION)

Ce dossier remplace le contenu du dossier frontend actuel.
Il contient le dashboard original BizPilot avec ses 12 écrans et sa navigation intégrée :
Tableau de bord, Ventes, Achats, Stock, Produits, Clients, Fournisseurs,
Dépenses, Rapports, Tâches, Notifications et Paramètres.

INSTALLATION CONSEILLÉE
1. Arrêter le frontend depuis la racine du projet :
   docker compose stop frontend
2. Faire une copie de sauvegarde du dossier frontend actuel.
3. Remplacer le contenu du dossier frontend par le contenu de cette archive.
4. Depuis la racine du projet, reconstruire et démarrer :
   docker compose up -d --build frontend
5. Ouvrir http://localhost:3000

IMPORTANT
- Le backend n'est pas modifié.
- Les écrans conservent les données de démonstration locales du dashboard original.
- Aucune connexion aux API n'est ajoutée dans cette version.
- Le composant Dashboard contient encore les écrans ensemble, mais la navigation existante
  permet d'afficher chacun d'eux. Le découpage physique en 12 composants autonomes sera
  une étape distincte, sans changer le rendu.
