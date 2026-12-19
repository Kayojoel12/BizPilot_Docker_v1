-- =====================================================================
-- BizPilot IA : position de l'entreprise, concurrents proches et relevés
-- de prix (saisis sur le terrain ou importés en CSV). Le serveur IA lit ces
-- données avec le jeton de l'utilisateur : la RLS s'applique comme partout.
-- Droit « BizPilot IA » (voir) / « BizPilot IA:ajouter|modifier|supprimer ».
-- =====================================================================

alter table public.entreprises add column if not exists latitude double precision;
alter table public.entreprises add column if not exists longitude double precision;
alter table public.entreprises add column if not exists rayon_concurrence_m integer not null default 2000;
alter table public.entreprises add column if not exists marge_minimale numeric(5,2) not null default 15;
alter table public.entreprises drop constraint if exists entreprises_position_valide;
alter table public.entreprises add constraint entreprises_position_valide check (
  (latitude is null or latitude between -90 and 90)
  and (longitude is null or longitude between -180 and 180)
  and rayon_concurrence_m between 100 and 50000
  and marge_minimale between 0 and 500);

-- Concurrents : trouvés sur OpenStreetMap ou ajoutés à la main
create table if not exists public.concurrents (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null default gen_random_uuid()::text,
  nom            text not null,
  categorie      text not null default '',
  latitude       double precision not null check (latitude between -90 and 90),
  longitude      double precision not null check (longitude between -180 and 180),
  source         text not null default 'manuel' check (source in ('manuel', 'osm', 'import')),
  osm_id         text,
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);
create unique index if not exists concurrents_osm_unique on public.concurrents (entreprise_id, osm_id) where osm_id is not null;

-- Relevés de prix chez les concurrents
create table if not exists public.releves_prix (
  entreprise_id  uuid not null references public.entreprises (id) on delete cascade,
  id             text not null default gen_random_uuid()::text,
  concurrent_id  text,
  concurrent     text not null default '',
  produit_id     text,
  produit        text not null,
  sku            text not null default '',
  prix           numeric(14,2) not null check (prix >= 0),
  latitude       double precision check (latitude between -90 and 90),
  longitude      double precision check (longitude between -180 and 180),
  date_releve    date not null default current_date,
  source         text not null default 'terrain' check (source in ('terrain', 'import')),
  releve_par     text,
  created_at     timestamptz not null default now(),
  primary key (entreprise_id, id)
);
create index if not exists releves_prix_idx on public.releves_prix (entreprise_id, sku, date_releve desc);

alter table public.concurrents enable row level security;
alter table public.releves_prix enable row level security;

do $$
declare t text;
begin
  foreach t in array array['concurrents', 'releves_prix'] loop
    execute format('drop policy if exists %I on public.%I', t || '_lecture', t);
    execute format('drop policy if exists %I on public.%I', t || '_ajout', t);
    execute format('drop policy if exists %I on public.%I', t || '_modif', t);
    execute format('drop policy if exists %I on public.%I', t || '_suppr', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.a_permission(entreprise_id, array[''BizPilot IA'']))', t || '_lecture', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.a_droit(entreprise_id, array[''BizPilot IA''], ''ajouter''))', t || '_ajout', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.a_droit(entreprise_id, array[''BizPilot IA''], ''modifier'')) with check (public.a_droit(entreprise_id, array[''BizPilot IA''], ''modifier''))', t || '_modif', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.a_droit(entreprise_id, array[''BizPilot IA''], ''supprimer''))', t || '_suppr', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Relevé de prix « par » : l'email de la personne connectée, pas une valeur envoyée par le navigateur
create or replace function public.releves_prix_auteur() returns trigger language plpgsql as $$
begin
  new.releve_par := auth.jwt() ->> 'email';
  return new;
end $$;
drop trigger if exists releves_prix_auteur on public.releves_prix;
create trigger releves_prix_auteur before insert on public.releves_prix
  for each row execute function public.releves_prix_auteur();

-- Le serveur IA vérifie le droit « BizPilot IA » avec le jeton de l'utilisateur
grant execute on function public.a_permission(uuid, text[]) to authenticated;
