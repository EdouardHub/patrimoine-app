-- 0004_garage_box.sql — module garage/box (1re réplication du gabarit parking).
-- Source de vérité : docs/fiscalite-garage-box.md.
-- Delta clé : la TVA dépend de l'USAGE (stationnement = champ TVA + franchise ;
-- stockage nu = location de local nu exonérée).

alter table public.biens drop constraint biens_type_check;
alter table public.biens add constraint biens_type_check
  check (type in ('parking', 'garage', 'box'));

alter table public.biens add column usage_principal text not null default 'stationnement'
  check (usage_principal in ('stationnement', 'stockage', 'mixte'));

-- Règles fiscales garage-box (famille commune aux types garage et box)
insert into public.regles_fiscales (type_bien, annee, slug, titre, resume, source_label, source_url, ordre, niveau) values
('garage-box', 2026, 'choix-micro-vs-reel', 'Choix micro-foncier vs régime réel',
 'Le réel devient avantageux quand les charges réelles dépassent 30 % des loyers (abattement du micro). Attention : l''option pour le réel engage 3 ans et couvre tous les revenus fonciers du foyer.',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 1, 'base'),
('garage-box', 2026, 'charges-deductibles-reel', 'Déduire toutes les charges au régime réel',
 'Taxe foncière, intérêts d''emprunt et assurance emprunteur, assurance PNO, copropriété non récupérable, frais de gestion, entretien (porte, serrurerie, étanchéité) — plus le forfait de 20 € par local.',
 'Notice formulaire 2044', 'https://www.impots.gouv.fr/sites/default/files/formulaires/2044/2026/2044_5487.pdf', 2, 'base'),
('garage-box', 2026, 'deficit-foncier', 'Déficit foncier en cas de travaux',
 'Porte motorisée, étanchéité, électricité : les travaux d''un box créent vite un déficit, imputable sur le revenu global jusqu''à 10 700 € par an (hors intérêts d''emprunt).',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 3, 'base'),
('garage-box', 2026, 'franchise-tva', 'TVA : tout dépend de l''usage',
 'Loué pour STATIONNER : dans le champ de la TVA, mais la franchise en base (37 500 € de recettes, parkings inclus) dispense presque tout le monde. Loué NU pour STOCKER : location de local nu exonérée, aucune TVA à surveiller.',
 'BOFiP — TVA, locations immobilières', 'https://bofip.impots.gouv.fr/bofip/2846-PGP.html', 4, 'base'),
('garage-box', 2026, 'plus-value-15k', 'Exonération de plus-value si cession inférieure ou égale à 15 000 EUR',
 'Un prix de vente inférieur ou égal à 15 000 EUR exonère totalement la plus-value. Moins fréquent que pour une place simple (les box valent plus cher), mais le seuil s''apprécie par cédant : réel levier en indivision.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 5, 'base'),
('garage-box', 2026, 'abattements-detention', 'Abattements pour durée de détention',
 'Exonération d''impôt sur la plus-value au bout de 22 ans de détention, des prélèvements sociaux au bout de 30 ans. À visualiser avant toute revente.',
 'service-public.fr — plus-value immobilière', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F10864', 6, 'base'),
('garage-box', 2026, 'hors-cfe', 'Rester hors du champ de la CFE',
 'Location nue de longue durée sans services : gestion de patrimoine privé, pas de CFE. Attention au self-storage : surveillance dédiée, manutention ou services font basculer en activité professionnelle (CFE et BIC).',
 'BOFiP — CFE', 'https://bofip.impots.gouv.fr/bofip/819-PGP.html', 7, 'base'),
('garage-box', 2026, 'parking-accessoire', 'Garage ou box accessoire d''un logement',
 'Loué avec un logement (même bail ou dépendance étroite), le garage suit le régime du logement, y compris l''exonération de TVA. Loué meublé avec le logement, il bascule en BIC avec lui.',
 'BOFiP — TVA locations immobilières', 'https://bofip.impots.gouv.fr/bofip/2846-PGP.html', 8, 'base'),
('garage-box', 2026, 'seuil-ifi', 'Surveiller le seuil IFI',
 'Les garages et box entrent dans l''assiette de l''IFI si le patrimoine immobilier net du foyer dépasse 1,3 M EUR.',
 'impots.gouv.fr — IFI', 'https://www.impots.gouv.fr/particulier/limpot-sur-la-fortune-immobiliere', 9, 'base'),
('garage-box', 2026, 'charges-recuperables', 'Bien répartir les charges récupérables',
 'Distinguer dans le bail les charges récupérables sur le locataire de celles qui restent au propriétaire (déductibles au réel). En copropriété, vérifier aussi que le règlement autorise l''usage prévu (stockage, activité).',
 'service-public.fr — location de garage', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1024', 10, 'base'),
('garage-box', 2026, 'donation-avant-cession', 'Donation avant cession',
 'Donner le bien avant de le vendre purge la plus-value latente : la valeur déclarée dans la donation devient le prix de revient du donataire. La donation doit être réelle et précéder la vente (abus de droit sinon).',
 'BOFiP — prix d''acquisition à titre gratuit', 'https://bofip.impots.gouv.fr/bofip/56-PGP.html', 11, 'avance'),
('garage-box', 2026, 'csg-deductible', 'CSG déductible de 6,8 %',
 'Au régime réel, 6,8 points de la CSG payée sur les revenus fonciers se déduisent du revenu global de l''année suivante. Un avantage du réel que les comparaisons simplistes ignorent. Rien d''équivalent au micro.',
 'impots.gouv.fr — CSG déductible', 'https://www.impots.gouv.fr/particulier/questions/la-csg-est-elle-deductible', 12, 'avance'),
('garage-box', 2026, 'etalement-travaux-deficit', 'Regrouper les gros travaux',
 'Le déficit imputable sur le revenu global est plafonné à 10 700 € PAR AN : grouper les travaux (porte, étanchéité...) pour saturer le plafond, ou les étaler sur deux années s''ils le dépassent largement.',
 'Notice formulaire 2044', 'https://www.impots.gouv.fr/sites/default/files/formulaires/2044/2026/2044_5487.pdf', 13, 'avance'),
('garage-box', 2026, 'option-tva-recuperation', 'Renoncer à la franchise de TVA',
 'Pertinent uniquement pour l''usage stationnement : récupérer la TVA d''un box neuf ou de gros travaux en sortant de la franchise. Sans objet pour le stockage nu, déjà exonéré par nature.',
 'BOFiP — TVA locations de parkings', 'https://bofip.impots.gouv.fr/bofip/1237-PGP.html', 14, 'avance');
