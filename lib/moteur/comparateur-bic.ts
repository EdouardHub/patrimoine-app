import type { Bien, Profil, TypeLocationMeublee } from "../types";
import {
  loyersAnnuels,
  chargesAnnuellesHorsCredit,
  chargesAnnuellesCredit,
} from "../calculs";
import { TAUX_PS } from "./comparateur";
import { amortissementAnnuel } from "./amortissement";

/*
  Comparateur micro-BIC / réel BIC — moteur déterministe du meublé (LMNP).
  Distinct du comparateur foncier : le meublé relève des BIC, avec amortissements.
  Règles : docs/fiscalite-meuble.md (sourcé). Aucun chiffre inventé.

  Imports relatifs uniquement : module compilable seul pour les tests node.
*/

export const ABATTEMENT_MICRO_BIC_STANDARD = 0.5; // longue durée / tourisme classé
export const ABATTEMENT_MICRO_BIC_TOURISME = 0.3; // tourisme non classé
export const ABATTEMENT_MICRO_BIC_MIN = 305; // abattement plancher
export const PLAFOND_MICRO_BIC_STANDARD = 77_700;
export const PLAFOND_MICRO_BIC_TOURISME = 15_000;
export const SEUIL_LMP = 23_000; // bascule LMP (avec la condition des 50 % en plus)

export interface LigneChargeBic {
  libelle: string;
  montant: number;
}

export interface CoteBic {
  assiette: number;
  ir: number | null; // null si TMI inconnue
  ps: number;
  total: number | null;
}

export interface DetailReelBic {
  charges: LigneChargeBic[];
  totalCharges: number;
  resultatAvantAmort: number;
  amortImmeuble: number;
  amortMobilier: number;
  amortTheorique: number;
  amortUtilise: number;
  amortDiffere: number; // reporté sans limite (art. 39 C)
  deficitBic: number; // issu des charges, reportable 10 ans sur BIC
  resultat: number; // assiette imposable (>= 0)
}

export interface ComparaisonBic {
  applicable: boolean;
  motifNonApplicable?: string;
  projectionVacant: boolean;

  sousType: TypeLocationMeublee;
  recettes: number;

  abattementMicro: number;
  plafondMicro: number;
  microPossible: boolean;
  motifMicroImpossible?: string;

  micro: CoteBic;
  reel: CoteBic;
  detailReel: DetailReelBic;

  gagnant: "micro" | "reel" | "egalite";
  dejaOptimal: boolean;
  economieAnnuelle: number | null;
  economiePSSeuls: number;

  tmi: number | null;
  regimeActuel: "micro" | "reel";
  lmpAlerte: boolean;
  avertissements: string[];
}

const arrondi = (v: number) => Math.round(v * 100) / 100;

function coteBic(assiette: number, tmi: number | null): CoteBic {
  const ps = arrondi(assiette * TAUX_PS);
  if (tmi == null) return { assiette, ir: null, ps, total: null };
  const ir = arrondi(assiette * tmi);
  return { assiette, ir, ps, total: arrondi(ir + ps) };
}

function abattementEtPlafond(sousType: TypeLocationMeublee): {
  abattement: number;
  plafond: number;
} {
  if (sousType === "tourisme_non_classe") {
    return {
      abattement: ABATTEMENT_MICRO_BIC_TOURISME,
      plafond: PLAFOND_MICRO_BIC_TOURISME,
    };
  }
  return {
    abattement: ABATTEMENT_MICRO_BIC_STANDARD,
    plafond: PLAFOND_MICRO_BIC_STANDARD,
  };
}

export function comparerBic(entree: {
  bien: Bien;
  profil: Profil | null;
}): ComparaisonBic {
  const { bien, profil } = entree;
  const tmi = profil?.tmi ?? null;
  const avertissements: string[] = [];
  const sousType: TypeLocationMeublee =
    bien.type_location_meublee ?? "longue_duree";
  const { abattement, plafond } = abattementEtPlafond(sousType);

  const base: Omit<
    ComparaisonBic,
    "applicable" | "motifNonApplicable" | "gagnant" | "dejaOptimal"
  > = {
    projectionVacant: false,
    sousType,
    recettes: 0,
    abattementMicro: abattement,
    plafondMicro: plafond,
    microPossible: true,
    micro: coteBic(0, tmi),
    reel: coteBic(0, tmi),
    detailReel: {
      charges: [],
      totalCharges: 0,
      resultatAvantAmort: 0,
      amortImmeuble: 0,
      amortMobilier: 0,
      amortTheorique: 0,
      amortUtilise: 0,
      amortDiffere: 0,
      deficitBic: 0,
      resultat: 0,
    },
    economieAnnuelle: null,
    economiePSSeuls: 0,
    tmi,
    regimeActuel: bien.regime_actuel === "reel" ? "reel" : "micro",
    lmpAlerte: false,
    avertissements,
  };

  const recettes = loyersAnnuels(bien);
  if (recettes == null || recettes <= 0) {
    return {
      ...base,
      applicable: false,
      motifNonApplicable: bien.actuellement_loue
        ? "Renseignez le loyer mensuel pour comparer micro-BIC et régime réel."
        : "Bien vacant sans loyer envisagé : indiquez un loyer envisagé pour une projection.",
      gagnant: "egalite",
      dejaOptimal: false,
    };
  }

  const projectionVacant = !bien.actuellement_loue;
  if (projectionVacant) {
    avertissements.push(
      "Bien vacant : cette comparaison est une projection fondée sur le loyer envisagé."
    );
  }
  if (bien.services_fournis) {
    avertissements.push(
      "Vous avez indiqué des services (accueil, ménage, linge...) : au-delà de trois services, la location bascule en para-hôtellerie, un régime distinct (TVA notamment) que ce module ne calcule pas."
    );
  }

  // ---- Micro-BIC ----
  const abattementApplique = Math.min(
    recettes,
    Math.max(recettes * abattement, ABATTEMENT_MICRO_BIC_MIN)
  );
  const assietteMicro = arrondi(Math.max(0, recettes - abattementApplique));
  const microPossible = recettes <= plafond;
  const motifMicroImpossible = microPossible
    ? undefined
    : `Vos recettes meublées (${Math.round(recettes).toLocaleString(
        "fr-FR"
      )} €) dépassent le plafond micro-BIC de ${plafond.toLocaleString(
        "fr-FR"
      )} € : le régime réel est obligatoire.`;
  const micro = coteBic(assietteMicro, tmi);

  // ---- Réel BIC ----
  const chargesListe: LigneChargeBic[] = [];
  const ajouter = (libelle: string, montant: number | null) => {
    if (montant != null && montant > 0) chargesListe.push({ libelle, montant });
  };
  ajouter("Taxe foncière", bien.taxe_fonciere);
  ajouter("Charges de copropriété non récupérables", bien.charges_copro_annuelles);
  ajouter("Assurance PNO", bien.assurance_pno_annuelle);
  ajouter("Garantie loyers impayés", bien.assurance_gli_annuelle);
  ajouter("Travaux et entretien", bien.travaux_annuels);
  ajouter("Frais de gestion et de comptabilité", bien.frais_gestion_annuels);
  if (bien.credit) {
    ajouter("Intérêts d'emprunt", bien.credit_interets_annuels);
    ajouter("Assurance emprunteur", bien.credit_assurance_annuelle);
  }
  const totalCharges = arrondi(
    chargesAnnuellesHorsCredit(bien) + chargesAnnuellesCredit(bien)
  );

  const amort = amortissementAnnuel(bien);
  const resultatAvantAmort = arrondi(recettes - totalCharges);

  let amortUtilise: number;
  let amortDiffere: number;
  let deficitBic: number;
  let resultat: number;
  if (resultatAvantAmort <= 0) {
    // Les charges seules créent un déficit BIC (reportable 10 ans sur BIC).
    // Aucun amortissement n'est utilisé : il ne peut pas creuser le déficit.
    deficitBic = arrondi(-resultatAvantAmort);
    amortUtilise = 0;
    amortDiffere = amort.total;
    resultat = 0;
  } else {
    // L'amortissement s'impute au plus jusqu'à annuler le résultat (art. 39 C).
    amortUtilise = Math.min(amort.total, resultatAvantAmort);
    amortDiffere = arrondi(amort.total - amortUtilise);
    deficitBic = 0;
    resultat = arrondi(resultatAvantAmort - amortUtilise);
  }

  const reel = coteBic(resultat, tmi);
  const detailReel: DetailReelBic = {
    charges: chargesListe,
    totalCharges,
    resultatAvantAmort,
    amortImmeuble: amort.amortImmeuble,
    amortMobilier: amort.amortMobilier,
    amortTheorique: amort.total,
    amortUtilise: arrondi(amortUtilise),
    amortDiffere,
    deficitBic,
    resultat,
  };

  // ---- Gagnant ----
  const economiePSSeuls = arrondi(Math.abs(micro.ps - reel.ps));
  let gagnant: "micro" | "reel" | "egalite";
  let economieAnnuelle: number | null = null;

  if (!microPossible) {
    gagnant = "reel";
    economieAnnuelle = null;
  } else if (tmi != null && micro.total != null && reel.total != null) {
    if (Math.abs(micro.total - reel.total) < 1) {
      gagnant = "egalite";
      economieAnnuelle = 0;
    } else {
      gagnant = micro.total < reel.total ? "micro" : "reel";
      economieAnnuelle = arrondi(Math.abs(micro.total - reel.total));
    }
  } else {
    // TMI inconnue : le sens ne dépend pas de la TMI (même taux sur les deux
    // assiettes). On compare les assiettes imposables.
    if (Math.abs(micro.assiette - reel.assiette) < 1) gagnant = "egalite";
    else gagnant = micro.assiette < reel.assiette ? "micro" : "reel";
    economieAnnuelle = null;
  }

  // ---- Bascule LMP (détection, pas de calcul) ----
  const lmpAlerte = recettes > SEUIL_LMP;
  if (lmpAlerte) {
    avertissements.push(
      `Vos recettes meublées dépassent ${SEUIL_LMP.toLocaleString(
        "fr-FR"
      )} € : si elles dépassent aussi la moitié des revenus professionnels de votre foyer, vous basculez en loueur professionnel (LMP), avec cotisations sociales SSI et plus-value professionnelle. Ce module ne calcule pas le régime LMP.`
    );
  }
  if (sousType === "tourisme_non_classe" && recettes > 12_000) {
    avertissements.push(
      "Meublé de tourisme non classé : le plafond micro-BIC n'est que de 15 000 € (abattement 30 %). Un classement permettrait de revenir à 77 700 € / 50 %."
    );
  }

  const dejaOptimal =
    gagnant === "egalite" ||
    (gagnant === "micro" && bien.regime_actuel === "micro") ||
    (gagnant === "reel" && bien.regime_actuel === "reel") ||
    (!microPossible && bien.regime_actuel === "reel");

  return {
    ...base,
    applicable: true,
    projectionVacant,
    recettes: arrondi(recettes),
    microPossible,
    motifMicroImpossible,
    micro,
    reel,
    detailReel,
    gagnant,
    dejaOptimal,
    economieAnnuelle,
    economiePSSeuls,
    lmpAlerte,
    avertissements,
  };
}
