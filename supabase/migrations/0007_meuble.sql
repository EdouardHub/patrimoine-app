-- 0007_meuble.sql — module location MEUBLÉE (LMNP, régime BIC), 4e famille fiscale.
-- Source de vérité : docs/fiscalite-meuble.md (valeurs 2026 vérifiées en ligne).
-- Le meublé reste stocké type='appartement' + location_meublee=true ; il est
-- routé vers la famille 'meuble' par familleFiscale(bien). Périmètre : LMNP
-- (micro-BIC vs réel + amortissements) ; LMP détecté mais non calculé.

alter table public.biens
  add column type_location_meublee text
    check (type_location_meublee in ('longue_duree', 'tourisme_classe', 'tourisme_non_classe')),
  add column valeur_mobilier numeric(10,2),
  add column part_terrain_pct numeric(5,2);

comment on column public.biens.type_location_meublee is
  'Sous-type de meublé (LMNP) : longue durée / tourisme classé (77 700 €, 50 %) ou non classé (15 000 €, 30 %).';
comment on column public.biens.valeur_mobilier is
  'Valeur du mobilier, base de son amortissement au réel BIC (~7 ans).';
comment on column public.biens.part_terrain_pct is
  'Part du terrain non amortissable (défaut 15 %) : exclue de l''assiette d''amortissement de l''immeuble.';

-- ============ Règles fiscales, famille 'meuble' (LMNP, BIC) ============
insert into public.regles_fiscales (type_bien, annee, slug, titre, resume, source_label, source_url, ordre, niveau) values
('meuble', 2026, 'choix-micro-bic-vs-reel', 'Micro-BIC ou régime réel',
 'Le meublé relève des BIC : on compare le micro-BIC (abattement 50 % en longue durée ou tourisme classé, 30 % en tourisme non classé) au régime réel, qui déduit les charges ET les amortissements. Le réel gagne presque toujours en longue durée.',
 'impots.gouv.fr — location meublée', 'https://www.impots.gouv.fr/particulier/location-meublee', 1, 'base'),
('meuble', 2026, 'amortissement-lmnp', 'Amortir le bien et le mobilier',
 'L''atout du réel : l''immeuble (hors terrain, ~30 ans) et le mobilier (~7 ans) s''amortissent et effacent souvent le résultat imposable. Un amortissement ne peut créer de déficit (art. 39 C) : l''excédent se reporte sans limite de durée.',
 'CGI art. 39 C — BOFiP BIC', 'https://bofip.impots.gouv.fr/bofip/3610-PGP.html', 2, 'base'),
('meuble', 2026, 'seuil-micro-bic', 'Surveiller le seuil du micro-BIC',
 'Le micro-BIC s''applique sous 77 700 € de recettes (longue durée / tourisme classé) ou 15 000 € (tourisme non classé). Au-delà, le régime réel devient obligatoire.',
 'CGI art. 50-0 — loi Le Meur 2024', 'https://www.impots.gouv.fr/particulier/location-meublee', 3, 'base'),
('meuble', 2026, 'cfe-meuble', 'CFE : due en meublé',
 'La location meublée est une activité BIC : elle est soumise à la cotisation foncière des entreprises (CFE), sauf exonération de la cotisation minimum sous 5 000 € de recettes. C''est une charge déductible au réel.',
 'BOFiP — BOI-IF-CFE', 'https://bofip.impots.gouv.fr/bofip/819-PGP.html', 4, 'base'),
('meuble', 2026, 'plus-value-15k', 'Exonération de plus-value si cession inférieure ou égale à 15 000 EUR',
 'Comme en direct, un prix de cession inférieur ou égal à 15 000 EUR exonère la plus-value (par cédant, apprécié sur la quote-part). Rare sur un logement, utile en indivision.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 5, 'base'),
('meuble', 2026, 'abattements-detention', 'Abattements pour durée de détention',
 'La plus-value LMNP suit le régime des particuliers : exonération d''impôt sur le revenu à 22 ans de détention, de prélèvements sociaux à 30 ans.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 6, 'base'),
('meuble', 2026, 'frais-comptabilite', 'Déduire l''expert-comptable au réel',
 'Au régime réel, les frais de comptabilité (tenue de la liasse 2031/2033, souvent via un expert-comptable) sont déductibles. Ils sont à mettre en balance avec l''économie d''impôt permise par les amortissements.',
 'impots.gouv.fr — BIC', 'https://www.impots.gouv.fr/particulier/location-meublee', 7, 'base'),
('meuble', 2026, 'dpe-interdiction-location', 'DPE : calendrier des interdictions',
 'Le meublé d''habitation reste soumis au calendrier des passoires : G interdit à la location depuis 2025, F en 2028, E en 2034, avec gel du loyer pour les F et G.',
 'service-public.gouv.fr — passoires thermiques', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1314', 8, 'base'),
('meuble', 2026, 'encadrement-loyers', 'Encadrement des loyers en zone tendue',
 'En zone d''encadrement, le loyer d''un meublé est plafonné par le loyer de référence majoré fixé par arrêté préfectoral (grille meublée dédiée). Vérifiez votre loyer au m².',
 'service-public.fr — encadrement des loyers', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1314', 9, 'base'),
('meuble', 2026, 'plus-value-lmnp-2025', 'Plus-value LMNP : réintégration des amortissements',
 'Depuis la loi de finances 2025, la plus-value de cession d''un LMNP réintègre les amortissements déduits (le prix de revient en est minoré, la plus-value augmente). Les biens en résidences-services (étudiantes, seniors, handicap) en sont exclus.',
 'CGI art. 150 VB — LF 2025 art. 84', 'https://www.impots.gouv.fr/particulier/questions/je-vends-un-bien-immobilier-donne-en-location-meublee-comment-se-calcule-la', 10, 'avance'),
('meuble', 2026, 'bascule-lmp', 'Surveiller la bascule en LMP',
 'Vous passez loueur professionnel (LMP) si les recettes meublées du foyer dépassent 23 000 EUR par an ET la moitié de ses revenus professionnels. Conséquences lourdes (cotisations sociales SSI, plus-value professionnelle) : à surveiller, ce module ne les calcule pas.',
 'CGI art. 155-IV', 'https://www.impots.gouv.fr/particulier/location-meublee', 11, 'avance'),
('meuble', 2026, 'csg-deductible', 'CSG déductible au réel',
 'Au régime réel avec un résultat imposable positif, 6,8 points de la CSG payée sur ce résultat se déduisent du revenu global de l''année suivante. Sans effet si les amortissements ramènent le résultat à zéro.',
 'CGI art. 154 quinquies', 'https://www.impots.gouv.fr/particulier/location-meublee', 12, 'avance');
