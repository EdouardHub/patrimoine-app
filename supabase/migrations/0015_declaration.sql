-- 0015 — De quoi remplir la déclaration sans rien ressaisir.
--   depenses : chantier (regroupe des achats), entreprise, part d'ordures ménagères
--   biens    : prêteur et date du prêt, demandés par la rubrique 410 de la 2044
--   complements_fiscaux : les lignes de l'année qu'aucun mouvement ne donne
-- À appliquer après 0014. N'efface rien.

-- ============ 1) Dépenses ============
alter table public.depenses
  drop constraint depenses_nature_check,
  add constraint depenses_nature_check check (nature in (
    'taxe_fonciere','copropriete','assurance','gestion','travaux',
    'travaux_energie','fonctionnement','cfe','autre'
  )),
  add column chantier text,                        -- même nom, même bien : une seule ligne déclarée
  add column fournisseur text,                     -- entreprise ou magasin, avec son adresse
  add column ordures_menageres numeric(12,2),      -- part de la taxe foncière ; null : pas renseignée
  add constraint depenses_ordures_check
    check (ordures_menageres >= 0 and ordures_menageres <= montant);

comment on column public.depenses.montant is
  'Montant payé, à la part de l''utilisateur. Copropriété : l''appel de fonds en entier, charges du locataire comprises (depuis 0015).';

-- ============ 2) Prêt ============
alter table public.biens
  add column credit_preteur text,
  add column credit_signe_le date;

-- ============ 3) Compléments de l'année, par ligne de la 2044 ============
-- 213 subventions et indemnités reçues, 225 charges non récupérées au départ du
-- locataire, 226 indemnités d'éviction, 230 régularisation des provisions de
-- copropriété de l'année précédente, 250 frais d'emprunt (dossier, garantie).
create table public.complements_fiscaux (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid not null,
  annee smallint not null check (annee between 1990 and 2100),
  ligne text not null check (ligne in ('213','225','226','230','250')),
  montant numeric(12,2) not null check (montant >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bien_id, annee, ligne),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade
);

create index complements_fiscaux_user_id_idx on public.complements_fiscaux (user_id);

create trigger complements_fiscaux_updated_at
  before update on public.complements_fiscaux
  for each row execute function public.set_updated_at();

alter table public.complements_fiscaux enable row level security;
create policy "complements_fiscaux: acces proprietaire"
  on public.complements_fiscaux for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.complements_fiscaux to authenticated;
