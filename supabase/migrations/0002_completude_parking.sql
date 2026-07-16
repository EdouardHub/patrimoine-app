-- 0002_completude_parking.sql — cas réels manquants relevés à l'audit du 03/07/2026 :
-- succession/donation (pas de prix d'achat), indivision (quote-part),
-- détention via société (à signaler honnêtement), bien pas encore loué.

alter table public.biens
  add column mode_acquisition text not null default 'achat'
    check (mode_acquisition in ('achat', 'succession', 'donation')),
  add column mode_detention text not null default 'direct'
    check (mode_detention in ('direct', 'indivision', 'societe')),
  -- Convention : l'utilisateur saisit SES montants (sa part). La quote-part
  -- sert aux règles fiscales (ex. exonération de plus-value si cession
  -- <= 15 000 EUR, appréciée par indivisaire sur sa quote-part).
  add column quote_part numeric(5,2) not null default 100
    check (quote_part > 0 and quote_part <= 100),
  add column actuellement_loue boolean not null default true;
