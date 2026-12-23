import type { DispositifFiscal } from "@/lib/types";

export const LIBELLE_DISPOSITIF: Record<
  Exclude<DispositifFiscal, "aucun">,
  string
> = {
  pinel: "Pinel",
  denormandie: "Denormandie",
  loc_avantages: "Loc'Avantages",
  bailleur_prive: "Bailleur privé",
};
