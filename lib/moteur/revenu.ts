/*
  Impôt sur le revenu d'un foyer : barème 2026, sur les revenus de 2025.
  Source : service-public.gouv.fr, fiche F34328, vérifiée le 15 avril 2026.

  Laissés de côté : frais réels, minimum et maximum de la déduction de 10 %,
  réductions et crédits d'impôt, contribution sur les hauts revenus.
*/

export interface Bareme {
  /** Haut de la tranche, taux. */
  tranches: readonly (readonly [number, number])[];
  decote: { seul: Decote; couple: Decote; taux: number };
  /** Avantage maximal par demi-part au-delà du couple ou de la personne seule. */
  demiPart: number;
  /** Même plafond pour la première part d'un enfant élevé seul. */
  parentIsole: number;
}
interface Decote {
  seuil: number;
  base: number;
}

export const BAREME_2026: Bareme = {
  tranches: [
    [11_600, 0],
    [29_579, 0.11],
    [84_577, 0.3],
    [181_917, 0.41],
    [Infinity, 0.45],
  ],
  decote: {
    seul: { seuil: 1_982, base: 897 },
    couple: { seuil: 3_277, base: 1_483 },
    taux: 0.4525,
  },
  demiPart: 1_807,
  parentIsole: 4_262,
};

/** Déduction forfaitaire pour frais professionnels. */
export const DEDUCTION_SALAIRES = 0.1;

export interface Foyer {
  adultes: 1 | 2;
  enfants: number;
  /** Salaires nets imposables de l'année. */
  salaires: number;
  /** Autres revenus au barème, déjà nets : loyers imposables, déficit en négatif. */
  autres?: number;
}

export function partsDe(adultes: 1 | 2, enfants: number): number {
  const charge = Math.min(enfants, 2) * 0.5 + Math.max(0, enfants - 2);
  return adultes + charge + (adultes === 1 && enfants > 0 ? 0.5 : 0);
}

export interface Impot {
  /** À payer, décote déduite, à l'euro. */
  montant: number;
  /** Tranche dans laquelle tombe le dernier euro. */
  tranche: number;
}

/** `indice` : revalorise les seuils, pour les années à venir. */
export function impotRevenu(
  foyer: Foyer,
  bareme: Bareme = BAREME_2026,
  indice = 1
): Impot {
  const { adultes, enfants } = foyer;
  const revenu = Math.max(
    0,
    foyer.salaires * (1 - DEDUCTION_SALAIRES) + (foyer.autres ?? 0)
  );
  const calcul = (parts: number) => {
    const quotient = revenu / parts;
    let bas = 0;
    let impot = 0;
    let tranche = 0;
    for (const [haut, taux] of bareme.tranches) {
      if (quotient <= bas) break;
      impot += (Math.min(quotient, haut * indice) - bas) * taux;
      tranche = taux;
      bas = haut * indice;
    }
    return { impot: impot * parts, tranche };
  };
  const parts = partsDe(adultes, enfants);
  const avec = calcul(parts);
  const sans = calcul(adultes);
  const seul = adultes === 1 && enfants > 0;
  const demiParts = (parts - adultes) * 2 - (seul ? 2 : 0);
  const avantage =
    (demiParts * bareme.demiPart + (seul ? bareme.parentIsole : 0)) * indice;
  const plafonne = sans.impot - avantage > avec.impot;
  const brut = plafonne ? sans.impot - avantage : avec.impot;
  const d = adultes === 2 ? bareme.decote.couple : bareme.decote.seul;
  const decote =
    brut <= d.seuil * indice
      ? Math.max(0, d.base * indice - brut * bareme.decote.taux)
      : 0;
  return {
    montant: Math.round(Math.max(0, brut - decote)),
    tranche: plafonne ? sans.tranche : avec.tranche,
  };
}
