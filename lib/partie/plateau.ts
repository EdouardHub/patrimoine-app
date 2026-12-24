import type { Figurine, ObjetJeu } from "./etat";
import type { CleVille, CleVilleReelle } from "./lieux";
import type { Traits } from "./logement";
import { planPour, projeter, type Plan } from "@/lib/quartier";

/*
  Le plateau du jeu : quelle miniature pour quel logement, et sur quel lot. À
  chaque ville son bâtiment ancien, à chaque époque le sien. Le plan des rues est
  celui de « Mes biens ».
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

/** L'immeuble qu'on reconnaît : celui où l'on habite en arrivant. */
export const PAR_VILLE: Record<CleVille, BatimentJeu> = {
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
  if (t.epoque === "recent") return "residence";
  if (t.epoque === "apres-guerre") return "perret";
  // Brest et Le Havre ont été rebâties : leur ancien n'est pas celui de la carte postale.
  const regional = PAR_VILLE[t.ville];
  return t.epoque === "ancien" && regional !== "perret" ? regional : "immeuble";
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
const estBas = (b: BatimentJeu) => HAUTEURS[b] < 5;
/**
 * Chez soi au premier plan, toujours. Les autres remplissent la scène depuis le
 * fond dans l'ordre des achats, pour qu'un achat ne déplace personne, sur les lots
 * les plus dégagés. Ce qui est bas va là où rien ne le cache.
 */
export function lotirJeu<T extends { batiment: BatimentJeu; chez?: boolean }>(
  liste: T[],
  plan: Plan
): LotJeu<T>[] {
  const lots = Array.from({ length: plan.c * plan.r }, (_, i) => ({
    x: ((i % plan.c) - (plan.c - 1) / 2) * PAS,
    z: (Math.floor(i / plan.c) - (plan.r - 1) / 2) * PAS,
  })).sort((a, b) => a.x + a.z - (b.x + b.z) || a.x - b.x);
  type Lot = (typeof lots)[number];
  const chez = liste.find((b) => b.chez);
  const autres = liste.filter((b) => b !== chez);

  const devant = lots.at(-1)!;
  const reste = chez ? lots.slice(0, -1) : lots;
  /** L'étiquette de b recouvre le pied de a. */
  const couvre = (b: Lot, a: Lot) => Math.abs(b.x - a.x - PAS) < 1 && Math.abs(b.z - a.z - PAS) < 1;
  const derriere = (l: Lot) => !!chez && Math.abs(l.x - l.z - (devant.x - devant.z)) < 1;
  const degages = reste.filter((l) => !derriere(l));
  // D'abord les lots qui ne se gênent pas, et le dernier terrain libre bien en vue.
  const larges: Lot[] = [];
  for (const l of degages) if (!larges.some((a) => couvre(l, a))) larges.push(l);
  const ordre = [...larges, ...degages.filter((l) => !larges.includes(l))];
  const pris = [...ordre.slice(0, -1), ...reste.filter(derriere), ...ordre.slice(-1)].slice(
    0,
    autres.length
  );
  const occupes = [...pris, ...(chez ? [devant] : [])];
  const cache = (l: Lot) => occupes.some((o) => couvre(o, l));

  const bas = autres.filter((b) => estBas(b.batiment));
  const lotsBas = [...pris]
    .sort((a, b) => Number(cache(a)) - Number(cache(b)) || pris.indexOf(b) - pris.indexOf(a))
    .slice(0, bas.length);
  const hauts = autres.filter((b) => !estBas(b.batiment));
  const lotsHauts = pris.filter((l) => !lotsBas.includes(l));
  return lots.map((l) => ({
    ...l,
    occupant:
      (chez && l === devant ? chez : null) ??
      hauts[lotsHauts.indexOf(l)] ??
      bas[lotsBas.indexOf(l)] ??
      null,
  }));
}

/* ── Les étiquettes ───────────────────────────────────────────────────────── */

export interface Boite {
  x: number;
  y: number;
  l: number;
  h: number;
}
/** Le pas le plus court, en pixels, qui dégage chaque étiquette de ses voisines. */
export function ecarter(boites: Boite[], jeu = 4): [number, number][] {
  const pas = boites.map((): [number, number] => [0, 0]);
  for (let tour = 0, bouge = true; bouge && tour < 30; tour++) {
    bouge = false;
    for (let i = 0; i < boites.length; i++)
      for (let j = i + 1; j < boites.length; j++) {
        const [a, b] = [boites[i], boites[j]];
        const ex = b.x + pas[j][0] + b.l / 2 - (a.x + pas[i][0] + a.l / 2);
        const ey = b.y + pas[j][1] + b.h / 2 - (a.y + pas[i][1] + a.h / 2);
        const dx = (a.l + b.l) / 2 + jeu - Math.abs(ex);
        const dy = (a.h + b.h) / 2 + jeu - Math.abs(ey);
        if (dx < 0.5 || dy < 0.5) continue;
        bouge = true;
        if (dx <= dy) {
          const sens = ex < 0 ? -1 : 1;
          pas[i][0] -= (sens * dx) / 2;
          pas[j][0] += (sens * dx) / 2;
        } else {
          // Vers le haut : l'étiquette du dessous garde le pied sur son toit.
          pas[ey < 0 ? j : i][1] -= dy;
        }
      }
  }
  return pas.map(([x, y]) => [Math.round(x), Math.round(y)]);
}

/* ── La carte de France ───────────────────────────────────────────────────── */

/** Mesures du rendu : public/jeu/france.webp, vu à 54° au-dessus de la table. */
export const CARTE = { px: [1500, 1240], cadre: 13.6, elevation: 54 } as const;
const RAD = (CARTE.elevation * Math.PI) / 180;

/** Où chaque ville est modelée : à peu près chez elle, assez loin de la voisine et du bord. */
export const PLACES: Record<CleVilleReelle, readonly [number, number]> = {
  brest: [-4.35, 48.42],
  rennes: [-1.68, 48.11],
  "la-rochelle": [-0.95, 46.17],
  "le-havre": [0.33, 49.5],
  lille: [3, 50.55],
  paris: [2.35, 48.86],
  limoges: [1.26, 45.83],
  "saint-etienne": [3.98, 45.2],
  lyon: [4.98, 45.98],
  toulouse: [1.44, 43.6],
  marseille: [5.4, 43.52],
};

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
