import type { Bien, Profil } from "../types";
import { loyersAnnuels } from "../calculs";

/*
  Comparateur micro-foncier / régime réel — moteur déterministe.
  Chaque règle vient du référentiel sourcé (docs/fiscalite-parking.md,
  table regles_fiscales). Aucun chiffre inventé : si une donnée manque,
  on le dit au lieu d'estimer en silence.

  Imports relatifs uniquement : ce module doit rester compilable seul
  (tests node hors Next).
*/

export const ANNEE_FISCALE = 2026;
export const TAUX_PS = 0.172; // prélèvements sociaux
export const ABATTEMENT_MICRO = 0.3; // micro-foncier
export const PLAFOND_MICRO = 15_000; // revenus fonciers bruts du foyer
export const PLAFOND_DEFICIT_GLOBAL = 10_700; // imputation sur le revenu global
// Plafond doublé pour les travaux de rénovation énergétique qui sortent un
// logement de passoire (E/F/G → A/B/C/D), dépenses payées jusqu'au 31/12/2027
// (art. 156 CGI, prolongation LF 2026).
export const PLAFOND_DEFICIT_ENERGIE = 21_400;
export const FORFAIT_GESTION = 20; // frais de gestion courants, par local (CGI art. 31)
export const SEUIL_FRANCHISE_TVA = 37_500; // franchise en base (prestations, 2026)
export const SEUIL_FRANCHISE_TVA_MAJORE = 41_250; // seuil majoré (tolérance de dépassement)
export const DUREE_ENGAGEMENT_REEL_ANS = 3;

/**
 * Déficit foncier au plafond majoré 21 400 € : appartement loué nu, classé
 * passoire (F ou G), avec des travaux de rénovation énergétique déclarés cette
 * année. Approche conservatrice : on n'élève le plafond que si ces conditions
 * plausibles sont réunies ; les conditions exactes (sortie effective de
 * passoire, calendrier) restent affichées à l'utilisateur, jamais présumées.
 */
export function deficitEnergieEligible(bien: Bien): boolean {
  return (
    bien.type === "appartement" &&
    (bien.classe_dpe === "E" ||
      bien.classe_dpe === "F" ||
      bien.classe_dpe === "G") &&
    (bien.travaux_renovation_energetique ?? 0) > 0
  );
}

export interface LigneCharge {
  libelle: string;
  montant: number;
  /** Intérêts et assurance emprunteur : sort du déficit imputable sur le revenu global. */
  financiere: boolean;
}

export interface DetailDeficit {
  total: number;
  imputableRevenuGlobal: number;
  reportable: number; // sur les revenus fonciers des 10 années suivantes
  economieIR: number | null; // imputable × TMI, null si TMI inconnue
}

export interface CoteRegime {
  assiette: number;
  ir: number | null; // null si TMI inconnue
  ps: number;
  total: number | null; // ir + ps, null si TMI inconnue
}

export interface EstimationFoyer {
  montant: number;
  source: "profil" | "biens"; // profil renseigné, ou somme des biens suivis (minorant)
}

export interface Comparaison {
  applicable: boolean;
  motifNonApplicable?: string;
  projectionVacant: boolean;

  loyers: number;
  charges: LigneCharge[];
  totalCharges: number;

  microPossible: boolean;
  motifMicroImpossible?: string;
  revenusFoyer: EstimationFoyer;

  micro: CoteRegime;
  reel: CoteRegime;
  deficit: DetailDeficit | null;
  /** Plafond d'imputation du déficit réellement appliqué (10 700 € ou 21 400 € si rénovation énergétique). */
  plafondDeficit: number;

  gagnant: "micro" | "reel" | "egalite";
  dejaOptimal: boolean;
  /** Économie annuelle en passant au régime gagnant (IR + PS + effet déficit). Null si TMI inconnue. */
  economieAnnuelle: number | null;
  /** Part prélèvements sociaux de l'économie : chiffrable même sans TMI. */
  economiePSSeuls: number;

  tmi: number | null;
  engagement: {
    concerne: boolean; // régime actuel = réel
    depuis: string | null;
    finEngagement: string | null; // ISO, depuis + 3 ans
    sortiePossible: boolean | null; // null si date d'option inconnue
  };
  avertissements: string[];
}

function arrondi(v: number): number {
  return Math.round(v * 100) / 100;
}

function coteRegime(assiette: number, tmi: number | null): CoteRegime {
  const ps = arrondi(assiette * TAUX_PS);
  if (tmi == null) return { assiette, ir: null, ps, total: null };
  const ir = arrondi(assiette * tmi);
  return { assiette, ir, ps, total: arrondi(ir + ps) };
}

/**
 * Loyers fonciers effectifs annuels des biens suivis (minorant du foyer pour
 * le seuil micro-foncier de 15 000 €). On exclut les locations meublées et
 * celles avec services : leurs loyers relèvent des BIC, pas des revenus
 * fonciers, et ne comptent donc pas dans ce seuil.
 */
function loyersFoyerDepuisBiens(biens: Bien[]): number {
  return biens.reduce((s, b) => {
    if (b.location_meublee || b.services_fournis) return s;
    if (!b.actuellement_loue || b.loyer_mensuel == null) return s;
    return s + b.loyer_mensuel * 12;
  }, 0);
}

export function comparerRegimes(entree: {
  bien: Bien;
  profil: Profil | null;
  biensParking: Bien[];
}): Comparaison {
  const { bien, profil, biensParking } = entree;
  const tmi = profil?.tmi ?? null;
  const avertissements: string[] = [];

  const base: Omit<
    Comparaison,
    "applicable" | "motifNonApplicable" | "gagnant" | "dejaOptimal"
  > = {
    projectionVacant: false,
    loyers: 0,
    charges: [],
    totalCharges: 0,
    microPossible: true,
    revenusFoyer: { montant: 0, source: "biens" },
    micro: coteRegime(0, tmi),
    reel: coteRegime(0, tmi),
    deficit: null,
    plafondDeficit: deficitEnergieEligible(bien)
      ? PLAFOND_DEFICIT_ENERGIE
      : PLAFOND_DEFICIT_GLOBAL,
    economieAnnuelle: null,
    economiePSSeuls: 0,
    tmi,
    engagement: {
      concerne: bien.regime_actuel === "reel",
      depuis: bien.regime_reel_depuis,
      finEngagement: null,
      sortiePossible: null,
    },
    avertissements,
  };

  // Cas hors champ du comparateur foncier
  if (bien.services_fournis) {
    return {
      ...base,
      applicable: false,
      motifNonApplicable:
        "Des services sont fournis (lavage, carburant...) : les revenus relèvent probablement des BIC, pas des revenus fonciers. Le comparateur micro-foncier / réel ne s'applique pas à ce cas, qui mérite l'avis d'un professionnel.",
      gagnant: "egalite",
      dejaOptimal: false,
    };
  }
  // Location meublée : régime BIC (LMNP), pas foncier. Module dédié à venir.
  if (bien.location_meublee) {
    return {
      ...base,
      applicable: false,
      motifNonApplicable:
        "Ce logement est loué meublé : ses loyers relèvent des BIC (statut LMNP), avec micro-BIC ou réel et amortissements, un tout autre régime. Le comparateur micro-foncier / réel ne s'y applique pas. Le module meublé est à venir ; en attendant, ce bien est suivi comme une location nue.",
      gagnant: "egalite",
      dejaOptimal: false,
    };
  }

  const loyers = loyersAnnuels(bien);
  if (loyers == null || loyers <= 0) {
    return {
      ...base,
      applicable: false,
      motifNonApplicable: bien.actuellement_loue
        ? "Renseignez le loyer mensuel pour comparer les deux régimes."
        : "Bien vacant sans loyer envisagé : rien à déclarer pour l'instant. Indiquez un loyer envisagé pour obtenir une projection.",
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
  if (bien.loue_avec_logement) {
    avertissements.push(
      "Parking loué avec un logement : il suit le régime fiscal du logement. La comparaison vaut pour l'ensemble de vos revenus fonciers, pas pour le parking isolément."
    );
  }

  // Charges déductibles au réel (référentiel : notice 2044)
  const charges: LigneCharge[] = [];
  const ajouter = (
    libelle: string,
    montant: number | null,
    financiere = false
  ) => {
    if (montant != null && montant > 0) {
      charges.push({ libelle, montant, financiere });
    }
  };
  ajouter("Taxe foncière", bien.taxe_fonciere);
  ajouter("Charges de copropriété non récupérables", bien.charges_copro_annuelles);
  ajouter("Assurance PNO", bien.assurance_pno_annuelle);
  ajouter("Garantie loyers impayés", bien.assurance_gli_annuelle);
  ajouter("Travaux et entretien", bien.travaux_annuels);
  ajouter(
    "Travaux de rénovation énergétique",
    bien.type === "appartement" ? bien.travaux_renovation_energetique : null
  );
  ajouter("Frais de gestion", bien.frais_gestion_annuels);
  if (bien.credit) {
    ajouter("Intérêts d'emprunt", bien.credit_interets_annuels, true);
    ajouter("Assurance emprunteur", bien.credit_assurance_annuelle, true);
  }
  charges.push({
    libelle: "Forfait de gestion courante (20 €/local)",
    montant: FORFAIT_GESTION,
    financiere: false,
  });
  const totalCharges = arrondi(charges.reduce((s, c) => s + c.montant, 0));

  // Seuil micro : revenus fonciers bruts du foyer
  const foyerProfil = profil?.revenus_fonciers_foyer;
  const revenusFoyer: EstimationFoyer =
    foyerProfil != null
      ? { montant: foyerProfil, source: "profil" }
      : { montant: loyersFoyerDepuisBiens(biensParking), source: "biens" };
  if (revenusFoyer.source === "biens") {
    avertissements.push(
      "Revenus fonciers du foyer estimés d'après les biens suivis ici. Si votre foyer perçoit d'autres loyers nus, complétez l'étape « Votre foyer » : le seuil micro-foncier de 15 000 € s'apprécie sur l'ensemble."
    );
  }
  const microPossible = revenusFoyer.montant <= PLAFOND_MICRO;
  const motifMicroImpossible = microPossible
    ? undefined
    : `Les revenus fonciers de votre foyer (${Math.round(
        revenusFoyer.montant
      ).toLocaleString(
        "fr-FR"
      )} €) dépassent 15 000 € : le régime réel est obligatoire.`;

  if (
    revenusFoyer.source === "profil" &&
    revenusFoyer.montant > loyers * 1.05
  ) {
    avertissements.push(
      "L'option micro / réel s'applique à l'ensemble des revenus fonciers du foyer, pas à ce seul bien. Les montants ci-dessous ne portent que sur ce parking."
    );
  }

  // Régime réel, avec la mécanique exacte du déficit (méthode 2044) :
  // les charges financières s'imputent d'abord sur les loyers ; seul le
  // déficit issu des autres charges va sur le revenu global (≤ 10 700 €).
  const chargesFinancieres = charges
    .filter((c) => c.financiere)
    .reduce((s, c) => s + c.montant, 0);
  const chargesNonFinancieres = totalCharges - chargesFinancieres;
  const revenuNet = loyers - totalCharges;

  // Plafond d'imputation du déficit sur le revenu global : 10 700 €, doublé à
  // 21 400 € pour une rénovation énergétique éligible (voir deficitEnergieEligible).
  const plafondDeficit = deficitEnergieEligible(bien)
    ? PLAFOND_DEFICIT_ENERGIE
    : PLAFOND_DEFICIT_GLOBAL;

  let reel: CoteRegime;
  let deficit: DetailDeficit | null = null;

  if (revenuNet >= 0) {
    reel = coteRegime(revenuNet, tmi);
  } else {
    reel = coteRegime(0, tmi);
    const apresFinancieres = loyers - chargesFinancieres; // R1
    let imputable: number;
    let reportable: number;
    if (apresFinancieres >= 0) {
      const deficitHorsFinancieres = chargesNonFinancieres - apresFinancieres;
      imputable = Math.min(deficitHorsFinancieres, plafondDeficit);
      reportable = deficitHorsFinancieres - imputable;
    } else {
      imputable = Math.min(chargesNonFinancieres, plafondDeficit);
      reportable =
        -apresFinancieres + (chargesNonFinancieres - imputable);
    }
    deficit = {
      total: arrondi(-revenuNet),
      imputableRevenuGlobal: arrondi(imputable),
      reportable: arrondi(reportable),
      economieIR: tmi == null ? null : arrondi(imputable * tmi),
    };
  }

  const micro = coteRegime(arrondi(loyers * (1 - ABATTEMENT_MICRO)), tmi);

  // Coût fiscal annuel de chaque option (l'économie d'IR du déficit compte
  // comme un coût négatif du réel).
  const coutPS = { micro: micro.ps, reel: reel.ps };
  const economiePSSeuls = arrondi(Math.abs(coutPS.micro - coutPS.reel));

  let gagnant: "micro" | "reel" | "egalite";
  let economieAnnuelle: number | null = null;

  if (!microPossible) {
    gagnant = "reel";
    economieAnnuelle = null; // pas d'alternative légale, rien à "économiser"
  } else if (tmi != null && micro.total != null && reel.total != null) {
    const coutMicro = micro.total;
    const coutReel = reel.total - (deficit?.economieIR ?? 0);
    if (Math.abs(coutMicro - coutReel) < 1) {
      gagnant = "egalite";
      economieAnnuelle = 0;
    } else {
      gagnant = coutMicro < coutReel ? "micro" : "reel";
      economieAnnuelle = arrondi(Math.abs(coutMicro - coutReel));
    }
  } else {
    // TMI inconnue : le sens de la comparaison ne dépend pas de la TMI
    // (mêmes taux appliqués aux deux assiettes ; le déficit renforce le réel).
    if (deficit) {
      gagnant = "reel";
    } else if (Math.abs(micro.assiette - reel.assiette) < 1) {
      gagnant = "egalite";
    } else {
      gagnant = micro.assiette < reel.assiette ? "micro" : "reel";
    }
    economieAnnuelle = null;
  }

  // Engagement de 3 ans si le bien est aujourd'hui au réel
  const engagement = { ...base.engagement };
  if (engagement.concerne && bien.regime_reel_depuis) {
    const depuis = new Date(bien.regime_reel_depuis);
    const fin = new Date(depuis);
    fin.setFullYear(fin.getFullYear() + DUREE_ENGAGEMENT_REEL_ANS);
    engagement.finEngagement = fin.toISOString().slice(0, 10);
    engagement.sortiePossible = fin.getTime() <= Date.now();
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
    loyers,
    charges,
    totalCharges,
    microPossible,
    motifMicroImpossible,
    revenusFoyer,
    micro,
    reel,
    deficit,
    plafondDeficit,
    gagnant,
    dejaOptimal,
    economieAnnuelle,
    economiePSSeuls,
    engagement,
    avertissements,
  };
}
