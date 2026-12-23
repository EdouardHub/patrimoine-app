import type { Metadata } from "next";
import Link from "next/link";
import {
  entreesDe,
  joursDuMois,
  moisDeSejours,
  occupationsDe,
  parDate,
} from "@/lib/calendrier";
import { ajouterMois, aujourdhui, moisDe } from "@/lib/dates";
import { lireDossier } from "@/lib/donnees";
import { formatMois } from "@/lib/format";
import { estCourteDuree } from "@/lib/moteur/famille";
import { EnTete } from "@/components/app/en-tete";
import { Calendrier } from "@/components/calendrier/calendrier";
import { Echelle, Frise } from "@/components/calendrier/frise";
import {
  fichesCalendrier,
  moisDemande,
  Periode,
  personnesConnues,
} from "@/components/calendrier/preparer";
import { NomBien, Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Calendrier — Mes biens" };

const lien = (m: string) => `/app/calendrier?mois=${m.slice(0, 7)}`;

export default async function PageCalendrier({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string | string[] }>;
}) {
  const [{ biens, suivi }, params] = await Promise.all([
    lireDossier(),
    searchParams,
  ]);
  const jour = aujourdhui();
  const mois = moisDemande(params.mois, jour);
  const jours = joursDuMois(mois);
  const au = jours[jours.length - 1];
  // Un repère tous les cinq jours suffit à se situer, même sur un téléphone.
  const graduations = jours.filter((_, i) => i % 5 === 0 && i < 30);

  const lignes = biens.map((bien) => ({
    bien,
    occupations: occupationsDe(bien, suivi.evenements),
    entrees: entreesDe(bien, suivi, mois, au),
  }));
  const entrees = lignes.flatMap((l) => l.entrees).sort(parDate);

  return (
    <div>
      <EnTete titre="Calendrier" />
      <div className="mt-6">
        {biens.length === 0 ? (
          <Volet titre="Aucun bien enregistré">
            <p className="px-5 py-4">
              <Link href="/app/biens/nouveau" className="lien">
                Ajouter un bien
              </Link>
            </p>
          </Volet>
        ) : (
          <Calendrier
            titre="Tous les biens"
            periode={
              <Periode
                libelle={formatMois(mois)}
                avant={lien(ajouterMois(mois, -1))}
                apres={lien(ajouterMois(mois, 1))}
                retour={mois === moisDe(jour) ? undefined : lien(jour)}
              />
            }
            biens={fichesCalendrier(biens, suivi.evenements)}
            personnes={personnesConnues(suivi.evenements)}
            entrees={entrees}
            du={mois}
            au={au}
            jour={jour}
            vide="Rien de daté ce mois-ci."
          >
            <div className="hidden px-5 pt-2 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-x-3">
              <span />
              <Echelle jours={jours} graduations={graduations} />
            </div>
            <ul>
              {lignes.map((l, i) => (
                <li
                  key={l.bien.id}
                  className="grid gap-x-3 gap-y-1.5 border-t border-border px-5 py-2.5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-center"
                >
                  <NomBien
                    bien={l.bien}
                    detail={occupation(l.bien, suivi.evenements, mois, l.occupations)}
                  />
                  <div className="min-w-0">
                    {i === 0 && (
                      <div className="lg:hidden">
                        <Echelle jours={jours} graduations={graduations} />
                      </div>
                    )}
                    <Frise
                      jours={jours}
                      graduations={graduations}
                      jour={jour}
                      occupations={l.occupations}
                      entrees={l.entrees}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Calendrier>
        )}
      </div>
    </div>
  );
}

function occupation(
  bien: Parameters<typeof occupationsDe>[0],
  evenements: Parameters<typeof occupationsDe>[1],
  mois: string,
  occupations: ReturnType<typeof occupationsDe>
): string {
  if (estCourteDuree(bien)) {
    const { nuits, sur } = moisDeSejours(bien, evenements, mois);
    return `${nuits} nuit${nuits > 1 ? "s" : ""} sur ${sur}`;
  }
  return occupations.some((o) => !o.fin) ? "Loué" : "Vacant";
}
