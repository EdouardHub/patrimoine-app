import type { Figurine, ObjetJeu } from "./etat";
import type { CleVille } from "./lieux";
import type { Traits } from "./logement";
import { planPour, projeter, type Plan } from "@/lib/quartier";

/*
  Le plateau du jeu : quelle miniature pour quel logement, et sur quel lot. À
  chaque ville son bâtiment. Le plan des rues est celui de « Mes biens ».
*/

export type BatimentJeu =
  | "haussmann"
  | "perret"
  | "colombages"
  | "arcades"
  | "flamande"
  | "canut"
  | "stephanoise"
  | "marseillais"
  | "toulousaine"
  | "pavillon"
  | "immeuble"
  | "residence"
  | "garage"
  | "box"
  | "parking";

/** Hauteur de chaque miniature, en unités de la scène : l'étiquette se pose au-dessus. */
export const HAUTEURS: Record<BatimentJeu, number> = {
  haussmann: 5.75,
  perret: 5.4,
  colombages: 6,
  arcades: 5.3,
  flamande: 5.7,
  canut: 5.7,
  stephanoise: 5.1,
  marseillais: 5.7,
  toulousaine: 5.1,
  pavillon: 3.9,
  immeuble: 5.1,
  residence: 4.1,
  garage: 3.1,
  parking: 2.9,
  box: 2.75,
};

const PAR_VILLE: Record<CleVille, BatimentJeu> = {
  paris: "haussmann",
  brest: "perret",
  "le-havre": "perret",
  rennes: "colombages",
  "la-rochelle": "arcades",
  lille: "flamande",
  lyon: "canut",
  "saint-etienne": "stephanoise",
  marseille: "marseillais",
  toulouse: "toulousaine",
  limoges: "immeuble",
  ailleurs: "immeuble",
};
/** Déjà dessinées pour « Mes biens ». */
const COMMUNES = new Set<BatimentJeu>(["immeuble", "residence", "garage", "box", "parking"]);

export function batimentJeu(t: Pick<Traits, "ville" | "sorte" | "epoque">): BatimentJeu {
  if (t.sorte === "parking" || t.sorte === "box" || t.sorte === "garage") return t.sorte;
  if (t.sorte === "maison") return "pavillon";
  return t.epoque === "recent" ? "residence" : PAR_VILLE[t.ville];
}
export const imageBatiment = (b: BatimentJeu, plein: boolean) =>
  `/${COMMUNES.has(b) ? "miniatures" : "jeu"}/${b}-${plein ? "plein" : "vide"}.webp`;

const NOUVEAUX = new Set<ObjetJeu>(["banque", "panneau", "echafaudage", "tirelire"]);
export const imageObjet = (o: ObjetJeu) =>
  `/${NOUVEAUX.has(o) ? "jeu" : "miniatures"}/${o}.webp`;
export const imageFigurine = (f: Figurine) => `/jeu/${f}.webp`;

export { planPour, projeter };
export type { Plan };

const PAS = 8.4;
export interface LotJeu<T> {
  occupant: T | null;
  x: number;
  z: number;
}
/** Les hautes constructions au fond, les basses devant ; les terrains libres au premier plan. */
export function lotirJeu<T extends { batiment: BatimentJeu }>(liste: T[], plan: Plan): LotJeu<T>[] {
  const lots = Array.from({ length: plan.c * plan.r }, (_, i) => ({
    x: ((i % plan.c) - (plan.c - 1) / 2) * PAS,
    z: (Math.floor(i / plan.c) - (plan.r - 1) / 2) * PAS,
  })).sort((a, b) => a.x + a.z - (b.x + b.z) || a.x - b.x);
  const ranges = [...liste].sort((a, b) => HAUTEURS[b.batiment] - HAUTEURS[a.batiment]);
  return lots.map((l, i) => ({ ...l, occupant: ranges[i] ?? null }));
}

/* ── La carte de France ───────────────────────────────────────────────────── */

/** Mesures du rendu : public/jeu/france.webp, vu à 54° au-dessus de la table. */
export const CARTE = { px: [1500, 1240], cadre: 13.6, elevation: 54 } as const;
const RAD = (CARTE.elevation * Math.PI) / 180;

/** Place d'un point sur l'image de la carte, en pourcentage. */
export function surLaCarte([lon, lat]: readonly [number, number], hauteur = 0.47) {
  const x = (lon - 2.4) * 0.76;
  const nord = (lat - 46.3) * 1.11;
  const haut = (CARTE.cadre * CARTE.px[1]) / CARTE.px[0];
  return {
    left: `${50 + (x / CARTE.cadre) * 100}%`,
    top: `${50 - ((nord * Math.sin(RAD) + hauteur * Math.cos(RAD)) / haut) * 100}%`,
  };
}
