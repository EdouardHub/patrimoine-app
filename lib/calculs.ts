import type { Bien } from "./types";

/*
  Formules du référentiel (docs/fiscalite-parking.md, section rentabilité) :
  - brute  = loyers annuels / coût d'acquisition total
  - nette  = (loyers annuels - charges annuelles hors crédit) / coût d'acquisition
  - cash-flow mensuel = loyer - charges/12 - mensualité de crédit
  Tous les calculs retournent null quand une donnée indispensable manque.
*/

export function coutAcquisition(b: Bien): number | null {
  if (b.prix_achat == null) return null;
  return b.prix_achat + (b.frais_notaire ?? 0) + (b.frais_agence ?? 0);
}

/** Loyers du champ saisi (réels si loué, envisagés si vacant) : base des rentabilités. */
export function loyersAnnuels(b: Bien): number | null {
  if (b.loyer_mensuel == null) return null;
  return b.loyer_mensuel * 12;
}

/**
 * Loyers réellement encaissés : 0 si le bien est vacant (le loyer saisi n'est
 * alors qu'une hypothèse). Base du cash-flow et des agrégats du dashboard.
 */
export function loyersEffectifsAnnuels(b: Bien): number | null {
  if (!b.actuellement_loue) return 0;
  return loyersAnnuels(b);
}

/** Taxe foncière + copro non récupérable + PNO + GLI + travaux + gestion (hors crédit). */
export function chargesAnnuellesHorsCredit(b: Bien): number {
  return (
    (b.taxe_fonciere ?? 0) +
    (b.charges_copro_annuelles ?? 0) +
    (b.assurance_pno_annuelle ?? 0) +
    (b.assurance_gli_annuelle ?? 0) +
    (b.travaux_annuels ?? 0) +
    (b.frais_gestion_annuels ?? 0)
  );
}

/** Intérêts + assurance emprunteur (déductibles au réel, comptés dans le cash-flow). */
export function chargesAnnuellesCredit(b: Bien): number {
  if (!b.credit) return 0;
  return (b.credit_interets_annuels ?? 0) + (b.credit_assurance_annuelle ?? 0);
}

export function rentaBrute(b: Bien): number | null {
  const cout = coutAcquisition(b);
  const loyers = loyersAnnuels(b);
  if (cout == null || cout <= 0 || loyers == null) return null;
  return (loyers / cout) * 100;
}

export function rentaNette(b: Bien): number | null {
  const cout = coutAcquisition(b);
  const loyers = loyersAnnuels(b);
  if (cout == null || cout <= 0 || loyers == null) return null;
  return ((loyers - chargesAnnuellesHorsCredit(b)) / cout) * 100;
}

/** Mensualités (capital + intérêts) et assurance emprunteur sur l'année. */
export function serviceDetteAnnuel(b: Bien): number {
  if (!b.credit) return 0;
  return (b.credit_mensualite ?? 0) * 12 + (b.credit_assurance_annuelle ?? 0);
}

/** Toutes les sorties d'argent de l'année (charges + crédit), hors impôts. */
export function sortiesAnnuelles(b: Bien): number {
  return chargesAnnuellesHorsCredit(b) + serviceDetteAnnuel(b);
}

/** Cash-flow réel : un bien vacant sort de l'argent sans en encaisser. */
export function cashFlowAnnuel(b: Bien): number | null {
  const loyers = loyersEffectifsAnnuels(b);
  if (loyers == null) return null;
  return loyers - sortiesAnnuelles(b);
}

export function cashFlowMensuel(b: Bien): number | null {
  const annuel = cashFlowAnnuel(b);
  return annuel == null ? null : annuel / 12;
}
