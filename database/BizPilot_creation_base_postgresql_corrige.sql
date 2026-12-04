-- ============================================================
-- BizPilot Intelligence - Schéma initial PostgreSQL (V1)
-- Généré à partir du MLD BizPilot_MLD_V1_FR.drawio
-- À exécuter dans une base vide.
-- ============================================================

BEGIN;

-- UUID : gen_random_uuid() est disponible nativement sur PostgreSQL récent.
-- Si votre version est ancienne, mettez PostgreSQL à jour plutôt que
-- d'ajouter une extension inutile.

-- 1. IDENTITÉ ET ENTREPRISES
CREATE TABLE utilisateurs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE entreprises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom VARCHAR(180) NOT NULL,
    secteur VARCHAR(100),
    adresse TEXT,
    telephone VARCHAR(30),
    devise CHAR(3) NOT NULL DEFAULT 'MAD',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. RÔLES ET AUTORISATIONS
CREATE TABLE roles_entreprise (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    nom VARCHAR(80) NOT NULL,
    est_systeme BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_roles_entreprise_nom UNIQUE (entreprise_id, nom),
    CONSTRAINT uq_roles_entreprise_id_entreprise UNIQUE (id, entreprise_id)
);

CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE roles_permissions (
    role_id UUID NOT NULL REFERENCES roles_entreprise(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE RESTRICT,
    PRIMARY KEY (role_id, permission_id)
);

-- 3. ORGANISATION ET MEMBRES
CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    nom VARCHAR(120) NOT NULL,
    responsable_membre_id UUID NULL,
    CONSTRAINT uq_services_id_entreprise UNIQUE (id, entreprise_id),
    CONSTRAINT uq_services_nom_entreprise UNIQUE (entreprise_id, nom)
);

CREATE TABLE postes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    service_id UUID NOT NULL,
    intitule VARCHAR(120) NOT NULL,
    CONSTRAINT fk_postes_service_entreprise
        FOREIGN KEY (service_id, entreprise_id)
        REFERENCES services(id, entreprise_id) ON DELETE CASCADE,
    CONSTRAINT uq_postes_id_entreprise UNIQUE (id, entreprise_id)
);

CREATE TABLE membres_entreprise (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    utilisateur_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE RESTRICT,
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    role_id UUID NOT NULL,
    service_id UUID NULL,
    poste_id UUID NULL,
    statut VARCHAR(20) NOT NULL DEFAULT 'ACTIF',
    CONSTRAINT fk_membres_role_entreprise
        FOREIGN KEY (role_id, entreprise_id)
        REFERENCES roles_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT fk_membres_service_entreprise
        FOREIGN KEY (service_id, entreprise_id)
        REFERENCES services(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT fk_membres_poste_entreprise
        FOREIGN KEY (poste_id, entreprise_id)
        REFERENCES postes(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT uq_membre_utilisateur_entreprise UNIQUE (entreprise_id, utilisateur_id),
    CONSTRAINT uq_membres_id_entreprise UNIQUE (id, entreprise_id),
    CONSTRAINT ck_membres_statut CHECK (statut IN ('INVITE', 'ACTIF', 'SUSPENDU', 'RETIRE'))
);

-- Le responsable d'un service doit être un membre existant.
-- L'application doit en plus vérifier qu'il appartient à la même entreprise.
ALTER TABLE services
    ADD CONSTRAINT fk_services_responsable
    FOREIGN KEY (responsable_membre_id)
    REFERENCES membres_entreprise(id) ON DELETE SET NULL;

-- 4. CATALOGUE, CLIENTS ET VENTES
CREATE TABLE produits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    reference VARCHAR(80),
    nom VARCHAR(180) NOT NULL,
    prix_unitaire NUMERIC(12,2) NOT NULL DEFAULT 0,
    quantite_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
    seuil_alerte NUMERIC(12,3) NOT NULL DEFAULT 0,
    CONSTRAINT uq_produits_id_entreprise UNIQUE (id, entreprise_id),
    CONSTRAINT uq_produits_reference_entreprise UNIQUE (entreprise_id, reference),
    CONSTRAINT ck_produits_prix CHECK (prix_unitaire >= 0),
    CONSTRAINT ck_produits_stock CHECK (quantite_stock >= 0),
    CONSTRAINT ck_produits_seuil CHECK (seuil_alerte >= 0)
);

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    nom VARCHAR(180) NOT NULL,
    telephone VARCHAR(30),
    email VARCHAR(255),
    CONSTRAINT uq_clients_id_entreprise UNIQUE (id, entreprise_id)
);

CREATE TABLE ventes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    client_id UUID NULL,
    creee_par_membre_id UUID NOT NULL,
    date_vente TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    montant_total NUMERIC(12,2) NOT NULL DEFAULT 0,
    statut VARCHAR(20) NOT NULL DEFAULT 'BROUILLON',
    CONSTRAINT fk_ventes_client_entreprise
        FOREIGN KEY (client_id, entreprise_id)
        REFERENCES clients(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT fk_ventes_membre_entreprise
        FOREIGN KEY (creee_par_membre_id, entreprise_id)
        REFERENCES membres_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT ck_ventes_montant CHECK (montant_total >= 0),
    CONSTRAINT ck_ventes_statut CHECK (statut IN ('BROUILLON', 'VALIDEE', 'ANNULEE'))
);

CREATE TABLE lignes_vente (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vente_id UUID NOT NULL REFERENCES ventes(id) ON DELETE CASCADE,
    produit_id UUID NOT NULL REFERENCES produits(id) ON DELETE RESTRICT,
    quantite NUMERIC(12,3) NOT NULL,
    prix_unitaire NUMERIC(12,2) NOT NULL,
    total_ligne NUMERIC(12,2) NOT NULL,
    CONSTRAINT ck_lignes_vente_quantite CHECK (quantite > 0),
    CONSTRAINT ck_lignes_vente_prix CHECK (prix_unitaire >= 0),
    CONSTRAINT ck_lignes_vente_total CHECK (total_ligne >= 0)
);

-- 5. FOURNISSEURS ET ACHATS
CREATE TABLE fournisseurs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    nom VARCHAR(180) NOT NULL,
    telephone VARCHAR(30),
    email VARCHAR(255),
    CONSTRAINT uq_fournisseurs_id_entreprise UNIQUE (id, entreprise_id)
);

CREATE TABLE achats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    fournisseur_id UUID NOT NULL,
    cree_par_membre_id UUID NOT NULL,
    date_achat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    montant_total NUMERIC(12,2) NOT NULL DEFAULT 0,
    statut VARCHAR(20) NOT NULL DEFAULT 'BROUILLON',
    CONSTRAINT fk_achats_fournisseur_entreprise
        FOREIGN KEY (fournisseur_id, entreprise_id)
        REFERENCES fournisseurs(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT fk_achats_membre_entreprise
        FOREIGN KEY (cree_par_membre_id, entreprise_id)
        REFERENCES membres_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT ck_achats_montant CHECK (montant_total >= 0),
    CONSTRAINT ck_achats_statut CHECK (statut IN ('BROUILLON', 'VALIDE', 'ANNULE'))
);

CREATE TABLE lignes_achat (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    achat_id UUID NOT NULL REFERENCES achats(id) ON DELETE CASCADE,
    produit_id UUID NOT NULL REFERENCES produits(id) ON DELETE RESTRICT,
    quantite NUMERIC(12,3) NOT NULL,
    cout_unitaire NUMERIC(12,2) NOT NULL,
    CONSTRAINT ck_lignes_achat_quantite CHECK (quantite > 0),
    CONSTRAINT ck_lignes_achat_cout CHECK (cout_unitaire >= 0)
);

-- 6. STOCK ET DEPENSES
CREATE TABLE mouvements_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    produit_id UUID NOT NULL REFERENCES produits(id) ON DELETE RESTRICT,
    membre_id UUID NOT NULL,
    type VARCHAR(20) NOT NULL,
    quantite NUMERIC(12,3) NOT NULL,
    cree_le TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_mouvements_produit_entreprise
        FOREIGN KEY (produit_id, entreprise_id)
        REFERENCES produits(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT fk_mouvements_membre_entreprise
        FOREIGN KEY (membre_id, entreprise_id)
        REFERENCES membres_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT ck_mouvements_type CHECK (type IN ('ENTREE', 'SORTIE', 'AJUSTEMENT')),
    CONSTRAINT ck_mouvements_quantite CHECK (quantite > 0)
);

CREATE TABLE depenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    creee_par_membre_id UUID NOT NULL,
    libelle VARCHAR(180) NOT NULL,
    montant NUMERIC(12,2) NOT NULL,
    date_depense DATE NOT NULL DEFAULT CURRENT_DATE,
    CONSTRAINT fk_depenses_membre_entreprise
        FOREIGN KEY (creee_par_membre_id, entreprise_id)
        REFERENCES membres_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT ck_depenses_montant CHECK (montant >= 0)
);

-- 7. TACHES ET SUIVI
CREATE TABLE taches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    assignee_par_membre_id UUID NOT NULL,
    assignee_a_membre_id UUID NOT NULL,
    titre VARCHAR(180) NOT NULL,
    priorite VARCHAR(20) NOT NULL DEFAULT 'NORMALE',
    statut VARCHAR(20) NOT NULL DEFAULT 'A_FAIRE',
    date_limite DATE,
    CONSTRAINT fk_taches_auteur_entreprise
        FOREIGN KEY (assignee_par_membre_id, entreprise_id)
        REFERENCES membres_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT fk_taches_destinataire_entreprise
        FOREIGN KEY (assignee_a_membre_id, entreprise_id)
        REFERENCES membres_entreprise(id, entreprise_id) ON DELETE RESTRICT,
    CONSTRAINT ck_taches_priorite CHECK (priorite IN ('BASSE', 'NORMALE', 'HAUTE', 'URGENTE')),
    CONSTRAINT ck_taches_statut CHECK (statut IN ('A_FAIRE', 'EN_COURS', 'TERMINEE', 'BLOQUEE'))
);

CREATE TABLE commentaires_taches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tache_id UUID NOT NULL REFERENCES taches(id) ON DELETE CASCADE,
    auteur_membre_id UUID NOT NULL REFERENCES membres_entreprise(id) ON DELETE RESTRICT,
    contenu TEXT NOT NULL,
    cree_le TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE historique_taches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tache_id UUID NOT NULL REFERENCES taches(id) ON DELETE CASCADE,
    modifie_par_membre_id UUID NOT NULL REFERENCES membres_entreprise(id) ON DELETE RESTRICT,
    ancien_statut VARCHAR(20),
    nouveau_statut VARCHAR(20) NOT NULL,
    modifie_le TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. ABONNEMENTS ET FACTURES
CREATE TABLE abonnements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NOT NULL REFERENCES entreprises(id) ON DELETE CASCADE,
    code_offre VARCHAR(50) NOT NULL,
    statut VARCHAR(20) NOT NULL,
    date_debut DATE NOT NULL,
    date_fin DATE,
    CONSTRAINT ck_abonnements_statut CHECK (statut IN ('ESSAI', 'ACTIF', 'SUSPENDU', 'RESILIE', 'EXPIRE')),
    CONSTRAINT ck_abonnements_dates CHECK (date_fin IS NULL OR date_fin >= date_debut)
);

CREATE TABLE factures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    abonnement_id UUID NOT NULL REFERENCES abonnements(id) ON DELETE RESTRICT,
    numero_facture VARCHAR(60) NOT NULL UNIQUE,
    montant NUMERIC(12,2) NOT NULL,
    date_emission DATE NOT NULL DEFAULT CURRENT_DATE,
    statut VARCHAR(20) NOT NULL,
    CONSTRAINT ck_factures_montant CHECK (montant >= 0),
    CONSTRAINT ck_factures_statut CHECK (statut IN ('BROUILLON', 'EMISE', 'PAYEE', 'EN_RETARD', 'ANNULEE'))
);

-- 9. JOURNAL D'AUDIT ET RÔLES DE LA PLATEFORME
CREATE TABLE journal_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entreprise_id UUID NULL REFERENCES entreprises(id) ON DELETE SET NULL,
    acteur_utilisateur_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE RESTRICT,
    action VARCHAR(120) NOT NULL,
    type_entite VARCHAR(80) NOT NULL,
    entite_id UUID,
    cree_le TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE roles_plateforme (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE roles_plateforme_utilisateurs (
    utilisateur_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    role_plateforme_id UUID NOT NULL REFERENCES roles_plateforme(id) ON DELETE RESTRICT,
    PRIMARY KEY (utilisateur_id, role_plateforme_id)
);

-- 10. INDEX UTILES
CREATE INDEX idx_membres_entreprise_entreprise ON membres_entreprise(entreprise_id);
CREATE INDEX idx_ventes_entreprise_date ON ventes(entreprise_id, date_vente);
CREATE INDEX idx_achats_entreprise_date ON achats(entreprise_id, date_achat);
CREATE INDEX idx_produits_entreprise_nom ON produits(entreprise_id, nom);
CREATE INDEX idx_mouvements_entreprise_date ON mouvements_stock(entreprise_id, cree_le);
CREATE INDEX idx_taches_entreprise_statut ON taches(entreprise_id, statut);
CREATE INDEX idx_audit_entreprise_date ON journal_audit(entreprise_id, cree_le);

COMMIT;

-- IMPORTANT : les valeurs d'état et de priorité sont des conventions initiales.
-- Les adapter aux valeurs réellement utilisées par l'application.
-- Les commentaires et l'historique doivent aussi vérifier que le membre
-- référencé appartient à la même entreprise que la tâche (contrôle applicatif
-- ou ajout ultérieur de clés étrangères composites).
