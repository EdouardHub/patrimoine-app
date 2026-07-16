/*
  Plus-value immobilière à la revente d'un parking — moteur déterministe.
  Sources : service-public.fr F10864, CGI art. 150 U et suivants.
  Convention de l'app : les montants saisis sont la part de l'utilisateur
  (l'exonération de 15 000 € s'apprécie par cédant sur sa quote-part).

  Imports relatifs uniquement : module compilable seul pour les tests node.
*/

export const TAUX_IR_PV = 0.19;
export const TAUX_PS_PV = 0.172;
export const SEUIL_EXONERATION_CESSION = 15_000;
export const FORFAIT_FRAIS_ACQUISITION = 0.075; // 7,5 %, acquisitions à titre onéreux
export const FORFAIT_TRAVAUX = 0.15; // 15 %, immeuble bâti détenu depuis 5 ans ou plus
export const SEUIL_SURTAXE = 50_000; // surtaxe progressive 2 à 6 % au-delà (art. 1609 nonies G)

/** Abattement pour durée de détention, impôt sur le revenu (exonération à 22 ans). */
export function abattementIR(annees: number): number {
  if (annees >= 22) return 1;
  if (annees < 6) return 0;
  return Math.min(0.96, (annees - 5) * 0.06);
}

/** Abattement pour durée de détention, prélèvements sociaux (exonération à 30 ans). */
export function abattementPS(annees: number): number {
  if (annees >= 30) return 1;
  if (annees < 6) return 0;
  if (annees <= 21) return (annees - 5) * 0.0165;
  if (annees === 22) return 0.28;
  return 0.28 + (annees - 22) * 0.09;
}

/**
 * Surtaxe sur les plus-values immobilières élevées (art. 1609 nonies G CGI),
 * assise sur la plus-value imposable APRÈS abattement pour durée de détention
 * (la base soumise à l'IR). Barème progressif 2 à 6 % avec formules de lissage
 * dans les zones de transition pour éviter les effets de seuil.
 * Base : BOI-RFPI-PVI, art. 1609 nonies G.
 */
export function surtaxePlusValue(baseImposable: number): number {
  const pv = baseImposable;
  if (pv <= 50_000) return 0;
  let montant: number;
  if (pv <= 60_000) montant = 0.02 * pv - (60_000 - pv) / 20;
  else if (pv <= 100_000) montant = 0.02 * pv;
  else if (pv <= 110_000) montant = 0.03 * pv - (110_000 - pv) / 10;
  else if (pv <= 150_000) montant = 0.03 * pv;
  else if (pv <= 160_000) montant = 0.04 * pv - (160_000 - pv) * 0.15;
  else if (pv <= 200_000) montant = 0.04 * pv;
  else if (pv <= 210_000) montant = 0.05 * pv - (210_000 - pv) * 0.2;
  else if (pv <= 250_000) montant = 0.05 * pv;
  else if (pv <= 260_000) montant = 0.06 * pv - (260_000 - pv) * 0.25;
  else montant = 0.06 * pv;
  return Math.round(montant * 100) / 100;
}

export interface EntreePlusValue {
  prixCession: number;
  prixAcquisition: number;
  fraisAcquisitionReels: number | null;
  /** false = succession/donation : frais réels seulement, pas de forfait 7,5 %. */
  acquisitionTitreOnereux: boolean;
  anneesDetention: number;
  /** Forfait travaux 15 % (immeuble bâti détenu ≥ 5 ans, sans justificatif). */
  appliquerForfaitTravaux: boolean;
  /**
   * LMNP : amortissements déduits à réintégrer au prix de revient (le minorent),
   * pour les cessions depuis la LF 2025 (art. 150 VB). 0 hors meublé au réel.
   */
  amortissementsReintegres?: number;
}

export interface ResultatPlusValue {
  exonere15k: boolean;
  moinsValue: boolean;
  prixRevient: number;
  fraisRetenus: number;
  forfaitTravauxRetenu: number;
  /** Amortissements LMNP réintégrés (minorent le prix de revient). 0 hors meublé réel. */
  amortissementsReintegres: number;
  plusValueBrute: number;
  abattementIRPct: number;
  abattementPSPct: number;
  baseIR: number;
  basePS: number;
  impotIR: number;
  impotPS: number;
  /** Surtaxe sur plus-value élevée (base IR > 50 000 €), art. 1609 nonies G. */
  surtaxe: number;
  impotTotal: number;
  netVendeur: number;
  /** Vrai dès qu'une surtaxe s'applique (base IR > 50 000 €). */
  surtaxePossible: boolean;
}

const arrondi = (v: number) => Math.round(v * 100) / 100;

export function calculerPlusValue(e: EntreePlusValue): ResultatPlusValue {
  // Frais d'acquisition : réels, ou forfait 7,5 % si plus favorable
  // (le forfait ne vaut que pour une acquisition à titre onéreux).
  const forfaitFrais = e.acquisitionTitreOnereux
    ? e.prixAcquisition * FORFAIT_FRAIS_ACQUISITION
    : 0;
  const fraisRetenus = Math.max(e.fraisAcquisitionReels ?? 0, forfaitFrais);

  const forfaitTravauxRetenu =
    e.appliquerForfaitTravaux && e.anneesDetention >= 5
      ? e.prixAcquisition * FORFAIT_TRAVAUX
      : 0;

  // LMNP (LF 2025) : les amortissements déduits sont réintégrés, ils minorent
  // le prix de revient (donc augmentent la plus-value). 0 hors meublé au réel.
  const amortissementsReintegres = Math.max(0, e.amortissementsReintegres ?? 0);

  const prixRevient = arrondi(
    e.prixAcquisition +
      fraisRetenus +
      forfaitTravauxRetenu -
      amortissementsReintegres
  );

  const brute = e.prixCession - prixRevient;

  const socle: Omit<
    ResultatPlusValue,
    "exonere15k" | "moinsValue" | "impotIR" | "impotPS" | "impotTotal" | "netVendeur"
  > = {
    prixRevient,
    fraisRetenus: arrondi(fraisRetenus),
    forfaitTravauxRetenu: arrondi(forfaitTravauxRetenu),
    amortissementsReintegres: arrondi(amortissementsReintegres),
    plusValueBrute: arrondi(Math.max(0, brute)),
    abattementIRPct: abattementIR(e.anneesDetention),
    abattementPSPct: abattementPS(e.anneesDetention),
    baseIR: 0,
    basePS: 0,
    surtaxe: 0,
    surtaxePossible: false,
  };

  if (e.prixCession <= SEUIL_EXONERATION_CESSION) {
    return {
      ...socle,
      exonere15k: true,
      moinsValue: brute < 0,
      impotIR: 0,
      impotPS: 0,
      impotTotal: 0,
      netVendeur: arrondi(e.prixCession),
    };
  }

  if (brute <= 0) {
    return {
      ...socle,
      exonere15k: false,
      moinsValue: true,
      impotIR: 0,
      impotPS: 0,
      impotTotal: 0,
      netVendeur: arrondi(e.prixCession),
    };
  }

  const baseIR = arrondi(brute * (1 - socle.abattementIRPct));
  const basePS = arrondi(brute * (1 - socle.abattementPSPct));
  const impotIR = arrondi(baseIR * TAUX_IR_PV);
  const impotPS = arrondi(basePS * TAUX_PS_PV);
  const surtaxe = surtaxePlusValue(baseIR);
  const impotTotal = arrondi(impotIR + impotPS + surtaxe);

  return {
    ...socle,
    exonere15k: false,
    moinsValue: false,
    baseIR,
    basePS,
    impotIR,
    impotPS,
    surtaxe,
    impotTotal,
    netVendeur: arrondi(e.prixCession - impotTotal),
    surtaxePossible: surtaxe > 0,
  };
}
