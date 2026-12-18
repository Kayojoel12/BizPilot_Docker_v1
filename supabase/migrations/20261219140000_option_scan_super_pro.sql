-- =====================================================================
-- Option « Scan QR » réservée à la formule Super Pro.
-- Le propriétaire demande la formule (Paramètres › Facturation), le super
-- admin la valide (Console › Abonnements). Le scan (rubrique Scan QR et
-- Ventes › Vente par scan) est refusé par la base sans Super Pro valide.
-- =====================================================================

alter table public.abonnements add column if not exists demande_formule text;
alter table public.abonnements add column if not exists demande_le timestamptz;
alter table public.abonnements add column if not exists demande_par text;
alter table public.abonnements add column if not exists super_pro_valide_le timestamptz;
alter table public.abonnements add column if not exists super_pro_valide_par text;

-- Super Pro actif : formule Super Pro, abonnement en essai ou payé, pas expiré
create or replace function public.option_scan_active(eid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.abonnements a
    where a.entreprise_id = eid and a.formule = 'Super Pro'
      and a.statut in ('Actif', 'Essai') and a.date_fin >= current_date);
$$;
grant execute on function public.option_scan_active(uuid) to authenticated;

-- Pour l'interface : l'option est-elle active pour l'entreprise de la personne connectée ?
create or replace function public.mon_option_scan()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'active', public.option_scan_active(u.entreprise_id),
    'demande', (select a.demande_formule from public.abonnements a where a.entreprise_id = u.entreprise_id),
    'demande_le', (select a.demande_le from public.abonnements a where a.entreprise_id = u.entreprise_id))
  from public.utilisateurs u where u.id = auth.uid();
$$;
grant execute on function public.mon_option_scan() to authenticated;

-- Le propriétaire demande la formule Super Pro (il ne peut pas modifier l'abonnement lui-même)
create or replace function public.demander_super_pro()
returns void language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  select entreprise_id into eid from public.utilisateurs where id = auth.uid();
  if eid is null or not public.est_proprietaire(eid) then
    raise exception 'Seul le propriétaire peut demander la formule Super Pro.';
  end if;
  if public.option_scan_active(eid) then
    raise exception 'La formule Super Pro est déjà active.';
  end if;
  update public.abonnements
     set demande_formule = 'Super Pro', demande_le = now(), demande_par = auth.jwt() ->> 'email', updated_at = now()
   where entreprise_id = eid;
end $$;
revoke all on function public.demander_super_pro() from public, anon;
grant execute on function public.demander_super_pro() to authenticated;

-- Le super admin valide ou refuse la demande
create or replace function public.traiter_demande_super_pro(eid uuid, accepter boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.est_admin_plateforme() then
    raise exception 'Réservé à l''administration de la plateforme.';
  end if;
  if accepter then
    update public.abonnements
       set formule = 'Super Pro',
           statut = case when statut in ('Impayé', 'Résilié') then 'Actif' else statut end,
           date_fin = greatest(date_fin, current_date + 30),
           super_pro_valide_le = now(), super_pro_valide_par = auth.jwt() ->> 'email',
           demande_formule = null, demande_le = null, demande_par = null, updated_at = now()
     where entreprise_id = eid;
  else
    update public.abonnements
       set demande_formule = null, demande_le = null, demande_par = null, updated_at = now()
     where entreprise_id = eid;
  end if;
end $$;
revoke all on function public.traiter_demande_super_pro(uuid, boolean) from public, anon;
grant execute on function public.traiter_demande_super_pro(uuid, boolean) to authenticated;

-- Le scan passe par ces deux fonctions : on les entoure d'une vérification Super Pro
do $$
begin
  if not exists (select 1 from pg_proc where proname = 'scanner_produit_base') then
    alter function public.scanner_produit(uuid, text, integer) rename to scanner_produit_base;
  end if;
  if not exists (select 1 from pg_proc where proname = 'valider_vente_scan_base') then
    alter function public.valider_vente_scan(uuid, jsonb, jsonb) rename to valider_vente_scan_base;
  end if;
end $$;
revoke all on function public.scanner_produit_base(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.valider_vente_scan_base(uuid, jsonb, jsonb) from public, anon, authenticated;

create or replace function public.scanner_produit(eid uuid, code text, quantite integer default 1)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.option_scan_active(eid) then
    raise exception 'Le scan QR est réservé à la formule Super Pro. Le propriétaire peut la demander dans Paramètres › Facturation.';
  end if;
  return public.scanner_produit_base(eid, code, quantite);
end $$;
revoke all on function public.scanner_produit(uuid, text, integer) from public, anon;
grant execute on function public.scanner_produit(uuid, text, integer) to authenticated;

create or replace function public.valider_vente_scan(eid uuid, lignes jsonb, infos jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.option_scan_active(eid) then
    raise exception 'La vente par scan est réservée à la formule Super Pro. Le propriétaire peut la demander dans Paramètres › Facturation.';
  end if;
  return public.valider_vente_scan_base(eid, lignes, infos);
end $$;
revoke all on function public.valider_vente_scan(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.valider_vente_scan(uuid, jsonb, jsonb) to authenticated;
