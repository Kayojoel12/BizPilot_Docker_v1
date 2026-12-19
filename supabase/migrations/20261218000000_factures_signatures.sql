-- Factures : « Simple » (entreprise + produits achetés) ou « À signer »
-- (zones de signature client et vendeur, signatures dessinées à l'écran facultatives).
alter table public.factures add column if not exists type_facture      text not null default 'Simple';
alter table public.factures add column if not exists vendeur           text not null default '';
alter table public.factures add column if not exists signature_client  text not null default '';
alter table public.factures add column if not exists signature_vendeur text not null default '';
alter table public.factures add column if not exists signee_le         text not null default '';

alter table public.factures drop constraint if exists factures_type_check;
alter table public.factures add constraint factures_type_check check (type_facture in ('Simple', 'À signer'));
-- Une signature est une petite image PNG (data URL) : taille limitée.
alter table public.factures drop constraint if exists factures_signatures_taille;
alter table public.factures add constraint factures_signatures_taille
  check (length(signature_client) <= 200000 and length(signature_vendeur) <= 200000
         and (signature_client = '' or signature_client like 'data:image/png;base64,%')
         and (signature_vendeur = '' or signature_vendeur like 'data:image/png;base64,%'));
