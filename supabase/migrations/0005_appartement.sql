-- 0005_appartement.sql — module appartement loué NU (3e type de bien).
-- Source de vérité : docs/fiscalite-appartement-nu.md (valeurs 2026 vérifiées en ligne).
-- Périmètre : location nue d'habitation. Le meublé reste un module à venir.

alter table public.biens drop constraint biens_type_check;
alter table public.biens add constraint biens_type_check
  check (type in ('parking', 'garage', 'box', 'appartement'));

alter table public.biens
  add column surface_m2 numeric(6,2),
  add column classe_dpe text check (classe_dpe in ('A','B','C','D','E','F','G')),
  add column zone_encadrement boolean not null default false,
  add column dispositif_fiscal text not null default 'aucun'
    check (dispositif_fiscal in ('aucun','pinel','denormandie','loc_avantages')),
  add column location_meublee boolean not null default false,
  add column assurance_gli_annuelle numeric(10,2);

-- ============ Règles fiscales, famille 'appartement' (loué nu) ============
-- 14 communes adaptées + 8 propres à l'habitation.
insert into public.regles_fiscales (type_bien, annee, slug, titre, resume, source_label, source_url, ordre, niveau) values
('appartement', 2026, 'choix-micro-vs-reel', 'Choix micro-foncier vs régime réel',
 'Le réel devient avantageux quand les charges réelles dépassent 30 % des loyers (abattement du micro). Sur un appartement avec crédit et travaux, c''est fréquent. L''option engage 3 ans et couvre tous les revenus fonciers du foyer.',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 1, 'base'),
('appartement', 2026, 'charges-deductibles-reel', 'Déduire toutes les charges au régime réel',
 'Taxe foncière, intérêts et assurance d''emprunt, assurance PNO, garantie loyers impayés, copropriété non récupérable, frais de gestion, travaux d''entretien et d''amélioration — plus le forfait de 20 € par local.',
 'Notice formulaire 2044', 'https://www.impots.gouv.fr/sites/default/files/formulaires/2044/2026/2044_5487.pdf', 2, 'base'),
('appartement', 2026, 'deficit-foncier', 'Déficit foncier en cas de travaux',
 'Quand les charges dépassent les loyers, le déficit s''impute sur le revenu global jusqu''à 10 700 € par an (hors intérêts d''emprunt), le surplus se reportant 10 ans. Voir le levier « rénovation énergétique » pour le plafond doublé.',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 3, 'base'),
('appartement', 2026, 'franchise-tva', 'TVA : exonérée par nature',
 'La location nue d''un logement d''habitation est exonérée de TVA, sans option possible (art. 261 D CGI). Aucun seuil à surveiller, aucune démarche : contrairement à un parking, la TVA n''est jamais un sujet.',
 'BOFiP — TVA locations immobilières', 'https://bofip.impots.gouv.fr/bofip/2846-PGP.html', 4, 'base'),
('appartement', 2026, 'plus-value-15k', 'Exonération de plus-value si cession inférieure ou égale à 15 000 EUR',
 'Un prix de vente inférieur ou égal à 15 000 EUR exonère la plus-value. Presque jamais atteint pour un appartement, mais le seuil s''apprécie par cédant : utile en indivision sur un petit bien.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 5, 'base'),
('appartement', 2026, 'abattements-detention', 'Abattements pour durée de détention',
 'Exonération d''impôt sur la plus-value au bout de 22 ans de détention, des prélèvements sociaux au bout de 30 ans. La résidence principale, elle, est totalement exonérée : ne concerne que le locatif.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 6, 'base'),
('appartement', 2026, 'hors-cfe', 'Pas de CFE en location nue',
 'La location nue d''un logement d''habitation n''est pas une activité professionnelle : pas de CFE. La CFE concerne la location meublée, un régime différent (BIC) qui fera l''objet d''un module dédié.',
 'BOFiP — CFE', 'https://bofip.impots.gouv.fr/bofip/819-PGP.html', 7, 'base'),
('appartement', 2026, 'annexes-logement', 'Cave et parking loués avec le logement',
 'Une cave ou un parking loués avec l''appartement, au même locataire et dans le même bail, suivent le régime du logement : mêmes loyers fonciers, même exonération de TVA. Un parking loué à part reprend sa fiscalité propre.',
 'BOFiP — TVA locations immobilières', 'https://bofip.impots.gouv.fr/bofip/2846-PGP.html', 8, 'base'),
('appartement', 2026, 'seuil-ifi', 'Surveiller le seuil IFI',
 'L''appartement locatif entre dans l''assiette de l''IFI si le patrimoine immobilier net du foyer dépasse 1,3 M EUR (la résidence principale bénéficie d''un abattement de 30 %).',
 'impots.gouv.fr — IFI', 'https://www.impots.gouv.fr/particulier/limpot-sur-la-fortune-immobiliere', 9, 'base'),
('appartement', 2026, 'charges-recuperables', 'Bien répartir les charges récupérables',
 'La liste des charges récupérables sur le locataire est fixée par le décret du 26 août 1987 (eau, chauffage collectif, ascenseur, ordures ménagères...). La régularisation annuelle est obligatoire ; seule la part non récupérable est déductible au réel.',
 'service-public.fr — charges récupérables', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F947', 10, 'base'),
('appartement', 2026, 'donation-avant-cession', 'Donation avant cession',
 'Donner le bien avant de le vendre purge la plus-value latente : la valeur déclarée dans la donation devient le prix de revient du donataire. La donation doit être réelle et précéder la vente (abus de droit sinon).',
 'BOFiP — prix d''acquisition à titre gratuit', 'https://bofip.impots.gouv.fr/bofip/56-PGP.html', 11, 'avance'),
('appartement', 2026, 'csg-deductible', 'CSG déductible de 6,8 %',
 'Au régime réel, 6,8 points de la CSG payée sur les revenus fonciers se déduisent du revenu global de l''année suivante. Un avantage du réel que les comparaisons simplistes ignorent. Rien d''équivalent au micro.',
 'impots.gouv.fr — CSG déductible', 'https://www.impots.gouv.fr/particulier/questions/la-csg-est-elle-deductible', 12, 'avance'),
('appartement', 2026, 'etalement-travaux-deficit', 'Regrouper les gros travaux',
 'Le déficit imputable sur le revenu global est plafonné par an : grouper les travaux pour saturer le plafond, ou les étaler s''ils le dépassent largement, optimise l''économie d''impôt. La date de paiement fait foi.',
 'Notice formulaire 2044', 'https://www.impots.gouv.fr/sites/default/files/formulaires/2044/2026/2044_5487.pdf', 13, 'avance'),
('appartement', 2026, 'dpe-interdiction-location', 'DPE : interdictions et gel des loyers',
 'Loi Climat et Résilience : classe G interdite à la location depuis 2025, classe F en 2028, classe E en 2034. Les logements F et G ont en outre leur loyer gelé (aucune hausse ni indexation) depuis août 2022.',
 'service-public.gouv.fr — passoires thermiques', 'https://www.service-public.gouv.fr/particuliers/actualites/A17975', 14, 'base'),
('appartement', 2026, 'renovation-energetique-deficit', 'Déficit foncier doublé pour la rénovation énergétique',
 'Le plafond d''imputation du déficit passe de 10 700 € à 21 400 €/an quand les travaux font sortir le logement du statut de passoire (E, F ou G vers A à D). Prolongé jusqu''au 31 décembre 2027 par la loi de finances 2026.',
 'impots.gouv.fr — déficit foncier', 'https://www.impots.gouv.fr/node4008', 15, 'avance'),
('appartement', 2026, 'encadrement-loyers', 'Encadrement des loyers en zone tendue',
 'Dans une soixantaine de communes (Paris, Lyon, Lille, Bordeaux, Montpellier...), le loyer ne peut dépasser un loyer de référence majoré fixé par arrêté, exprimé en €/m². Un dépassement expose à une action du locataire et à une amende.',
 'service-public.fr — encadrement des loyers', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1314', 16, 'base'),
('appartement', 2026, 'irl-revision', 'Réviser le loyer chaque année (IRL)',
 'Le loyer ne peut être révisé qu''une fois par an, si le bail le prévoit, dans la limite de l''indice de référence des loyers (IRL). La révision n''est pas rétroactive au-delà d''un an : une année oubliée est perdue. Gel total pour les passoires F et G.',
 'service-public.fr — révision du loyer', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1311', 17, 'base'),
('appartement', 2026, 'regularisation-charges', 'Régulariser les charges chaque année',
 'Quand les charges sont payées par provisions, la régularisation annuelle sur charges réelles est obligatoire, justificatifs à l''appui. L''oublier, c''est avancer des charges qui restent à votre charge et fausser votre déclaration au réel.',
 'service-public.fr — charges locatives', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F947', 18, 'base'),
('appartement', 2026, 'dispositif-defiscalisation', 'Respecter les obligations de votre dispositif',
 'Pinel (clos aux nouveaux investissements depuis fin 2024, engagements en cours poursuivis), Denormandie et Loc''Avantages (ouverts jusqu''à fin 2027) imposent des plafonds de loyer et de ressources du locataire : leur non-respect entraîne la reprise de l''avantage fiscal.',
 'economie.gouv.fr — investissement locatif', 'https://www.economie.gouv.fr/particuliers/gerer-mon-argent/investir-dans-limmobilier', 19, 'avance'),
('appartement', 2026, 'tlv-logement-vacant', 'Taxe sur les logements vacants',
 'Un logement vacant depuis au moins un an en zone tendue est taxé à 17 % de la valeur locative la première année, 34 % les suivantes. La vacance coûte donc doublement : ni loyer, ni économie de taxe. Fusion TLV/THLV en 2027.',
 'impots.gouv.fr — logements vacants', 'https://www.impots.gouv.fr/particulier/questions/taxe-sur-les-logements-vacants-tlv-et-taxe-dhabitation-sur-les-logements', 20, 'base'),
('appartement', 2026, 'gli-securisation', 'Sécuriser les loyers (GLI ou Visale)',
 'La garantie loyers impayés (2 à 4 % du loyer annuel) est déductible au régime réel ; elle ne se cumule pas avec une caution personne physique. Visale (Action Logement) est une alternative gratuite. Sécuriser sans renchérir inutilement.',
 'service-public.fr — garantie loyers impayés', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F31240', 21, 'base');
