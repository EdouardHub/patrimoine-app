-- 0009 — Profil foyer enrichi (P-B) + stratégies patrimoniales du foyer (P-C).
-- Sources de vérité : docs/vision-montage-personnalise.md (12/07/2026) et le
-- skill Jarvis optimisation-fiscale/references/montages-avances.md.
-- Le NIVEAU DE RISQUE des stratégies (vert/orange/rouge) n'est PAS en base :
-- il est codé en dur dans lib/moteur/strategies.ts (garde-fou légal). Un slug
-- présent ici mais inconnu du moteur n'est pas affiché.

-- ============ 1) Extension public.profils (tout nullable / default inerte) ==
-- Les CHECK passent sur NULL (sémantique SQL). La policy RLS existante
-- (FOR ALL, niveau ligne) et le trigger updated_at couvrent ces colonnes.
-- Miroir TypeScript : lib/types.ts (tableaux as const, commentés "CHECK 0009").

alter table public.profils
  -- Famille
  add column situation_familiale text
    check (situation_familiale in ('seul','couple')),
  add column annee_naissance integer
    check (annee_naissance between 1900 and 2026),
  add column annee_naissance_conjoint integer
    check (annee_naissance_conjoint between 1900 and 2026),
  add column enfants jsonb not null default '[]'::jsonb
    check (jsonb_typeof(enfants) = 'array'),
  -- Revenus
  add column revenu_imposable_foyer numeric(12,2)
    check (revenu_imposable_foyer >= 0),
  -- Résidence principale (art. 35 bis, exonération RP)
  add column rp_statut text
    check (rp_statut in ('proprietaire','locataire')),
  add column rp_piece_libre boolean not null default false,
  add column rp_zone_idf boolean,
  add column rp_piece_surface_m2 numeric(5,1)
    check (rp_piece_surface_m2 > 0 and rp_piece_surface_m2 <= 200),
  -- Projets à 5 ans (cases à cocher : false = non coché, ne déclenche rien)
  add column projet_vendre boolean not null default false,
  add column projet_acheter boolean not null default false,
  add column projet_demenager boolean not null default false,
  add column projet_transmettre boolean not null default false,
  add column projet_retraite boolean not null default false,
  -- Préférences (matrice profils A/B/C de montages-avances.md)
  add column ambition text
    check (ambition in ('securiser','optimiser','structurer')),
  add column temps_disponible text
    check (temps_disponible in ('minimal','quelques_heures','investi')),
  add column tolerance_engagement text
    check (tolerance_engagement in ('reversible','engagements_ok','structures_ok'));

comment on column public.profils.enfants is
  'Tableau [{annee_naissance int|null, statut ''mineur''|''majeur_rattache''|''majeur_detache'', etudiant bool}]. La forme des items est validée par le Server Action (liste blanche) ; le CHECK ne garantit que le type array.';
comment on column public.profils.rp_zone_idf is
  'Seuil art. 35 bis : 215 EUR/m2/an en IdF, 159 ailleurs (2026). NULL = inconnu, le moteur affiche la fourchette.';
comment on column public.profils.revenu_imposable_foyer is
  'Revenu imposable de l''avis d''imposition. S''il est renseigné, la TMI marginale réelle (barème 2026 / parts) PRIME sur la colonne tmi.';

-- ============ 2) Seed : les 15 stratégies foyer (2026) ============
-- Source de vérité : montages-avances.md (skill optimisation-fiscale).
-- source_url toutes vérifiées (HTTP 200) le 16/07/2026.

insert into public.regles_fiscales (type_bien, annee, slug, titre, resume, source_label, source_url, ordre, niveau) values
('foyer', 2026, 'arbitrage-enfant-majeur', 'Enfant majeur : rattachement, pension ou usufruit temporaire',
 'Trois options s''excluent pour un enfant majeur : le rattachement (avantage plafonné à 1 807 €), la pension alimentaire déduite (jusqu''à 6 855 €, forfait 4 075 € s''il vit chez vous) ou la donation temporaire d''usufruit d''un bien loué (les loyers s''imposent chez l''enfant). Le bon choix dépend de votre TMI, à réarbitrer chaque année.',
 'service-public.fr — rattachement d''un enfant majeur', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F3085', 1, 'base'),
('foyer', 2026, 'article-35bis', 'Louer une chambre de sa résidence principale, exonérée d''impôt',
 'Louer meublée une partie de sa résidence principale à un locataire qui en fait sa résidence principale est totalement exonéré d''impôt si le loyer reste sous 215 €/m²/an en Île-de-France, 159 € ailleurs (2026). Dispositif borné au 31/12/2026 (art. 35 bis CGI), reconduction à vérifier.',
 'impots.gouv.fr — location meublée (art. 35 bis CGI)', 'https://www.impots.gouv.fr/particulier/location-meublee', 2, 'base'),
('foyer', 2026, 'per-soupape', 'PER : écrêter une année de gros revenus fonciers',
 'Un versement sur un plan d''épargne retraite se déduit du revenu global (plancher 4 806 € en 2026, report du plafond non utilisé sur 5 ans, plus de déduction après 70 ans). La soupape quand les revenus fonciers font monter la tranche : économie = versement × TMI, contre blocage des fonds jusqu''à la retraite.',
 'service-public.fr — plan d''épargne retraite', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F34982', 3, 'base'),
('foyer', 2026, 'timing-669', 'Transmettre avant un palier d''âge du barème usufruit',
 'La valeur de l''usufruit que vous conservez baisse de 10 points à 61 ans puis 71 ans (barème de l''art. 669 CGI, inchangé depuis 2004) : donner la nue-propriété avant l''année d''un palier réduit d''autant l''assiette taxable. Un pur levier de calendrier, qui ne coûte rien tant que rien n''est signé.',
 'service-public.fr — droits de donation (art. 669 CGI)', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F14203', 4, 'avance'),
('foyer', 2026, 'donation-nue-propriete', 'Donation de nue-propriété avec réserve d''usufruit',
 'Donner la nue-propriété à ses enfants en conservant l''usufruit : les droits sont calculés sur la seule nue-propriété (60 % de la valeur à 65 ans), vous gardez revenus et usage à vie, et au décès l''usufruit rejoint la nue-propriété sans droits ni formalité (art. 1133 CGI). Irréversible : donner et retenir ne vaut.',
 'service-public.fr — droits de donation', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F14203', 5, 'avance'),
('foyer', 2026, 'achat-nue-propriete', 'Acheter en nue-propriété',
 'Acheter la nue-propriété d''un bien avec une décote de 25 à 40 % : pendant le démembrement, zéro revenu imposable, zéro gestion, et le bien est hors IFI (l''usufruitier en est redevable, art. 968 CGI). À l''extinction, pleine propriété automatique sans droits. Contrepartie : capital immobilisé 10 à 20 ans sans revenus.',
 'economie.gouv.fr — investir dans l''immobilier', 'https://www.economie.gouv.fr/particuliers/gerer-mon-argent/investir-dans-limmobilier', 6, 'avance'),
('foyer', 2026, 'donation-avant-cession', 'Donner avant de vendre purge la plus-value',
 'Donner un bien avant de le vendre purge la plus-value latente : le donataire revend au prix reçu, sans plus-value. Conditions absolues : la donation précède la vente et le prix revient réellement au donataire — toute réappropriation est un abus de droit (CADF, séance du 14/11/2024).',
 'BOFiP — prix d''acquisition à titre gratuit', 'https://bofip.impots.gouv.fr/bofip/56-PGP.html', 7, 'avance'),
('foyer', 2026, 'sci-ir-transmission', 'SCI à l''IR : transmettre des parts, pas économiser l''impôt',
 'La SCI à l''IR ne change rien à l''impôt (chacun déclare sa quote-part comme en direct). Son intérêt est patrimonial : donner des parts progressivement (100 000 € par parent et par enfant tous les 15 ans), avec une décote d''illiquidité de 10 à 15 %, et éviter l''indivision. Incompatible avec la location meublée.',
 'service-public.fr — droits de donation', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F14203', 8, 'avance'),
('foyer', 2026, 'sarl-famille', 'SARL de famille : le meublé à plusieurs',
 'La seule société qui conserve le régime LMNP : amortissements BIC et plus-value des particuliers à la revente (amortissements réintégrés depuis 2025, comme en direct). Réservée aux parents en ligne directe, frères, sœurs et conjoints. Contreparties : réel obligatoire, comptabilité 1 000 à 2 500 €/an, gérant majoritaire affilié SSI.',
 'impots.gouv.fr — location meublée', 'https://www.impots.gouv.fr/particulier/location-meublee', 9, 'avance'),
('foyer', 2026, 'sci-is-capitalisation', 'SCI à l''IS : capitaliser, jamais sur le seul critère des loyers',
 'Pendant la détention, amortissements et IS à 15/25 % rendent les loyers peu imposés. Mais à la sortie : plus-value calculée sur la valeur nette comptable, aucun abattement de détention, IS puis flat tax pour sortir l''argent. Détenu 20 ans, souvent plus cher qu''en direct — à ne jamais choisir sans simuler la sortie avec un professionnel.',
 'service-public.fr — impôt sur les sociétés', 'https://entreprendre.service-public.fr/vosdroits/F23575', 10, 'avance'),
('foyer', 2026, 'location-enfant', 'Louer à son enfant détaché : légal mais surveillé',
 'Louer à son enfant non rattaché est légal avec un bail réel et un loyer de marché (décote tolérée d''environ 10 à 15 %) ; les charges et intérêts restent déductibles et l''enfant peut percevoir des APL. Loyer sous-évalué = acte anormal de gestion (rehaussement, refus du déficit) ; bail fictif = pénalités. Exclu des dispositifs à plafonds de loyers.',
 'impots.gouv.fr — revenus fonciers', 'https://www.impots.gouv.fr/node4008', 11, 'avance'),
('foyer', 2026, 'obo-immobilier', 'OBO : vendre son bien à sa propre SCI',
 'Vendre son bien à une SCI que l''on contrôle dégage des liquidités et prépare la transmission, mais les frais (droits de mutation ~7,5 %, notaire, plus-value éventuelle) absorbent souvent l''intérêt, et le montage exige prix de marché strict, vraie gestion et justification patrimoniale réelle (art. L64 A LPF). Jamais sur la résidence principale.',
 'service-public.fr — impôt sur les sociétés (art. L64 A LPF)', 'https://entreprendre.service-public.fr/vosdroits/F23575', 12, 'avance'),
('foyer', 2026, 'prevention-usufruit-societe-is', 'À éviter : céder l''usufruit temporaire à sa société à l''IS',
 'Le « montage magique » d''avant 2012 (loger l''usufruit de ses biens dans une société à l''IS pour neutraliser ses revenus fonciers) est mort : le produit de la première cession d''usufruit temporaire est imposé comme un revenu (art. 13-5 CGI), et sans substance économique c''est l''abus de droit. Les offres qui circulent encore sur ce schéma sont des pièges.',
 'service-public.fr — impôt sur les sociétés (art. 13-5 CGI)', 'https://entreprendre.service-public.fr/vosdroits/F23575', 13, 'avance'),
('foyer', 2026, 'prevention-donation-fictive', 'À éviter : donation suivie de réappropriation',
 'Donner un bien puis récupérer le prix de vente (fonds qui reviennent au donateur, quasi-usufruit de façade postérieur à la vente) : donation fictive, abus de droit, pénalités de 80 % (CADF, 14/11/2024). Le dépouillement doit être irrévocable et effectif — chronologie et flux bancaires font foi.',
 'BOFiP — prix d''acquisition à titre gratuit (art. L64 LPF)', 'https://bofip.impots.gouv.fr/bofip/56-PGP.html', 14, 'avance'),
('foyer', 2026, 'prevention-baux-complaisance', 'À éviter : loyers et prix de complaisance',
 'Loyer fictif à un proche pour créer du déficit, prix de vente minoré entre proches, fausse résidence principale au moment de la vente : requalification et pénalités de 40 à 80 % (art. L64 LPF). L''administration recoupe baux, flux bancaires et consommations d''énergie.',
 'impots.gouv.fr — revenus fonciers (art. L64 LPF)', 'https://www.impots.gouv.fr/node4008', 15, 'avance')
on conflict (type_bien, annee, slug) do nothing;
