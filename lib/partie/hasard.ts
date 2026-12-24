/*
  Le hasard d'une vie. Chaque tirage a une clé (graine, mois, sujet) au lieu de
  puiser dans une suite : la même vie réserve les mêmes aléas quoi qu'on ait
  décidé avant. On peut donc rejouer une vie, ou la comparer à elle-même.
*/

export type Cle = string | number;

export interface Tirage {
  /** De 0 inclus à 1 exclu. */
  f(): number;
  entre(a: number, b: number): number;
  entier(a: number, b: number): number;
  chance(p: number): boolean;
  parmi<T>(liste: readonly T[]): T;
  /** Un élément de la liste, selon son poids. */
  selon<T extends string>(poids: Partial<Record<T, number>>): T;
  normale(): number;
}

function empreinte(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function tirage(...cles: Cle[]): Tirage {
  let a = empreinte(cles.join("|"));
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    f,
    entre: (x, y) => x + (y - x) * f(),
    entier: (x, y) => Math.floor(x + (y - x + 1) * f()),
    chance: (p) => f() < p,
    parmi: (l) => l[Math.floor(f() * l.length)],
    selon: <T extends string>(poids: Partial<Record<T, number>>) => {
      const entrees = Object.entries(poids) as [T, number][];
      let r = f() * entrees.reduce((s, [, p]) => s + p, 0);
      for (const [cle, p] of entrees) if ((r -= p) < 0) return cle;
      return entrees[entrees.length - 1][0];
    },
    normale: () =>
      Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()),
  };
}
