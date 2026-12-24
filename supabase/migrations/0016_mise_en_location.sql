-- 0016 — Mise en location : pièces du dossier et contrats préparés
--   dossiers_location : ce qui décide des pièces exigées, et le contenu des contrats
--   pieces            : une pièce, sa date, son fichier éventuel
--   stockage          : compartiment privé « pieces », un dossier par utilisateur
-- À appliquer après 0015. N'efface rien.

-- ============ 1) Un dossier par bien ============
create table public.dossiers_location (
  bien_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  annee_construction smallint check (annee_construction between 1000 and 2100),
  annee_electricite smallint check (annee_electricite between 1900 and 2100), -- dernière réfection
  gaz boolean,                                                               -- null : pas renseigné
  annee_gaz smallint check (annee_gaz between 1900 and 2100),
  zone_risques boolean,
  zone_bruit boolean,
  permis_louer text check (permis_louer in ('non','autorisation','declaration')),
  -- Contenu des documents préparés. Les clés sont listées une à une côté serveur.
  bail jsonb not null default '{}'::jsonb
    check (jsonb_typeof(bail) = 'object' and pg_column_size(bail) < 60000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade
);

create index dossiers_location_user_id_idx on public.dossiers_location (user_id);

create trigger dossiers_location_updated_at
  before update on public.dossiers_location
  for each row execute function public.set_updated_at();

alter table public.dossiers_location enable row level security;
create policy "dossiers_location: acces proprietaire"
  on public.dossiers_location for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.dossiers_location to authenticated;

-- ============ 2) Pièces ============
create table public.pieces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bien_id uuid not null,
  nature text not null check (nature in (
    'dpe','plomb','electricite','gaz','amiante','risques','bruit','permis_louer',
    'enregistrement','bail','notice','reglement','caution','etat_des_lieux',
    'inventaire','assurance_locataire','titre','assurance','immatriculation','autre'
  )),
  libelle text,                        -- nature « autre »
  etablie_le date,
  sans_limite boolean not null default false,  -- plomb : absence constatée
  chemin text unique,                  -- dans le compartiment « pieces » ; null : pièce gardée ailleurs
  fichier text,                        -- nom d'origine
  created_at timestamptz not null default now(),
  foreign key (bien_id, user_id) references public.biens (id, user_id) on delete cascade,
  check (chemin is null or starts_with(chemin, user_id::text || '/' || bien_id::text || '/'))
);

create index pieces_user_id_idx on public.pieces (user_id);
create index pieces_bien_id_idx on public.pieces (bien_id, user_id);

alter table public.pieces enable row level security;
create policy "pieces: acces proprietaire"
  on public.pieces for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.pieces to authenticated;

-- ============ 3) Fichiers ============
-- Chemin : utilisateur / bien / fichier. Le compartiment est privé : un fichier
-- ne s'ouvre que par un lien signé de courte durée.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pieces', 'pieces', false, 10485760,
        array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "pieces: lire ses fichiers"
  on storage.objects for select to authenticated
  using (bucket_id = 'pieces' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "pieces: deposer sur ses biens"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'pieces'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] in (
      select b.id::text from public.biens b where b.user_id = (select auth.uid())
    )
  );

create policy "pieces: effacer ses fichiers"
  on storage.objects for delete to authenticated
  using (bucket_id = 'pieces' and (storage.foldername(name))[1] = (select auth.uid())::text);
