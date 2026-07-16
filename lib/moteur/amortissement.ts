import type { Bien } from "../types";
import { coutAcquisition } from "../calculs";

/*
  Amortissement LMNP au réel (modèle simplifié, hypothèses affichées).
  - Immeuble hors terrain : (coût d'acquisition × (1 − part terrain)) / durée.
  - Mobilier : valeur / durée.
  Le plafonnement de l'art. 39 C (l'amortissement ne peut créer de déficit ;
  l'excédent est reporté sans limite) est appliqué dans le comparateur BIC,
  pas ici : ce module ne fournit que l'amortissement THÉORIQUE annuel.

  Imports relatifs uniquement : compilable seul pour les tests node.
*/

export const PART_TERRAIN_DEFAUT = 0.15; // 15 % non amortissable par défaut
export const DUREE_IMMEUBLE_ANS = 30; // ~3,33 %/an
export const DUREE_MOBILIER_ANS = 7; // ~14,3 %/an

const arrondi = (v: number) => Math.round(v * 100) / 100;

export interface Amortissement {
  baseImmeuble: number;
  partTerrain: number; // fraction 0-1 retenue
  amortImmeuble: number; // annuel
  amortMobilier: number; // annuel
  total: number; // annuel théorique
}

export function amortissementAnnuel(bien: Bien): Amortissement {
  const cout = coutAcquisition(bien) ?? 0; // prix + frais
  const partTerrain =
    bien.part_terrain_pct != null
      ? Math.min(1, Math.max(0, bien.part_terrain_pct / 100))
      : PART_TERRAIN_DEFAUT;
  const baseImmeuble = Math.max(0, cout * (1 - partTerrain));
  const amortImmeuble = baseImmeuble / DUREE_IMMEUBLE_ANS;
  const valeurMobilier = bien.valeur_mobilier ?? 0;
  const amortMobilier =
    valeurMobilier > 0 ? valeurMobilier / DUREE_MOBILIER_ANS : 0;
  return {
    baseImmeuble: arrondi(baseImmeuble),
    partTerrain,
    amortImmeuble: arrondi(amortImmeuble),
    amortMobilier: arrondi(amortMobilier),
    total: arrondi(amortImmeuble + amortMobilier),
  };
}
