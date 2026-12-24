import type { Bien, Evenement } from "./types";
import { ajouterMois } from "./dates";
import { formatEuros } from "./format";
import { estCourteDuree } from "./moteur/famille";

/**
 * Le locataire change ou s'en va : la fiche ne garde que l'actuel, le calendrier
 * garde le précédent et date la restitution de son dépôt. Une simple correction
 * de nom ou de date n'est pas un départ.
 */
export type Depart = Pick<
  Evenement,
  "type" | "debut" | "fin" | "personne" | "libelle"
>;

export function departDe(
  avant: Bien,
  apres: Pick<Bien, "actuellement_loue" | "bail_debut" | "bail_locataire">,
  /** Jour du départ quand personne ne remplace le locataire. */
  departLe: string
): Depart[] | null {
  if (!avant.actuellement_loue || !avant.bail_debut || estCourteDuree(avant)) {
    return null;
  }
  const parti = !apres.actuellement_loue;
  const remplace =
    apres.bail_debut != null &&
    apres.bail_debut > avant.bail_debut &&
    apres.bail_locataire !== avant.bail_locataire;
  if (!parti && !remplace) return null;

  const fin = remplace ? apres.bail_debut! : departLe;
  if (fin <= avant.bail_debut) return null;
  const vide = { fin: null, personne: null, libelle: null };
  return [
    {
      ...vide,
      type: "sejour" as const,
      debut: avant.bail_debut,
      fin,
      personne: avant.bail_locataire,
    },
    // Loi du 6 juillet 1989, art. 22 : un mois, deux si l'état des lieux diffère.
    ...(avant.type === "appartement" && avant.bail_depot
      ? [
          {
            ...vide,
            type: "echeance" as const,
            debut: ajouterMois(fin, 1),
            personne: avant.bail_locataire,
            libelle: `Dépôt de garantie à rendre, ${formatEuros(avant.bail_depot)} (un mois de plus si l'état des lieux de sortie diffère)`,
          },
        ]
      : []),
  ];
}
