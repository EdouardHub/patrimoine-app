-- 0010 — Monétisation « fake-door » (phase 1) : socle premium + mesure d'intention.
-- AUCUN paiement ici. On (1) ajoute un drapeau premium au profil (défaut false,
-- mis à true à la main pour le compte de démo) et (2) une table qui capte
-- l'intention « Débloquer l'optimisation personnalisée » + un prix indicatif.
-- Le vrai abonnement (Stripe + table abonnements) viendra en phase 3 : le helper
-- estPremium() lira alors l'abonnement au lieu de ce drapeau. Miroir TS : lib/types.ts.

-- ============ 1) Drapeau premium sur le profil ============
alter table public.profils
  add column premium boolean not null default false;

comment on column public.profils.premium is
  'Phase fake-door : gate de l''offre « Optimisation personnalisée ». Défaut false ; passé à true à la main (compte de démo). Phase 3 : remplacé par la lecture de la table abonnements.';

-- ============ 2) Mesure d'intention (fake-door) ============
-- feature : quelle surface payante a déclenché l'intention
--   ('strategies' = détail stratégies foyer, 'levier' = comment d'un levier,
--    'declaration' = export prêt pour la déclaration, 'offre' = page /premium).
-- prix_max_indicatif : réponse à la micro-question de prix (€/an), facultatif.
-- Une ligne par (user, feature) : les re-clics mettent à jour prix et date.
create table public.interets_premium (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (feature in ('strategies','levier','declaration','offre')),
  prix_max_indicatif integer
    check (prix_max_indicatif is null or (prix_max_indicatif >= 0 and prix_max_indicatif <= 100000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, feature)
);

create index interets_premium_feature_idx on public.interets_premium (feature);

alter table public.interets_premium enable row level security;

-- L'utilisateur connecté écrit et relit SES propres intentions. La lecture
-- agrégée pour la mesure se fait via service_role (dashboard / MCP), qui
-- contourne la RLS.
create policy "interets_premium: acces proprietaire"
  on public.interets_premium for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger interets_premium_updated_at
  before update on public.interets_premium
  for each row execute function public.set_updated_at();
