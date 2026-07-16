-- 0008 — Deux corrections issues de la contre-expertise fiscale (11-12/07/2026,
-- skill Jarvis `optimisation-fiscale`) :
--   1. CSG déductible : elle joue au micro COMME au réel. L'ancien resume la
--      présentait comme un avantage exclusif du réel (« rien d'équivalent au
--      micro ») — faux (art. 154 quinquies CGI ; BOI-IR-BASE-20-20).
--   2. Nouveau levier « statut du bailleur privé » (amortissement en location
--      nue, LF 2026) pour l'appartement nu.

-- 1) CSG déductible — biens fonciers (parking, garage-box, appartement)
update public.regles_fiscales
set resume = 'La CSG déductible de 6,8 points joue au micro-foncier comme au réel : elle suit l''assiette imposable (70 % des loyers au micro, résultat net au réel) et se déduit du revenu global de l''année suivante. La compter seulement au réel biaise la comparaison, car l''assiette micro est souvent la plus grosse. Rien en revanche pour les revenus au PFU.',
    source_url = 'https://www.impots.gouv.fr/particulier/questions/la-csg-est-elle-deductible'
where slug = 'csg-deductible'
  and type_bien in ('parking', 'garage-box', 'appartement');

-- 1bis) CSG déductible — meublé (BIC), même principe avec la nuance amortissements
update public.regles_fiscales
set resume = 'La CSG déductible de 6,8 points joue au micro-BIC comme au réel, sur le résultat imposable, et se déduit du revenu global de l''année suivante. Nuance meublé : au réel, les amortissements ramènent souvent le résultat — donc la CSG déductible — à zéro, alors que le micro-BIC conserve une assiette.'
where slug = 'csg-deductible'
  and type_bien = 'meuble';

-- 2) Nouveau levier — statut du bailleur privé (LF 2026), appartement nu
insert into public.regles_fiscales
  (type_bien, annee, slug, titre, resume, source_label, source_url, ordre, niveau)
values
('appartement', 2026, 'statut-bailleur-prive',
 'Statut du bailleur privé (amortissement en location nue, LF 2026)',
 'Nouveau depuis la loi de finances 2026 : pour un appartement nu en immeuble collectif acquis entre 2026 et 2028 et loué à loyer plafonné (engagement 9 ans, résidence principale du locataire), un amortissement de 3 à 5,5 %/an assis sur 80 % du prix se déduit des revenus fonciers, plafonné à 8 000 €/an par foyer. Le bien passe obligatoirement au régime réel et les amortissements sont réintégrés dans la plus-value à la revente. Dispositif récent : plusieurs paramètres (plafonds majorés, nombre de logements, part de travaux en réhabilitation) restent à confirmer par décret.',
 'Loi de finances 2026 (décrets et BOFiP à paraître)', 'https://www.impots.gouv.fr', 22, 'avance')
on conflict (type_bien, annee, slug) do nothing;
