import type { Metadata } from "next";
import Link from "next/link";
import { aujourdhui } from "@/lib/dates";
import { lireDossier, lireDossiersLocation } from "@/lib/donnees";
import { formatDateCourte } from "@/lib/format";
import {
  aReunir,
  bilan,
  LIBELLE_LOCATION,
  piecesAttendues,
  TRAITS_VIERGES,
  typeLocation,
} from "@/lib/location/pieces";
import { EnTete } from "@/components/app/en-tete";
import { NomBien, Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Mise en location — Mes biens" };

/** Tous les biens : lequel est loué, ce qui manque à son dossier. */
export default async function PageLocation() {
  const [{ biens, suivi }, dossiers] = await Promise.all([
    lireDossier(),
    lireDossiersLocation(),
  ]);
  const jour = aujourdhui();
  // Un bien vacant est celui qu'on cherche à louer.
  const lignes = [...biens]
    .sort((a, b) => Number(a.actuellement_loue) - Number(b.actuellement_loue))
    .map((bien) => {
      const attendues = piecesAttendues({
        bien,
        traits: dossiers.get(bien.id) ?? TRAITS_VIERGES,
        pieces: suivi.pieces,
        evenements: suivi.evenements,
        jour,
      });
      return {
        bien,
        etat: bilan(attendues),
        reste: aReunir(attendues),
        prets: attendues.filter((p) => p.etat === "en_regle").length,
      };
    });

  return (
    <div>
      <EnTete
        titre="Mise en location"
        detail="Les pièces à réunir, leurs dates de validité, et les documents à signer."
      />
      <div className="mt-6">
        {lignes.length === 0 ? (
          <Volet titre="Aucun bien">
            <p className="px-5 py-4">
              <Link href="/app/biens/nouveau" className="lien">
                Ajouter un bien
              </Link>
            </p>
          </Volet>
        ) : (
          <ul className="volet divide-y divide-border">
            {lignes.map(({ bien, etat, reste, prets }) => {
              const type = typeLocation(bien);
              return (
                <li
                  key={bien.id}
                  className="grid items-center gap-x-6 gap-y-3 px-5 py-4 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)_auto]"
                >
                  <NomBien
                    bien={bien}
                    detail={
                      type === "tourisme"
                        ? "Meublé de tourisme"
                        : bien.actuellement_loue
                          ? [
                              bien.bail_locataire ?? "Loué",
                              bien.bail_debut &&
                                `depuis le ${formatDateCourte(bien.bail_debut)}`,
                            ]
                              .filter(Boolean)
                              .join(", ")
                          : `Vacant, ${LIBELLE_LOCATION[type]}`
                    }
                  />
                  <p className="min-w-0">
                    {etat ? (
                      <>
                        <span className="font-semibold">{etat}</span>
                        <span className="legende block text-muted-foreground">
                          {reste
                            .slice(0, 3)
                            .map((p) => p.libelle)
                            .join(", ")}
                          {reste.length > 3 && ` et ${reste.length - 3} autre${reste.length > 4 ? "s" : ""}`}
                          {prets > 0 && `${reste.length ? ". " : ""}${prets} en règle`}
                        </span>
                      </>
                    ) : (
                      <span className="font-semibold text-success">Dossier complet</span>
                    )}
                  </p>
                  <Link
                    href={`/app/location/${bien.id}`}
                    aria-label={`Ouvrir le dossier : ${bien.nom ?? "Sans nom"}`}
                    className="bouton-2 w-fit"
                  >
                    Ouvrir le dossier
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
