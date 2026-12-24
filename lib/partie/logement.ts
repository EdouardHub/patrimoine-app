import type { Bien, ClasseDpe, NatureDepense } from "@/lib/types";
import { rangPrix, VILLES, type CleVille, type Situation, type Ville } from "./lieux";
import type { Monde } from "./monde";

/*
  Un logement : ce qu'il vaut, ce qu'il se loue, ce qu'il coûte, ce qu'on peut y
  faire. Prix et loyers partent des données de lieux.ts ; les écarts selon
  l'état, l'étiquette énergie ou l'étage, comme le coût des travaux, sont des
  réglages du jeu.
*/

export const SORTES = [
  "studio",
  "t2",
  "t3",
  "t4",
  "maison",
  "parking",
  "box",
  "garage",
] as const;
export type Sorte = (typeof SORTES)[number];
export type Epoque = "ancien" | "apres-guerre" | "annees-80" | "recent";
/** À refaire, à rafraîchir, correct, refait. */
export type Etat = 0 | 1 | 2 | 3;
export type Atout = "balcon" | "dernier-etage" | "jardin" | "cave" | "tram";

export interface Copro {
  /** De 0 à 100 : entretien de l'immeuble et comptes du syndic. */
  sante: number;
  /** Charges courantes, €/m² et par an, à prix de départ. */
  charges: number;
  ascenseur: boolean;
}

export interface Traits {
  ville: CleVille;
  sorte: Sorte;
  surface: number;
  situation: Situation;
  epoque: Epoque;
  etage: number;
  /** null : stationnement. */
  dpe: ClasseDpe | null;
  etat: Etat;
  atout: Atout | null;
  /** null : maison, garage. */
  copro: Copro | null;
  /** Écart propre à un bien repris d'un vrai dossier. */
  calage?: { prix: number; loyer: number };
}

export const LIBELLE_SORTE: Record<Sorte, string> = {
  studio: "Studio",
  t2: "Deux-pièces",
  t3: "Trois-pièces",
  t4: "Quatre-pièces",
  maison: "Maison",
  parking: "Parking",
  box: "Box",
  garage: "Garage",
};
export const LIBELLE_ETAT: Record<Etat, string> = {
  0: "À refaire",
  1: "À rafraîchir",
  2: "Correct",
  3: "Refait",
};
export const LIBELLE_EPOQUE: Record<Epoque, string> = {
  ancien: "avant 1949",
  "apres-guerre": "années 1960",
  "annees-80": "années 1980",
  recent: "après 2005",
};
export const LIBELLE_ATOUT: Record<Atout, string> = {
  balcon: "balcon",
  "dernier-etage": "dernier étage, sans vis-à-vis",
  jardin: "jardin",
  cave: "cave",
  tram: "tramway au pied de l'immeuble",
};

export const estLogement = (s: Sorte) =>
  s !== "parking" && s !== "box" && s !== "garage";

const DPE: Record<ClasseDpe, number> = {
  A: 1.1,
  B: 1.07,
  C: 1.03,
  D: 1,
  E: 0.95,
  F: 0.88,
  G: 0.82,
};
const ETAT_PRIX = [0.78, 0.92, 1, 1.07] as const;
const ETAT_LOYER = [0.86, 0.95, 1, 1.07] as const;
const STATIONNEMENT = {
  parking: { prix: 1, loyer: 1 },
  box: { prix: 1.45, loyer: 1.4 },
  garage: { prix: 1.65, loyer: 1.5 },
} as const;

/** Valeur de marché, libre de tout occupant. */
export function valeurDe(t: Traits, monde: Monde): number {
  const v = VILLES[t.ville];
  const indice = monde.prix[t.ville] * (t.calage?.prix ?? 1);
  if (!estLogement(t.sorte)) {
    const k = STATIONNEMENT[t.sorte as keyof typeof STATIONNEMENT].prix;
    return (5000 + 2.4 * v.prix.appartement) * k * indice;
  }
  const m2 =
    t.sorte === "maison"
      ? v.prix.maison * Math.pow(t.surface / 95, -0.28)
      : v.prix.appartement * Math.pow(t.surface / 55, -0.1);
  return (
    m2 *
    t.surface *
    rangPrix(v, t.situation) *
    (t.dpe ? DPE[t.dpe] : 1) *
    ETAT_PRIX[t.etat] *
    (t.atout && t.atout !== "cave" ? 1.04 : 1) *
    // Un immeuble bien tenu se voit dans le prix, un syndic endetté aussi.
    (t.copro ? 0.93 + 0.12 * (t.copro.sante / 100) : 1) *
    indice
  );
}

/** Provisions pour charges réglées par le locataire, par mois. */
export function provisionsDe(t: Traits, monde: Monde): number {
  if (!estLogement(t.sorte)) return 0;
  const m2 = t.copro ? 1.25 + (t.copro.ascenseur ? 0.35 : 0) : 0.25;
  return Math.round(m2 * t.surface * monde.vie);
}

/** Loyer médian de la ville pour cette surface, hors charges, sans tenir compte du quartier ni de l'état. */
function loyerMedian(t: Traits, v: Ville, monde: Monde, meuble: boolean): number {
  const s = Math.max(9, Math.min(120, t.surface));
  // Deux références de l'ANIL (37 et 72 m²) donnent la pente entre petites et grandes surfaces.
  const pente = Math.log(v.loyer.grand / v.loyer.petit) / Math.log(72 / 37);
  const cc =
    t.sorte === "maison"
      ? v.loyer.maison * Math.pow(s / 92, -0.3)
      : v.loyer.petit * Math.pow(s / 37, pente);
  const hors = cc * monde.loyers * t.surface - provisionsDe(t, monde);
  return hors * (meuble ? 1.14 : 1);
}

/** Loyer de marché hors charges : celui auquel le logement part en un délai normal. */
export function loyerMarche(t: Traits, monde: Monde, meuble = false): number {
  const v = VILLES[t.ville];
  const calage = t.calage?.loyer ?? 1;
  if (!estLogement(t.sorte)) {
    const k = STATIONNEMENT[t.sorte as keyof typeof STATIONNEMENT].loyer;
    return (30 + 2.2 * v.loyer.petit) * k * monde.loyers * calage;
  }
  return (
    loyerMedian(t, v, monde, meuble) *
    Math.pow(rangPrix(v, t.situation), 0.4) *
    ETAT_LOYER[t.etat] *
    (t.dpe === "F" || t.dpe === "G" ? 0.95 : 1) *
    (t.atout ? 1.035 : 1) *
    calage
  );
}

/** Villes encadrées : loyer de référence majoré de 20 %. */
export function plafondLoyer(t: Traits, monde: Monde, meuble: boolean): number | null {
  const v = VILLES[t.ville];
  if (!v.encadree || !monde.encadrement || !estLogement(t.sorte)) return null;
  return Math.round(loyerMedian(t, v, monde, meuble) * 1.2);
}

/** Revenu mensuel moyen de séjours courts, ménage et commissions déduits, avant la saison. */
export function sejoursMarche(t: Traits, monde: Monde): number {
  const { force } = VILLES[t.ville].tourisme;
  return loyerMarche(t, monde, true) * (0.75 + 1.05 * force);
}
/** De janvier à décembre, 1 en moyenne. */
export function saison(ville: Ville, moisCivil: number): number {
  const { ete } = ville.tourisme;
  const creux = [-0.9, -0.7, -0.3, 0.1, 0.35, 0.6, 1.25, 1.35, 0.3, -0.3, -0.85, -0.9];
  return Math.max(0.15, 1 + creux[moisCivil - 1] * ete);
}

/* ── Ce que coûte un bien ─────────────────────────────────────────────────── */

/**
 * Valeur locative cadastrale au m² : une hypothèse, plus haute dans les villes
 * chères. Les taux, eux, sont ceux de 2025.
 */
export function taxeFonciere(t: Traits, monde: Monde) {
  const v = VILLES[t.ville];
  const m2 = estLogement(t.sorte) ? t.surface : t.sorte === "parking" ? 7 : 10;
  const base = 0.5 * m2 * (55 + v.prix.appartement * 0.0072) * monde.vie;
  return {
    taxe: Math.round((base * v.taxe.fonciere) / 100),
    ordures: estLogement(t.sorte) ? Math.round((base * v.taxe.ordures) / 100) : 0,
  };
}

/** Appels de fonds d'une année, part du locataire comprise. */
export function chargesCopro(t: Traits, monde: Monde): number {
  if (!t.copro) return 0;
  const m2 = estLogement(t.sorte) ? t.surface : 9;
  return Math.round(
    m2 * t.copro.charges * monde.vie + provisionsDe(t, monde) * 12
  );
}

export function assurancePno(t: Traits, monde: Monde): number {
  if (!estLogement(t.sorte)) return Math.round(42 * monde.vie);
  return Math.round((95 + t.surface * (t.copro ? 0.9 : 1.6)) * monde.vie);
}

/** Droits de mutation, émoluments et formalités, dans l'ancien. */
export function fraisNotaire(prix: number): number {
  return Math.round(prix * 0.0632 + prix * 0.0096 + 480 + 900);
}

/* ── Travaux ──────────────────────────────────────────────────────────────── */

export type CleChantier = "rafraichir" | "renover" | "energie" | "meubler";

export interface Chantier {
  cle: CleChantier;
  libelle: string;
  detail: string;
  forfait: number;
  parM2: number;
  /** Durée, en mois. Le logement est vide pendant ce temps. */
  mois: number;
  nature: NatureDepense;
}

export const CHANTIERS: Record<CleChantier, Chantier> = {
  rafraichir: {
    cle: "rafraichir",
    libelle: "Peintures et sols",
    detail: "Un cran de mieux, un mois sans occupant",
    forfait: 700,
    parM2: 95,
    mois: 1,
    nature: "travaux",
  },
  renover: {
    cle: "renover",
    libelle: "Rénovation complète",
    detail: "Cuisine, salle de bains, électricité : le logement est refait",
    forfait: 4000,
    parM2: 610,
    mois: 3,
    nature: "travaux",
  },
  energie: {
    cle: "energie",
    libelle: "Isolation, fenêtres, chauffage",
    detail: "Deux classes énergie de mieux",
    forfait: 3000,
    parM2: 330,
    mois: 2,
    nature: "travaux_energie",
  },
  meubler: {
    cle: "meubler",
    libelle: "Meubler",
    detail: "Literie, table, cuisine équipée : l'inventaire obligatoire",
    forfait: 1700,
    parM2: 55,
    mois: 0,
    nature: "fonctionnement",
  },
};

const APRES_ENERGIE: Record<ClasseDpe, ClasseDpe> = {
  A: "A",
  B: "A",
  C: "B",
  D: "C",
  E: "C",
  F: "D",
  G: "D",
};

/** Le bricoleur paie les matériaux et donne ses week-ends. */
export const PART_BRICOLEUR = 0.55;

export function coutChantier(
  cle: CleChantier,
  t: Traits,
  monde: Monde,
  bricoleur = false
): number {
  const c = CHANTIERS[cle];
  const brut = (c.forfait + c.parM2 * t.surface) * monde.vie;
  const part = bricoleur && cle !== "meubler" ? PART_BRICOLEUR : 1;
  return Math.round((brut * part) / 50) * 50;
}

/** null : ces travaux n'apporteraient rien. */
export function apresChantier(cle: CleChantier, t: Traits): Traits | null {
  if (!estLogement(t.sorte)) return null;
  if (cle === "meubler") return t;
  if (cle === "rafraichir")
    return t.etat === 3 ? null : { ...t, etat: (t.etat + 1) as Etat };
  if (cle === "renover") return t.etat === 3 ? null : { ...t, etat: 3 };
  if (!t.dpe || APRES_ENERGIE[t.dpe] === t.dpe) return null;
  return { ...t, dpe: APRES_ENERGIE[t.dpe] };
}

/* ── Le calendrier des passoires (loi Climat et résilience) ───────────────── */

export const INTERDITS: { classe: ClasseDpe; depuis: string }[] = [
  { classe: "G", depuis: "2025-01-01" },
  { classe: "F", depuis: "2028-01-01" },
  { classe: "E", depuis: "2034-01-01" },
];
/** Un nouveau bail est-il permis à cette date ? */
export function louable(dpe: ClasseDpe | null, jour: string): boolean {
  return !INTERDITS.some((i) => i.classe === dpe && jour >= i.depuis);
}

/* ── Vers les données de « Mes biens » ────────────────────────────────────── */

export function typeBien(s: Sorte): Bien["type"] {
  return estLogement(s) ? "appartement" : (s as Bien["type"]);
}
