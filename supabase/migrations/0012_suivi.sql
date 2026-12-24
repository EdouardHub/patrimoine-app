-- 0012 — Suivi du patrimoine : ce qui s'est réellement passé, bien par bien.
--   valeurs   : estimations datées (historique)
--   loyers    : un mois par ligne, ce qui était dû et ce qui est arrivé
--   depenses  : journal des dépenses payées
-- Plus, sur le bien : échéancier du prêt, bail en cours, amortissements réels.
-- Convention inchangée : tous les montants sont la part de l'utilisateur.

-- ============ 1) Compléments sur le bien ============
alter table public.biens
  add column credit_date_debut date,              -- première échéance du prêt
  add column credit_crd numeric(12,2) check (credit_crd >= 0),  -- capital restant dû relevé sur le tableau de la banque
  add column credit_crd_date date,
  add column bail_debut date,
  add column bail_fin date,
  add column bail_locataire text,
  add column bail_depot numeric(10,2) check (bail_depot >= 0),
  add column bail_irl text,                       -- trimestre de référence, ex. "T2 2024"
  add column amortissement_annuel numeric(12,2) check (amortissement_annuel >= 0),   -- meublé au réel : dotation de la liasse
  add column amortissements_deduits numeric(12,2) check (amortissements_deduits >= 0), -- cumul, réintégré à la revente
  add constraint biens_crd_complet check ((credit_crd is null) = (credit_crd_date is null)),
  add constraint biens_bail_ordre check (bail_fin >= bail_debut),
  -- Cible des clés étrangères ci-dessous : une ligne de suivi ne peut viser
  -- que le bien de son propriétaire, y compris par un appel direct à l'API.
  add constraint biens_id_user_key unique (id, user_id);

-- ============ 2) Estimations datées ============
create table public.valeurs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid not null,
  date date not null,
  montant numeric(14,2) not null check (montant >= 0),
  origine text not null default 'personnelle'
    check (origine in ('personnelle','agence','notaire','ventes_comparables','expertise')),
  created_at timestamptz not null default now(),
  unique (bien_id, date),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade
);

-- ============ 3) Loyers, un mois par ligne ============
-- loyer et charges : ce qui était dû ce mois-là, figé au pointage (une révision
-- ultérieure ne réécrit pas le passé). Mois vacant : loyer = charges = 0.
create table public.loyers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid not null,
  mois date not null check (extract(day from mois) = 1),
  loyer numeric(10,2) not null check (loyer >= 0),
  charges numeric(10,2) not null default 0 check (charges >= 0),
  recu numeric(10,2) not null default 0 check (recu >= 0),
  recu_le date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bien_id, mois),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade
);

-- ============ 4) Dépenses payées ============
create table public.depenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid not null,
  date date not null,
  nature text not null
    check (nature in ('taxe_fonciere','copropriete','assurance','gestion','travaux','travaux_energie','autre')),
  montant numeric(12,2) not null check (montant > 0),
  libelle text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade
);

create index valeurs_user_id_idx on public.valeurs (user_id);
create index loyers_user_id_mois_idx on public.loyers (user_id, mois);
create index depenses_user_id_date_idx on public.depenses (user_id, date);
create index depenses_bien_id_idx on public.depenses (bien_id);

create trigger loyers_updated_at
  before update on public.loyers
  for each row execute function public.set_updated_at();
create trigger depenses_updated_at
  before update on public.depenses
  for each row execute function public.set_updated_at();

-- ============ 5) Accès ============
alter table public.valeurs enable row level security;
alter table public.loyers enable row level security;
alter table public.depenses enable row level security;

create policy "valeurs: acces proprietaire"
  on public.valeurs for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "loyers: acces proprietaire"
  on public.loyers for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "depenses: acces proprietaire"
  on public.depenses for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete
  on public.valeurs, public.loyers, public.depenses to authenticated;
