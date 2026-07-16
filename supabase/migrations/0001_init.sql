-- 0001_init.sql — schéma initial, module parking
-- App patrimoine (nom provisoire "Mes biens"), projet owvfhllwuflbissepxzl

-- Helper updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ============ PROFILS (contexte fiscal du foyer, 1 ligne par user) ============
create table public.profils (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tmi numeric(4,3),                       -- tranche marginale d'imposition (0.00, 0.11, 0.30, 0.41, 0.45)
  revenus_fonciers_foyer numeric(12,2),   -- total annuel du foyer hors app (seuil micro 15 000 EUR)
  patrimoine_immo_total numeric(14,2),    -- pour le seuil IFI 1,3 M EUR
  mode_avance boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profils enable row level security;

create policy "profils: acces proprietaire"
  on public.profils for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger profils_updated_at
  before update on public.profils
  for each row execute function public.set_updated_at();

-- ============ BIENS (module parking, extensible par type) ============
create table public.biens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'parking' check (type in ('parking')),  -- extensible : garage, box, appart...
  nom text,                                -- libellé libre ("Parking Capitole")
  adresse text,
  ville text,
  code_postal text,
  en_copropriete boolean not null default false,

  -- Acquisition
  prix_achat numeric(12,2),
  date_achat date,
  frais_notaire numeric(12,2),
  frais_agence numeric(12,2),

  -- Financement
  credit boolean not null default false,
  credit_montant numeric(12,2),
  credit_taux numeric(5,3),                -- taux annuel en % (ex 3.45)
  credit_duree_mois integer,
  credit_mensualite numeric(10,2),
  credit_interets_annuels numeric(10,2),   -- saisi ou calculé, déductible au réel
  credit_assurance_annuelle numeric(10,2),

  -- Exploitation
  loyer_mensuel numeric(10,2),
  charges_recuperables_mensuelles numeric(10,2),
  regime_actuel text not null default 'micro' check (regime_actuel in ('micro','reel')),
  regime_reel_depuis date,                 -- pour l'engagement de 3 ans
  loue_avec_logement boolean not null default false,   -- cas accessoire : suit le régime du logement
  services_fournis boolean not null default false,     -- bascule potentielle en BIC / CFE
  location_courte_duree boolean not null default false,-- < 1 mois : CFE possible

  -- Charges annuelles
  taxe_fonciere numeric(10,2),
  charges_copro_annuelles numeric(10,2),   -- part non récupérable
  assurance_pno_annuelle numeric(10,2),
  travaux_annuels numeric(10,2),
  frais_gestion_annuels numeric(10,2),     -- commissions plateforme, agence

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index biens_user_id_idx on public.biens (user_id);

alter table public.biens enable row level security;

create policy "biens: acces proprietaire"
  on public.biens for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger biens_updated_at
  before update on public.biens
  for each row execute function public.set_updated_at();

-- ============ SIMULATIONS (3 scénarios : achat / revente / regime) ============
create table public.simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid references public.biens(id) on delete cascade,  -- null pour une simulation d'achat pur
  type text not null check (type in ('achat','revente','regime')),
  params jsonb not null default '{}'::jsonb,
  resultat jsonb,
  created_at timestamptz not null default now()
);

create index simulations_user_id_idx on public.simulations (user_id);
create index simulations_bien_id_idx on public.simulations (bien_id);

alter table public.simulations enable row level security;

create policy "simulations: acces proprietaire"
  on public.simulations for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ============ REGLES FISCALES (référentiel public, géré côté service) ============
create table public.regles_fiscales (
  id uuid primary key default gen_random_uuid(),
  type_bien text not null,
  annee integer not null,
  slug text not null,
  titre text not null,
  resume text not null,
  source_label text,
  source_url text,
  ordre integer not null default 0,
  unique (type_bien, annee, slug)
);

alter table public.regles_fiscales enable row level security;

create policy "regles: lecture publique"
  on public.regles_fiscales for select
  to anon, authenticated
  using (true);
-- Pas de policy d'écriture : seules les migrations / service_role écrivent.

-- ============ SEED : les 10 leviers d'optimisation parking (2026) ============
-- Source de vérité : docs/fiscalite-parking.md (référentiel sourcé)
insert into public.regles_fiscales (type_bien, annee, slug, titre, resume, source_label, source_url, ordre) values
('parking', 2026, 'choix-micro-vs-reel', 'Choix micro-foncier vs régime réel',
 'Le réel devient avantageux quand les charges réelles dépassent 30 % des loyers (abattement du micro). Attention : l''option pour le réel engage 3 ans.',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 1),
('parking', 2026, 'charges-deductibles-reel', 'Déduire toutes les charges au régime réel',
 'Taxe foncière, intérêts d''emprunt et assurance emprunteur, assurance PNO, part de copropriété non récupérable, commissions de plateforme, frais de gestion, entretien et réparations.',
 'Notice formulaire 2044', 'https://www.impots.gouv.fr/sites/default/files/formulaires/2044/2026/2044_5487.pdf', 2),
('parking', 2026, 'deficit-foncier', 'Déficit foncier en cas de travaux',
 'Si les charges dépassent les loyers, le déficit s''impute sur le revenu global jusqu''à 10 700 EUR par an (hors intérêts d''emprunt, imputables uniquement sur les revenus fonciers).',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 3),
('parking', 2026, 'franchise-tva', 'Franchise en base de TVA',
 'La location de parking est en principe soumise à la TVA (art. 261 D-2° CGI), mais la franchise en base dispense de la facturer sous 37 500 EUR de recettes annuelles (seuil 2026).',
 'BOFiP — TVA locations immobilières', 'https://bofip.impots.gouv.fr/bofip/2846-PGP.html', 4),
('parking', 2026, 'plus-value-15k', 'Exonération de plus-value si cession inférieure ou égale à 15 000 EUR',
 'Un prix de vente inférieur ou égal à 15 000 EUR exonère totalement la plus-value. Fréquent pour un parking : un vrai levier au moment d''arbitrer la revente.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 5),
('parking', 2026, 'abattements-detention', 'Abattements pour durée de détention',
 'Exonération d''impôt sur le revenu au bout de 22 ans de détention, de prélèvements sociaux au bout de 30 ans. À visualiser avant toute revente.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 6),
('parking', 2026, 'hors-cfe', 'Rester hors du champ de la CFE',
 'Location nue de longue durée sans services : gestion de patrimoine privé, pas de CFE. La CFE ne vise que la courte durée, les services (lavage, carburant) ou plus de 100 000 EUR de recettes.',
 'BOFiP — CFE', 'https://bofip.impots.gouv.fr/bofip/819-PGP.html', 7),
('parking', 2026, 'parking-accessoire', 'Parking accessoire d''un logement',
 'Loué avec un logement (même bail ou dépendance étroite), le parking suit le régime du logement, y compris l''exonération de TVA.',
 'BOFiP — TVA locations immobilières', 'https://bofip.impots.gouv.fr/bofip/2846-PGP.html', 8),
('parking', 2026, 'seuil-ifi', 'Surveiller le seuil IFI',
 'Les parkings entrent dans l''assiette de l''IFI si le patrimoine immobilier net du foyer dépasse 1,3 M EUR.',
 'impots.gouv.fr — IFI', 'https://www.impots.gouv.fr/particulier/limpot-sur-la-fortune-immobiliere', 9),
('parking', 2026, 'charges-recuperables', 'Bien répartir les charges récupérables',
 'Distinguer dans le bail les charges récupérables sur le locataire de celles qui restent à la charge du propriétaire (et deviennent déductibles au réel).',
 'SeLoger — louer un parking', 'https://edito.seloger.com/conseils-d-experts/louer/louer-un-parking-documents-signer-article-21365.html', 10);
