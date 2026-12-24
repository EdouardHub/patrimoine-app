import type { Metadata } from "next";
import Link from "next/link";
import { anneeDe, aujourdhui } from "@/lib/dates";
import { anneeDemandee, lireDossier } from "@/lib/donnees";
import { formatEuros } from "@/lib/format";
import { anneesSuivies, bilanAnnee, casesLoyers } from "@/lib/suivi";
import { EnTete } from "@/components/app/en-tete";
import { GrilleLoyers } from "@/components/suivi/grille-loyers";
import { ChoixAnnee, NomBien, Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Loyers — Mes biens" };

export default async function PageLoyers({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string | string[] }>;
}) {
  const [{ biens, suivi }, params] = await Promise.all([
    lireDossier(),
    searchParams,
  ]);
  const jour = aujourdhui();
  const courante = anneeDe(jour);
  const annee = anneeDemandee(params.annee, courante);
  const annees = [
    ...new Set([
      courante,
      courante - 1,
      ...anneesSuivies(suivi, jour),
      annee,
    ]),
  ].sort((a, b) => b - a);

  const detenus = biens.filter(
    (b) => !b.date_achat || anneeDe(b.date_achat) <= annee
  );
  const bilans = detenus.map((b) => bilanAnnee(b, suivi, annee, jour));
  const encaisses = bilans.reduce((s, b) => s + b.loyers, 0);
  const provisions = bilans.reduce((s, b) => s + b.provisions, 0);
  const reste = bilans.reduce((s, b) => s + b.resteDu, 0);

  return (
    <div>
      <EnTete
        titre="Loyers"
        actions={
          <ChoixAnnee
            annees={annees}
            courante={annee}
            href={(a) => `/app/loyers?annee=${a}`}
          />
        }
      />
      <div className="mt-6">
        {detenus.length === 0 ? (
          <Volet titre={`Aucun bien en ${annee}`}>
            <p className="px-5 py-4">
              <Link href="/app/biens/nouveau" className="lien">
                Ajouter un bien
              </Link>
            </p>
          </Volet>
        ) : (
          <Volet
            titre={`Pointage ${annee}`}
            detail={[
              `${formatEuros(encaisses)} encaissés hors charges`,
              provisions > 0 && `${formatEuros(provisions)} de provisions`,
              reste > 0 && `${formatEuros(reste)} restant dus`,
            ]
              .filter(Boolean)
              .join(", ")}
            pied="Le montant dû est figé au moment du pointage : une révision du loyer ne modifie pas les mois passés."
          >
            <GrilleLoyers
              // La case ouverte ne survit pas au changement d'année.
              key={annee}
              jour={jour}
              lignes={detenus.map((b) => ({
                bienId: b.id,
                nom: b.nom ?? "Sans nom",
                loyer: b.loyer_mensuel,
                charges: b.charges_recuperables_mensuelles ?? 0,
                cases: casesLoyers(b, suivi.loyers, annee, jour),
                entete: (
                  <NomBien
                    bien={b}
                    detail={
                      !b.actuellement_loue
                        ? "Vacant"
                        : [
                            b.loyer_mensuel != null &&
                              formatEuros(
                                b.loyer_mensuel +
                                  (b.charges_recuperables_mensuelles ?? 0)
                              ),
                            b.bail_locataire,
                          ]
                            .filter(Boolean)
                            .join(", ")
                    }
                  />
                ),
              }))}
            />
          </Volet>
        )}
      </div>
    </div>
  );
}
