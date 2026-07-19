import type { Bien, Profil, EnfantProfil, StatutEnfant } from "../types";
import { VALEURS_STATUT_ENFANT } from "../types";
import { loyersAnnuels } from "../calculs";
import { tmiMarginale, impotRevenu, type ConsolidationFoncier } from "./foyer";
import { estimerIfi, type RegleFiscale } from "./checklist";
import { comparerRegimes, TAUX_PS } from "./comparateur";

/*
  Stratégies patrimoniales du foyer — étage 2 de la « vision montage
  personnalisé » (P-C). Évalue les montages du catalogue sourcé
  (skill optimisation-fiscale, references/montages-avances.md) sur la
  situation déclarée du foyer : famille, âges, projets, préférences.

  Garde-fous NON NÉGOCIABLES, codés en dur ici (jamais en base) :
  - le niveau de risque vient de RISQUE_PAR_SLUG : un slug seedé en base
    mais inconnu de ce module N'EST PAS affiché ;
  - orange → jamais mieux que « information », renvoi professionnel forcé ;
  - rouge → « prévention » uniquement (documenter le piège), jamais un gain.

  Doctrine de chiffrage (comme le reste du moteur) : aucun chiffre inventé.
  Chaque évaluateur dégrade proprement : chiffré → fourchette → prélèvements
  sociaux seuls → non chiffré avec la raison exacte dans `manques`.

  Imports relatifs uniquement : module compilable seul (tests node hors Next).
*/

export const ANNEE_STRATEGIES = 2026;

/* ── Constantes 2026 (sources : references du skill, vérifiées 11-12/07/2026,
      + art. 777 CGI re-vérifié en ligne le 16/07/2026) ── */

/** Art. 669 I CGI — valeur de l'usufruit viager selon l'âge révolu de l'usufruitier. */
export function usufruitViager(age: number): number {
  if (age < 21) return 0.9;
  if (age < 31) return 0.8;
  if (age < 41) return 0.7;
  if (age < 51) return 0.6;
  if (age < 61) return 0.5;
  if (age < 71) return 0.4;
  if (age < 81) return 0.3;
  if (age < 91) return 0.2;
  return 0.1;
}

/** Art. 669 II CGI — usufruit temporaire : 23 % de la pleine propriété par tranche de 10 ans. */
export const USUFRUIT_TEMPORAIRE_PAR_TRANCHE_10_ANS = 0.23;
/** Art. 779 CGI — abattement en ligne directe, par parent et par enfant, rechargeable tous les 15 ans. */
export const ABATTEMENT_DONATION_LIGNE_DIRECTE = 100_000;
/** Pension alimentaire déductible pour un enfant majeur détaché (2026, doublée si marié/chargé de famille). */
export const PENSION_MAX_2026 = 6_855;
/** Forfait sans justificatifs si l'enfant majeur vit sous votre toit (2026). */
export const FORFAIT_HEBERGEMENT_2026 = 4_075;
/** Plafonnement de l'avantage du quotient familial, par demi-part (2026). */
export const PLAFOND_DEMI_PART_2026 = 1_807;
/** Plancher de déduction PER (2026). Report du plafond non utilisé : 5 ans. */
export const PER_PLANCHER_2026 = 4_806;
/** Plus de déduction PER après 70 ans (LF 2026). */
export const PER_AGE_MAX = 70;
/** Art. 35 bis CGI — loyer « raisonnable » 2026, €/m²/an. Dispositif borné au 31/12/2026. */
export const SEUIL_35BIS_IDF_2026 = 215;
export const SEUIL_35BIS_PROVINCE_2026 = 159;
export const FIN_35BIS = "31/12/2026";
/** Seuil d'assujettissement IFI. */
export const SEUIL_IFI = 1_300_000;
/** Décote habituelle d'un achat en nue-propriété. */
export const DECOTE_ACHAT_NP: readonly [number, number] = [0.25, 0.4];
/** Décote d'illiquidité admise sur des parts de SCI données. */
export const DECOTE_PARTS_SCI: readonly [number, number] = [0.1, 0.15];

/**
 * Barème DMTG en ligne directe (art. 777 CGI, re-vérifié en ligne le
 * 16/07/2026 : tranches inchangées en 2026). [borne haute, taux].
 */
export const BAREME_DMTG_LIGNE_DIRECTE: readonly [number, number][] = [
  [8_072, 0.05],
  [12_109, 0.1],
  [15_932, 0.15],
  [552_324, 0.2],
  [902_838, 0.3],
  [1_805_677, 0.4],
  [Infinity, 0.45],
];

/** Droits de donation/succession en ligne directe sur une part nette taxable (après abattement). */
export function droitsLigneDirecte(partNetteTaxable: number): number {
  if (partNetteTaxable <= 0) return 0;
  let droits = 0;
  let bas = 0;
  for (const [haut, taux] of BAREME_DMTG_LIGNE_DIRECTE) {
    if (partNetteTaxable > bas) {
      droits += (Math.min(partNetteTaxable, haut) - bas) * taux;
    }
    bas = haut;
  }
  return Math.round(droits);
}

/* ── Types ── */

export type NiveauRisque = "vert" | "orange" | "rouge";
export type StatutStrategie =
  | "recommandee"
  | "a_etudier"
  | "information"
  | "prevention"
  | "non_applicable";

/** Les 6 champs obligatoires d'une recommandation (règle de montages-avances.md). */
export interface SixChamps {
  /** Fourchette de gain, ou null si non chiffrable honnêtement. */
  gain: { min: number; max: number; unite: "an" | "unique" } | null;
  /** TOUJOURS renseigné : formule appliquée, ou raison précise du non-chiffrage. */
  gainDetail: string;
  coutEuros: string;
  coutTemps: string;
  /** Réversibilité, en clair. */
  engagement: string;
  /** Solidité juridique et ses conditions. */
  confiance: string;
  echeance: string | null;
}

export interface StrategieEvaluee {
  slug: string;
  titre: string;
  resume: string;
  sourceLabel: string | null;
  sourceUrl: string | null;
  niveau: "base" | "avance";
  /** Depuis RISQUE_PAR_SLUG (code), jamais depuis la base. */
  niveauRisque: NiveauRisque;
  statut: StatutStrategie;
  /** Pourquoi cette piste apparaît (transparence). */
  declencheurs: string[];
  /** Données absentes qui limitent le chiffrage. */
  manques: string[];
  champs: SixChamps;
  detail: string;
  /** true ⇒ l'UI n'affiche jamais d'action : piste à étudier avec un professionnel. */
  renvoiPro: boolean;
  /** Acte notarié ou structure : sert au regroupement selon l'ambition du profil. */
  avecActe: boolean;
}

/** Source de vérité du garde-fou légal : un slug absent d'ici n'est pas affiché. */
const RISQUE_PAR_SLUG: Record<string, NiveauRisque> = {
  "arbitrage-enfant-majeur": "vert",
  "article-35bis": "vert",
  "per-soupape": "vert",
  "timing-669": "vert",
  "donation-nue-propriete": "vert",
  "achat-nue-propriete": "vert",
  "donation-avant-cession": "vert",
  "sci-ir-transmission": "vert",
  "sarl-famille": "vert",
  "sci-is-capitalisation": "vert",
  "location-enfant": "orange",
  "obo-immobilier": "orange",
  "prevention-usufruit-societe-is": "rouge",
  "prevention-donation-fictive": "rouge",
  "prevention-baux-complaisance": "rouge",
};

const AVEC_ACTE: ReadonlySet<string> = new Set([
  "donation-nue-propriete",
  "achat-nue-propriete",
  "donation-avant-cession",
  "sci-ir-transmission",
  "sarl-famille",
  "sci-is-capitalisation",
  "obo-immobilier",
]);

const RENVOI_PRO_VERT: ReadonlySet<string> = new Set([
  "donation-nue-propriete",
  "donation-avant-cession",
  "sci-ir-transmission",
  "sarl-famille",
  "sci-is-capitalisation",
]);

/* ── Helpers ── */

const EUROS = (v: number) => `${Math.round(v).toLocaleString("fr-FR")} €`;

function arrondi(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Re-normalise le jsonb `enfants` à l'exécution : le CHECK SQL ne garantit
 * que le type array, pas la forme des items.
 */
export function normaliserEnfants(brut: unknown): EnfantProfil[] {
  if (!Array.isArray(brut)) return [];
  const enfants: EnfantProfil[] = [];
  for (const item of brut) {
    if (item == null || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const statut = (VALEURS_STATUT_ENFANT as readonly string[]).includes(
      String(o.statut)
    )
      ? (String(o.statut) as StatutEnfant)
      : "mineur";
    const annee =
      typeof o.annee_naissance === "number" &&
      o.annee_naissance >= 1900 &&
      o.annee_naissance <= ANNEE_STRATEGIES
        ? Math.round(o.annee_naissance)
        : null;
    enfants.push({
      annee_naissance: annee,
      statut,
      etudiant: o.etudiant === true,
    });
  }
  return enfants;
}

/** Âge atteint dans l'année civile courante (on ne connaît pas la date anniversaire). */
function ageEn(anneeNaissance: number | null): number | null {
  if (anneeNaissance == null) return null;
  return ANNEE_STRATEGIES - anneeNaissance;
}

function estMajeur(e: EnfantProfil): boolean {
  if (e.statut !== "mineur") return true;
  const age = ageEn(e.annee_naissance);
  return age != null && age >= 18;
}

/**
 * Parts fiscales à partir des enfants comptés (mineurs et majeurs rattachés,
 * les détachés déclarent seuls) : 0,5 part pour chacun des deux premiers,
 * 1 part à partir du troisième. Approximation hors parent isolé / invalidité
 * (dit dans l'aide du formulaire). Null si la situation familiale est inconnue.
 */
export function nbPartsDepuisEnfants(
  situation: "seul" | "couple" | null,
  enfants: EnfantProfil[]
): number | null {
  if (situation == null) return null;
  const base = situation === "couple" ? 2 : 1;
  const comptes = enfants.filter(
    (e) => e.statut === "mineur" || e.statut === "majeur_rattache"
  ).length;
  const partsEnfants =
    comptes <= 2 ? comptes * 0.5 : 1 + (comptes - 2) * 1.0;
  return base + partsEnfants;
}

export function nbParts(profil: Profil | null): number | null {
  if (!profil) return null;
  return nbPartsDepuisEnfants(
    profil.situation_familiale,
    normaliserEnfants(profil.enfants)
  );
}

export interface TmiResolue {
  tmi: number | null;
  source: "bareme" | "declaree" | null;
  parts: number | null;
}

/**
 * TMI du foyer : le barème réel (revenu imposable / parts) PRIME sur la
 * tranche déclarée ; à défaut, chiffrage aux prélèvements sociaux seuls.
 */
export function resoudreTmi(profil: Profil | null): TmiResolue {
  const parts = nbParts(profil);
  const revenu = profil?.revenu_imposable_foyer ?? null;
  if (revenu != null && parts != null && parts > 0) {
    return { tmi: tmiMarginale(revenu / parts), source: "bareme", parts };
  }
  if (profil?.tmi != null) {
    return { tmi: profil.tmi, source: "declaree", parts };
  }
  return { tmi: null, source: null, parts };
}

/** Au moins une donnée du profil foyer enrichi est renseignée (pilote l'état vide du dashboard). */
export function profilFoyerRenseigne(profil: Profil | null): boolean {
  if (!profil) return false;
  return (
    profil.situation_familiale != null ||
    profil.annee_naissance != null ||
    normaliserEnfants(profil.enfants).length > 0 ||
    profil.revenu_imposable_foyer != null ||
    profil.rp_statut != null ||
    profil.rp_piece_libre === true ||
    profil.ambition != null ||
    profil.projet_vendre ||
    profil.projet_acheter ||
    profil.projet_demenager ||
    profil.projet_transmettre ||
    profil.projet_retraite
  );
}

/** Champs « — » pour les statuts sans contenu chiffrable (non applicable, prévention). */
function champsVides(gainDetail: string): SixChamps {
  return {
    gain: null,
    gainDetail,
    coutEuros: "—",
    coutTemps: "—",
    engagement: "—",
    confiance: "—",
    echeance: null,
  };
}

/* ── Le moteur ── */

export interface ImpotReventeSimule {
  bienId: string;
  /** Impôt de plus-value (IR + PS + surtaxe) de la dernière simulation de revente enregistrée. */
  impotTotal: number;
}

export function evaluerStrategies(entree: {
  biens: Bien[];
  profil: Profil | null;
  consolidation: ConsolidationFoncier;
  regles: RegleFiscale[];
  /** Dernière simulation de revente enregistrée par bien : chiffre « donation avant cession ». */
  impotsRevente?: ImpotReventeSimule[];
  maintenant?: Date;
}): StrategieEvaluee[] {
  const { biens, profil, consolidation, regles } = entree;
  const impotsRevente = entree.impotsRevente ?? [];

  /* Contexte commun */
  const enfants = normaliserEnfants(profil?.enfants);
  const enfantsMajeurs = enfants.filter(estMajeur);
  const enfantsDetaches = enfants.filter((e) => e.statut === "majeur_detache");
  const couple = profil?.situation_familiale === "couple";
  const nbDonateurs = couple ? 2 : 1;
  const patrimoine = profil?.patrimoine_immo_total ?? null;
  const ageDeclarant = ageEn(profil?.annee_naissance ?? null);
  const ageConjoint = couple
    ? ageEn(profil?.annee_naissance_conjoint ?? null)
    : null;
  const { tmi, source: tmiSource } = resoudreTmi(profil ?? null);
  const frictionMarginale = tmi != null ? tmi + TAUX_PS : null;

  const manqueTmi =
    tmi == null
      ? "votre TMI (ou le revenu imposable du foyer, plus précis)"
      : tmiSource === "declaree"
        ? "le revenu imposable du foyer (calcul de la TMI marginale réelle)"
        : null;

  type Resultat = {
    statut: StatutStrategie;
    declencheurs: string[];
    manques: string[];
    champs: SixChamps;
    detail: string;
  };

  const evaluer = (slug: string): Resultat => {
    switch (slug) {
      /* ── 1. Enfant majeur : rattachement vs pension vs DTU ── */
      case "arbitrage-enfant-majeur": {
        if (enfants.length === 0) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques:
              profil?.situation_familiale == null
                ? ["la composition de votre famille"]
                : [],
            champs: champsVides(
              "Aucun enfant déclaré dans le profil du foyer."
            ),
            detail:
              "Cet arbitrage ne concerne que les foyers avec un enfant majeur (ou bientôt majeur).",
          };
        }
        if (enfantsMajeurs.length === 0) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides("Aucun enfant majeur déclaré."),
            detail:
              "Vos enfants sont mineurs : le rattachement est automatique. L'arbitrage s'ouvrira à leur majorité.",
          };
        }

        const enfant = enfantsMajeurs[0];
        const ageEnfant = ageEn(enfant.annee_naissance);
        const manques: string[] = [];
        if (manqueTmi) manques.push(manqueTmi);
        if (enfant.annee_naissance == null)
          manques.push("l'année de naissance de l'enfant");

        /* Option A — rattachement (art. 6-3 CGI : < 21 ans, ou < 25 ans si étudiant) */
        const rattachementPossible =
          ageEnfant == null
            ? enfant.statut === "majeur_rattache"
            : ageEnfant < 21 || (ageEnfant < 25 && enfant.etudiant);
        let avantageRattachement: number | null = null;
        if (rattachementPossible) {
          const revenu = profil?.revenu_imposable_foyer ?? null;
          const partsAvec = nbPartsDepuisEnfants(
            profil?.situation_familiale ?? null,
            enfants.map((e) =>
              e === enfant ? { ...e, statut: "majeur_rattache" as const } : e
            )
          );
          const partsSans = nbPartsDepuisEnfants(
            profil?.situation_familiale ?? null,
            enfants.map((e) =>
              e === enfant ? { ...e, statut: "majeur_detache" as const } : e
            )
          );
          if (revenu != null && partsAvec != null && partsSans != null) {
            const impotAvec = impotRevenu(revenu / partsAvec) * partsAvec;
            const impotSans = impotRevenu(revenu / partsSans) * partsSans;
            const plafond =
              PLAFOND_DEMI_PART_2026 * ((partsAvec - partsSans) / 0.5);
            avantageRattachement = arrondi(
              Math.min(Math.max(0, impotSans - impotAvec), plafond)
            );
          }
        }

        /* Option B — pension déduite (enfant détaché, versements réels) */
        const pensionMax =
          tmi != null ? arrondi(PENSION_MAX_2026 * tmi) : null;
        const forfaitHeberge =
          tmi != null ? arrondi(FORFAIT_HEBERGEMENT_2026 * tmi) : null;

        /* Option C — DTU d'un bien loué (enfant détaché, besoin réel : études) */
        const biensLoues = biens.filter(
          (b) =>
            b.actuellement_loue &&
            !b.location_meublee &&
            (loyersAnnuels(b) ?? 0) > 0
        );
        const bienDtu =
          biensLoues.length > 0
            ? biensLoues.reduce((a, b) =>
                (loyersAnnuels(a) ?? 0) >= (loyersAnnuels(b) ?? 0) ? a : b
              )
            : null;
        let ecoDtu: number | null = null;
        let droitsDtuTexte = "";
        if (bienDtu && frictionMarginale != null) {
          const c = comparerRegimes({
            bien: bienDtu,
            profil,
            biensParking: biens,
          });
          const assiette = c.applicable
            ? bienDtu.regime_actuel === "micro"
              ? c.micro.assiette
              : c.reel.assiette
            : (loyersAnnuels(bienDtu) ?? 0);
          let ecoIfi = 0;
          if (
            patrimoine != null &&
            patrimoine >= SEUIL_IFI &&
            bienDtu.prix_achat != null
          ) {
            ecoIfi =
              estimerIfi(patrimoine) -
              estimerIfi(patrimoine - bienDtu.prix_achat);
          }
          ecoDtu = arrondi(assiette * frictionMarginale + ecoIfi);
          if (bienDtu.prix_achat != null) {
            const assietteDroits = arrondi(
              bienDtu.prix_achat * USUFRUIT_TEMPORAIRE_PAR_TRANCHE_10_ANS
            );
            droitsDtuTexte =
              assietteDroits <= ABATTEMENT_DONATION_LIGNE_DIRECTE
                ? `droits de donation : assiette ${EUROS(assietteDroits)} (23 % de la valeur pour ≤ 10 ans), soit 0 € si votre abattement de 100 000 € est disponible`
                : `droits de donation sur une assiette de ${EUROS(assietteDroits)} au-delà de l'abattement disponible`;
          }
        }

        /* Le meilleur, comparé à la situation déclarée de l'enfant */
        const options: { nom: string; valeur: number | null }[] = [
          { nom: "rattachement", valeur: avantageRattachement },
          { nom: "pension", valeur: enfant.statut === "majeur_detache" || !rattachementPossible ? pensionMax : pensionMax },
          { nom: "DTU", valeur: ecoDtu },
        ];
        const chiffrees = options.filter((o) => o.valeur != null) as {
          nom: string;
          valeur: number;
        }[];
        const meilleure =
          chiffrees.length > 0
            ? chiffrees.reduce((a, b) => (a.valeur >= b.valeur ? a : b))
            : null;
        const actuelle =
          enfant.statut === "majeur_rattache" ? "rattachement" : "pension";

        const lignes: string[] = [];
        lignes.push(
          `Rattachement${rattachementPossible ? "" : " (plus possible : plus de 21 ans et non étudiant de moins de 25 ans)"} : ${
            avantageRattachement != null
              ? `avantage réel ${EUROS(avantageRattachement)}/an (plafonnement du quotient familial appliqué)`
              : rattachementPossible
                ? "avantage plafonné à 1 807 € par demi-part"
                : "—"
          }.`
        );
        lignes.push(
          `Pension alimentaire (enfant détaché, versements réels) : jusqu'à ${EUROS(PENSION_MAX_2026)} déduits${
            pensionMax != null ? `, soit ${EUROS(pensionMax)}/an d'impôt en moins` : ""
          } ; s'il vit chez vous, forfait ${EUROS(FORFAIT_HEBERGEMENT_2026)} sans justificatifs${
            forfaitHeberge != null ? ` (${EUROS(forfaitHeberge)}/an)` : ""
          }.`
        );
        if (bienDtu) {
          lignes.push(
            `Donation temporaire d'usufruit de « ${bienDtu.nom ?? "votre bien loué"} » (enfant détaché, besoin réel type études) : les loyers s'imposent chez l'enfant (TMI souvent 0-11 %)${
              ecoDtu != null ? `, économie estimée ${EUROS(ecoDtu)}/an chez vous${patrimoine != null && patrimoine >= SEUIL_IFI ? ", IFI inclus" : ""}` : ""
            }${droitsDtuTexte ? ` ; ${droitsDtuTexte}` : ""}. Acte notarié, durée fixe (3 ans minimum en pratique), validée par le BOFiP pour financer les études d'un enfant détaché.`
          );
        }
        if (enfantsMajeurs.length > 1) {
          lignes.push(
            `Vous avez ${enfantsMajeurs.length} enfants majeurs : l'arbitrage se fait enfant par enfant.`
          );
        }

        const gain =
          meilleure != null
            ? { min: meilleure.valeur, max: meilleure.valeur, unite: "an" as const }
            : null;

        return {
          statut:
            meilleure != null && meilleure.nom !== actuelle
              ? "recommandee"
              : "a_etudier",
          declencheurs: [
            `${enfantsMajeurs.length > 1 ? `${enfantsMajeurs.length} enfants majeurs` : "un enfant majeur"} déclaré${enfant.etudiant ? ", étudiant" : ""}`,
          ],
          manques,
          champs: {
            gain,
            gainDetail:
              meilleure != null
                ? `Meilleure option chiffrée : ${meilleure.nom} (${EUROS(meilleure.valeur)}/an)${meilleure.nom !== actuelle ? `, différente de votre situation actuelle (${actuelle})` : ", déjà votre situation"}.`
                : "Chiffrage impossible sans votre TMI ou le revenu imposable du foyer.",
            coutEuros:
              "Rattachement et pension : 0 € (des lignes de déclaration). DTU : acte notarié (émoluments proportionnels).",
            coutTemps: "1 h par an au moment de la déclaration ; DTU : quelques semaines une fois.",
            engagement:
              "Rattachement et pension : réversibles chaque année. DTU : durée fixe, irréversible pendant celle-ci.",
            confiance:
              "Options prévues par la loi (art. 6 et 156 CGI) ; la DTU pour financer les études d'un enfant détaché est citée par le BOFiP lui-même (BOI-PAT-IFI-20-20-30-10).",
            echeance: "À réarbitrer avant chaque déclaration de revenus (mai-juin).",
          },
          detail: lignes.join(" "),
        };
      }

      /* ── 2. Art. 35 bis : chambre de la RP exonérée ── */
      case "article-35bis": {
        if (!profil?.rp_piece_libre) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques:
              profil?.rp_statut == null
                ? ["votre situation de résidence principale (pièce libre ?)"]
                : [],
            champs: champsVides(
              "Pas de pièce libre déclarée dans votre résidence principale."
            ),
            detail:
              "Louer meublée une chambre de sa résidence principale (qui devient la RP du locataire) est totalement exonéré d'impôt sous un loyer plafond. Concerne propriétaires comme locataires.",
          };
        }
        const zone = profil.rp_zone_idf;
        const seuilBas = zone === true ? SEUIL_35BIS_IDF_2026 : SEUIL_35BIS_PROVINCE_2026;
        const seuilHaut = zone === false ? SEUIL_35BIS_PROVINCE_2026 : SEUIL_35BIS_IDF_2026;
        const surface = profil.rp_piece_surface_m2;
        const surfaceCalc = surface ?? 12;
        const manques: string[] = [];
        if (zone == null) manques.push("la zone (Île-de-France ou non)");
        if (surface == null) manques.push("la surface de la pièce");
        if (manqueTmi) manques.push(manqueTmi);

        const plafondBas = arrondi(seuilBas * surfaceCalc);
        const plafondHaut = arrondi(seuilHaut * surfaceCalc);
        const ecoImpotTexte =
          frictionMarginale != null
            ? ` Par rapport à une location imposée, cela évite environ ${EUROS(plafondBas * frictionMarginale)}${plafondHaut !== plafondBas ? ` à ${EUROS(plafondHaut * frictionMarginale)}` : ""} d'impôt et de prélèvements sociaux par an.`
            : "";

        return {
          statut: "recommandee",
          declencheurs: [
            `une pièce libre déclarée dans votre résidence principale${profil.rp_statut === "locataire" ? " (possible même en étant locataire, avec l'accord du bail)" : ""}`,
          ],
          manques,
          champs: {
            gain: { min: plafondBas, max: plafondHaut, unite: "an" },
            gainDetail: `Loyer encaissable 100 % exonéré : ${surface != null ? `${surface} m²` : "exemple pour 12 m² (renseignez la surface)"} × ${zone == null ? "159 à 215" : String(seuilBas)} €/m²/an.${ecoImpotTexte}`,
            coutEuros: "Proche de 0 € (ameublement éventuel de la chambre).",
            coutTemps: "La gestion d'un locataire chez soi (bail meublé classique).",
            engagement:
              "Aucun engagement de durée propre au dispositif : bail meublé de droit commun (1 an, ou 9 mois étudiant).",
            confiance:
              "Exonération expresse de la loi (art. 35 bis CGI), seuils actualisés chaque année au BOFiP. Condition : loyer sous le plafond et logement = résidence principale du locataire.",
            echeance: `Dispositif borné au ${FIN_35BIS} — reconduction en LF 2027 à vérifier avant de s'engager au-delà.`,
          },
          detail: `La chambre doit devenir la résidence principale du locataire (ou la résidence temporaire d'un saisonnier) et le loyer rester sous le plafond « raisonnable » : ${SEUIL_35BIS_PROVINCE_2026} €/m²/an hors Île-de-France, ${SEUIL_35BIS_IDF_2026} € en Île-de-France (2026). Au-delà, tout le loyer devient imposable.`,
        };
      }

      /* ── 3. PER : écrêter la TMI ── */
      case "per-soupape": {
        const ageMax = Math.max(ageDeclarant ?? 0, ageConjoint ?? 0);
        if (ageDeclarant != null && ageDeclarant >= PER_AGE_MAX && (ageConjoint == null || ageConjoint >= PER_AGE_MAX)) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides(
              "Plus de déduction PER après 70 ans (règle 2026)."
            ),
            detail:
              "Depuis 2026, les versements PER ne sont plus déductibles après 70 ans.",
          };
        }
        if (!consolidation.applicable || consolidation.resultatNet <= 0) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides(
              "Pas de revenu foncier net imposable à écrêter cette année."
            ),
            detail:
              "Le PER-soupape sert l'année où le résultat foncier gonfle le revenu imposable (fin de déficit, régularisation). Votre résultat foncier consolidé est nul ou déficitaire.",
          };
        }
        const manques: string[] = [];
        if (manqueTmi) manques.push(manqueTmi);
        manques.push(
          "votre plafond PER exact (il figure sur l'avis d'imposition : 10 % des revenus professionnels, report non utilisé sur 5 ans)"
        );
        const eco =
          tmi != null ? arrondi(PER_PLANCHER_2026 * tmi) : null;
        const declencheurs = [
          `un résultat foncier consolidé positif (${EUROS(consolidation.resultatNet)}/an)`,
        ];
        if (tmi != null && tmi >= 0.3)
          declencheurs.push(
            `une TMI de ${Math.round(tmi * 100)} %${tmiSource === "bareme" ? " (calculée au barème sur votre revenu)" : ""}`
          );
        if (profil?.projet_retraite)
          declencheurs.push("votre projet de préparation de la retraite");

        return {
          statut: tmi != null && tmi >= 0.3 ? "recommandee" : "information",
          declencheurs,
          manques,
          champs: {
            gain: eco != null ? { min: eco, max: eco, unite: "an" } : null,
            gainDetail:
              eco != null
                ? `Pour un versement au plancher de ${EUROS(PER_PLANCHER_2026)} : ${EUROS(eco)} d'impôt en moins (versement × TMI ${Math.round((tmi ?? 0) * 100)} %). Proportionnel au-delà, dans la limite de votre plafond.`
                : `Économie = versement × TMI : ${EUROS(PER_PLANCHER_2026)} versés rendent ${EUROS(PER_PLANCHER_2026 * 0.11)} (TMI 11 %) à ${EUROS(PER_PLANCHER_2026 * 0.45)} (TMI 45 %).`,
            coutEuros:
              "Le versement est épargné, pas dépensé — comparez les frais du contrat.",
            coutTemps: "1 h (versement avant le 31 décembre).",
            engagement:
              "Fonds bloqués jusqu'à la retraite, sorties anticipées limitées (accidents de la vie, achat de la résidence principale).",
            confiance: "Déduction prévue par la loi (art. 163 quatervicies CGI).",
            echeance: "Versement avant le 31/12 pour peser sur l'impôt de l'année.",
          },
          detail: `Le PER est le seul levier « hors immobilier » de cette liste : une soupape pour écrêter la tranche marginale l'année où le foncier pousse le revenu vers le haut.${ageMax >= 65 ? " Attention : plus aucune déduction après 70 ans." : ""}`,
        };
      }

      /* ── 4. Timing art. 669 : donner avant un palier d'âge ── */
      case "timing-669": {
        const candidats = [
          { qui: "vous", age: ageDeclarant, naissance: profil?.annee_naissance ?? null },
          { qui: "votre conjoint", age: ageConjoint, naissance: profil?.annee_naissance_conjoint ?? null },
        ].filter((c) => c.age != null && c.age >= 55 && c.age <= 70) as {
          qui: string;
          age: number;
          naissance: number;
        }[];
        if (candidats.length === 0) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques:
              profil?.annee_naissance == null
                ? ["votre année de naissance"]
                : [],
            champs: champsVides(
              "Aucun membre du foyer entre 55 et 70 ans (fenêtre où le calendrier joue le plus)."
            ),
            detail:
              "Le barème de l'usufruit (art. 669 CGI) perd 10 points d'assiette à 61 et 71 ans : le levier concerne surtout les donateurs de 55 à 70 ans.",
          };
        }
        const c = candidats[0];
        const palier = c.age < 61 ? 61 : 71;
        const anneePalier = c.naissance + palier;
        const exempleAssiette = 300_000 * 0.1;
        const exempleDroits = Math.round(exempleAssiette * 0.2);
        return {
          statut: profil?.projet_transmettre ? "a_etudier" : "information",
          declencheurs: [
            `${c.qui === "vous" ? "votre âge" : `l'âge de ${c.qui}`} (${c.age} ans) approche un palier du barème usufruit`,
            ...(profil?.projet_transmettre
              ? ["votre projet de transmission"]
              : []),
          ],
          manques: [],
          champs: {
            gain: null,
            gainDetail: `Donner la nue-propriété avant l'année des ${palier} ans réduit l'assiette taxable de 10 points : sur un bien de 300 000 €, ${EUROS(exempleAssiette)} d'assiette en moins, soit jusqu'à ~${EUROS(exempleDroits)} de droits épargnés (tranche à 20 %, art. 777 CGI).`,
            coutEuros: "0 € — c'est un levier de calendrier.",
            coutTemps: "0 (tant que rien n'est signé).",
            engagement: "Aucun tant qu'aucune donation n'est signée.",
            confiance: "Barème légal (art. 669 CGI), inchangé depuis 2004.",
            echeance: `Avant l'année ${c.qui === "vous" ? "de vos" : "des"} ${palier} ans (${anneePalier}).`,
          },
          detail: `La valeur fiscale de l'usufruit que conserve le donateur passe de ${palier === 61 ? "50 % à 40 %" : "40 % à 30 %"} l'année de ses ${palier} ans : l'assiette taxable de la nue-propriété donnée augmente d'autant. Si une donation est envisagée (voir « Donation de nue-propriété »), la passer avant le palier.`,
        };
      }

      /* ── 5. Donation de nue-propriété ── */
      case "donation-nue-propriete": {
        if (enfants.length === 0) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides("Aucun enfant déclaré (donataires en ligne directe)."),
            detail:
              "Le montage type de la transmission immobilière : donner la nue-propriété, garder revenus et usage à vie.",
          };
        }
        const seuilPatrimoine =
          ABATTEMENT_DONATION_LIGNE_DIRECTE * enfants.length * nbDonateurs;
        const patrimoineDepasse =
          patrimoine != null && patrimoine > seuilPatrimoine;
        if (!patrimoineDepasse && !profil?.projet_transmettre) {
          return {
            statut: "information",
            declencheurs: [`${enfants.length} enfant${enfants.length > 1 ? "s" : ""} déclaré${enfants.length > 1 ? "s" : ""}`],
            manques: patrimoine == null ? ["le patrimoine immobilier du foyer"] : [],
            champs: champsVides(
              patrimoine == null
                ? "Renseignez le patrimoine du foyer : sous les abattements (100 000 € par parent et par enfant tous les 15 ans), une donation simple suffit souvent."
                : `Votre patrimoine déclaré (${EUROS(patrimoine)}) tient sous les abattements disponibles (${EUROS(seuilPatrimoine)}) : une donation en pleine propriété passerait déjà sans droits.`
            ),
            detail:
              "La donation de nue-propriété prend tout son sens quand le patrimoine dépasse les abattements : les droits ne portent que sur la nue-propriété.",
          };
        }

        const manques: string[] = [];
        if (ageDeclarant == null) manques.push("votre année de naissance");
        const prixConnus = biens
          .map((b) => b.prix_achat)
          .filter((p): p is number => p != null && p > 0);
        // Valeur illustrative : le plus grand des biens suivis OU le
        // patrimoine déclaré s'il est supérieur (les biens saisis ici ne sont
        // pas forcément tout le patrimoine — angle mort corrigé).
        const maxBien = prixConnus.length > 0 ? Math.max(...prixConnus) : null;
        const valeur =
          maxBien != null && patrimoine != null
            ? Math.max(maxBien, patrimoine)
            : (maxBien ?? patrimoine ?? null);
        const valeurDepuisPatrimoine =
          valeur != null && (maxBien == null || (patrimoine ?? 0) > maxBien);
        if (valeur == null)
          manques.push("le prix d'un bien (ou le patrimoine du foyer)");

        let gain: SixChamps["gain"] = null;
        let gainDetail =
          "Chiffrage impossible sans votre âge et une valeur de bien.";
        if (ageDeclarant != null && valeur != null) {
          const usufruit = usufruitViager(ageDeclarant);
          const assiette = arrondi(valeur * (1 - usufruit));
          const taxableParEnfantNP = Math.max(
            0,
            assiette / enfants.length -
              ABATTEMENT_DONATION_LIGNE_DIRECTE * nbDonateurs
          );
          const droitsNP = droitsLigneDirecte(taxableParEnfantNP) * enfants.length;
          const taxableParEnfantPP = Math.max(
            0,
            valeur / enfants.length -
              ABATTEMENT_DONATION_LIGNE_DIRECTE * nbDonateurs
          );
          const droitsPPAvecAbattement =
            droitsLigneDirecte(taxableParEnfantPP) * enfants.length;
          const droitsPPSansAbattement =
            droitsLigneDirecte(valeur / enfants.length) * enfants.length;
          const ecartMin = Math.max(0, droitsPPAvecAbattement - droitsNP);
          const ecartMax = Math.max(0, droitsPPSansAbattement - droitsNP);
          gain = { min: ecartMin, max: ecartMax, unite: "unique" };
          gainDetail = `À ${ageDeclarant} ans, l'usufruit conservé vaut ${Math.round(usufruitViager(ageDeclarant) * 100)} % : les droits portent sur ${EUROS(assiette)} au lieu de ${EUROS(valeur)} (${valeurDepuisPatrimoine ? "patrimoine immobilier déclaré, à défaut d'une valeur de bien plus précise" : "bien illustratif : le plus grand de vos biens suivis"}). Droits estimés : ${EUROS(droitsNP)} en nue-propriété, contre ${EUROS(droitsPPAvecAbattement)} (abattements intacts) à ${EUROS(droitsPPSansAbattement)} (abattements consommés) en pleine propriété à la succession — art. 777 et 779 CGI.`;
        }

        const declencheurs = [
          `${enfants.length} enfant${enfants.length > 1 ? "s" : ""} déclaré${enfants.length > 1 ? "s" : ""}`,
        ];
        if (patrimoineDepasse)
          declencheurs.push(
            `un patrimoine (${EUROS(patrimoine!)}) au-delà des abattements disponibles (${EUROS(seuilPatrimoine)})`
          );
        if (profil?.projet_transmettre)
          declencheurs.push("votre projet de transmission");

        const palier =
          ageDeclarant != null && ageDeclarant <= 70
            ? ageDeclarant < 61
              ? 61
              : 71
            : null;

        return {
          statut: "a_etudier",
          declencheurs,
          manques,
          champs: {
            gain,
            gainDetail,
            coutEuros:
              "Acte notarié : émoluments proportionnels + droits éventuels au-delà des abattements.",
            coutTemps: "Quelques semaines (notaire), puis plus rien.",
            engagement:
              "IRRÉVERSIBLE : donner et retenir ne vaut. Vous conservez revenus et usage à vie (usufruit).",
            confiance:
              "Socle légal éprouvé (art. 669 et 1133 CGI), pratique notariale courante. Au décès, l'usufruit rejoint la nue-propriété sans droits ni formalité.",
            echeance:
              palier != null
                ? `Avant l'année de vos ${palier} ans (palier du barème usufruit).`
                : null,
          },
          detail:
            "Vous donnez les murs, vous gardez les loyers et l'usage à vie. Les droits sont calculés sur la seule nue-propriété, dont la valeur dépend de votre âge : plus tôt la donation, plus faible l'assiette. À dimensionner avec votre notaire, enfant par enfant.",
        };
      }

      /* ── 6. Achat en nue-propriété ── */
      case "achat-nue-propriete": {
        if (!profil?.projet_acheter) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides("Aucun projet d'achat déclaré."),
            detail:
              "Acheter la nue-propriété d'un bien (décote 25-40 %) : zéro revenu, zéro gestion, hors IFI pendant le démembrement, pleine propriété automatique au terme.",
          };
        }
        const profilFort =
          (tmi != null && tmi >= 0.3) ||
          (patrimoine != null && patrimoine >= 1_100_000);
        const declencheurs = ["votre projet d'achat"];
        if (tmi != null && tmi >= 0.3)
          declencheurs.push(`une TMI de ${Math.round(tmi * 100)} % (les revenus fonciers supplémentaires seraient taxés à ${Math.round((tmi + TAUX_PS) * 100)} %)`);
        if (patrimoine != null && patrimoine >= 1_100_000)
          declencheurs.push("un patrimoine proche ou au-delà du seuil IFI");
        if (profil?.temps_disponible === "minimal")
          declencheurs.push("votre souhait d'une gestion minimale");
        return {
          statut: profilFort ? "a_etudier" : "information",
          declencheurs,
          manques: manqueTmi ? [manqueTmi] : [],
          champs: {
            gain: null,
            gainDetail: `Décote de ${Math.round(DECOTE_ACHAT_NP[0] * 100)} à ${Math.round(DECOTE_ACHAT_NP[1] * 100)} % à l'achat ; pendant le démembrement : aucun revenu imposable, aucune gestion, bien hors IFI (l'usufruitier en est redevable, comme de la taxe foncière — art. 968 CGI). Le gain dépend du bien visé : à chiffrer sur une offre réelle.`,
            coutEuros: "Prix décoté + frais de notaire.",
            coutTemps: "Zéro gestion pendant toute la durée du démembrement.",
            engagement:
              "Capital immobilisé 10 à 20 ans, sans aucun revenu pendant la période. L'anti-profil : chercher du cash-flow.",
            confiance:
              "Cadre légal établi (démembrement, art. 968 CGI) ; offres institutionnelles courantes (usufruit locatif social).",
            echeance: null,
          },
          detail:
            "L'inverse d'un investissement locatif classique : on renonce aux loyers pendant la durée du démembrement en échange d'une décote et d'une fiscalité nulle. Pertinent si vos revenus actuels sont déjà lourdement taxés et sans besoin de revenus immédiats.",
        };
      }

      /* ── 7. Donation avant cession ── */
      case "donation-avant-cession": {
        const biensAnciens = biens.filter((b) => {
          if (b.date_achat == null) return false;
          const detention =
            ANNEE_STRATEGIES - new Date(b.date_achat).getFullYear();
          return detention < 22;
        });
        if (!profil?.projet_vendre || enfants.length === 0 || biensAnciens.length === 0) {
          const raisons: string[] = [];
          if (!profil?.projet_vendre) raisons.push("pas de projet de vente déclaré");
          if (enfants.length === 0) raisons.push("pas d'enfant déclaré");
          if (biensAnciens.length === 0)
            raisons.push(
              "aucun bien détenu depuis moins de 22 ans (au-delà, la plus-value est déjà exonérée d'IR)"
            );
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides(raisons.join(" ; ") + "."),
            detail:
              "Donner un bien avant de le vendre purge la plus-value latente : le donataire revend au prix reçu, sans plus-value imposable.",
          };
        }
        // Chiffrage réel quand des simulations de revente sont enregistrées :
        // l'impôt de plus-value simulé des biens concernés est exactement le
        // montant que la donation purgerait.
        const idsAnciens = new Set(biensAnciens.map((b) => b.id));
        const simsConcernees = impotsRevente.filter(
          (s) => idsAnciens.has(s.bienId) && s.impotTotal > 0
        );
        const impotPurgeable = simsConcernees.reduce(
          (somme, s) => somme + s.impotTotal,
          0
        );
        const nomsSimules = biensAnciens
          .filter((b) => simsConcernees.some((s) => s.bienId === b.id))
          .map((b) => b.nom ?? "bien sans nom");
        const gainDonation: SixChamps["gain"] =
          impotPurgeable > 0
            ? {
                min: arrondi(impotPurgeable),
                max: arrondi(impotPurgeable),
                unite: "unique",
              }
            : null;
        const gainDetailDonation =
          impotPurgeable > 0
            ? `D'après ${simsConcernees.length > 1 ? "vos simulations de revente enregistrées" : "votre simulation de revente enregistrée"} (${nomsSimules.join(
                ", "
              )}), l'impôt de plus-value purgé par une donation avant cession serait d'environ ${EUROS(
                impotPurgeable
              )} (IR 19 % + prélèvements sociaux 17,2 % + surtaxe éventuelle, après abattements). C'est exactement ce montant que la donation efface — à mettre en face des droits de donation éventuels.`
            : "Le gain = l'impôt de plus-value purgé (19 % + 17,2 % après abattements). Chiffrez-le avec la simulation de revente de la fiche du bien concerné (et enregistrez-la : le montant s'affichera ici) : c'est exactement ce montant que la donation efface.";
        return {
          statut: "a_etudier",
          declencheurs: [
            "votre projet de vente",
            `${enfants.length} enfant${enfants.length > 1 ? "s" : ""} déclaré${enfants.length > 1 ? "s" : ""}`,
            `${biensAnciens.length} bien${biensAnciens.length > 1 ? "s" : ""} détenu${biensAnciens.length > 1 ? "s" : ""} depuis moins de 22 ans (plus-value non purgée par la durée)`,
          ],
          manques: [],
          champs: {
            gain: gainDonation,
            gainDetail: gainDetailDonation,
            coutEuros:
              "Droits de donation éventuels (au-delà des abattements de 100 000 €) + acte notarié — souvent inférieurs à l'impôt purgé.",
            coutTemps: "Quelques semaines, à caler AVANT tout compromis.",
            engagement:
              "Irréversible : le prix de vente appartient définitivement aux donataires.",
            confiance:
              "Validé si la chronologie est stricte (donation signée avant la vente) et sans aucune réappropriation du prix ; requalifié sinon (abus de droit, CADF du 14/11/2024). Voir aussi « À éviter : donation suivie de réappropriation ».",
            echeance: "Impérativement avant la signature de la vente.",
          },
          detail:
            "Le levier de transmission le plus efficace en fin de détention : au lieu de vendre (impôt de plus-value) puis donner (droits), on donne d'abord (droits sur la valeur, souvent sous abattements) et le donataire vend sans plus-value. À monter avec votre notaire, jamais dans la précipitation d'une vente déjà négociée.",
        };
      }

      /* ── 8. SCI à l'IR ── */
      case "sci-ir-transmission": {
        const bienIndivision = biens.some((b) => b.mode_detention === "indivision");
        if (!profil?.projet_transmettre || (enfants.length < 2 && !bienIndivision)) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides(
              !profil?.projet_transmettre
                ? "Pas de projet de transmission déclaré."
                : "Ni plusieurs enfants, ni bien en indivision : la SCI n'apporterait rien ici."
            ),
            detail:
              "La SCI à l'IR est un outil de transmission (donner des parts progressivement, éviter l'indivision), pas d'économie d'impôt.",
          };
        }
        const tousMeubles =
          biens.length > 0 && biens.every((b) => b.location_meublee);
        return {
          statut: "information",
          declencheurs: [
            "votre projet de transmission",
            ...(enfants.length >= 2
              ? [`${enfants.length} enfants (transmission à organiser entre eux)`]
              : []),
            ...(bienIndivision ? ["un bien détenu en indivision"] : []),
          ],
          manques: [],
          champs: {
            gain: null,
            gainDetail: `Pas d'économie d'impôt directe (société translucide : chacun déclare sa quote-part comme en direct). L'intérêt : donner des parts par tranches de ${EUROS(ABATTEMENT_DONATION_LIGNE_DIRECTE)} tous les 15 ans, avec une décote d'illiquidité de ${Math.round(DECOTE_PARTS_SCI[0] * 100)}-${Math.round(DECOTE_PARTS_SCI[1] * 100)} % admise sur la valeur des parts, et sortir de l'indivision.`,
            coutEuros:
              "Constitution ~1 000-2 000 €, comptabilité légère, assemblée annuelle.",
            coutTemps: "Quelques heures par an (AG, tenue des comptes).",
            engagement: "Structure durable, dissolution coûteuse.",
            confiance:
              "Outil patrimonial classique et validé — à condition d'une gestion réelle (AG tenues, comptes séparés).",
            echeance: null,
          },
          detail: `${tousMeubles ? "ATTENTION : tous vos biens sont meublés, or la SCI à l'IR ne peut PAS loger de location meublée (activité commerciale → bascule à l'IS de fait). Regardez plutôt la SARL de famille. " : "La SCI à l'IR ne peut pas loger de meublé (bascule IS de fait). "}Les leviers fonciers (micro/réel, déficit) restent identiques à la détention en direct. À structurer avec votre notaire.`,
        };
      }

      /* ── 9. SARL de famille ── */
      case "sarl-famille": {
        const biensMeubles = biens.filter((b) => b.location_meublee);
        if (biensMeubles.length === 0 || (!couple && enfants.length === 0)) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides(
              biensMeubles.length === 0
                ? "Aucun bien meublé suivi."
                : "Structure réservée au cercle familial (couple, enfants, fratrie)."
            ),
            detail:
              "La SARL de famille est la seule société qui conserve le régime LMNP (amortissements + plus-value des particuliers) pour du meublé détenu à plusieurs.",
          };
        }
        return {
          statut: "information",
          declencheurs: [
            `${biensMeubles.length} bien${biensMeubles.length > 1 ? "s" : ""} meublé${biensMeubles.length > 1 ? "s" : ""} suivi${biensMeubles.length > 1 ? "s" : ""}`,
            couple ? "un couple (associés en ligne directe possibles)" : "des enfants (associés en ligne directe possibles)",
          ],
          manques: [],
          champs: {
            gain: null,
            gainDetail:
              "Conserve le régime LMNP à plusieurs : amortissements BIC pendant la détention, plus-value des particuliers à la revente (amortissements réintégrés depuis 2025, comme en direct). Le gain dépend du montage familial : à chiffrer avec un expert-comptable.",
            coutEuros:
              "Comptabilité 1 000-2 500 €/an + cotisations SSI du gérant majoritaire, même sans rémunération — le point noir du montage.",
            coutTemps: "Gestion de société : comptes, AG, formalités.",
            engagement:
              "Option perdue si un associé sort du cercle familial (divorce, cession hors famille) → bascule à l'IS.",
            confiance:
              "Régime prévu par la loi (art. 239 bis AA CGI), sous condition stricte de composition familiale.",
            echeance: null,
          },
          detail:
            "Le réel BIC est obligatoire (pas de micro-BIC en société). Pertinent pour transmettre des parts de meublé ou éviter l'indivision — pas pour un seul bien détenu seul. Décision avec votre expert-comptable.",
        };
      }

      /* ── 10. SCI à l'IS (avertissement lourd) ── */
      case "sci-is-capitalisation": {
        if (!(tmi != null && tmi >= 0.41) || profil?.ambition !== "structurer") {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: manqueTmi ? [manqueTmi] : [],
            champs: champsVides(
              "Réservée aux TMI de 41-45 % avec une vraie stratégie de capitalisation (profil « structurer »)."
            ),
            detail:
              "La SCI à l'IS séduit par des loyers peu imposés pendant la détention, mais la sortie (plus-value sur valeur nette comptable, sans abattement, puis flat tax) coûte souvent plus cher qu'une détention en direct.",
          };
        }
        return {
          statut: "information",
          declencheurs: [
            `une TMI de ${Math.round((tmi ?? 0) * 100)} %`,
            "votre profil « structurer »",
          ],
          manques: [],
          champs: {
            gain: null,
            gainDetail:
              "IS à 15 % (jusqu'à 42 500 € de bénéfice) puis 25 %, amortissements déductibles, pas de prélèvements sociaux tant qu'on ne distribue pas. MAIS le vrai bilan se fait À LA SORTIE : à simuler jusqu'au bout avec un professionnel avant toute décision — jamais sur le seul critère des loyers moins imposés.",
            coutEuros:
              "Constitution + comptabilité complète (bilan) chaque année.",
            coutTemps: "Gestion de société complète.",
            engagement:
              "Quasi irréversible : la sortie de l'IS est fiscalement prohibitive.",
            confiance:
              "Structure légale — le piège n'est pas juridique mais économique : plus-value calculée sur la valeur nette comptable (amortissements repris), AUCUN abattement de détention, IS sur la plus-value puis flat tax de 30 % pour sortir l'argent. Détenu 20 ans, souvent plus cher qu'en direct.",
            echeance: null,
          },
          detail:
            "Le bon profil : capitaliser (réinvestir les loyers dans d'autres biens sans jamais distribuer), horizon très long, transmission des parts plutôt que des biens. Tout autre profil y perd à la sortie. Simulation complète avec expert-comptable indispensable.",
        };
      }

      /* ── 11. Location à son enfant (ORANGE) ── */
      case "location-enfant": {
        const appartVacant = biens.some(
          (b) => b.type === "appartement" && !b.actuellement_loue
        );
        if (enfantsDetaches.length === 0 || !appartVacant) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: [],
            champs: champsVides(
              enfantsDetaches.length === 0
                ? "Aucun enfant majeur détaché déclaré (la location à un enfant rattaché fait perdre les avantages)."
                : "Aucun appartement vacant dans vos biens."
            ),
            detail:
              "Louer à son enfant détaché est légal (bail réel, loyer de marché) et conserve la déductibilité des charges.",
          };
        }
        return {
          statut: "a_etudier",
          declencheurs: [
            "un enfant majeur détaché",
            "un appartement vacant dans vos biens",
          ],
          manques: [],
          champs: {
            gain: null,
            gainDetail:
              "Contrairement au prêt gracieux, les charges et intérêts restent déductibles et l'enfant peut percevoir des APL. Le solde exact (loyer de marché imposé chez vous vs charges déduites vs aides de l'enfant) est à chiffrer avec un professionnel.",
            coutEuros: "Un bail réel, éventuellement des honoraires de conseil.",
            coutTemps: "Comme toute mise en location.",
            engagement: "Bail d'habitation classique (3 ans nu, 1 an meublé).",
            confiance:
              "Légal mais surveillé : loyer de marché obligatoire (décote tolérée ~10-15 % max), bail et quittances réels, flux bancaires effectifs. Loyer sous-évalué = acte anormal de gestion (rehaussement à la valeur locative, refus du déficit) ; bail fictif = pénalités lourdes. Documentation indispensable.",
            echeance: null,
          },
          detail:
            "Incompatible avec les dispositifs à plafonds de loyer (Loc'Avantages et statut du bailleur privé excluent la famille). L'enfant doit être détaché de votre foyer fiscal — ce qui interagit avec l'arbitrage rattachement / pension ci-dessus. À cadrer avec un professionnel.",
        };
      }

      /* ── 12. OBO immobilier (ORANGE) ── */
      case "obo-immobilier": {
        const profilStructure =
          profil?.ambition === "structurer" ||
          profil?.tolerance_engagement === "structures_ok";
        if (patrimoine == null || patrimoine < 1_000_000 || !profilStructure) {
          return {
            statut: "non_applicable",
            declencheurs: [],
            manques: patrimoine == null ? ["le patrimoine immobilier du foyer"] : [],
            champs: champsVides(
              "Réservé aux gros patrimoines conseillés, avec une vraie appétence pour les structures."
            ),
            detail:
              "L'OBO (vente de son bien à sa propre SCI) dégage des liquidités sans vendre à un tiers — un montage à ne considérer qu'accompagné.",
          };
        }
        return {
          statut: "a_etudier",
          declencheurs: [
            `un patrimoine de ${EUROS(patrimoine)}`,
            "votre profil orienté structures",
          ],
          manques: [],
          champs: {
            gain: null,
            gainDetail:
              "Liquidités immédiates, remise à zéro du prix de revient, intérêts déductibles chez la SCI, enfants au capital. MAIS les frais tuent souvent l'intérêt : droits de mutation ~7,5 %, notaire, et l'éventuelle plus-value due à la vente initiale. Bilan complet uniquement avec un professionnel.",
            coutEuros:
              "DMTO ~7,5 % + notaire + impôt de plus-value éventuel à la vente initiale + coûts de la société.",
            coutTemps: "Montage long, puis vie de société.",
            engagement: "Structure durable, crédit de la SCI à porter.",
            confiance:
              "Légal mais requalifié sans substance : le Conseil d'État a déjà sanctionné (2019), et depuis 2020 l'art. L64 A LPF vise le but « principalement » fiscal. Exigences : prix de marché strict, vraie gestion, pas de circulation circulaire des fonds, besoin de liquidités documenté. JAMAIS sur la résidence principale.",
            echeance: null,
          },
          detail:
            "Un montage de gros patrimoine conseillé, pas un levier du quotidien. L'app le signale pour information ; la décision se prend avec notaire et avocat fiscaliste.",
        };
      }

      /* ── 13-15. Préventions (ROUGE) ── */
      case "prevention-usufruit-societe-is": {
        const viaSociete = biens.some((b) => b.mode_detention === "societe");
        return {
          statut: "prevention",
          declencheurs: viaSociete
            ? ["vous détenez déjà un bien via une société : vigilance accrue sur ce schéma"]
            : [],
          manques: [],
          champs: champsVides(
            "Aucun gain : ce montage est fiscalement mort depuis 2012."
          ),
          detail:
            "Le « montage magique » d'avant 2012 — loger l'usufruit de ses biens dans une société à l'IS pour neutraliser ses revenus fonciers — est doublement mort : le produit de la première cession d'usufruit temporaire est imposé comme un revenu (art. 13-5 CGI), et sans substance économique c'est l'abus de droit (CAA Lyon). Toute offre qui circule encore sur ce schéma est un piège.",
        };
      }
      case "prevention-donation-fictive": {
        return {
          statut: "prevention",
          declencheurs:
            profil?.projet_vendre && enfants.length > 0
              ? ["vous envisagez une vente avec des enfants donataires potentiels : la frontière est exactement ici"]
              : [],
          manques: [],
          champs: champsVides(
            "Aucun gain : donation fictive = abus de droit, 80 % de pénalités."
          ),
          detail:
            "Donner un bien puis récupérer le prix de vente (fonds revenant au donateur, comptes contrôlés, quasi-usufruit de façade postérieur à la vente) : la donation est fictive, c'est l'abus de droit (CADF, séance du 14/11/2024). La ligne de partage avec la donation avant cession légitime : dépouillement irrévocable ET effectif — chronologie et flux bancaires font foi.",
        };
      }
      case "prevention-baux-complaisance": {
        return {
          statut: "prevention",
          declencheurs:
            enfantsDetaches.length > 0
              ? ["vous pourriez louer à un enfant : le loyer de complaisance est le piège symétrique"]
              : [],
          manques: [],
          champs: champsVides(
            "Aucun gain : pénalités de 40 à 80 % à la clé."
          ),
          detail:
            "Loyer fictif à un proche pour créer du déficit, prix de vente minoré entre proches (donation déguisée), fausse résidence principale au moment de la vente pour l'exonération : requalification et pénalités de 40 à 80 %. L'administration recoupe baux, flux bancaires et consommations d'énergie.",
        };
      }

      default:
        return {
          statut: "non_applicable",
          declencheurs: [],
          manques: [],
          champs: champsVides(""),
          detail: "",
        };
    }
  };

  return regles
    .slice()
    .sort((a, b) => a.ordre - b.ordre)
    .flatMap((regle) => {
      const niveauRisque = RISQUE_PAR_SLUG[regle.slug];
      // Garde-fou : une stratégie seedée en base mais sans garde-fous codés
      // ici n'est JAMAIS affichée.
      if (niveauRisque == null) return [];

      const r = evaluer(regle.slug);
      let statut = r.statut;
      let renvoiPro = RENVOI_PRO_VERT.has(regle.slug);
      const champs = { ...r.champs };

      // Passe finale de garde-fous, codée en dur.
      if (niveauRisque === "orange") {
        if (statut === "recommandee" || statut === "a_etudier") {
          statut = "information";
        }
        renvoiPro = true;
      }
      if (niveauRisque === "rouge") {
        statut = "prevention";
        renvoiPro = true;
        champs.gain = null;
      }

      return [
        {
          slug: regle.slug,
          titre: regle.titre,
          resume: regle.resume,
          sourceLabel: regle.source_label,
          sourceUrl: regle.source_url,
          niveau: regle.niveau,
          niveauRisque,
          statut,
          declencheurs: r.declencheurs,
          manques: r.manques,
          champs,
          detail: r.detail,
          renvoiPro,
          avecActe: AVEC_ACTE.has(regle.slug),
        },
      ];
    });
}
