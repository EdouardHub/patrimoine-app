import type { Bien, Profil } from "../types";
import {
  comparerRegimes,
  TAUX_PS,
  ABATTEMENT_MICRO,
  PLAFOND_MICRO,
  PLAFOND_DEFICIT_GLOBAL,
  PLAFOND_DEFICIT_ENERGIE,
  deficitEnergieEligible,
} from "./comparateur";

/*
  Vue foyer — étage 1 de la « vision montage personnalisé » (P-A).

  Le résultat foncier est GLOBAL au foyer, pas bien par bien : un appartement en
  déficit efface l'impôt des parkings bénéficiaires, et les plafonds d'imputation
  du déficit (10 700 € / 21 400 €) s'appliquent UNE SEULE FOIS au niveau du foyer.
  Ce module consolide les revenus fonciers nus de tous les biens suivis.

  Même doctrine que le reste du moteur : aucun chiffre inventé, on réutilise les
  briques déjà sourcées (comparateur.ts) plutôt que de les redupliquer.

  Imports relatifs uniquement (compilable seul, tests node hors Next).
*/

export const ANNEE_BAREME = 2026;

/** Barème progressif de l'IR 2026 (revenu par part) : [borne basse, borne haute, taux]. */
export const TRANCHES_IR_2026: readonly [number, number, number][] = [
  [0, 11_600, 0],
  [11_600, 29_579, 0.11],
  [29_579, 84_577, 0.3],
  [84_577, 181_917, 0.41],
  [181_917, Infinity, 0.45],
];

/**
 * Tranche marginale d'imposition réelle pour un revenu imposable par part.
 * Fondation pour la simulation d'achat (P-E) et les franchissements de tranche :
 * le prochain euro de revenu foncier est taxé à CE taux, pas à une TMI figée.
 */
export function tmiMarginale(revenuImposableParPart: number): number {
  for (const [bas, haut, taux] of TRANCHES_IR_2026) {
    if (revenuImposableParPart > bas && revenuImposableParPart <= haut) return taux;
  }
  return revenuImposableParPart > 181_917 ? 0.45 : 0;
}

/** Impôt sur le revenu au barème 2026 (une part). Ordre de grandeur, pas opposable. */
export function impotRevenu(revenuImposableParPart: number): number {
  let ir = 0;
  for (const [bas, haut, taux] of TRANCHES_IR_2026) {
    if (revenuImposableParPart > bas) {
      ir += (Math.min(revenuImposableParPart, haut) - bas) * taux;
    }
  }
  return Math.round(ir);
}

export interface ConsolidationFoncier {
  /** Au moins un bien foncier nu effectivement loué a pu être consolidé. */
  applicable: boolean;
  nbBiens: number;
  loyers: number;
  totalCharges: number;
  chargesFinancieres: number;
  /** Résultat foncier net réel du foyer (loyers − charges) ; négatif = déficit. */
  resultatNet: number;
  /** Détail du déficit foncier, plafonné UNE fois au niveau foyer. Null si résultat positif. */
  deficit: {
    total: number;
    imputableRevenuGlobal: number;
    reportable: number;
    economieIR: number | null;
  } | null;
  plafondDeficit: number;
  /** Prélèvements sociaux sur le résultat réel positif. */
  psReel: number;
  /** IR sur le résultat réel positif (null si TMI inconnue). */
  irReel: number | null;
  microPossible: boolean;
  assietteMicro: number;
  /** Au moins un bien bénéficiaire ET un bien déficitaire : la compensation joue vraiment. */
  compensation: boolean;
  tmi: number | null;
}

function arrondi(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Consolide le résultat foncier nu du foyer à partir des biens suivis.
 * Réutilise comparerRegimes pour obtenir, bien par bien, les loyers et les
 * charges déjà qualifiées (dont la part financière), puis applique la mécanique
 * du déficit foncier (méthode 2044) une seule fois sur l'agrégat.
 */
export function consoliderFoncier(entree: {
  biens: Bien[];
  profil: Profil | null;
}): ConsolidationFoncier {
  const { biens, profil } = entree;
  const tmi = profil?.tmi ?? null;

  let loyers = 0;
  let totalCharges = 0;
  let chargesFinancieres = 0;
  let nbBiens = 0;
  let nbBeneficiaires = 0;
  let nbDeficitaires = 0;

  for (const bien of biens) {
    const c = comparerRegimes({ bien, profil, biensParking: biens });
    // On ne consolide que les revenus fonciers réels : biens nus (comparateur
    // applicable) et effectivement loués (pas les projections de vacants).
    if (!c.applicable || c.projectionVacant) continue;
    const financieres = c.charges
      .filter((l) => l.financiere)
      .reduce((s, l) => s + l.montant, 0);
    loyers += c.loyers;
    totalCharges += c.totalCharges;
    chargesFinancieres += financieres;
    nbBiens += 1;
    const netBien = c.loyers - c.totalCharges;
    if (netBien > 0) nbBeneficiaires += 1;
    else if (netBien < 0) nbDeficitaires += 1;
  }

  const base: ConsolidationFoncier = {
    applicable: nbBiens > 0,
    nbBiens,
    loyers: arrondi(loyers),
    totalCharges: arrondi(totalCharges),
    chargesFinancieres: arrondi(chargesFinancieres),
    resultatNet: arrondi(loyers - totalCharges),
    deficit: null,
    plafondDeficit: biens.some(deficitEnergieEligible)
      ? PLAFOND_DEFICIT_ENERGIE
      : PLAFOND_DEFICIT_GLOBAL,
    psReel: 0,
    irReel: tmi != null ? 0 : null,
    microPossible:
      (profil?.revenus_fonciers_foyer ?? loyers) <= PLAFOND_MICRO,
    assietteMicro: arrondi(loyers * (1 - ABATTEMENT_MICRO)),
    compensation: nbBeneficiaires > 0 && nbDeficitaires > 0,
    tmi,
  };

  if (nbBiens === 0) return { ...base, applicable: false };

  const resultatNet = loyers - totalCharges;
  if (resultatNet >= 0) {
    return {
      ...base,
      psReel: arrondi(resultatNet * TAUX_PS),
      irReel: tmi != null ? arrondi(resultatNet * tmi) : null,
    };
  }

  // Déficit foncier consolidé : les charges financières s'imputent d'abord sur
  // les loyers ; seul le déficit issu des autres charges va sur le revenu global
  // (plafond appliqué une seule fois au foyer).
  const chargesNonFinancieres = totalCharges - chargesFinancieres;
  const apresFinancieres = loyers - chargesFinancieres;
  let imputable: number;
  let reportable: number;
  if (apresFinancieres >= 0) {
    const deficitHorsFinancieres = chargesNonFinancieres - apresFinancieres;
    imputable = Math.min(deficitHorsFinancieres, base.plafondDeficit);
    reportable = deficitHorsFinancieres - imputable;
  } else {
    imputable = Math.min(chargesNonFinancieres, base.plafondDeficit);
    reportable = -apresFinancieres + (chargesNonFinancieres - imputable);
  }

  return {
    ...base,
    psReel: 0,
    irReel: tmi != null ? 0 : null,
    deficit: {
      total: arrondi(-resultatNet),
      imputableRevenuGlobal: arrondi(imputable),
      reportable: arrondi(reportable),
      economieIR: tmi != null ? arrondi(imputable * tmi) : null,
    },
  };
}
