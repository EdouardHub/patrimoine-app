/*
  Valeurs fiscales par année de REVENUS (et non de déclaration). Une année close
  ne se modifie plus : on ajoute la suivante, avec ses sources.

  À relire : loi de finances pour 2027 (adoptée le 18/12/2026, non promulguée au
  23/12/2026) : barème, amortissement du meublé plafonné, bailleur privé à
  10 000 €. Ne créer 2027 qu'une fois le texte publié au Journal officiel.
*/

export interface Millesime {
  annee: number;
  /** Prélèvements sociaux : revenus fonciers et plus-values immobilières. */
  psFoncier: number;
  /** Prélèvements sociaux : location meublée non professionnelle. */
  psBic: number;
  microFoncier: { abattement: number; plafond: number };
  /** Longue durée, tourisme classé, chambres d'hôtes. */
  microBic: { abattement: number; plafond: number };
  /** Meublé de tourisme non classé. */
  microBicNonClasse: { abattement: number; plafond: number };
  abattementBicMinimum: number;
  deficitGlobal: number;
  /** Plafond relevé du montant des travaux énergétiques, sans dépasser ce total. */
  deficitEnergie: number;
  forfaitGestionParLocal: number;
  seuilLmp: number;
  verifieLe: string;
}

const COMMUN = {
  psFoncier: 0.172, // art. L136-8 CSS, maintenu pour le foncier par la LFSS 2026
  psBic: 0.186, // LFSS 2026, revenus 2025 et suivants
  microFoncier: { abattement: 0.3, plafond: 15_000 }, // CGI art. 32
  microBicNonClasse: { abattement: 0.3, plafond: 15_000 }, // CGI art. 50-0
  abattementBicMinimum: 305,
  deficitGlobal: 10_700, // CGI art. 156, I-3°
  deficitEnergie: 21_400, // dépenses payées jusqu'au 31/12/2027
  forfaitGestionParLocal: 20, // CGI art. 31
  seuilLmp: 23_000, // CGI art. 155, IV
};

export const MILLESIMES: Record<number, Millesime> = {
  2025: {
    ...COMMUN,
    annee: 2025,
    microBic: { abattement: 0.5, plafond: 77_700 },
    verifieLe: "2026-12-23",
  },
  2026: {
    ...COMMUN,
    annee: 2026,
    microBic: { abattement: 0.5, plafond: 83_600 }, // BOI-BAREME-000044
    verifieLe: "2026-12-23",
  },
};

export const ANNEES_FISCALES = Object.keys(MILLESIMES)
  .map(Number)
  .sort((a, b) => b - a);
export const DERNIER_MILLESIME = MILLESIMES[ANNEES_FISCALES[0]];

/** L'option pour le réel foncier vaut trois ans, puis se reconduit d'année en année. */
export const ENGAGEMENT_REEL_ANS = 3;
