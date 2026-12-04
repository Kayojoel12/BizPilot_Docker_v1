--
-- PostgreSQL database dump
--

\restrict l2u64hode4Mx4e5FJQ61qAEwnVadXnmxfxD35WlhpkIveAIHkvhaRPkVUc6ecUo

-- Dumped from database version 16.16
-- Dumped by pg_dump version 16.16

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: abonnements; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.abonnements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    code_offre character varying(50) NOT NULL,
    statut character varying(20) NOT NULL,
    date_debut date NOT NULL,
    date_fin date,
    CONSTRAINT ck_abonnements_dates CHECK (((date_fin IS NULL) OR (date_fin >= date_debut))),
    CONSTRAINT ck_abonnements_statut CHECK (((statut)::text = ANY ((ARRAY['ESSAI'::character varying, 'ACTIF'::character varying, 'SUSPENDU'::character varying, 'RESILIE'::character varying, 'EXPIRE'::character varying])::text[])))
);


ALTER TABLE public.abonnements OWNER TO bizpilot_user;

--
-- Name: achats; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.achats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    fournisseur_id uuid NOT NULL,
    cree_par_membre_id uuid NOT NULL,
    date_achat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    montant_total numeric(12,2) DEFAULT 0 NOT NULL,
    statut character varying(20) DEFAULT 'BROUILLON'::character varying NOT NULL,
    CONSTRAINT ck_achats_montant CHECK ((montant_total >= (0)::numeric)),
    CONSTRAINT ck_achats_statut CHECK (((statut)::text = ANY ((ARRAY['BROUILLON'::character varying, 'VALIDE'::character varying, 'ANNULE'::character varying])::text[])))
);


ALTER TABLE public.achats OWNER TO bizpilot_user;

--
-- Name: alembic_version; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);


ALTER TABLE public.alembic_version OWNER TO bizpilot_user;

--
-- Name: clients; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.clients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    nom character varying(180) NOT NULL,
    telephone character varying(30),
    email character varying(255)
);


ALTER TABLE public.clients OWNER TO bizpilot_user;

--
-- Name: commentaires_taches; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.commentaires_taches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tache_id uuid NOT NULL,
    auteur_membre_id uuid NOT NULL,
    contenu text NOT NULL,
    cree_le timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.commentaires_taches OWNER TO bizpilot_user;

--
-- Name: depenses; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.depenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    creee_par_membre_id uuid NOT NULL,
    libelle character varying(180) NOT NULL,
    montant numeric(12,2) NOT NULL,
    date_depense date DEFAULT CURRENT_DATE NOT NULL,
    CONSTRAINT ck_depenses_montant CHECK ((montant >= (0)::numeric))
);


ALTER TABLE public.depenses OWNER TO bizpilot_user;

--
-- Name: entreprises; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.entreprises (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom character varying(180) NOT NULL,
    secteur character varying(100),
    adresse text,
    telephone character varying(30),
    devise character(3) DEFAULT 'MAD'::bpchar NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.entreprises OWNER TO bizpilot_user;

--
-- Name: factures; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.factures (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    abonnement_id uuid NOT NULL,
    numero_facture character varying(60) NOT NULL,
    montant numeric(12,2) NOT NULL,
    date_emission date DEFAULT CURRENT_DATE NOT NULL,
    statut character varying(20) NOT NULL,
    CONSTRAINT ck_factures_montant CHECK ((montant >= (0)::numeric)),
    CONSTRAINT ck_factures_statut CHECK (((statut)::text = ANY ((ARRAY['BROUILLON'::character varying, 'EMISE'::character varying, 'PAYEE'::character varying, 'EN_RETARD'::character varying, 'ANNULEE'::character varying])::text[])))
);


ALTER TABLE public.factures OWNER TO bizpilot_user;

--
-- Name: fournisseurs; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.fournisseurs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    nom character varying(180) NOT NULL,
    telephone character varying(30),
    email character varying(255)
);


ALTER TABLE public.fournisseurs OWNER TO bizpilot_user;

--
-- Name: historique_taches; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.historique_taches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tache_id uuid NOT NULL,
    modifie_par_membre_id uuid NOT NULL,
    ancien_statut character varying(20),
    nouveau_statut character varying(20) NOT NULL,
    modifie_le timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.historique_taches OWNER TO bizpilot_user;

--
-- Name: journal_audit; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.journal_audit (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid,
    acteur_utilisateur_id uuid NOT NULL,
    action character varying(120) NOT NULL,
    type_entite character varying(80) NOT NULL,
    entite_id uuid,
    cree_le timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.journal_audit OWNER TO bizpilot_user;

--
-- Name: lignes_achat; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.lignes_achat (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    achat_id uuid NOT NULL,
    produit_id uuid NOT NULL,
    quantite numeric(12,3) NOT NULL,
    cout_unitaire numeric(12,2) NOT NULL,
    CONSTRAINT ck_lignes_achat_cout CHECK ((cout_unitaire >= (0)::numeric)),
    CONSTRAINT ck_lignes_achat_quantite CHECK ((quantite > (0)::numeric))
);


ALTER TABLE public.lignes_achat OWNER TO bizpilot_user;

--
-- Name: lignes_vente; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.lignes_vente (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    vente_id uuid NOT NULL,
    produit_id uuid NOT NULL,
    quantite numeric(12,3) NOT NULL,
    prix_unitaire numeric(12,2) NOT NULL,
    total_ligne numeric(12,2) NOT NULL,
    CONSTRAINT ck_lignes_vente_prix CHECK ((prix_unitaire >= (0)::numeric)),
    CONSTRAINT ck_lignes_vente_quantite CHECK ((quantite > (0)::numeric)),
    CONSTRAINT ck_lignes_vente_total CHECK ((total_ligne >= (0)::numeric))
);


ALTER TABLE public.lignes_vente OWNER TO bizpilot_user;

--
-- Name: membres_entreprise; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.membres_entreprise (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    utilisateur_id uuid NOT NULL,
    entreprise_id uuid NOT NULL,
    role_id uuid NOT NULL,
    service_id uuid,
    poste_id uuid,
    statut character varying(20) DEFAULT 'ACTIF'::character varying NOT NULL,
    CONSTRAINT ck_membres_statut CHECK (((statut)::text = ANY ((ARRAY['INVITE'::character varying, 'ACTIF'::character varying, 'SUSPENDU'::character varying, 'RETIRE'::character varying])::text[])))
);


ALTER TABLE public.membres_entreprise OWNER TO bizpilot_user;

--
-- Name: mouvements_stock; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.mouvements_stock (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    produit_id uuid NOT NULL,
    membre_id uuid NOT NULL,
    type character varying(20) NOT NULL,
    quantite numeric(12,3) NOT NULL,
    cree_le timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_mouvements_quantite CHECK ((quantite > (0)::numeric)),
    CONSTRAINT ck_mouvements_type CHECK (((type)::text = ANY ((ARRAY['ENTREE'::character varying, 'SORTIE'::character varying, 'AJUSTEMENT'::character varying])::text[])))
);


ALTER TABLE public.mouvements_stock OWNER TO bizpilot_user;

--
-- Name: permissions; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(100) NOT NULL,
    description text
);


ALTER TABLE public.permissions OWNER TO bizpilot_user;

--
-- Name: postes; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.postes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    service_id uuid NOT NULL,
    intitule character varying(120) NOT NULL
);


ALTER TABLE public.postes OWNER TO bizpilot_user;

--
-- Name: produits; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.produits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    reference character varying(80),
    nom character varying(180) NOT NULL,
    prix_unitaire numeric(12,2) DEFAULT 0 NOT NULL,
    quantite_stock numeric(12,3) DEFAULT 0 NOT NULL,
    seuil_alerte numeric(12,3) DEFAULT 0 NOT NULL,
    CONSTRAINT ck_produits_prix CHECK ((prix_unitaire >= (0)::numeric)),
    CONSTRAINT ck_produits_seuil CHECK ((seuil_alerte >= (0)::numeric)),
    CONSTRAINT ck_produits_stock CHECK ((quantite_stock >= (0)::numeric))
);


ALTER TABLE public.produits OWNER TO bizpilot_user;

--
-- Name: roles_entreprise; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.roles_entreprise (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    nom character varying(80) NOT NULL,
    est_systeme boolean DEFAULT false NOT NULL
);


ALTER TABLE public.roles_entreprise OWNER TO bizpilot_user;

--
-- Name: roles_permissions; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.roles_permissions (
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);


ALTER TABLE public.roles_permissions OWNER TO bizpilot_user;

--
-- Name: roles_plateforme; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.roles_plateforme (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom character varying(80) NOT NULL
);


ALTER TABLE public.roles_plateforme OWNER TO bizpilot_user;

--
-- Name: roles_plateforme_utilisateurs; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.roles_plateforme_utilisateurs (
    utilisateur_id uuid NOT NULL,
    role_plateforme_id uuid NOT NULL
);


ALTER TABLE public.roles_plateforme_utilisateurs OWNER TO bizpilot_user;

--
-- Name: services; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    nom character varying(120) NOT NULL,
    responsable_membre_id uuid
);


ALTER TABLE public.services OWNER TO bizpilot_user;

--
-- Name: taches; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.taches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    assignee_par_membre_id uuid NOT NULL,
    assignee_a_membre_id uuid NOT NULL,
    titre character varying(180) NOT NULL,
    priorite character varying(20) DEFAULT 'NORMALE'::character varying NOT NULL,
    statut character varying(20) DEFAULT 'A_FAIRE'::character varying NOT NULL,
    date_limite date,
    CONSTRAINT ck_taches_priorite CHECK (((priorite)::text = ANY ((ARRAY['BASSE'::character varying, 'NORMALE'::character varying, 'HAUTE'::character varying, 'URGENTE'::character varying])::text[]))),
    CONSTRAINT ck_taches_statut CHECK (((statut)::text = ANY ((ARRAY['A_FAIRE'::character varying, 'EN_COURS'::character varying, 'TERMINEE'::character varying, 'BLOQUEE'::character varying])::text[])))
);


ALTER TABLE public.taches OWNER TO bizpilot_user;

--
-- Name: utilisateurs; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.utilisateurs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.utilisateurs OWNER TO bizpilot_user;

--
-- Name: ventes; Type: TABLE; Schema: public; Owner: bizpilot_user
--

CREATE TABLE public.ventes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise_id uuid NOT NULL,
    client_id uuid,
    creee_par_membre_id uuid NOT NULL,
    date_vente timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    montant_total numeric(12,2) DEFAULT 0 NOT NULL,
    statut character varying(20) DEFAULT 'BROUILLON'::character varying NOT NULL,
    CONSTRAINT ck_ventes_montant CHECK ((montant_total >= (0)::numeric)),
    CONSTRAINT ck_ventes_statut CHECK (((statut)::text = ANY ((ARRAY['BROUILLON'::character varying, 'VALIDEE'::character varying, 'ANNULEE'::character varying])::text[])))
);


ALTER TABLE public.ventes OWNER TO bizpilot_user;

--
-- Data for Name: abonnements; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.abonnements (id, entreprise_id, code_offre, statut, date_debut, date_fin) FROM stdin;
\.


--
-- Data for Name: achats; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.achats (id, entreprise_id, fournisseur_id, cree_par_membre_id, date_achat, montant_total, statut) FROM stdin;
\.


--
-- Data for Name: alembic_version; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.alembic_version (version_num) FROM stdin;
31e2142a6bcb
\.


--
-- Data for Name: clients; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.clients (id, entreprise_id, nom, telephone, email) FROM stdin;
\.


--
-- Data for Name: commentaires_taches; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.commentaires_taches (id, tache_id, auteur_membre_id, contenu, cree_le) FROM stdin;
\.


--
-- Data for Name: depenses; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.depenses (id, entreprise_id, creee_par_membre_id, libelle, montant, date_depense) FROM stdin;
\.


--
-- Data for Name: entreprises; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.entreprises (id, nom, secteur, adresse, telephone, devise, created_at) FROM stdin;
32a66a13-53b8-45e5-ae39-00dcb132e935	Ma première entreprise	Commerce	Rabat, Maroc	+212600000000	MAD	2026-11-21 23:58:50.527998+00
\.


--
-- Data for Name: factures; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.factures (id, abonnement_id, numero_facture, montant, date_emission, statut) FROM stdin;
\.


--
-- Data for Name: fournisseurs; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.fournisseurs (id, entreprise_id, nom, telephone, email) FROM stdin;
\.


--
-- Data for Name: historique_taches; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.historique_taches (id, tache_id, modifie_par_membre_id, ancien_statut, nouveau_statut, modifie_le) FROM stdin;
\.


--
-- Data for Name: journal_audit; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.journal_audit (id, entreprise_id, acteur_utilisateur_id, action, type_entite, entite_id, cree_le) FROM stdin;
\.


--
-- Data for Name: lignes_achat; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.lignes_achat (id, achat_id, produit_id, quantite, cout_unitaire) FROM stdin;
\.


--
-- Data for Name: lignes_vente; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.lignes_vente (id, vente_id, produit_id, quantite, prix_unitaire, total_ligne) FROM stdin;
\.


--
-- Data for Name: membres_entreprise; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.membres_entreprise (id, utilisateur_id, entreprise_id, role_id, service_id, poste_id, statut) FROM stdin;
a8719c69-1df0-42ae-b8a2-3793c0334845	910a1404-29ae-4be0-a716-d595082fc6e0	32a66a13-53b8-45e5-ae39-00dcb132e935	77779585-13f7-4767-88ff-501c9e0b00e2	17839185-c6a9-40c7-8c7d-528847867b7b	45853f2f-aa19-4ac6-aa0e-a6cabfae8047	ACTIF
\.


--
-- Data for Name: mouvements_stock; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.mouvements_stock (id, entreprise_id, produit_id, membre_id, type, quantite, cree_le) FROM stdin;
\.


--
-- Data for Name: permissions; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.permissions (id, code, description) FROM stdin;
6de6635f-3e35-4576-9836-413b1cbefb83	entreprise.lire	Consulter les informations de l'entreprise
13dfb0f2-14b4-4f51-84b9-96b76e2d88ac	entreprise.modifier	Modifier les informations de l'entreprise
729aa13b-9ee4-4502-b92d-7fa78ece66ea	membre.lire	Consulter les membres
42f14326-56c2-4e1c-990a-817da3786d38	membre.inviter	Inviter un membre
e28a984f-ab39-468b-824e-75d09d3dab2c	membre.modifier	Modifier un membre
f69324a4-5915-4c90-88f1-0e51d15b1c20	membre.supprimer	Retirer un membre
b1cdbfcf-5e73-4d9c-a6ec-ff5c5ec1a765	role.lire	Consulter les rôles
cdbf4beb-1b0d-4e7a-9f49-55059dbc39bc	role.creer	Créer un rôle
154324b4-2ff9-46b4-9d2a-741d5c448427	role.modifier	Modifier un rôle
75513019-4695-4aca-b372-5f97048b6888	role.supprimer	Supprimer un rôle
afe524c3-ab1f-4fa2-9e58-20a2a0e5e70c	service.lire	Consulter les services
92dc68a8-08c4-42fc-861f-11b99a6b5c64	service.creer	Créer un service
e3871ed5-b4ee-43b1-a89f-ae4469a76a4b	service.modifier	Modifier un service
9f4b2199-4025-42ad-a447-f6af7401ca6a	service.supprimer	Supprimer un service
7c14e886-9789-44b3-a200-a0a049d0ef43	produit.lire	Consulter les produits
6158aa9d-56fb-498f-a68f-1f372515087b	produit.creer	Créer un produit
1b9ec6e7-3200-4cc2-95ac-bd75d65554b0	produit.modifier	Modifier un produit
c9c3ee03-ff92-45ad-a614-d930ab17bff1	produit.supprimer	Supprimer un produit
309c308c-a35d-4a84-87b6-0153195e3618	stock.lire	Consulter le stock
6003afcb-f7c8-403b-aa82-f159aa111afa	stock.entree	Enregistrer une entrée de stock
a7c38490-11d2-4b05-9178-f1f9d21e5de1	stock.sortie	Enregistrer une sortie de stock
d41aef72-20fd-4bec-b98b-3660ef81d9ec	stock.ajuster	Ajuster le stock
1ad73d74-10ec-429f-aee0-bc60e26d5249	vente.lire	Consulter les ventes
263b9195-2c65-49f8-8fb2-56bb054f6424	vente.creer	Créer une vente
e724c2d2-f282-4aba-ae9f-9b1990bb6fde	vente.modifier	Modifier une vente
3a948c94-be4d-464e-8fa1-ec245c069f3f	vente.annuler	Annuler une vente
cd3bb518-2518-47ba-befd-13bea5ac272a	achat.lire	Consulter les achats
96e16d02-2ef1-42d0-a325-32870a335795	achat.creer	Créer un achat
42771aff-36ed-43b7-ab6a-8d1197b14624	achat.modifier	Modifier un achat
817362d0-e254-4e9a-a931-d63f96be113a	achat.annuler	Annuler un achat
c9bfa0d5-ade2-415d-9f18-779079dae27e	depense.lire	Consulter les dépenses
f3bf5203-3650-4aba-8156-8f391543f62c	depense.creer	Créer une dépense
f697426e-3b6a-489a-b632-aea3e24aaaea	depense.modifier	Modifier une dépense
918c9b16-c51d-4cb1-9915-3e2d8c788f21	depense.supprimer	Supprimer une dépense
b375501c-f35b-4901-bc52-6b9923c2b8f4	tache.lire	Consulter les tâches
208fc4ec-635c-4abb-9160-5be8adf9891d	tache.creer	Créer une tâche
7622a9fe-3cc2-49db-b40f-7d4c99f33665	tache.modifier	Modifier une tâche
26fd940d-b5ac-4b09-b4d7-73a83f142cf6	tache.supprimer	Supprimer une tâche
d9c089aa-3aaa-4354-b328-4b1001b89f31	poste.lire	Consulter les postes
3bd45aef-cc4a-45db-b403-1b5f9d4e4a6a	poste.creer	Créer un poste
0b9d2085-932e-47ce-9e07-f845a09f2588	poste.modifier	Modifier un poste
aacd43d6-b57c-4fc4-b02a-bbc4ce8c193a	poste.supprimer	Supprimer un poste
\.


--
-- Data for Name: postes; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.postes (id, entreprise_id, service_id, intitule) FROM stdin;
45853f2f-aa19-4ac6-aa0e-a6cabfae8047	32a66a13-53b8-45e5-ae39-00dcb132e935	17839185-c6a9-40c7-8c7d-528847867b7b	Développeur Full Stack
\.


--
-- Data for Name: produits; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.produits (id, entreprise_id, reference, nom, prix_unitaire, quantite_stock, seuil_alerte) FROM stdin;
\.


--
-- Data for Name: roles_entreprise; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.roles_entreprise (id, entreprise_id, nom, est_systeme) FROM stdin;
77779585-13f7-4767-88ff-501c9e0b00e2	32a66a13-53b8-45e5-ae39-00dcb132e935	PROPRIETAIRE	t
\.


--
-- Data for Name: roles_permissions; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.roles_permissions (role_id, permission_id) FROM stdin;
77779585-13f7-4767-88ff-501c9e0b00e2	6de6635f-3e35-4576-9836-413b1cbefb83
77779585-13f7-4767-88ff-501c9e0b00e2	13dfb0f2-14b4-4f51-84b9-96b76e2d88ac
77779585-13f7-4767-88ff-501c9e0b00e2	729aa13b-9ee4-4502-b92d-7fa78ece66ea
77779585-13f7-4767-88ff-501c9e0b00e2	42f14326-56c2-4e1c-990a-817da3786d38
77779585-13f7-4767-88ff-501c9e0b00e2	e28a984f-ab39-468b-824e-75d09d3dab2c
77779585-13f7-4767-88ff-501c9e0b00e2	f69324a4-5915-4c90-88f1-0e51d15b1c20
77779585-13f7-4767-88ff-501c9e0b00e2	b1cdbfcf-5e73-4d9c-a6ec-ff5c5ec1a765
77779585-13f7-4767-88ff-501c9e0b00e2	cdbf4beb-1b0d-4e7a-9f49-55059dbc39bc
77779585-13f7-4767-88ff-501c9e0b00e2	154324b4-2ff9-46b4-9d2a-741d5c448427
77779585-13f7-4767-88ff-501c9e0b00e2	75513019-4695-4aca-b372-5f97048b6888
77779585-13f7-4767-88ff-501c9e0b00e2	afe524c3-ab1f-4fa2-9e58-20a2a0e5e70c
77779585-13f7-4767-88ff-501c9e0b00e2	92dc68a8-08c4-42fc-861f-11b99a6b5c64
77779585-13f7-4767-88ff-501c9e0b00e2	e3871ed5-b4ee-43b1-a89f-ae4469a76a4b
77779585-13f7-4767-88ff-501c9e0b00e2	9f4b2199-4025-42ad-a447-f6af7401ca6a
77779585-13f7-4767-88ff-501c9e0b00e2	7c14e886-9789-44b3-a200-a0a049d0ef43
77779585-13f7-4767-88ff-501c9e0b00e2	6158aa9d-56fb-498f-a68f-1f372515087b
77779585-13f7-4767-88ff-501c9e0b00e2	1b9ec6e7-3200-4cc2-95ac-bd75d65554b0
77779585-13f7-4767-88ff-501c9e0b00e2	c9c3ee03-ff92-45ad-a614-d930ab17bff1
77779585-13f7-4767-88ff-501c9e0b00e2	309c308c-a35d-4a84-87b6-0153195e3618
77779585-13f7-4767-88ff-501c9e0b00e2	6003afcb-f7c8-403b-aa82-f159aa111afa
77779585-13f7-4767-88ff-501c9e0b00e2	a7c38490-11d2-4b05-9178-f1f9d21e5de1
77779585-13f7-4767-88ff-501c9e0b00e2	d41aef72-20fd-4bec-b98b-3660ef81d9ec
77779585-13f7-4767-88ff-501c9e0b00e2	1ad73d74-10ec-429f-aee0-bc60e26d5249
77779585-13f7-4767-88ff-501c9e0b00e2	263b9195-2c65-49f8-8fb2-56bb054f6424
77779585-13f7-4767-88ff-501c9e0b00e2	e724c2d2-f282-4aba-ae9f-9b1990bb6fde
77779585-13f7-4767-88ff-501c9e0b00e2	3a948c94-be4d-464e-8fa1-ec245c069f3f
77779585-13f7-4767-88ff-501c9e0b00e2	cd3bb518-2518-47ba-befd-13bea5ac272a
77779585-13f7-4767-88ff-501c9e0b00e2	96e16d02-2ef1-42d0-a325-32870a335795
77779585-13f7-4767-88ff-501c9e0b00e2	42771aff-36ed-43b7-ab6a-8d1197b14624
77779585-13f7-4767-88ff-501c9e0b00e2	817362d0-e254-4e9a-a931-d63f96be113a
77779585-13f7-4767-88ff-501c9e0b00e2	c9bfa0d5-ade2-415d-9f18-779079dae27e
77779585-13f7-4767-88ff-501c9e0b00e2	f3bf5203-3650-4aba-8156-8f391543f62c
77779585-13f7-4767-88ff-501c9e0b00e2	f697426e-3b6a-489a-b632-aea3e24aaaea
77779585-13f7-4767-88ff-501c9e0b00e2	918c9b16-c51d-4cb1-9915-3e2d8c788f21
77779585-13f7-4767-88ff-501c9e0b00e2	b375501c-f35b-4901-bc52-6b9923c2b8f4
77779585-13f7-4767-88ff-501c9e0b00e2	208fc4ec-635c-4abb-9160-5be8adf9891d
77779585-13f7-4767-88ff-501c9e0b00e2	7622a9fe-3cc2-49db-b40f-7d4c99f33665
77779585-13f7-4767-88ff-501c9e0b00e2	26fd940d-b5ac-4b09-b4d7-73a83f142cf6
77779585-13f7-4767-88ff-501c9e0b00e2	d9c089aa-3aaa-4354-b328-4b1001b89f31
77779585-13f7-4767-88ff-501c9e0b00e2	3bd45aef-cc4a-45db-b403-1b5f9d4e4a6a
77779585-13f7-4767-88ff-501c9e0b00e2	0b9d2085-932e-47ce-9e07-f845a09f2588
77779585-13f7-4767-88ff-501c9e0b00e2	aacd43d6-b57c-4fc4-b02a-bbc4ce8c193a
\.


--
-- Data for Name: roles_plateforme; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.roles_plateforme (id, nom) FROM stdin;
\.


--
-- Data for Name: roles_plateforme_utilisateurs; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.roles_plateforme_utilisateurs (utilisateur_id, role_plateforme_id) FROM stdin;
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.services (id, entreprise_id, nom, responsable_membre_id) FROM stdin;
17839185-c6a9-40c7-8c7d-528847867b7b	32a66a13-53b8-45e5-ae39-00dcb132e935	Informatique	\N
\.


--
-- Data for Name: taches; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.taches (id, entreprise_id, assignee_par_membre_id, assignee_a_membre_id, titre, priorite, statut, date_limite) FROM stdin;
\.


--
-- Data for Name: utilisateurs; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.utilisateurs (id, email, password_hash, created_at) FROM stdin;
910a1404-29ae-4be0-a716-d595082fc6e0	test@bizpilot.local	$argon2id$v=19$m=65536,t=3,p=4$FpM8bt8kze44h7/L12PUig$9ANXgVFeLVtEw7ByWCCvtds21E0Gd5ul1B7yGtOZzD0	2026-11-21 21:46:05.891396+00
4389ddf0-5746-4d68-a484-cfaf92a8da1f	employe@bizpilot.local	$argon2id$v=19$m=65536,t=3,p=4$At8IOhqfqq5+zh+CuEVc/w$e1KqL7O+ROyTADl9SHoBjVfNPKUTlEIeoo7mscZz7MI	2026-11-22 00:26:06.425886+00
8e2dabc7-8d7d-465b-87d7-71f538797585	test.temp@bizpilot.local	$argon2id$v=19$m=65536,t=3,p=4$4M1yxItDRPsb42Rp7MTefw$9TBAZx+Wua+MWhD3NoSabh0LnxTXzojiEREkobTud0g	2026-11-24 10:14:49.524037+00
\.


--
-- Data for Name: ventes; Type: TABLE DATA; Schema: public; Owner: bizpilot_user
--

COPY public.ventes (id, entreprise_id, client_id, creee_par_membre_id, date_vente, montant_total, statut) FROM stdin;
\.


--
-- Name: abonnements abonnements_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.abonnements
    ADD CONSTRAINT abonnements_pkey PRIMARY KEY (id);


--
-- Name: achats achats_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.achats
    ADD CONSTRAINT achats_pkey PRIMARY KEY (id);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: clients clients_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_pkey PRIMARY KEY (id);


--
-- Name: commentaires_taches commentaires_taches_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.commentaires_taches
    ADD CONSTRAINT commentaires_taches_pkey PRIMARY KEY (id);


--
-- Name: depenses depenses_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.depenses
    ADD CONSTRAINT depenses_pkey PRIMARY KEY (id);


--
-- Name: entreprises entreprises_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.entreprises
    ADD CONSTRAINT entreprises_pkey PRIMARY KEY (id);


--
-- Name: factures factures_numero_facture_key; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.factures
    ADD CONSTRAINT factures_numero_facture_key UNIQUE (numero_facture);


--
-- Name: factures factures_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.factures
    ADD CONSTRAINT factures_pkey PRIMARY KEY (id);


--
-- Name: fournisseurs fournisseurs_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.fournisseurs
    ADD CONSTRAINT fournisseurs_pkey PRIMARY KEY (id);


--
-- Name: historique_taches historique_taches_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.historique_taches
    ADD CONSTRAINT historique_taches_pkey PRIMARY KEY (id);


--
-- Name: journal_audit journal_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.journal_audit
    ADD CONSTRAINT journal_audit_pkey PRIMARY KEY (id);


--
-- Name: lignes_achat lignes_achat_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.lignes_achat
    ADD CONSTRAINT lignes_achat_pkey PRIMARY KEY (id);


--
-- Name: lignes_vente lignes_vente_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.lignes_vente
    ADD CONSTRAINT lignes_vente_pkey PRIMARY KEY (id);


--
-- Name: membres_entreprise membres_entreprise_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT membres_entreprise_pkey PRIMARY KEY (id);


--
-- Name: mouvements_stock mouvements_stock_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.mouvements_stock
    ADD CONSTRAINT mouvements_stock_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_code_key; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_code_key UNIQUE (code);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: postes postes_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.postes
    ADD CONSTRAINT postes_pkey PRIMARY KEY (id);


--
-- Name: produits produits_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.produits
    ADD CONSTRAINT produits_pkey PRIMARY KEY (id);


--
-- Name: roles_entreprise roles_entreprise_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_entreprise
    ADD CONSTRAINT roles_entreprise_pkey PRIMARY KEY (id);


--
-- Name: roles_permissions roles_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_permissions
    ADD CONSTRAINT roles_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: roles_plateforme roles_plateforme_nom_key; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_plateforme
    ADD CONSTRAINT roles_plateforme_nom_key UNIQUE (nom);


--
-- Name: roles_plateforme roles_plateforme_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_plateforme
    ADD CONSTRAINT roles_plateforme_pkey PRIMARY KEY (id);


--
-- Name: roles_plateforme_utilisateurs roles_plateforme_utilisateurs_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_plateforme_utilisateurs
    ADD CONSTRAINT roles_plateforme_utilisateurs_pkey PRIMARY KEY (utilisateur_id, role_plateforme_id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- Name: taches taches_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.taches
    ADD CONSTRAINT taches_pkey PRIMARY KEY (id);


--
-- Name: clients uq_clients_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT uq_clients_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: fournisseurs uq_fournisseurs_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.fournisseurs
    ADD CONSTRAINT uq_fournisseurs_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: membres_entreprise uq_membre_utilisateur_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT uq_membre_utilisateur_entreprise UNIQUE (entreprise_id, utilisateur_id);


--
-- Name: membres_entreprise uq_membres_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT uq_membres_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: postes uq_postes_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.postes
    ADD CONSTRAINT uq_postes_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: produits uq_produits_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.produits
    ADD CONSTRAINT uq_produits_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: produits uq_produits_reference_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.produits
    ADD CONSTRAINT uq_produits_reference_entreprise UNIQUE (entreprise_id, reference);


--
-- Name: roles_entreprise uq_roles_entreprise_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_entreprise
    ADD CONSTRAINT uq_roles_entreprise_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: roles_entreprise uq_roles_entreprise_nom; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_entreprise
    ADD CONSTRAINT uq_roles_entreprise_nom UNIQUE (entreprise_id, nom);


--
-- Name: services uq_services_id_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT uq_services_id_entreprise UNIQUE (id, entreprise_id);


--
-- Name: services uq_services_nom_entreprise; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT uq_services_nom_entreprise UNIQUE (entreprise_id, nom);


--
-- Name: utilisateurs utilisateurs_email_key; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.utilisateurs
    ADD CONSTRAINT utilisateurs_email_key UNIQUE (email);


--
-- Name: utilisateurs utilisateurs_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.utilisateurs
    ADD CONSTRAINT utilisateurs_pkey PRIMARY KEY (id);


--
-- Name: ventes ventes_pkey; Type: CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.ventes
    ADD CONSTRAINT ventes_pkey PRIMARY KEY (id);


--
-- Name: idx_achats_entreprise_date; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_achats_entreprise_date ON public.achats USING btree (entreprise_id, date_achat);


--
-- Name: idx_audit_entreprise_date; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_audit_entreprise_date ON public.journal_audit USING btree (entreprise_id, cree_le);


--
-- Name: idx_clients_entreprise_nom; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_clients_entreprise_nom ON public.clients USING btree (entreprise_id, nom);


--
-- Name: idx_depenses_entreprise_date; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_depenses_entreprise_date ON public.depenses USING btree (entreprise_id, date_depense);


--
-- Name: idx_factures_abonnement_date; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_factures_abonnement_date ON public.factures USING btree (abonnement_id, date_emission);


--
-- Name: idx_fournisseurs_entreprise_nom; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_fournisseurs_entreprise_nom ON public.fournisseurs USING btree (entreprise_id, nom);


--
-- Name: idx_lignes_achat_achat; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_lignes_achat_achat ON public.lignes_achat USING btree (achat_id);


--
-- Name: idx_lignes_vente_vente; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_lignes_vente_vente ON public.lignes_vente USING btree (vente_id);


--
-- Name: idx_membres_entreprise_entreprise; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_membres_entreprise_entreprise ON public.membres_entreprise USING btree (entreprise_id);


--
-- Name: idx_mouvements_entreprise_date; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_mouvements_entreprise_date ON public.mouvements_stock USING btree (entreprise_id, cree_le);


--
-- Name: idx_produits_entreprise_nom; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_produits_entreprise_nom ON public.produits USING btree (entreprise_id, nom);


--
-- Name: idx_taches_entreprise_statut; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_taches_entreprise_statut ON public.taches USING btree (entreprise_id, statut);


--
-- Name: idx_ventes_entreprise_date; Type: INDEX; Schema: public; Owner: bizpilot_user
--

CREATE INDEX idx_ventes_entreprise_date ON public.ventes USING btree (entreprise_id, date_vente);


--
-- Name: abonnements abonnements_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.abonnements
    ADD CONSTRAINT abonnements_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: achats achats_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.achats
    ADD CONSTRAINT achats_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: clients clients_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: commentaires_taches commentaires_taches_auteur_membre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.commentaires_taches
    ADD CONSTRAINT commentaires_taches_auteur_membre_id_fkey FOREIGN KEY (auteur_membre_id) REFERENCES public.membres_entreprise(id) ON DELETE RESTRICT;


--
-- Name: commentaires_taches commentaires_taches_tache_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.commentaires_taches
    ADD CONSTRAINT commentaires_taches_tache_id_fkey FOREIGN KEY (tache_id) REFERENCES public.taches(id) ON DELETE CASCADE;


--
-- Name: depenses depenses_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.depenses
    ADD CONSTRAINT depenses_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: factures factures_abonnement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.factures
    ADD CONSTRAINT factures_abonnement_id_fkey FOREIGN KEY (abonnement_id) REFERENCES public.abonnements(id) ON DELETE RESTRICT;


--
-- Name: achats fk_achats_fournisseur_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.achats
    ADD CONSTRAINT fk_achats_fournisseur_entreprise FOREIGN KEY (fournisseur_id, entreprise_id) REFERENCES public.fournisseurs(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: achats fk_achats_membre_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.achats
    ADD CONSTRAINT fk_achats_membre_entreprise FOREIGN KEY (cree_par_membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: depenses fk_depenses_membre_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.depenses
    ADD CONSTRAINT fk_depenses_membre_entreprise FOREIGN KEY (creee_par_membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: membres_entreprise fk_membres_poste_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT fk_membres_poste_entreprise FOREIGN KEY (poste_id, entreprise_id) REFERENCES public.postes(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: membres_entreprise fk_membres_role_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT fk_membres_role_entreprise FOREIGN KEY (role_id, entreprise_id) REFERENCES public.roles_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: membres_entreprise fk_membres_service_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT fk_membres_service_entreprise FOREIGN KEY (service_id, entreprise_id) REFERENCES public.services(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: mouvements_stock fk_mouvements_membre_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.mouvements_stock
    ADD CONSTRAINT fk_mouvements_membre_entreprise FOREIGN KEY (membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: mouvements_stock fk_mouvements_produit_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.mouvements_stock
    ADD CONSTRAINT fk_mouvements_produit_entreprise FOREIGN KEY (produit_id, entreprise_id) REFERENCES public.produits(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: postes fk_postes_service_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.postes
    ADD CONSTRAINT fk_postes_service_entreprise FOREIGN KEY (service_id, entreprise_id) REFERENCES public.services(id, entreprise_id) ON DELETE CASCADE;


--
-- Name: services fk_services_responsable_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT fk_services_responsable_entreprise FOREIGN KEY (responsable_membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id);


--
-- Name: taches fk_taches_auteur_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.taches
    ADD CONSTRAINT fk_taches_auteur_entreprise FOREIGN KEY (assignee_par_membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: taches fk_taches_destinataire_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.taches
    ADD CONSTRAINT fk_taches_destinataire_entreprise FOREIGN KEY (assignee_a_membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: ventes fk_ventes_client_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.ventes
    ADD CONSTRAINT fk_ventes_client_entreprise FOREIGN KEY (client_id, entreprise_id) REFERENCES public.clients(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: ventes fk_ventes_membre_entreprise; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.ventes
    ADD CONSTRAINT fk_ventes_membre_entreprise FOREIGN KEY (creee_par_membre_id, entreprise_id) REFERENCES public.membres_entreprise(id, entreprise_id) ON DELETE RESTRICT;


--
-- Name: fournisseurs fournisseurs_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.fournisseurs
    ADD CONSTRAINT fournisseurs_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: historique_taches historique_taches_modifie_par_membre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.historique_taches
    ADD CONSTRAINT historique_taches_modifie_par_membre_id_fkey FOREIGN KEY (modifie_par_membre_id) REFERENCES public.membres_entreprise(id) ON DELETE RESTRICT;


--
-- Name: historique_taches historique_taches_tache_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.historique_taches
    ADD CONSTRAINT historique_taches_tache_id_fkey FOREIGN KEY (tache_id) REFERENCES public.taches(id) ON DELETE CASCADE;


--
-- Name: journal_audit journal_audit_acteur_utilisateur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.journal_audit
    ADD CONSTRAINT journal_audit_acteur_utilisateur_id_fkey FOREIGN KEY (acteur_utilisateur_id) REFERENCES public.utilisateurs(id) ON DELETE RESTRICT;


--
-- Name: journal_audit journal_audit_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.journal_audit
    ADD CONSTRAINT journal_audit_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE SET NULL;


--
-- Name: lignes_achat lignes_achat_achat_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.lignes_achat
    ADD CONSTRAINT lignes_achat_achat_id_fkey FOREIGN KEY (achat_id) REFERENCES public.achats(id) ON DELETE CASCADE;


--
-- Name: lignes_achat lignes_achat_produit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.lignes_achat
    ADD CONSTRAINT lignes_achat_produit_id_fkey FOREIGN KEY (produit_id) REFERENCES public.produits(id) ON DELETE RESTRICT;


--
-- Name: lignes_vente lignes_vente_produit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.lignes_vente
    ADD CONSTRAINT lignes_vente_produit_id_fkey FOREIGN KEY (produit_id) REFERENCES public.produits(id) ON DELETE RESTRICT;


--
-- Name: lignes_vente lignes_vente_vente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.lignes_vente
    ADD CONSTRAINT lignes_vente_vente_id_fkey FOREIGN KEY (vente_id) REFERENCES public.ventes(id) ON DELETE CASCADE;


--
-- Name: membres_entreprise membres_entreprise_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT membres_entreprise_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: membres_entreprise membres_entreprise_utilisateur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.membres_entreprise
    ADD CONSTRAINT membres_entreprise_utilisateur_id_fkey FOREIGN KEY (utilisateur_id) REFERENCES public.utilisateurs(id) ON DELETE RESTRICT;


--
-- Name: mouvements_stock mouvements_stock_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.mouvements_stock
    ADD CONSTRAINT mouvements_stock_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: mouvements_stock mouvements_stock_produit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.mouvements_stock
    ADD CONSTRAINT mouvements_stock_produit_id_fkey FOREIGN KEY (produit_id) REFERENCES public.produits(id) ON DELETE RESTRICT;


--
-- Name: postes postes_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.postes
    ADD CONSTRAINT postes_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: produits produits_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.produits
    ADD CONSTRAINT produits_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: roles_entreprise roles_entreprise_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_entreprise
    ADD CONSTRAINT roles_entreprise_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: roles_permissions roles_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_permissions
    ADD CONSTRAINT roles_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE RESTRICT;


--
-- Name: roles_permissions roles_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_permissions
    ADD CONSTRAINT roles_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles_entreprise(id) ON DELETE CASCADE;


--
-- Name: roles_plateforme_utilisateurs roles_plateforme_utilisateurs_role_plateforme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_plateforme_utilisateurs
    ADD CONSTRAINT roles_plateforme_utilisateurs_role_plateforme_id_fkey FOREIGN KEY (role_plateforme_id) REFERENCES public.roles_plateforme(id) ON DELETE RESTRICT;


--
-- Name: roles_plateforme_utilisateurs roles_plateforme_utilisateurs_utilisateur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.roles_plateforme_utilisateurs
    ADD CONSTRAINT roles_plateforme_utilisateurs_utilisateur_id_fkey FOREIGN KEY (utilisateur_id) REFERENCES public.utilisateurs(id) ON DELETE CASCADE;


--
-- Name: services services_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: taches taches_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.taches
    ADD CONSTRAINT taches_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- Name: ventes ventes_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bizpilot_user
--

ALTER TABLE ONLY public.ventes
    ADD CONSTRAINT ventes_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprises(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict l2u64hode4Mx4e5FJQ61qAEwnVadXnmxfxD35WlhpkIveAIHkvhaRPkVUc6ecUo

