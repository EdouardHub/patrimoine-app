import type { Entree, Occupation } from "./calendrier";
import { ecartJours } from "./dates";
import { formatEuros, formatJour } from "./format";
import { estCourteDuree } from "./moteur/famille";
import type { Bien } from "./types";

/*
  Le quartier de l'accueil : quelle miniature pour quel bien, où la poser, et ce
  qui s'y passe un jour donné. Aucun rendu ici, seulement les règles.
*/

export type Batiment =
  | "immeuble"
  | "residence"
  | "maisonnette"
  | "garage"
  | "box"
  | "parking";

/** Hauteur de chaque miniature, en unités de la scène. */
export const HAUTEUR: Record<Batiment, number> = {
  immeuble: 5.1,
  maisonnette: 4.7,
  residence: 4.1,
  garage: 3.1,
  parking: 2.9,
  box: 2.75,
};

export function batimentDe(
  b: Pick<Bien, "type" | "location_meublee" | "type_location_meublee">
): Batiment {
  if (b.type !== "appartement") return b.type;
  if (estCourteDuree(b)) return "maisonnette";
  return b.location_meublee ? "residence" : "immeuble";
}

/* ── Le plan ──────────────────────────────────────────────────────────────── */

/** Au-delà, le quartier se feuillette. */
export const PAR_QUARTIER = 12;

const PLANS = [
  { cle: "1x1", c: 1, r: 1, large: 16.742, haut: 11.061, px: [887, 586] },
  { cle: "2x1", c: 2, r: 1, large: 22.682, haut: 14.492, px: [1202, 768] },
  { cle: "2x2", c: 2, r: 2, large: 28.622, haut: 17.924, px: [1517, 950] },
  { cle: "3x2", c: 3, r: 2, large: 34.561, haut: 21.356, px: [1832, 1132] },
  { cle: "4x2", c: 4, r: 2, large: 40.501, haut: 24.785, px: [1840, 1126] },
  { cle: "3x3", c: 3, r: 3, large: 40.501, haut: 24.785, px: [1840, 1126] },
  { cle: "4x3", c: 4, r: 3, large: 46.441, haut: 28.218, px: [1840, 1118] },
] as const;
export type Plan = (typeof PLANS)[number];

/** Le plus petit plateau qui loge n biens. */
export function planPour(n: number): Plan {
  return PLANS.find((p) => p.c * p.r >= n) ?? PLANS[PLANS.length - 1];
}

/** Écart entre deux lots voisins. */
const PAS = 8.4;

/** Projection de la scène : abscisse et ordonnée à l'écran, depuis le centre du plateau. */
export const projeter = (x: number, z: number, y = 0) => ({
  x: (x - z) * 0.7071,
  y: (x + z) * 0.40825 - y * 0.8165,
});

export interface Lot<T> {
  /** null : terrain libre. */
  occupant: T | null;
  x: number;
  z: number;
}

/**
 * Les hautes constructions au fond, les basses devant : rien ne se cache. À
 * hauteur égale, l'ordre reçu. Les terrains libres restent au premier plan.
 */
export function lotir<T extends { batiment: Batiment }>(
  biens: T[],
  plan: Plan
): Lot<T>[] {
  const lots = Array.from({ length: plan.c * plan.r }, (_, i) => ({
    x: ((i % plan.c) - (plan.c - 1) / 2) * PAS,
    z: (Math.floor(i / plan.c) - (plan.r - 1) / 2) * PAS,
  })).sort((a, b) => a.x + a.z - (b.x + b.z) || a.x - b.x);
  const ranges = [...biens].sort((a, b) => HAUTEUR[b.batiment] - HAUTEUR[a.batiment]);
  return lots.map((l, i) => ({ ...l, occupant: ranges[i] ?? null }));
}

/* ── Le jour ──────────────────────────────────────────────────────────────── */

/** Qui dort là cette nuit. Le jour d'un départ, le lit est libre. */
export function presentLe(
  occupations: Occupation[],
  jour: string
): Occupation | null {
  return (
    occupations.find(
      (o) => (!o.debut || o.debut <= jour) && (!o.fin || o.fin > jour)
    ) ?? null
  );
}

export function etatLe(
  occupations: Occupation[],
  courte: boolean,
  jour: string
): string {
  const la = presentLe(occupations, jour);
  if (!la) return courte ? "Libre" : "Vacant";
  if (!courte) return la.nom ?? "Loué";
  return [la.nom ?? "Occupé", la.fin && `jusqu'au ${formatJour(la.fin)}`]
    .filter(Boolean)
    .join(", ");
}

export type Objet =
  | "valise"
  | "cles"
  | "menage"
  | "outils"
  | "panier"
  | "visite"
  | "releve"
  | "courrier"
  | "recu"
  | "note";

export const OBJET: Record<Entree["genre"], Objet> = {
  sejour: "valise",
  menage: "menage",
  entretien: "outils",
  achat: "panier",
  visite: "visite",
  etat_des_lieux: "releve",
  echeance: "courrier",
  fiche: "courrier",
  autre: "note",
  depense: "recu",
};

/** Ce qui arrive un jour donné : un séjour en compte deux, l'arrivée et le départ. */
export interface Mouvement {
  cle: string;
  bienId: string;
  date: string;
  objet: Objet;
  titre: string;
  detail: string | null;
  /** null : ne se coche pas. */
  fait: boolean | null;
  /** Identifiant à cocher. */
  id: string;
}

const nuitees = (n: number) => `${n} nuit${n > 1 ? "s" : ""}`;

/** Le même jour : on rend les clés, on nettoie, on reçoit. */
const RANG: Partial<Record<Objet, number>> = { cles: 0, menage: 1, valise: 2 };

export function mouvementsDe(
  entrees: Entree[],
  courtes: ReadonlySet<string>
): Mouvement[] {
  return entrees
    .flatMap((e): Mouvement[] => {
      const commun = { id: e.cle, bienId: e.bienId, fait: e.fait };
      if (e.genre !== "sejour") {
        return [
          {
            ...commun,
            cle: e.cle,
            date: e.date,
            objet: OBJET[e.genre],
            titre: e.titre,
            detail:
              [e.detail, e.montant != null && formatEuros(e.montant)]
                .filter(Boolean)
                .join(", ") || null,
          },
        ];
      }
      const courte = courtes.has(e.bienId);
      const qui = e.evenement?.personne;
      const dire = (quoi: string) => (qui ? `${quoi}, ${qui}` : quoi);
      return [
        {
          ...commun,
          cle: `${e.cle}-arrivee`,
          date: e.date,
          objet: "valise",
          titre: dire(courte ? "Arrivée" : "Entrée"),
          detail:
            [
              courte && e.fin && nuitees(ecartJours(e.date, e.fin)),
              e.montant != null && formatEuros(e.montant),
            ]
              .filter(Boolean)
              .join(", ") || null,
        },
        ...(e.fin
          ? [
              {
                ...commun,
                cle: `${e.cle}-depart`,
                date: e.fin,
                objet: "cles" as const,
                titre: dire(courte ? "Départ" : "Sortie"),
                detail: null,
              },
            ]
          : []),
      ];
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (RANG[a.objet] ?? 3) - (RANG[b.objet] ?? 3)
    );
}

/** « Aujourd'hui », « Demain », « Dans 6 jours », « Il y a 2 jours ». */
export function distance(jour: string, date: string): string {
  const n = ecartJours(jour, date);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  if (n === -1) return "Hier";
  return n > 0 ? `Dans ${n} jours` : `Il y a ${-n} jours`;
}
