import type { Metadata } from "next";
import Link from "next/link";
import { anneeDe, aujourdhui } from "@/lib/dates";
import { anneeDemandee, lireDossier } from "@/lib/donnees";
import { formatEuros } from "@/lib/format";
import { anneesSuivies, LIBELLE_NATURE } from "@/lib/suivi";
import { NATURES_DEPENSE } from "@/lib/types";
import { EnTete } from "@/components/app/en-tete";
import { JournalDepenses } from "@/components/suivi/journal-depenses";
import { ChoixAnnee, Defilant, Vide, Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Dépenses — Mes biens" };

export default async function PageDepenses({
  searchParams,
}: {
  searchParams: Promise<{
    annee?: string | string[];
    bien?: string | string[];
  }>;
}) {
  const [{ biens, suivi }, params] = await Promise.all([
    lireDossier(),
    searchParams,
  ]);
  const jour = aujourdhui();
  const courante = anneeDe(jour);
  const annee = anneeDemandee(params.annee, courante);
  const annees = [
    ...new Set([courante, courante - 1, ...anneesSuivies(suivi, jour), annee]),
  ].sort((a, b) => b - a);
  const noms = biens.map((b) => ({ id: b.id, nom: b.nom ?? "Sans nom" }));
  const lignes = suivi.depenses
    .filter((d) => anneeDe(d.date) === annee)
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = lignes.reduce((s, d) => s + d.montant, 0);
  const natures = NATURES_DEPENSE.filter((n) =>
    lignes.some((d) => d.nature === n)
  );
  const somme = (bienId: string | null, nature: string | null) =>
    lignes
      .filter(
        (d) =>
          (!bienId || d.bien_id === bienId) && (!nature || d.nature === nature)
      )
      .reduce((s, d) => s + d.montant, 0);
  const concernes = noms.filter((b) => lignes.some((d) => d.bien_id === b.id));

  return (
    <div>
      <EnTete
        titre="Dépenses"
        actions={
          <ChoixAnnee
            annees={annees}
            courante={annee}
            href={(a) => `/app/depenses?annee=${a}`}
          />
        }
      />
      {biens.length === 0 ? (
        <Volet titre="Aucun bien enregistré" className="mt-6">
          <p className="px-5 py-4">
            <Link href="/app/biens/nouveau" className="lien">
              Ajouter un bien
            </Link>
          </p>
        </Volet>
      ) : (
        <div className="mt-6 space-y-6">
          <Volet
            titre={`Journal ${annee}`}
            detail={
              lignes.length
                ? `${lignes.length} dépense${lignes.length > 1 ? "s" : ""}, ${formatEuros(total)}`
                : undefined
            }
            pied="Copropriété : la part non récupérable. Taxe foncière : hors ordures ménagères si vous les refacturez. Les échéances de prêt sont calculées, pas à saisir."
          >
            <JournalDepenses
              key={annee}
              depenses={lignes}
              biens={noms}
              bienChoisi={
                typeof params.bien === "string" ? params.bien : undefined
              }
              jour={annee === courante ? jour : `${annee}-12-31`}
            />
          </Volet>

          {concernes.length > 0 && (
            <Volet titre="Par bien et par nature">
              <Defilant libelle="Dépenses par bien et par nature">
                <table className="tableau">
                  <thead>
                    <tr>
                      <th scope="col">Bien</th>
                      {natures.map((n) => (
                        <th key={n} scope="col" className="n !whitespace-normal">
                          {LIBELLE_NATURE[n]}
                        </th>
                      ))}
                      <th scope="col" className="n">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {concernes.map((b) => (
                      <tr key={b.id}>
                        <th scope="row">
                          <Link
                            href={`/app/biens/${b.id}`}
                            className="underline-offset-4 hover:underline"
                          >
                            {b.nom}
                          </Link>
                        </th>
                        {natures.map((n) => (
                          <td key={n} className="n">
                            {somme(b.id, n) ? formatEuros(somme(b.id, n)) : <Vide />}
                          </td>
                        ))}
                        <td className="n font-semibold">
                          {formatEuros(somme(b.id, null))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {concernes.length > 1 && (
                    <tfoot>
                      <tr>
                        <th scope="row">Total</th>
                        {natures.map((n) => (
                          <td key={n} className="n">
                            {formatEuros(somme(null, n))}
                          </td>
                        ))}
                        <td className="n">{formatEuros(total)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </Defilant>
            </Volet>
          )}
        </div>
      )}
    </div>
  );
}
