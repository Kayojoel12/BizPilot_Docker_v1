-- Formule Super Pro = BizPilot IA + Scan QR. Contact de l'administration affiché sur la page
-- « Passer à Super Pro » ; seul l'administrateur de la plateforme le modifie.
create table if not exists public.plateforme_contact (
  id          int primary key default 1 check (id = 1),
  nom         text not null default 'Administration BizPilot',
  email       text not null default '',
  telephone   text not null default '',
  whatsapp    text not null default '',
  message     text not null default 'Contactez-nous pour activer la formule Super Pro : nous validons votre demande et vous indiquons le tarif.',
  modifie_le  timestamptz not null default now()
);
insert into public.plateforme_contact (id) values (1) on conflict do nothing;

alter table public.plateforme_contact enable row level security;
drop policy if exists plateforme_contact_lecture on public.plateforme_contact;
create policy plateforme_contact_lecture on public.plateforme_contact for select to authenticated using (true);
drop policy if exists plateforme_contact_admin on public.plateforme_contact;
create policy plateforme_contact_admin on public.plateforme_contact for update to authenticated
  using (public.est_admin_plateforme()) with check (public.est_admin_plateforme());

revoke all on public.plateforme_contact from anon;
grant select, update on public.plateforme_contact to authenticated;
