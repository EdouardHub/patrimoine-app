-- 0011 — Statut du bailleur privé (art. 47 LF 2026) : paramètres DÉFINITIFS.
-- Vérifié en ligne le 19/07/2026 : AUCUN décret d'application nécessaire
-- (courrier du ministre du Logement à la FPI, 20/03/2026, application
-- immédiate). Plafonds confirmés : 8 000 € (neuf intermédiaire), 10 000 €
-- (social), 12 000 € (très social), 10 700 € (ancien réhabilité). Travaux
-- ancien >= 30 % du prix. Fenêtre d'acquisition 21/02/2026 - 31/12/2028.
--
-- 1) Le statut devient sélectionnable comme dispositif du bien (opt-in),
--    avec deux champs compagnons pour le chiffrage exact.
-- 2) Le seed du levier est réécrit sans la réserve « à confirmer par décret ».

-- 1) dispositif_fiscal : + 'bailleur_prive'
alter table public.biens drop constraint biens_dispositif_fiscal_check;
alter table public.biens add constraint biens_dispositif_fiscal_check
  check (dispositif_fiscal in ('aucun','pinel','denormandie','loc_avantages','bailleur_prive'));

-- Champs compagnons (miroir des VALEURS_* de lib/types.ts)
alter table public.biens
  add column bp_niveau_loyer text
    check (bp_niveau_loyer in ('intermediaire','social','tres_social')),
  add column bp_etat_logement text
    check (bp_etat_logement in ('neuf','ancien_rehabilite'));

comment on column public.biens.bp_niveau_loyer is
  'Statut du bailleur privé : niveau de loyer conventionné (conditionne taux et plafond d''amortissement).';
comment on column public.biens.bp_etat_logement is
  'Statut du bailleur privé : neuf ou ancien réhabilité (travaux >= 30 % du prix, classe A/B).';

-- 2) Seed du levier : paramètres définitifs, plus de réserve décret
update public.regles_fiscales
set resume = 'Créé par la loi de finances 2026 (art. 47) : pour un appartement nu en immeuble collectif acquis entre le 21/02/2026 et le 31/12/2028 et loué à loyer plafonné (engagement 9 ans, résidence principale du locataire), un amortissement de 3 à 5,5 %/an assis sur 80 % du prix se déduit des revenus fonciers. Plafonds annuels : 8 000 € (neuf, loyer intermédiaire), 10 000 € (social), 12 000 € (très social), 10 700 € (ancien réhabilité, travaux d''au moins 30 % du prix). Le bien passe obligatoirement au régime réel et les amortissements sont réintégrés dans la plus-value à la revente. Aucun décret n''est attendu : le dispositif est applicable immédiatement (confirmation ministérielle de mars 2026) ; la doctrine BOFiP consolidée reste à surveiller.',
    source_label = 'Art. 47, loi n° 2026-103 du 19/02/2026 (LF 2026), application immédiate confirmée',
    source_url = 'https://www.legifrance.gouv.fr/eli/loi/2026/2/19/2026-103/jo/article_47'
where slug = 'statut-bailleur-prive'
  and type_bien = 'appartement';
