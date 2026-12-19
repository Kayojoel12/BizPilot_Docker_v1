-- =====================================================================
-- BizPilot : tâches déléguées par poste, protection du propriétaire et de
-- l'admin, abonnements facturés au nombre de postes, avertissements,
-- statistiques du super admin.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Propriétaire créateur : toujours présent dans l'équipe, jamais supprimable
-- ---------------------------------------------------------------------
create or replace function public.est_createur(eid uuid, mail text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.membres_entreprise m
    join public.utilisateurs u on u.id = m.utilisateur_id
    where m.entreprise_id = eid and m.role = 'Propriétaire' and lower(u.email) = lower(mail)
  );
$$;

create or replace function public.proteger_proprietaire()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if public.est_createur(old.entreprise_id, old.email) then
      raise exception 'Le propriétaire de l''entreprise ne peut pas être supprimé.';
    end if;
    return old;
  end if;
  if public.est_createur(old.entreprise_id, old.email) then
    new.email := old.email;
    new.role := 'Propriétaire';
    new.active := true;
    new.invite := true;
  end if;
  return new;
end $$;
drop trigger if exists employes_proteger_proprietaire on public.employes;
create trigger employes_proteger_proprietaire before update or delete on public.employes
  for each row execute function public.proteger_proprietaire();

-- Fiche équipe du créateur (pour les entreprises existantes)
do $$
begin
  perform set_config('bizpilot.systeme', 'on', true);
  insert into public.employes (entreprise_id, id, ordre, name, email, role, poste, permissions, invite, active, compte_cree)
  select m.entreprise_id, 'proprietaire-' || m.utilisateur_id, -1000,
         coalesce(nullif(u.nom_complet, ''), u.email), u.email, 'Propriétaire', 'Gérant',
         '[]'::jsonb, true, true, true
  from public.membres_entreprise m
  join public.utilisateurs u on u.id = m.utilisateur_id
  where m.role = 'Propriétaire'
    and not exists (select 1 from public.employes e where e.entreprise_id = m.entreprise_id and lower(e.email) = lower(u.email));
  perform set_config('bizpilot.systeme', 'off', true);
end $$;

-- ---------------------------------------------------------------------
-- 2. Admin plateforme : impossible de retirer le dernier admin,
--    impossible de suspendre l'entreprise d'un admin
-- ---------------------------------------------------------------------
create or replace function public.proteger_admins()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.admins_plateforme) <= 1 then
    raise exception 'Le super administrateur de la plateforme ne peut pas être supprimé.';
  end if;
  return old;
end $$;
drop trigger if exists admins_proteger on public.admins_plateforme;
create trigger admins_proteger before delete on public.admins_plateforme
  for each row execute function public.proteger_admins();

create or replace function public.proteger_suspension()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.suspendue is distinct from old.suspendue then
    if not public.est_admin_plateforme() then
      new.suspendue := old.suspendue;
    elsif new.suspendue and exists (
      select 1 from public.membres_entreprise m join public.admins_plateforme a on a.utilisateur_id = m.utilisateur_id
      where m.entreprise_id = new.id
    ) then
      raise exception 'L''entreprise d''un administrateur de la plateforme ne peut pas être suspendue.';
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 3. Abonnements : prix de base + prix par poste créé (hors propriétaire)
-- ---------------------------------------------------------------------
create table if not exists public.abonnements (
  entreprise_id   uuid primary key references public.entreprises (id) on delete cascade,
  formule         text not null default 'Essai',          -- Essai / Standard / Pro
  statut          text not null default 'Essai',          -- Essai / Actif / Impayé / Résilié
  prix_base       numeric(12,2) not null default 199,
  prix_par_poste  numeric(12,2) not null default 49,
  date_debut      date not null default current_date,
  date_fin        date not null default (current_date + 30),
  notes           text not null default '',
  updated_at      timestamptz not null default now()
);
insert into public.abonnements (entreprise_id)
select id from public.entreprises on conflict do nothing;

create or replace function public.creer_abonnement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.abonnements (entreprise_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists entreprises_abonnement on public.entreprises;
create trigger entreprises_abonnement after insert on public.entreprises
  for each row execute function public.creer_abonnement();

-- Postes facturés : collaborateurs invités et actifs, hors propriétaire créateur
create or replace function public.nb_postes_factures(eid uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.employes e
  where e.entreprise_id = eid and e.invite and e.active
    and not public.est_createur(eid, e.email);
$$;

alter table public.abonnements enable row level security;
drop policy if exists abonnements_lecture on public.abonnements;
create policy abonnements_lecture on public.abonnements for select to authenticated
  using (public.est_admin_plateforme() or public.est_proprietaire(entreprise_id));
drop policy if exists abonnements_admin on public.abonnements;
create policy abonnements_admin on public.abonnements for update to authenticated
  using (public.est_admin_plateforme()) with check (public.est_admin_plateforme());
revoke all on public.abonnements from anon, authenticated;
grant select, update on public.abonnements to authenticated;

create or replace function public.mon_abonnement()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.est_proprietaire(a.entreprise_id) or public.est_admin_plateforme() then
    jsonb_build_object(
      'formule', a.formule, 'statut', a.statut, 'prix_base', a.prix_base, 'prix_par_poste', a.prix_par_poste,
      'date_debut', a.date_debut, 'date_fin', a.date_fin,
      'nb_postes', public.nb_postes_factures(a.entreprise_id),
      'montant', a.prix_base + a.prix_par_poste * public.nb_postes_factures(a.entreprise_id)
    ) end
  from public.abonnements a
  join public.utilisateurs u on u.entreprise_id = a.entreprise_id
  where u.id = auth.uid();
$$;
grant execute on function public.mon_abonnement() to authenticated;

-- ---------------------------------------------------------------------
-- 4. Avertissements envoyés par le super admin aux entreprises
-- ---------------------------------------------------------------------
create table if not exists public.avertissements (
  id             bigint generated always as identity primary key,
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  niveau         text not null default 'Avertissement',   -- Information / Avertissement / Dernier avertissement
  message        text not null,
  cree_par       text,
  cree_le        timestamptz not null default now(),
  lu_le          timestamptz
);
create index if not exists avertissements_entreprise_idx on public.avertissements (entreprise_id, cree_le desc);
alter table public.avertissements enable row level security;
drop policy if exists avertissements_lecture on public.avertissements;
create policy avertissements_lecture on public.avertissements for select to authenticated
  using (public.est_admin_plateforme() or public.est_proprietaire(entreprise_id));
drop policy if exists avertissements_envoi on public.avertissements;
create policy avertissements_envoi on public.avertissements for insert to authenticated
  with check (public.est_admin_plateforme());
drop policy if exists avertissements_lu on public.avertissements;
create policy avertissements_lu on public.avertissements for update to authenticated
  using (public.est_admin_plateforme() or public.est_proprietaire(entreprise_id))
  with check (public.est_admin_plateforme() or public.est_proprietaire(entreprise_id));
revoke all on public.avertissements from anon, authenticated;
grant select, insert, update on public.avertissements to authenticated;

-- Le propriétaire ne peut que marquer comme lu ; l'auteur est posé par le serveur.
create or replace function public.avertissements_controle()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.cree_par := auth.jwt() ->> 'email';
    new.cree_le := now();
    new.lu_le := null;
  elsif not public.est_admin_plateforme() then
    new.message := old.message; new.niveau := old.niveau;
    new.entreprise_id := old.entreprise_id; new.cree_par := old.cree_par; new.cree_le := old.cree_le;
  end if;
  return new;
end $$;
drop trigger if exists avertissements_controle on public.avertissements;
create trigger avertissements_controle before insert or update on public.avertissements
  for each row execute function public.avertissements_controle();

-- ---------------------------------------------------------------------
-- 5. Tâches : définies par le propriétaire ou un délégué (« Gestion des tâches »),
--    attribuées à un collaborateur, visibles uniquement par lui (et les gestionnaires).
-- ---------------------------------------------------------------------
create table if not exists public.taches (
  entreprise_id   uuid not null references public.entreprises (id) on delete cascade,
  id              text not null,
  ordre           double precision not null default 0,
  title           text not null default '',
  description     text not null default '',
  poste           text not null default '',
  assignee_email  text not null default '',
  assignee_name   text not null default '',
  priority        text not null default 'Normale',     -- Basse / Normale / Haute / Urgente
  status          text not null default 'À faire',     -- À faire / En cours / Terminée
  due_date        text not null default '',            -- AAAA-MM-JJ
  created_by      text not null default '',
  comment         text not null default '',
  created_at      timestamptz not null default now(),
  primary key (entreprise_id, id)
);
create index if not exists taches_ordre_idx on public.taches (entreprise_id, ordre);
create index if not exists taches_assignee_idx on public.taches (entreprise_id, lower(assignee_email));

create or replace function public.est_gestionnaire_taches(eid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.a_permission(eid, array['Gestion des tâches']);
$$;

create or replace function public.est_assigne(eid uuid, mail text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.a_permission(eid, array['Tâches', 'Gestion des tâches'])
     and lower(mail) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

alter table public.taches enable row level security;
drop policy if exists taches_lecture on public.taches;
create policy taches_lecture on public.taches for select to authenticated
  using (public.est_gestionnaire_taches(entreprise_id) or public.est_assigne(entreprise_id, assignee_email));
drop policy if exists taches_ajout on public.taches;
create policy taches_ajout on public.taches for insert to authenticated
  with check (public.est_gestionnaire_taches(entreprise_id));
drop policy if exists taches_modif on public.taches;
create policy taches_modif on public.taches for update to authenticated
  using (public.est_gestionnaire_taches(entreprise_id) or public.est_assigne(entreprise_id, assignee_email))
  with check (public.est_gestionnaire_taches(entreprise_id) or public.est_assigne(entreprise_id, assignee_email));
drop policy if exists taches_suppr on public.taches;
create policy taches_suppr on public.taches for delete to authenticated
  using (public.est_gestionnaire_taches(entreprise_id));
revoke all on public.taches from anon;
grant select, insert, update, delete on public.taches to authenticated;

-- Le collaborateur assigné ne change que le statut et son commentaire
create or replace function public.taches_controle()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.est_gestionnaire_taches(old.entreprise_id) then
    new.title := old.title; new.description := old.description; new.poste := old.poste;
    new.assignee_email := old.assignee_email; new.assignee_name := old.assignee_name;
    new.priority := old.priority; new.due_date := old.due_date; new.created_by := old.created_by;
    new.ordre := old.ordre;
  end if;
  return new;
end $$;
drop trigger if exists taches_controle on public.taches;
create trigger taches_controle before update on public.taches
  for each row execute function public.taches_controle();

drop trigger if exists audit_taches on public.taches;
create trigger audit_taches after insert or update or delete on public.taches
  for each row execute function public.journaliser();
drop trigger if exists audit_abonnements on public.abonnements;
drop trigger if exists audit_avertissements on public.avertissements;

-- ---------------------------------------------------------------------
-- 6. Inscription : le créateur apparaît dans son équipe (poste Gérant)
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

  perform set_config('bizpilot.systeme', 'on', true);
  if found then
    eid := inv.entreprise_id;
    insert into public.membres_entreprise (entreprise_id, utilisateur_id, role)
    values (eid, uid, 'Employé');
    update public.employes set compte_cree = true
    where entreprise_id = eid and lower(email) = lower(uemail);
  else
    insert into public.entreprises (nom)
    values (coalesce(nullif(trim(meta ->> 'company_name'), ''), 'Mon entreprise'))
    returning id into eid;
    insert into public.membres_entreprise (entreprise_id, utilisateur_id, role)
    values (eid, uid, 'Propriétaire');
    insert into public.employes (entreprise_id, id, ordre, name, email, role, poste, permissions, invite, active, compte_cree)
    values (eid, 'proprietaire-' || uid, -1000,
            coalesce(nullif(trim(meta ->> 'full_name'), ''), uemail), uemail,
            'Propriétaire', 'Gérant', '[]'::jsonb, true, true, true);
  end if;
  perform set_config('bizpilot.systeme', 'off', true);

  update public.utilisateurs set entreprise_id = eid where id = uid;
end;
$$;
revoke all on function public.rattacher_utilisateur(uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Statistiques du super admin (connexions, abonnements, postes, avertissements)
-- ---------------------------------------------------------------------
drop function if exists public.stats_plateforme();
create or replace function public.stats_plateforme()
returns table (
  entreprise_id uuid, nom text, created_at timestamptz, suspendue boolean,
  proprietaire_email text, nb_membres bigint, nb_postes integer, nb_ventes bigint, ca_ventes numeric,
  nb_produits bigint, derniere_activite timestamptz, derniere_connexion timestamptz,
  formule text, statut_abonnement text, prix_base numeric, prix_par_poste numeric,
  montant_mensuel numeric, date_fin date, nb_avertissements bigint, avertissements_non_lus bigint
)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.est_admin_plateforme() then
    raise exception 'Accès réservé à l''administration de la plateforme';
  end if;
  return query
  select e.id, e.nom, e.created_at, e.suspendue,
         (select u.email from public.membres_entreprise m join public.utilisateurs u on u.id = m.utilisateur_id
           where m.entreprise_id = e.id and m.role = 'Propriétaire' order by m.created_at limit 1),
         (select count(*) from public.membres_entreprise m where m.entreprise_id = e.id),
         public.nb_postes_factures(e.id),
         (select count(*) from public.ventes v where v.entreprise_id = e.id),
         (select coalesce(sum(v.amount), 0) from public.ventes v where v.entreprise_id = e.id and v.status = 'Payée'),
         (select count(*) from public.produits p where p.entreprise_id = e.id),
         (select max(j.cree_le) from public.journal_audit j where j.entreprise_id = e.id),
         (select max(au.last_sign_in_at) from public.membres_entreprise m join auth.users au on au.id = m.utilisateur_id
           where m.entreprise_id = e.id),
         a.formule, a.statut, a.prix_base, a.prix_par_poste,
         a.prix_base + a.prix_par_poste * public.nb_postes_factures(e.id),
         a.date_fin,
         (select count(*) from public.avertissements w where w.entreprise_id = e.id),
         (select count(*) from public.avertissements w where w.entreprise_id = e.id and w.lu_le is null)
  from public.entreprises e
  left join public.abonnements a on a.entreprise_id = e.id
  order by e.created_at desc;
end $$;
grant execute on function public.stats_plateforme() to authenticated;
