-- =====================================================================
-- BizPilot Intelligence : schéma Supabase
-- Déduit de database/BizPilot_creation_base_postgresql_corrige.sql et
-- de tables_principale.txt (mêmes noms de tables, modèle multi-entreprise),
-- adapté aux écrans de l'interface bizpilot_intelligence_dashboard.
--
-- Sécurité : RLS activée partout. Un utilisateur ne voit que les données
-- des entreprises dont il est membre (table membres_entreprise).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Entreprises, utilisateurs, membres
-- ---------------------------------------------------------------------
create table if not exists public.entreprises (
  id                uuid primary key default gen_random_uuid(),
  nom               text not null default 'Mon entreprise',
  ice               text not null default '',
  adresse           text not null default '',
  devise            text not null default 'DH (MAD)',
  fuseau_horaire    text not null default 'Africa/Casablanca (GMT+1)',
  taux_tva          text not null default '20%',
  alerte_stock      boolean not null default true,
  alerte_ventes     boolean not null default true,
  double_auth       boolean not null default false,
  demo_initialisee  boolean not null default false,
  created_at        timestamptz not null default now()
);

create table if not exists public.utilisateurs (
  id             uuid primary key references auth.users (id) on delete cascade,
  nom_complet    text not null default '',
  email          text not null default '',
  telephone      text not null default '',
  entreprise_id  uuid references public.entreprises (id) on delete set null,
  created_at     timestamptz not null default now()
);

create table if not exists public.membres_entreprise (
  entreprise_id   uuid not null references public.entreprises (id) on delete cascade,
  utilisateur_id  uuid not null references auth.users (id) on delete cascade,
  role            text not null default 'Propriétaire',
  created_at      timestamptz not null default now(),
  primary key (entreprise_id, utilisateur_id)
);

-- Vrai si l'utilisateur connecté est membre de l'entreprise.
-- SECURITY DEFINER pour éviter la récursion RLS sur membres_entreprise.
create or replace function public.est_membre(eid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.membres_entreprise m
    where m.entreprise_id = eid and m.utilisateur_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Tables métier (une ligne = un élément affiché dans l'interface)
--    id : identifiant texte généré par l'interface ; ordre : tri d'affichage
-- ---------------------------------------------------------------------
create table if not exists public.ventes (
  entreprise_id   uuid not null references public.entreprises (id) on delete cascade,
  id              text not null,
  ordre           double precision not null default 0,
  reference       text not null default '',
  client          text not null default '',
  client_email    text not null default '',
  initials        text not null default '',
  avatar_bg       text not null default '',
  date            text not null default '',
  items_count     integer not null default 1,
  main_product    text not null default '',
  amount          numeric(14,2) not null default 0,
  payment_method  text not null default 'Carte',
  status          text not null default 'Payée',
  created_at      timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.achats (
  entreprise_id     uuid not null references public.entreprises (id) on delete cascade,
  id                text not null,
  ordre             double precision not null default 0,
  ref               text not null default '',
  supplier          text not null default '',
  date              text not null default '',
  delivery_date     text not null default '',
  payment_status    text not null default 'À régler',
  reception_status  text not null default 'En attente',
  lines             jsonb not null default '[]'::jsonb,   -- lignes_achat
  total             numeric(14,2) not null default 0,
  notes             text not null default '',
  created_at        timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.stocks (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null,
  ordre          double precision not null default 0,
  sku            text not null default '',
  name           text not null default '',
  category       text not null default '',
  current        integer not null default 0,
  min            integer not null default 0,
  unit_cost      numeric(14,2) not null default 0,
  reorder_qty    integer not null default 0,
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.mouvements_stock (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null,
  ordre          double precision not null default 0,
  date           text not null default '',
  product        text not null default '',
  type           text not null default 'Entrée',
  qty            integer not null default 0,
  reason         text not null default '',
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.produits (
  entreprise_id     uuid not null references public.entreprises (id) on delete cascade,
  id                text not null,
  ordre             double precision not null default 0,
  sku               text not null default '',
  barcode           text not null default '',
  name              text not null default '',
  category          text not null default '',
  image_type        text not null default 'laptop',
  description       text not null default '',
  purchase_price    numeric(14,2) not null default 0,
  sale_price        numeric(14,2) not null default 0,
  stock             integer not null default 0,
  min_stock         integer not null default 0,
  custom_image_url  text,
  archived          boolean not null default false,
  price_history     jsonb not null default '[]'::jsonb,
  movements         jsonb not null default '[]'::jsonb,
  created_at        timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.clients (
  entreprise_id    uuid not null references public.entreprises (id) on delete cascade,
  id               text not null,
  ordre            double precision not null default 0,
  name             text not null default '',
  company          text not null default '',
  email            text not null default '',
  phone            text not null default '',
  address          text not null default '',
  city             text not null default '',
  total_purchased  numeric(14,2) not null default 0,
  total_paid       numeric(14,2) not null default 0,
  balance_debt     numeric(14,2) not null default 0,
  invoices         jsonb not null default '[]'::jsonb,   -- factures
  created_at       timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.fournisseurs (
  entreprise_id      uuid not null references public.entreprises (id) on delete cascade,
  id                 text not null,
  ordre              double precision not null default 0,
  name               text not null default '',
  ice                text not null default '',
  contact            text not null default '',
  email              text not null default '',
  phone              text not null default '',
  address            text not null default '',
  city               text not null default '',
  supplied_products  jsonb not null default '[]'::jsonb,  -- produits_fournisseurs
  total_purchased    numeric(14,2) not null default 0,
  total_paid         numeric(14,2) not null default 0,
  debt_due           numeric(14,2) not null default 0,
  history            jsonb not null default '[]'::jsonb,
  created_at         timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.depenses (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null,
  ordre          double precision not null default 0,
  label          text not null default '',
  category       text not null default 'Autres',
  date           text not null default '',
  amount         numeric(14,2) not null default 0,
  method         text not null default 'Carte',
  description    text not null default '',
  has_receipt    boolean not null default false,
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.notifications (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null,
  ordre          double precision not null default 0,
  title          text not null default '',
  description    text not null default '',
  time           text not null default '',
  category       text not null default 'Stock',
  importance     text not null default 'Info',
  target_nav     text not null default 'Tableau de bord',
  unread         boolean not null default true,
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);

-- Collaborateurs affichés dans Paramètres > Équipe & Rôles
create table if not exists public.employes (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null,
  ordre          double precision not null default 0,
  name           text not null default '',
  email          text not null default '',
  role           text not null default 'Commercial',
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);

-- ---------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------
alter table public.entreprises        enable row level security;
alter table public.utilisateurs       enable row level security;
alter table public.membres_entreprise enable row level security;

drop policy if exists entreprises_lecture on public.entreprises;
create policy entreprises_lecture on public.entreprises
  for select to authenticated using (public.est_membre(id));
drop policy if exists entreprises_modification on public.entreprises;
create policy entreprises_modification on public.entreprises
  for update to authenticated using (public.est_membre(id)) with check (public.est_membre(id));

drop policy if exists utilisateurs_soi on public.utilisateurs;
create policy utilisateurs_soi on public.utilisateurs
  for select to authenticated using (id = auth.uid());
drop policy if exists utilisateurs_modif_soi on public.utilisateurs;
create policy utilisateurs_modif_soi on public.utilisateurs
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists membres_lecture on public.membres_entreprise;
create policy membres_lecture on public.membres_entreprise
  for select to authenticated using (public.est_membre(entreprise_id));

do $$
declare t text;
begin
  foreach t in array array['ventes','achats','stocks','mouvements_stock','produits',
                           'clients','fournisseurs','depenses','notifications','employes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_membres', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.est_membre(entreprise_id))
         with check (public.est_membre(entreprise_id))', t || '_membres', t);
    execute format('create index if not exists %I on public.%I (entreprise_id, ordre)', t || '_ordre_idx', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

grant select, update on public.entreprises to authenticated;
grant select, update on public.utilisateurs to authenticated;
grant select on public.membres_entreprise to authenticated;
revoke all on public.entreprises, public.utilisateurs, public.membres_entreprise from anon;

-- ---------------------------------------------------------------------
-- 4. Création automatique de l'espace à l'inscription
--    (entreprise + profil + rôle Propriétaire)
-- ---------------------------------------------------------------------
create or replace function public.creer_espace_nouvel_utilisateur()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  eid uuid;
begin
  insert into public.entreprises (nom)
  values (coalesce(nullif(trim(new.raw_user_meta_data ->> 'company_name'), ''), 'Mon entreprise'))
  returning id into eid;

  insert into public.utilisateurs (id, nom_complet, email, telephone, entreprise_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    eid
  );

  insert into public.membres_entreprise (entreprise_id, utilisateur_id, role)
  values (eid, new.id, 'Propriétaire');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.creer_espace_nouvel_utilisateur();
