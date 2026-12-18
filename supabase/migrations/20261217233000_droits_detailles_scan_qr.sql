-- =====================================================================
-- BizPilot : droits détaillés (voir / ajouter / modifier / supprimer) par
-- rubrique, suspension immédiate d'un collaborateur, scan QR des produits,
-- super admin séparé des entreprises.
-- Format des permissions : "Ventes" = voir ; "Ventes:ajouter",
-- "Ventes:modifier", "Ventes:supprimer" = actions.
-- =====================================================================

-- 1. Conversion : les droits existants gardent leur comportement (tout autorisé)
do $$
begin
  perform set_config('bizpilot.systeme', 'on', true);
  update public.employes e set permissions = (
    select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from (
      select p as x from jsonb_array_elements_text(e.permissions) p
      union
      select p || ':' || a from jsonb_array_elements_text(e.permissions) p,
             unnest(array['ajouter','modifier','supprimer']) a
      where position(':' in p) = 0
        and p not in ('Tableau de bord','Rapports','Notifications','Tâches','Gestion des tâches')
    ) s
  )
  where jsonb_typeof(e.permissions) = 'array' and jsonb_array_length(e.permissions) > 0;
  perform set_config('bizpilot.systeme', 'off', true);
end $$;

-- 2. Droit d'action : propriétaire, ou collaborateur actif avec "Rubrique:action"
create or replace function public.a_droit(eid uuid, modules text[], action text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.a_permission(eid, array(select m || ':' || action from unnest(modules) m));
$$;
grant execute on function public.a_droit(uuid, text[], text) to authenticated;

-- 3. Politiques : lecture = voir ; insert = ajouter ; update = modifier ; delete = supprimer
do $$
declare r record;
begin
  for r in
    select * from (values
      ('ventes',               array['Ventes'],                 array['Comptabilité']),
      ('factures',             array['Ventes'],                 array['Comptabilité']),
      ('achats',               array['Achats'],                 array['Comptabilité']),
      ('depenses',             array['Dépenses'],               array['Comptabilité']),
      ('stocks',               array['Stock','Inventaire'],     array['Comptabilité','Scan QR']),
      ('mouvements_stock',     array['Stock','Inventaire'],     array['Scan QR']),
      ('produits',             array['Produits','Inventaire'],  array['Ventes','Stock','Scan QR']),
      ('clients',              array['Clients'],                array['Ventes','Comptabilité']),
      ('fournisseurs',         array['Fournisseurs'],           array['Achats','Comptabilité']),
      ('inventaires',          array['Inventaire'],             array['Stock','Comptabilité']),
      ('ecritures_comptables', array['Comptabilité'],           array[]::text[])
    ) as t(tbl, ecriture, lecture)
  loop
    execute format('drop policy if exists %I on public.%I', r.tbl || '_lecture', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_ajout', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_modif', r.tbl);
    execute format('drop policy if exists %I on public.%I', r.tbl || '_suppr', r.tbl);
    execute format('create policy %I on public.%I for select to authenticated using (public.a_permission(entreprise_id, %L))',
                   r.tbl || '_lecture', r.tbl, r.ecriture || r.lecture);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.a_droit(entreprise_id, %L, ''ajouter''))',
                   r.tbl || '_ajout', r.tbl, r.ecriture);
    execute format('create policy %I on public.%I for update to authenticated using (public.a_droit(entreprise_id, %L, ''modifier'')) with check (public.a_droit(entreprise_id, %L, ''modifier''))',
                   r.tbl || '_modif', r.tbl, r.ecriture, r.ecriture);
    execute format('create policy %I on public.%I for delete to authenticated using (public.a_droit(entreprise_id, %L, ''supprimer''))',
                   r.tbl || '_suppr', r.tbl, r.ecriture);
  end loop;
end $$;

-- 4. Suspension immédiate : un collaborateur peut vérifier s'il est encore actif
create or replace function public.mon_statut()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'actif', public.est_proprietaire(u.entreprise_id) or public.est_admin_plateforme() or exists (
      select 1 from public.employes e
      where e.entreprise_id = u.entreprise_id and e.invite and e.active
        and lower(e.email) = lower(coalesce(auth.jwt() ->> 'email', ''))),
    'entreprise_suspendue', coalesce((select suspendue from public.entreprises where id = u.entreprise_id), false),
    'permissions', coalesce((select e.permissions from public.employes e
      where e.entreprise_id = u.entreprise_id and lower(e.email) = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1), '[]'::jsonb)
  )
  from public.utilisateurs u where u.id = auth.uid();
$$;
grant execute on function public.mon_statut() to authenticated;

-- 5. Scan QR des produits : compteur et historique
alter table public.produits add column if not exists scan_count integer not null default 0;

create table if not exists public.scans_produits (
  id            bigint generated always as identity primary key,
  entreprise_id uuid not null references public.entreprises (id) on delete cascade,
  produit_id    text not null,
  sku           text not null default '',
  produit       text not null default '',
  quantite      integer not null default 1,
  stock_apres   integer not null default 0,
  scanne_par    text,
  scanne_le     timestamptz not null default now()
);
create index if not exists scans_produits_idx on public.scans_produits (entreprise_id, scanne_le desc);
alter table public.scans_produits enable row level security;
drop policy if exists scans_lecture on public.scans_produits;
create policy scans_lecture on public.scans_produits for select to authenticated
  using (public.a_permission(entreprise_id, array['Produits','Stock','Scan QR','Inventaire']));
revoke all on public.scans_produits from anon, authenticated;
grant select on public.scans_produits to authenticated;

create or replace function public.scanner_produit(eid uuid, code text, quantite integer default 1)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c text := trim(coalesce(code, ''));
  p public.produits;
  mois text[] := array['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
  quand text;
begin
  if not (public.a_permission(eid, array['Scan QR']) or public.a_droit(eid, array['Produits','Stock'], 'modifier')) then
    raise exception 'Vous n''avez pas le droit de scanner les produits.';
  end if;
  if quantite is null or quantite < 1 or quantite > 1000 then
    raise exception 'Quantité invalide.';
  end if;
  -- QR BizPilot : "BIZPILOT|<sku>" ; sinon code-barres, SKU ou identifiant
  if upper(c) like 'BIZPILOT|%' then c := substr(c, 10); end if;
  select * into p from public.produits
  where entreprise_id = eid and not archived
    and (upper(sku) = upper(c) or (barcode <> '' and barcode = c) or id = c)
  order by (upper(sku) = upper(c)) desc limit 1
  for update;
  if not found then
    raise exception 'Produit inconnu pour le code « % ».', c;
  end if;
  if p.stock < quantite then
    raise exception 'Stock insuffisant pour % (reste %).', p.name, p.stock;
  end if;

  update public.produits set stock = stock - quantite, scan_count = scan_count + 1
  where entreprise_id = eid and id = p.id returning * into p;
  update public.stocks set current = greatest(current - quantite, 0)
  where entreprise_id = eid and upper(sku) = upper(p.sku);

  quand := to_char(now() at time zone 'Africa/Casablanca', 'DD') || ' ' ||
           mois[extract(month from now() at time zone 'Africa/Casablanca')::int] || ', ' ||
           to_char(now() at time zone 'Africa/Casablanca', 'HH24:MI');
  insert into public.mouvements_stock (entreprise_id, id, ordre, date, product, type, qty, reason)
  values (eid, 'scan-' || gen_random_uuid(),
          coalesce((select min(ordre) from public.mouvements_stock where entreprise_id = eid), 0) - 1,
          quand, p.name, 'Sortie', -quantite, 'Scan QR code');
  insert into public.scans_produits (entreprise_id, produit_id, sku, produit, quantite, stock_apres, scanne_par)
  values (eid, p.id, p.sku, p.name, quantite, p.stock, auth.jwt() ->> 'email');

  return jsonb_build_object('id', p.id, 'name', p.name, 'sku', p.sku, 'stock', p.stock,
                            'scan_count', p.scan_count, 'min_stock', p.min_stock);
end $$;
revoke all on function public.scanner_produit(uuid, text, integer) from public, anon;
grant execute on function public.scanner_produit(uuid, text, integer) to authenticated;

-- 6. Le super admin a sa propre interface : ses éventuelles entreprises
--    n'apparaissent pas parmi les entreprises clientes.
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
  where not exists (select 1 from public.membres_entreprise m join public.admins_plateforme ad on ad.utilisateur_id = m.utilisateur_id where m.entreprise_id = e.id)
  order by e.created_at desc;
end $$;
grant execute on function public.stats_plateforme() to authenticated;
