import type { Bien, TypeBien } from "@/lib/types";

/*
  Les cinq maquettes 3D (public/maquettes, détourées depuis public/types).
  Le meublé n'est pas un type physique : c'est un appartement loué meublé, d'où
  l'identifiant synthétique "meuble".
*/

export type MaquetteId = TypeBien | "meuble";

export interface Maquette {
  id: MaquetteId;
  src: string;
  /** Dimensions du fichier détouré, en px. */
  l: number;
  h: number;
  /** Abscisse du coin bas du socle, en fraction de la largeur : il se cale sur l'axe du lot. */
  axe: number;
  titre: string;
  description: string;
}

export const MAQUETTES: Record<MaquetteId, Maquette> = {
  parking: {
    id: "parking",
    src: "/maquettes/parking.webp",
    l: 447,
    h: 384,
    axe: 0.493,
    titre: "Parking",
    description: "Place de stationnement, couverte ou non.",
  },
  garage: {
    id: "garage",
    src: "/maquettes/garage.webp",
    l: 450,
    h: 342,
    axe: 0.49,
    titre: "Garage",
    description: "Local fermé attenant ou indépendant.",
  },
  box: {
    id: "box",
    src: "/maquettes/box.webp",
    l: 450,
    h: 401,
    axe: 0.487,
    titre: "Box",
    description: "Local fermé en sous-sol ou en batterie.",
  },
  appartement: {
    id: "appartement",
    src: "/maquettes/appartement.webp",
    l: 489,
    h: 719,
    axe: 0.536,
    titre: "Appartement",
    description: "Logement loué vide (nu).",
  },
  meuble: {
    id: "meuble",
    src: "/maquettes/meuble.webp",
    l: 487,
    h: 717,
    axe: 0.536,
    titre: "Logement meublé",
    description: "Loué meublé (LMNP, régime BIC).",
  },
};

/** La maquette de chaque catégorie de guides. */
export const MAQUETTE_GUIDE: Record<string, Maquette> = {
  parking: MAQUETTES.parking,
  "garage-box": MAQUETTES.garage,
  appartement: MAQUETTES.appartement,
  meuble: MAQUETTES.meuble,
};

export const ORDRE_MAQUETTES: MaquetteId[] = [
  "parking",
  "garage",
  "box",
  "appartement",
  "meuble",
];

export function maquetteDe(
  bien: Pick<Bien, "type" | "location_meublee">
): Maquette {
  return MAQUETTES[
    bien.type === "appartement" && bien.location_meublee ? "meuble" : bien.type
  ];
}

/** Hauteur d'un losange isométrique de largeur 1 : tan(30°). */
export const ISO = 0.57735;
