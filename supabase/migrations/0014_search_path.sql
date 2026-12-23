-- 0014 — Fonction des triggers updated_at : chemin de recherche figé.
-- Signalé par le contrôle de sécurité Supabase (0011_function_search_path_mutable).
-- La fonction n'appelle que now(), du catalogue système : rien d'autre ne change.
alter function public.set_updated_at() set search_path = '';
