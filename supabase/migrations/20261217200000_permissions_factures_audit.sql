-- =====================================================================
-- BizPilot : rôles (admin plateforme / propriétaire / employé),
-- postes & permissions, espaces employés, factures, inventaire,
-- comptabilité, journal d'audit.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Administration de la plateforme
-- ---------------------------------------------------------------------
create table if not exists public.admins_plateforme (
  utilisateur_id  uuid primary key references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now()
);
alter table public.admins_plateforme enable row level security;
revoke all on public.admins_plateforme from anon, authenticated;
-- Ajout d'un admin : uniquement en SQL (tableau de bord Supabase), jamais depuis l'app.

create or replace function public.est_admin_plateforme()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins_plateforme where utilisateur_id = auth.uid());
$$;

alter table public.entreprises add column if not exists suspendue boolean not null default false;

-- ---------------------------------------------------------------------
-- 2. Employés : poste, permissions par rubrique, invitation
-- ---------------------------------------------------------------------
alter table public.employes add column if not exists poste        text    not null default '';
alter table public.employes add column if not exists permissions  jsonb   not null default '[]'::jsonb;
alter table public.employes add column if not exists invite       boolean not null default false;
alter table public.employes add column if not exists compte_cree  boolean not null default false;

-- compte_cree est posé par le serveur à l'inscription ; l'app ne peut pas le forcer.
create or replace function public.employes_garder_compte_cree()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.compte_cree := false;
  else
    new.compte_cree := old.compte_cree;
  end if;
  return new;
end $$;
drop trigger if exists employes_compte_cree on public.employes;
create trigger employes_compte_cree before insert or update on public.employes
  for each row when (current_setting('bizpilot.systeme', true) is distinct from 'on')
  execute function public.employes_garder_compte_cree();

-- Propriétaire : créateur de l'entreprise, ou employé invité avec le rôle Propriétaire.
create or replace function public.est_proprietaire(eid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.membres_entreprise m
    where m.entreprise_id = eid and m.utilisateur_id = auth.uid()
      and (
        m.role = 'Propriétaire'
        or exists (
          select 1 from public.employes e
          where e.entreprise_id = eid and e.invite and e.active and e.role = 'Propriétaire'
            and lower(e.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
      )
  );
$$;

-- Vrai si l'utilisateur peut agir sur l'une des rubriques `modules` de l'entreprise
-- (entreprise non suspendue).
create or replace function public.a_permission(eid uuid, modules text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.entreprises where id = eid and not suspendue)
     and (
       public.est_proprietaire(eid)
       or exists (
         select 1
         from public.membres_entreprise m
         join public.employes e
           on e.entreprise_id = m.entreprise_id
          and lower(e.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
         where m.entreprise_id = eid and m.utilisateur_id = auth.uid()
           and e.invite and e.active and e.permissions ?| modules
       )
     );
$$;

-- ---------------------------------------------------------------------
-- 3. Nouvelles tables : factures, inventaires, écritures comptables
-- ---------------------------------------------------------------------
create table if not exists public.factures (
  entreprise_id    uuid not null references public.entreprises (id) on delete cascade,
  id               text not null,
  ordre            double precision not null default 0,
  numero           text not null default '',
  vente_id         text not null default '',
  vente_reference  text not null default '',
  client           text not null default '',
  client_email     text not null default '',
  date             text not null default '',
  main_product     text not null default '',
  items_count      integer not null default 1,
  amount_ht        numeric(14,2) not null default 0,
  tva_rate         numeric(5,2) not null default 20,
  amount_tva       numeric(14,2) not null default 0,
  amount_ttc       numeric(14,2) not null default 0,
  payment_method   text not null default 'Carte',
  status           text not null default 'Payée',
  with_qr          boolean not null default true,
  created_at       timestamptz not null default now(),
  primary key (entreprise_id, id)
);
create unique index if not exists factures_numero_unique on public.factures (entreprise_id, numero);

create table if not exists public.inventaires (
  entreprise_id    uuid not null references public.entreprises (id) on delete cascade,
  id               text not null,
  ordre            double precision not null default 0,
  reference        text not null default '',
  date             text not null default '',
  label            text not null default '',
  status           text not null default 'En cours',   -- En cours / Validé
  lines            jsonb not null default '[]'::jsonb,
  gap_value        numeric(14,2) not null default 0,
  notes            text not null default '',
  validated_by     text not null default '',
  created_at       timestamptz not null default now(),
  primary key (entreprise_id, id)
);

create table if not exists public.ecritures_comptables (
  entreprise_id    uuid not null references public.entreprises (id) on delete cascade,
  id               text not null,
  ordre            double precision not null default 0,
  date             text not null default '',            -- AAAA-MM-JJ
  journal          text not null default 'OD',          -- VT, AC, BQ, CA, OD
  piece            text not null default '',
  compte           text not null default '',
  libelle          text not null default '',
  debit            numeric(14,2) not null default 0,
  credit           numeric(14,2) not null default 0,
  source           text not null default 'Manuelle',    -- Manuelle / Import
  created_at       timestamptz not null default now(),
  primary key (entreprise_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['factures','inventaires','ecritures_comptables'] loop
    execute format('create index if not exists %I on public.%I (entreprise_id, ordre)', t || '_ordre_idx', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. RLS par rubrique : lecture (modules + lecteurs), écriture (modules)
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select * from (values
      ('ventes',               array['Ventes'],                 array['Comptabilité']),
      ('factures',             array['Ventes'],                 array['Comptabilité']),
      ('achats',               array['Achats'],                 array['Comptabilité']),
      ('depenses',             array['Dépenses'],               array['Comptabilité']),
      ('stocks',               array['Stock','Inventaire'],     array['Comptabilité']),
      ('mouvements_stock',     array['Stock','Inventaire'],     array[]::text[]),
      ('produits',             array['Produits','Inventaire'],  array['Ventes','Stock']),
      ('clients',              array['Clients'],                array['Ventes','Comptabilité']),
      ('fournisseurs',         array['Fournisseurs'],           array['Achats','Comptabilité']),
      ('inventaires',          array['Inventaire'],             array['Stock','Comptabilité']),
      ('ecritures_comptables', array['Comptabilité'],           array[]::text[])
    ) as t(tbl, ecriture, lecture)
  loop
    execute format('alter table public.%I enable row level security', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_membres', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_permission', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_lecture', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_ajout', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_modif', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_suppr', r.tbl);
    execute format('create policy %I on public.%I for select to authenticated using (public.a_permission(entreprise_id, %L))',
                   r.tbl || '_lecture', r.tbl, r.ecriture || r.lecture);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.a_permission(entreprise_id, %L))',
                   r.tbl || '_ajout', r.tbl, r.ecriture);
    execute format('create policy %I on public.%I for update to authenticated using (public.a_permission(entreprise_id, %L)) with check (public.a_permission(entreprise_id, %L))',
                   r.tbl || '_modif', r.tbl, r.ecriture, r.ecriture);
    execute format('create policy %I on public.%I for delete to authenticated using (public.a_permission(entreprise_id, %L))',
                   r.tbl || '_suppr', r.tbl, r.ecriture);
  end loop;
end $$;

-- Notifications : tous les membres (entreprise active)
drop policy if exists notifications_membres on public.notifications;
create policy notifications_membres on public.notifications for all to authenticated
  using (public.est_membre(entreprise_id) and exists (select 1 from public.entreprises x where x.id = entreprise_id and not x.suspendue))
  with check (public.est_membre(entreprise_id) and exists (select 1 from public.entreprises x where x.id = entreprise_id and not x.suspendue));

-- Employés : lecture par les membres, gestion par le propriétaire uniquement
drop policy if exists employes_membres on public.employes;
drop policy if exists employes_lecture on public.employes;
drop policy if exists employes_admin on public.employes;
create policy employes_lecture on public.employes
  for select to authenticated using (public.est_membre(entreprise_id) or public.est_admin_plateforme());
create policy employes_admin on public.employes
  for all to authenticated
  using (public.est_proprietaire(entreprise_id))
  with check (public.est_proprietaire(entreprise_id));

-- Entreprises : le propriétaire modifie la fiche ; l'admin plateforme voit tout et peut suspendre
drop policy if exists entreprises_lecture on public.entreprises;
create policy entreprises_lecture on public.entreprises
  for select to authenticated using (public.est_membre(id) or public.est_admin_plateforme());
drop policy if exists entreprises_modification on public.entreprises;
create policy entreprises_modification on public.entreprises
  for update to authenticated
  using (public.est_proprietaire(id) or public.est_admin_plateforme())
  with check (public.est_proprietaire(id) or public.est_admin_plateforme());

-- Seul l'admin plateforme change la suspension
create or replace function public.proteger_suspension()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.suspendue is distinct from old.suspendue and not public.est_admin_plateforme() then
    new.suspendue := old.suspendue;
  end if;
  return new;
end $$;
drop trigger if exists entreprises_suspension on public.entreprises;
create trigger entreprises_suspension before update on public.entreprises
  for each row execute function public.proteger_suspension();

drop policy if exists utilisateurs_soi on public.utilisateurs;
create policy utilisateurs_soi on public.utilisateurs
  for select to authenticated using (id = auth.uid() or public.est_admin_plateforme());

drop policy if exists membres_lecture on public.membres_entreprise;
create policy membres_lecture on public.membres_entreprise
  for select to authenticated using (public.est_membre(entreprise_id) or public.est_admin_plateforme());

-- Profil de l'utilisateur connecté : rôle, admin plateforme
create or replace function public.mon_acces()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin_plateforme', public.est_admin_plateforme(),
    'entreprise_id', u.entreprise_id,
    'proprietaire', coalesce(public.est_proprietaire(u.entreprise_id), false),
    'role_membre', (select m.role from public.membres_entreprise m
                    where m.entreprise_id = u.entreprise_id and m.utilisateur_id = auth.uid())
  )
  from public.utilisateurs u where u.id = auth.uid();
$$;
grant execute on function public.mon_acces() to authenticated;

-- Statistiques par entreprise, réservées à l'admin plateforme
create or replace function public.stats_plateforme()
returns table (
  entreprise_id uuid, nom text, created_at timestamptz, suspendue boolean,
  proprietaire_email text, nb_membres bigint, nb_ventes bigint, ca_ventes numeric,
  nb_produits bigint, derniere_activite timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_admin_plateforme() then
    raise exception 'Accès réservé à l''administration de la plateforme';
  end if;
  return query
  select e.id, e.nom, e.created_at, e.suspendue,
         (select u.email from public.membres_entreprise m join public.utilisateurs u on u.id = m.utilisateur_id
           where m.entreprise_id = e.id and m.role = 'Propriétaire' order by m.created_at limit 1),
         (select count(*) from public.membres_entreprise m where m.entreprise_id = e.id),
         (select count(*) from public.ventes v where v.entreprise_id = e.id),
         (select coalesce(sum(v.amount), 0) from public.ventes v where v.entreprise_id = e.id and v.status = 'Payée'),
         (select count(*) from public.produits p where p.entreprise_id = e.id),
         (select max(j.cree_le) from public.journal_audit j where j.entreprise_id = e.id)
  from public.entreprises e
  order by e.created_at desc;
end $$;
grant execute on function public.stats_plateforme() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Inscription : un email invité rejoint l'entreprise qui l'a invité,
--    une fois l'email confirmé. Sinon, une nouvelle entreprise est créée.
-- ---------------------------------------------------------------------
create or replace function public.rattacher_utilisateur(uid uuid, uemail text, meta jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  eid uuid;
  inv record;
begin
  if exists (select 1 from public.membres_entreprise where utilisateur_id = uid) then
    return;
  end if;

  select * into inv from public.employes
  where invite and active and lower(email) = lower(uemail)
  order by created_at limit 1;

  if found then
    eid := inv.entreprise_id;
    insert into public.membres_entreprise (entreprise_id, utilisateur_id, role)
    values (eid, uid, 'Employé');
    perform set_config('bizpilot.systeme', 'on', true);
    update public.employes set compte_cree = true
    where entreprise_id = eid and lower(email) = lower(uemail);
    perform set_config('bizpilot.systeme', 'off', true);
  else
    insert into public.entreprises (nom)
    values (coalesce(nullif(trim(meta ->> 'company_name'), ''), 'Mon entreprise'))
    returning id into eid;
    insert into public.membres_entreprise (entreprise_id, utilisateur_id, role)
    values (eid, uid, 'Propriétaire');
  end if;

  update public.utilisateurs set entreprise_id = eid where id = uid;
end;
$$;
revoke all on function public.rattacher_utilisateur(uuid, text, jsonb) from public, anon, authenticated;

create or replace function public.creer_espace_nouvel_utilisateur()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.utilisateurs (id, nom_complet, email, telephone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;

  -- Un email invité n'est rattaché qu'une fois confirmé (preuve qu'il appartient à l'employé).
  if new.email_confirmed_at is not null
     or not exists (select 1 from public.employes where invite and active and lower(email) = lower(new.email)) then
    perform public.rattacher_utilisateur(new.id, new.email, new.raw_user_meta_data);
  end if;
  return new;
end;
$$;

create or replace function public.utilisateur_confirme()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    perform public.rattacher_utilisateur(new.id, new.email, new.raw_user_meta_data);
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.utilisateur_confirme();

-- ---------------------------------------------------------------------
-- 6. Journal d'audit : écrit par la base uniquement,
--    lu par le propriétaire (son entreprise) et l'admin plateforme (tout).
-- ---------------------------------------------------------------------
create table if not exists public.journal_audit (
  id              bigint generated always as identity primary key,
  entreprise_id   uuid references public.entreprises (id) on delete cascade,
  utilisateur_id  uuid,
  email           text,
  action          text not null,           -- INSERT / UPDATE / DELETE
  table_nom       text not null,
  entite_id       text,
  libelle         text,
  details         jsonb,
  cree_le         timestamptz not null default now()
);
create index if not exists journal_audit_entreprise_idx on public.journal_audit (entreprise_id, cree_le desc);

alter table public.journal_audit enable row level security;
drop policy if exists journal_audit_lecture on public.journal_audit;
create policy journal_audit_lecture on public.journal_audit
  for select to authenticated
  using (public.est_admin_plateforme() or public.est_proprietaire(entreprise_id));
revoke all on public.journal_audit from anon, authenticated;
grant select on public.journal_audit to authenticated;

create or replace function public.journaliser()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ancien jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  nouveau jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  ligne jsonb := coalesce(nouveau, ancien);
  diff jsonb;
  eid uuid;
begin
  eid := case when tg_table_name = 'entreprises' then (ligne ->> 'id')::uuid
              else (ligne ->> 'entreprise_id')::uuid end;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('avant', ancien -> n.key, 'apres', n.value))
      into diff
    from jsonb_each(nouveau) n
    where n.key not in ('ordre', 'created_at', 'custom_image_url')
      and (ancien -> n.key) is distinct from n.value;
    if diff is null then return new; end if;   -- rien de visible n'a changé
  else
    diff := ligne - 'custom_image_url' - 'entreprise_id' - 'ordre' - 'created_at';
  end if;

  insert into public.journal_audit (entreprise_id, utilisateur_id, email, action, table_nom, entite_id, libelle, details)
  values (
    eid, auth.uid(), auth.jwt() ->> 'email', tg_op, tg_table_name, ligne ->> 'id',
    coalesce(ligne ->> 'numero', ligne ->> 'reference', ligne ->> 'ref', ligne ->> 'name',
             ligne ->> 'label', ligne ->> 'title', ligne ->> 'nom', ligne ->> 'piece', ligne ->> 'product'),
    diff
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['ventes','factures','achats','stocks','mouvements_stock','produits',
                           'clients','fournisseurs','depenses','employes','entreprises',
                           'inventaires','ecritures_comptables']
  loop
    execute format('drop trigger if exists audit_%s on public.%I', t, t);
    execute format('create trigger audit_%s after insert or update or delete on public.%I
                    for each row execute function public.journaliser()', t, t);
  end loop;
end $$;

-- Ancienne version à 1 argument (remplacée par la version à tableau)
drop function if exists public.a_permission(uuid, text);
