import type { Profil } from "./types";

/*
  Socle « Optimisation personnalisée » (monétisation, phase fake-door).

  Un SEUL point de vérité pour savoir si l'utilisateur a l'accès payant. Aujourd'hui
  il lit le drapeau profils.premium (défaut false, mis à true à la main pour la
  démo). Phase 3 (Stripe) : ce helper lira la table abonnements — c'est le seul
  endroit à changer, tout le gating de l'UI passe par lui.

  Discipline de formulation (légal) : on parle d'optimisation « adaptée à vos
  données », JAMAIS de « conseil personnalisé » (activité réglementée). Le
  disclaimer « informations générales, pas un conseil fiscal personnalisé » reste.
*/

export function estPremium(
  profil: Pick<Profil, "premium"> | null | undefined
): boolean {
  return profil?.premium === true;
}

/**
 * Surfaces payantes — sert de contexte à la mesure d'intention (table
 * interets_premium). Miroir du CHECK SQL de 0010.
 *   strategies  = détail des stratégies foyer
 *   levier      = « comment » détaillé d'un levier de la checklist
 *   declaration = export « prêt pour la déclaration »
 *   offre       = clic depuis la page /premium
 */
export const FEATURES_PREMIUM = [
  "strategies",
  "levier",
  "declaration",
  "offre",
] as const;
export type FeaturePremium = (typeof FEATURES_PREMIUM)[number];
