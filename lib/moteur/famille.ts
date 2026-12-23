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

/** Location de tourisme : des séjours, des ménages. Ailleurs : un bail et des échéances. */
export function estCourteDuree(
  b: Pick<Bien, "type" | "location_meublee" | "type_location_meublee">
): boolean {
  return (
    b.type === "appartement" &&
    b.location_meublee &&
    (b.type_location_meublee === "tourisme_classe" ||
      b.type_location_meublee === "tourisme_non_classe")
  );
}

/** Libellé du bien tenant compte du meublé (LMNP). */
export function libelleBien(bien: Bien): string {
  if (bien.type === "appartement" && bien.location_meublee) {
    return "Logement meublé (LMNP)";
  }
  return libelleType(bien.type);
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
