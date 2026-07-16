-- 0006_audit_fiscal.sql — corrections issues du benchmark fiscal (docs/audit-fiscal-2026.md).
-- Ajoute le montant de travaux de rénovation énergétique de l'année : il alimente
-- le déficit foncier ET conditionne le plafond majoré à 21 400 € (art. 156 CGI,
-- prolongé jusqu'au 31/12/2027 par la LF 2026). Sans nouveau levier : les règles
-- 'renovation-energetique-deficit' existent déjà (seed 0005).

alter table public.biens
  add column travaux_renovation_energetique numeric(10,2);

comment on column public.biens.travaux_renovation_energetique is
  'Montant annuel des travaux de rénovation énergétique (part du déficit éligible au plafond majoré 21 400 €). Appartement nu, DPE F/G.';
