-- 0013 — Calendrier par bien, régime fiscal du foyer, date du DPE.
--   evenements : ce qui se passe dans le bien (séjours, ménages, interventions,
--                achats, visites, échéances), daté et rattaché à une personne.
-- À appliquer après 0012. N'efface rien.

-- ============ 1) Une nature de dépense de plus ============
-- Ménage, linge, petit équipement : le quotidien d'un meublé.
alter table public.depenses
  drop constraint depenses_nature_check,
  add constraint depenses_nature_check check (nature in (
    'taxe_fonciere','copropriete','assurance','gestion','travaux',
    'travaux_energie','fonctionnement','autre'
  )),
  add constraint depenses_id_user_key unique (id, user_id);

-- ============ 2) Événements ============
create table public.evenements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid not null,
  type text not null check (type in (
    'sejour','menage','entretien','achat','visite','etat_des_lieux','echeance','autre'
  )),
  debut date not null,
  fin date,                                       -- séjour : jour du départ
  personne text,                                  -- occupant ou prestataire
  libelle text,
  montant numeric(12,2) check (montant >= 0),     -- séjour seulement ; ailleurs, la dépense liée fait foi
  fait boolean not null default false,
  repete_mois smallint check (repete_mois in (1, 3, 6, 12)),
  depense_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evenements_ordre check (fin >= debut),
  constraint evenements_sejour check (type <> 'sejour' or (fin is not null and fin > debut)),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade,
  foreign key (depense_id, user_id) references public.depenses (id, user_id)
    on delete set null (depense_id)
);

create index evenements_user_id_debut_idx on public.evenements (user_id, debut);
create index evenements_bien_id_idx on public.evenements (bien_id);
create index evenements_depense_id_idx on public.evenements (depense_id);

create trigger evenements_updated_at
  before update on public.evenements
  for each row execute function public.set_updated_at();

alter table public.evenements enable row level security;
create policy "evenements: acces proprietaire"
  on public.evenements for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.evenements to authenticated;

-- ============ 3) Régime fiscal : une option du foyer, pas du bien ============
-- null : jamais renseigné. 'aucun' : première déclaration à venir, choix à faire.
-- _depuis : première année de revenus à ce régime ; avant elle, l'autre s'applique.
alter table public.profils
  add column regime_foncier text check (regime_foncier in ('micro','reel','aucun')),
  add column regime_foncier_depuis smallint check (regime_foncier_depuis between 1990 and 2100),
  add column regime_meuble text check (regime_meuble in ('micro','reel','aucun')),
  add column regime_meuble_depuis smallint check (regime_meuble_depuis between 1990 and 2100),
  -- Année de revenus pour laquelle le régime est gardé malgré l'écart signalé :
  -- l'avertissement ne revient pas avant l'année suivante.
  add column regime_foncier_garde smallint check (regime_foncier_garde between 1990 and 2100),
  add column regime_meuble_garde smallint check (regime_meuble_garde between 1990 and 2100);

-- « réel » n'a pu être que choisi : on le reprend. « micro » était la valeur par
-- défaut, il ne prouve rien : la question sera posée.
insert into public.profils (user_id, regime_foncier, regime_foncier_depuis)
  select user_id, 'reel', min(extract(year from regime_reel_depuis))::smallint
  from public.biens
  where regime_actuel = 'reel' and not location_meublee
  group by user_id
on conflict (user_id) do update
  set regime_foncier = excluded.regime_foncier,
      regime_foncier_depuis = excluded.regime_foncier_depuis;
insert into public.profils (user_id, regime_meuble)
  select distinct user_id, 'reel'
  from public.biens
  where regime_actuel = 'reel' and location_meublee
on conflict (user_id) do update set regime_meuble = excluded.regime_meuble;

comment on column public.biens.regime_actuel is
  'Remplacé par profils.regime_foncier et profils.regime_meuble (0013). Conservé, plus lu.';

-- ============ 4) Date du DPE, pour sa fin de validité ============
alter table public.biens add column dpe_date date;
