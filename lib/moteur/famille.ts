import type { Bien, TypeBien } from "../types";

/*
  Familles fiscales : chaque bien est rattaché à un référentiel de règles
  (regles_fiscales.type_bien). Garage et box partagent le même (seule la TVA
  varie selon l'usage). Le meublé est physiquement un appartement, mais loué
  meublé il relève des BIC (LMNP) : c'est une famille à part entière, routée
  sur le flag location_meublee, pas sur un nouveau type physique.
*/

export type FamilleFiscale =
  | "parking"
  | "garage-box"
  | "appartement"
  | "meuble";

export function familleFiscale(bien: Bien): FamilleFiscale {
  if (bien.type === "appartement" && bien.location_meublee) return "meuble";
  if (bien.type === "parking") return "parking";
  if (bien.type === "appartement") return "appartement";
  return "garage-box";
}

/** Libellé du bien tenant compte du meublé (LMNP). */
export function libelleBien(bien: Bien): string {
  if (bien.type === "appartement" && bien.location_meublee) {
    return "Logement meublé (LMNP)";
  }
  return libelleType(bien.type);
}

/** « votre parking » / « votre garage » / « votre box » / « votre appartement » */
export function nomType(type: TypeBien): string {
  switch (type) {
    case "parking":
      return "parking";
    case "garage":
      return "garage";
    case "box":
      return "box";
    case "appartement":
      return "appartement";
  }
}

export function libelleType(type: TypeBien): string {
  switch (type) {
    case "parking":
      return "Parking";
    case "garage":
      return "Garage";
    case "box":
      return "Box";
    case "appartement":
      return "Appartement";
  }
}

export function libelleUsage(bien: Bien): string | null {
  if (bien.type === "parking" || bien.type === "appartement") return null;
  switch (bien.usage_principal) {
    case "stationnement":
      return "Stationnement";
    case "stockage":
      return "Stockage";
    case "mixte":
      return "Usage mixte";
  }
}

/**
 * Un bien compte dans le seuil de franchise TVA seulement s'il relève du
 * stationnement. Un appartement d'habitation loué nu est exonéré par nature.
 */
export function dansLeChampTva(bien: Bien): boolean {
  if (bien.loue_avec_logement) return false; // suit l'exonération du logement
  if (bien.type === "appartement") return false; // habitation nue exonérée
  if (bien.type === "parking") return true;
  return bien.usage_principal !== "stockage"; // stockage nu = local nu exonéré
}

/** Classes DPE interdites (G) ou bientôt interdites (F, puis E) à la location. */
export function statutDpe(classe: import("../types").ClasseDpe): {
  interdit: boolean;
  gelLoyer: boolean;
  echeance: string | null;
} {
  switch (classe) {
    case "G":
      return { interdit: true, gelLoyer: true, echeance: "depuis 2025" };
    case "F":
      return { interdit: false, gelLoyer: true, echeance: "1er janvier 2028" };
    case "E":
      return { interdit: false, gelLoyer: false, echeance: "1er janvier 2034" };
    default:
      return { interdit: false, gelLoyer: false, echeance: null };
  }
}
