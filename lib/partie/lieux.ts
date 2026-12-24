/*
  Les villes, telles que les données publiques les décrivent fin 2026. Seul le
  point de départ est vrai : l'évolution des prix est inventée (monde.ts).

  prix      Médiane au m² des ventes, juillet 2025 à juin 2026, et répartition
            des médianes par section cadastrale depuis 2021.
            DGFiP, « Statistiques DVF », Licence Ouverte 2.0.
  loyer     Loyer d'annonce au m², charges comprises, 2025. Estimations ANIL, à
            partir des données du Groupe SeLoger et de leboncoin. Paris, Lyon et
            Marseille : moyenne des arrondissements.
  vacance   Logements du parc privé vacants, et vacants depuis plus de deux ans,
            en 2026. « LOVAC », Licence Ouverte 2.0.
  taxe      Taux global de taxe foncière et taux d'enlèvement des ordures, 2025.
            DGFiP, « Fiscalité locale des particuliers », Licence Ouverte 2.0.
*/

export const CLES_VILLE = [
  "brest",
  "rennes",
  "la-rochelle",
  "le-havre",
  "lille",
  "paris",
  "limoges",
  "saint-etienne",
  "lyon",
  "toulouse",
  "marseille",
] as const;
export type CleVilleReelle = (typeof CLES_VILLE)[number];
/** « ailleurs » : un bien repris d'un vrai dossier, dans une ville hors du jeu. */
export type CleVille = CleVilleReelle | "ailleurs";

export type Situation = 0 | 1 | 2 | 3 | 4;

export interface Ville {
  cle: CleVille;
  nom: string;
  /** « à Brest », « au Havre ». */
  a: string;
  departement: string;
  codePostal: string;
  /** Longitude, latitude. */
  ou: [number, number];
  prix: {
    appartement: number;
    maison: number;
    /** Médianes par section : 10e, 25e, 50e, 75e et 90e centiles. */
    sections: readonly [number, number, number, number, number];
  };
  loyer: { petit: number; grand: number; maison: number };
  vacance: { total: number; longue: number };
  taxe: { fonciere: number; ordures: number };
  /** Entre deux locataires, le loyer ne peut pas dépasser celui du précédent. */
  tendue: boolean;
  /** Loyer plafonné autour d'une référence. */
  encadree: boolean;
  /** Séjours de quelques nuits : règle simplifiée. */
  sejours: "libres" | "limites" | "interdits";
  /** Attrait touristique, de 0 à 1, et part de l'été. */
  tourisme: { force: number; ete: number };
  /** Écart de long terme avec l'ensemble du pays, en points par an. Inventé. */
  pente: number;
  /** Ampleur des hausses et des baisses. Inventée. */
  nerf: number;
  /** Une phrase, pour situer. */
  mot: string;
}

export const VILLES: Record<CleVille, Ville> = {
  brest: {
    cle: "brest",
    nom: "Brest",
    a: "à Brest",
    departement: "Finistère",
    codePostal: "29200",
    ou: [-4.486, 48.39],
    prix: {
      appartement: 2226,
      maison: 2450,
      sections: [1646, 1885, 2075, 2320, 2600],
    },
    loyer: { petit: 15.3, grand: 10.7, maison: 10.8 },
    vacance: { total: 10.3, longue: 2.6 },
    taxe: { fonciere: 43.83, ordures: 5.78 },
    tendue: false,
    encadree: false,
    sejours: "libres",
    tourisme: { force: 0.35, ete: 0.7 },
    pente: 0.5,
    nerf: 0.7,
    mot: "La rade, l'hôpital, la Marine. Des façades qui prennent la pluie.",
  },
  rennes: {
    cle: "rennes",
    nom: "Rennes",
    a: "à Rennes",
    departement: "Ille-et-Vilaine",
    codePostal: "35000",
    ou: [-1.678, 48.117],
    prix: {
      appartement: 3700,
      maison: 4488,
      sections: [2677, 3311, 3881, 4308, 4437],
    },
    loyer: { petit: 17.2, grand: 13.9, maison: 15.3 },
    vacance: { total: 8.6, longue: 1.4 },
    taxe: { fonciere: 47.7, ordures: 9.85 },
    tendue: true,
    encadree: false,
    sejours: "limites",
    tourisme: { force: 0.35, ete: 0.35 },
    pente: 0.6,
    nerf: 1,
    mot: "Étudiants, gare à une heure et demie de Paris. Un logement s'y loue en quelques jours.",
  },
  "la-rochelle": {
    cle: "la-rochelle",
    nom: "La Rochelle",
    a: "à La Rochelle",
    departement: "Charente-Maritime",
    codePostal: "17000",
    ou: [-1.151, 46.16],
    prix: {
      appartement: 4770,
      maison: 4293,
      sections: [3420, 4575, 5206, 5606, 5809],
    },
    loyer: { petit: 17.2, grand: 13, maison: 14.6 },
    vacance: { total: 9.7, longue: 1.7 },
    taxe: { fonciere: 55.25, ordures: 10.18 },
    tendue: true,
    encadree: false,
    sejours: "limites",
    tourisme: { force: 0.9, ete: 0.85 },
    pente: 0.4,
    nerf: 1.1,
    mot: "La pierre blanche et le port. Des prix de vacances, des loyers de ville moyenne.",
  },
  "le-havre": {
    cle: "le-havre",
    nom: "Le Havre",
    a: "au Havre",
    departement: "Seine-Maritime",
    codePostal: "76600",
    ou: [0.107, 49.494],
    prix: {
      appartement: 2244,
      maison: 2393,
      sections: [1459, 1833, 2431, 2924, 3375],
    },
    loyer: { petit: 13.9, grand: 11.7, maison: 11.8 },
    vacance: { total: 11.2, longue: 3.1 },
    taxe: { fonciere: 54.47, ordures: 12.76 },
    tendue: false,
    encadree: false,
    sejours: "libres",
    tourisme: { force: 0.4, ete: 0.65 },
    pente: 0,
    nerf: 0.8,
    mot: "Le port et le béton de Perret. D'un quartier à l'autre, les prix doublent.",
  },
  lille: {
    cle: "lille",
    nom: "Lille",
    a: "à Lille",
    departement: "Nord",
    codePostal: "59000",
    ou: [3.057, 50.629],
    prix: {
      appartement: 3718,
      maison: 2788,
      sections: [2714, 3238, 3841, 4411, 4712],
    },
    loyer: { petit: 18.1, grand: 14.6, maison: 12.7 },
    vacance: { total: 12.3, longue: 3 },
    taxe: { fonciere: 48.91, ordures: 14.64 },
    tendue: true,
    encadree: true,
    sejours: "limites",
    tourisme: { force: 0.45, ete: 0.3 },
    pente: 0.3,
    nerf: 0.9,
    mot: "Maisons de brique en bande, colocations étudiantes. Les loyers y sont encadrés.",
  },
  paris: {
    cle: "paris",
    nom: "Paris",
    a: "à Paris",
    departement: "Paris",
    codePostal: "75011",
    ou: [2.352, 48.857],
    prix: {
      appartement: 9735,
      maison: 13229,
      sections: [8600, 9293, 10191, 11250, 12615],
    },
    loyer: { petit: 34, grand: 31.7, maison: 31.7 },
    vacance: { total: 9.4, longue: 2.3 },
    taxe: { fonciere: 21.21, ordures: 6.21 },
    tendue: true,
    encadree: true,
    sejours: "interdits",
    tourisme: { force: 1, ete: 0.3 },
    pente: 0.5,
    nerf: 1.35,
    mot: "Dix mètres carrés y valent un trois-pièces à Limoges. Loyers encadrés, meublés de tourisme presque interdits.",
  },
  limoges: {
    cle: "limoges",
    nom: "Limoges",
    a: "à Limoges",
    departement: "Haute-Vienne",
    codePostal: "87000",
    ou: [1.262, 45.834],
    prix: {
      appartement: 1488,
      maison: 1819,
      sections: [1275, 1445, 1603, 1775, 1926],
    },
    loyer: { petit: 13.4, grand: 10, maison: 10 },
    vacance: { total: 13, longue: 4.1 },
    taxe: { fonciere: 44.62, ordures: 6.12 },
    tendue: false,
    encadree: false,
    sejours: "libres",
    tourisme: { force: 0.2, ete: 0.5 },
    pente: -0.6,
    nerf: 0.55,
    mot: "Une maison y coûte un deux-pièces à Rennes. On y cherche le locataire, pas le logement.",
  },
  "saint-etienne": {
    cle: "saint-etienne",
    nom: "Saint-Étienne",
    a: "à Saint-Étienne",
    departement: "Loire",
    codePostal: "42000",
    ou: [4.387, 45.44],
    prix: {
      appartement: 1197,
      maison: 2090,
      sections: [961, 1103, 1258, 1381, 1476],
    },
    loyer: { petit: 11.4, grand: 9.1, maison: 9.1 },
    vacance: { total: 15, longue: 5.6 },
    taxe: { fonciere: 48.28, ordures: 8.3 },
    tendue: false,
    encadree: false,
    sejours: "libres",
    tourisme: { force: 0.15, ete: 0.4 },
    pente: -0.8,
    nerf: 0.5,
    mot: "Le mètre carré le moins cher des grandes villes. Un logement sur sept est vide.",
  },
  lyon: {
    cle: "lyon",
    nom: "Lyon",
    a: "à Lyon",
    departement: "Rhône",
    codePostal: "69007",
    ou: [4.836, 45.764],
    prix: {
      appartement: 4473,
      maison: 5188,
      sections: [3827, 4397, 4862, 5285, 5698],
    },
    loyer: { petit: 19.1, grand: 15.3, maison: 16.5 },
    vacance: { total: 9.2, longue: 1.8 },
    taxe: { fonciere: 32.82, ordures: 5.19 },
    tendue: true,
    encadree: true,
    sejours: "limites",
    tourisme: { force: 0.55, ete: 0.35 },
    pente: 0.5,
    nerf: 1.2,
    mot: "Les prix ont reculé de 12 % en quatre ans. Loyers encadrés, candidats nombreux.",
  },
  toulouse: {
    cle: "toulouse",
    nom: "Toulouse",
    a: "à Toulouse",
    departement: "Haute-Garonne",
    codePostal: "31000",
    ou: [1.444, 43.605],
    prix: {
      appartement: 3300,
      maison: 3703,
      sections: [2348, 2765, 3339, 4062, 4654],
    },
    loyer: { petit: 16.3, grand: 12.8, maison: 12.9 },
    vacance: { total: 9.5, longue: 1.9 },
    taxe: { fonciere: 49.67, ordures: 8.1 },
    tendue: true,
    encadree: false,
    sejours: "limites",
    tourisme: { force: 0.4, ete: 0.4 },
    pente: 0.7,
    nerf: 0.95,
    mot: "L'aéronautique et la brique. Quand les avions se vendent, les logements aussi.",
  },
  marseille: {
    cle: "marseille",
    nom: "Marseille",
    a: "à Marseille",
    departement: "Bouches-du-Rhône",
    codePostal: "13005",
    ou: [5.37, 43.296],
    prix: {
      appartement: 3199,
      maison: 4734,
      sections: [1677, 2414, 3218, 3725, 4412],
    },
    loyer: { petit: 18.6, grand: 15, maison: 17.4 },
    vacance: { total: 10.9, longue: 3.5 },
    taxe: { fonciere: 47.87, ordures: 18.1 },
    tendue: true,
    encadree: false,
    sejours: "limites",
    tourisme: { force: 0.7, ete: 0.65 },
    pente: 0.4,
    nerf: 1,
    mot: "Des loyers solides et des copropriétés à regarder de près avant de signer.",
  },
  ailleurs: {
    cle: "ailleurs",
    nom: "Ailleurs",
    a: "ailleurs",
    departement: "",
    codePostal: "",
    ou: [2.5, 46.6],
    prix: {
      appartement: 2600,
      maison: 2300,
      sections: [1900, 2250, 2600, 2950, 3300],
    },
    loyer: { petit: 15, grand: 11.5, maison: 11 },
    vacance: { total: 10, longue: 2.8 },
    taxe: { fonciere: 45, ordures: 9 },
    tendue: false,
    encadree: false,
    sejours: "libres",
    tourisme: { force: 0.35, ete: 0.5 },
    pente: 0,
    nerf: 0.8,
    mot: "",
  },
};

/** Du plus discret au plus demandé : un rang dans la répartition des ventes. */
export const SITUATIONS: Record<Situation, string> = {
  0: "Secteur peu demandé",
  1: "Quartier populaire",
  2: "Quartier résidentiel",
  3: "Quartier demandé",
  4: "Secteur le plus cher",
};

/** Prix d'un quartier rapporté à la médiane de la ville. */
export function rangPrix(ville: Ville, situation: Situation): number {
  const { sections } = ville.prix;
  return sections[situation] / sections[2];
}

/** Durée d'un aller-retour pour s'occuper d'un bien, en heures. */
export function trajet(de: CleVille, vers: CleVille): number {
  if (de === vers || de === "ailleurs" || vers === "ailleurs") return 0;
  const [x1, y1] = VILLES[de].ou;
  const [x2, y2] = VILLES[vers].ou;
  const km = Math.hypot((x2 - x1) * 76, (y2 - y1) * 111);
  return Math.round((1 + km / 130) * 2) / 2 + 1;
}

/**
 * Facilité à louer, de 0 à 1, d'après les logements vides depuis plus de deux
 * ans : 1,4 % à Rennes, 5,6 % à Saint-Étienne.
 */
export function tension(ville: Ville): number {
  return Math.max(0.15, Math.min(0.95, 1.08 - ville.vacance.longue * 0.155));
}
