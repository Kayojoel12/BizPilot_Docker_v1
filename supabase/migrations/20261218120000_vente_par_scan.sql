-- =====================================================================
-- BizPilot : vente par scan QR (caisse comme au supermarché).
-- Dans Ventes › « Vente par scan », chaque QR scanné ajoute le produit au
-- panier (rien ne change dans la base). À la validation, cette fonction
-- vérifie le stock, retire les quantités, enregistre les mouvements « Sortie »
-- et crée la vente, le tout en une seule transaction : si un produit manque,
-- rien n'est enregistré.
-- =====================================================================

alter table public.ventes add column if not exists lignes jsonb not null default '[]'::jsonb;

create or replace function public.valider_vente_scan(eid uuid, lignes jsonb, infos jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  l record;
  p public.produits;
  mois text[] := array['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
  fuseau text;
  maintenant timestamp;
  quand text;
  ref text;
  vid text := 'scan-' || gen_random_uuid();
  client text := coalesce(nullif(trim(infos ->> 'client'), ''), 'Client comptoir');
  detail jsonb := '[]'::jsonb;
  total numeric(14,2) := 0;
  nb integer := 0;
  principal text := '';
  ordre_min double precision;
begin
  if not public.a_droit(eid, array['Ventes'], 'ajouter') then
    raise exception 'Vous n''avez pas le droit d''ajouter des ventes.';
  end if;
  if exists (select 1 from public.entreprises where id = eid and suspendue) then
    raise exception 'L''accès à cette entreprise est suspendu.';
  end if;
  if jsonb_typeof(lignes) <> 'array' or jsonb_array_length(lignes) = 0 then
    raise exception 'Le panier est vide.';
  end if;

  -- Fuseau de l'entreprise (ex. « Africa/Douala (GMT+1) »), Casablanca par défaut
  select split_part(coalesce(fuseau_horaire, ''), ' ', 1) into fuseau from public.entreprises where id = eid;
  if fuseau is null or not exists (select 1 from pg_timezone_names where name = fuseau) then
    fuseau := 'Africa/Casablanca';
  end if;
  maintenant := now() at time zone fuseau;
  quand := to_char(maintenant, 'DD') || ' ' || mois[extract(month from maintenant)::int] || ' ' ||
           to_char(maintenant, 'YYYY') || ', ' || to_char(maintenant, 'HH24:MI');

  -- Produits verrouillés dans un ordre fixe (évite les blocages entre deux caisses)
  for l in
    select x ->> 'id' as id, sum((x ->> 'qty')::int) as qty
    from jsonb_array_elements(lignes) x
    group by x ->> 'id'
    order by x ->> 'id'
  loop
    if l.qty is null or l.qty < 1 or l.qty > 10000 then
      raise exception 'Quantité invalide.';
    end if;
    select * into p from public.produits
    where entreprise_id = eid and id = l.id and not archived
    for update;
    if not found then
      raise exception 'Produit introuvable ou archivé.';
    end if;
    if p.stock < l.qty then
      raise exception 'Stock insuffisant pour % (reste %, demandé %).', p.name, p.stock, l.qty;
    end if;

    update public.produits set stock = stock - l.qty, scan_count = scan_count + l.qty
    where entreprise_id = eid and id = p.id returning * into p;
    update public.stocks set current = greatest(current - l.qty, 0)
    where entreprise_id = eid and upper(sku) = upper(p.sku);

    select min(ordre) into ordre_min from public.mouvements_stock where entreprise_id = eid;
    insert into public.mouvements_stock (entreprise_id, id, ordre, date, product, type, qty, reason)
    values (eid, 'scan-' || gen_random_uuid(), coalesce(ordre_min, 0) - 1, quand, p.name, 'Sortie', -l.qty, 'Vente par scan');
    insert into public.scans_produits (entreprise_id, produit_id, sku, produit, quantite, stock_apres, scanne_par)
    values (eid, p.id, p.sku, p.name, l.qty, p.stock, auth.jwt() ->> 'email');

    detail := detail || jsonb_build_object('id', p.id, 'sku', p.sku, 'name', p.name, 'qty', l.qty,
                                           'unitPrice', p.sale_price, 'total', p.sale_price * l.qty, 'stockAfter', p.stock);
    total := total + p.sale_price * l.qty;
    nb := nb + l.qty;
    if principal = '' then principal := p.name; end if;
  end loop;

  if jsonb_array_length(detail) > 1 then
    principal := principal || ' + ' || (jsonb_array_length(detail) - 1) || ' autre(s)';
  end if;
  ref := '#V-' || to_char(maintenant, 'YYYY') || '-' ||
         ((select count(*) from public.ventes where entreprise_id = eid) + 1001);

  insert into public.ventes (entreprise_id, id, ordre, reference, client, client_email, initials, avatar_bg,
                             date, items_count, main_product, amount, payment_method, status, lignes)
  values (eid, vid,
          coalesce((select min(ordre) from public.ventes where entreprise_id = eid), 0) - 1,
          ref, client, coalesce(trim(infos ->> 'client_email'), ''),
          upper(left(regexp_replace(initcap(client), '[^[:upper:]]', '', 'g') || client, 2)),
          'bg-emerald-100 text-emerald-700',
          quand, nb, principal, total,
          coalesce(nullif(infos ->> 'payment_method', ''), 'Espèces'),
          'Payée', detail);

  return jsonb_build_object('id', vid, 'reference', ref, 'amount', total, 'items_count', nb, 'lignes', detail);
end $$;
revoke all on function public.valider_vente_scan(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.valider_vente_scan(uuid, jsonb, jsonb) to authenticated;
