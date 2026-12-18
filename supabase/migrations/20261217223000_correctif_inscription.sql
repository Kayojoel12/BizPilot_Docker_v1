-- Correctif : PERFORM remettait FOUND à vrai, l'inscription d'un nouveau
-- propriétaire suivait la branche « invité » et échouait.
create or replace function public.rattacher_utilisateur(uid uuid, uemail text, meta jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  eid uuid;
  invite_eid uuid;
begin
  if exists (select 1 from public.membres_entreprise where utilisateur_id = uid) then
    return;
  end if;

  select e.entreprise_id into invite_eid from public.employes e
  where e.invite and e.active and lower(e.email) = lower(uemail)
  order by e.created_at limit 1;

  perform set_config('bizpilot.systeme', 'on', true);
  if invite_eid is not null then
    eid := invite_eid;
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
