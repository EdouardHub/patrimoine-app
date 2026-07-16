-- 0003_leviers_avances.sql — profondeur experte (retours Edouard 08/07/2026) :
-- niveau base/avance sur les règles + 4 leviers avancés sourcés.
-- Source de vérité : docs/fiscalite-parking.md section 10 (leviers 11-14).

alter table public.regles_fiscales
  add column niveau text not null default 'base'
    check (niveau in ('base', 'avance'));

insert into public.regles_fiscales (type_bien, annee, slug, titre, resume, source_label, source_url, ordre, niveau) values
('parking', 2026, 'donation-avant-cession', 'Donation avant cession',
 'Donner le bien avant de le vendre purge la plus-value latente : la valeur déclarée dans la donation devient le prix de revient du donataire. La donation doit être réelle et précéder la vente (abus de droit sinon).',
 'BOFiP — prix d''acquisition à titre gratuit', 'https://bofip.impots.gouv.fr/bofip/56-PGP.html', 11, 'avance'),
('parking', 2026, 'csg-deductible', 'CSG déductible de 6,8 %',
 'Au régime réel, 6,8 points de la CSG payée sur les revenus fonciers se déduisent du revenu global de l''année suivante. Un avantage du réel que les comparaisons simplistes ignorent. Rien d''équivalent au micro.',
 'impots.gouv.fr — CSG déductible', 'https://www.impots.gouv.fr/particulier/questions/la-csg-est-elle-deductible', 12, 'avance'),
('parking', 2026, 'etalement-travaux-deficit', 'Regrouper les gros travaux',
 'Le déficit imputable sur le revenu global est plafonné à 10 700 € PAR AN : grouper les travaux pour saturer le plafond (ou les étaler sur deux années s''ils le dépassent largement) maximise l''économie d''impôt.',
 'Notice formulaire 2044', 'https://www.impots.gouv.fr/sites/default/files/formulaires/2044/2026/2044_5487.pdf', 13, 'avance'),
('parking', 2026, 'option-tva-recuperation', 'Renoncer à la franchise de TVA',
 'Sortir volontairement de la franchise permet de récupérer la TVA sur un parking acheté neuf (20 % du prix) ou sur de gros travaux. En contrepartie : TVA facturée au locataire et déclarations. Pertinent en volume.',
 'BOFiP — TVA locations de parkings', 'https://bofip.impots.gouv.fr/bofip/1237-PGP.html', 14, 'avance');
