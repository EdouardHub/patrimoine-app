import type { Metadata } from "next";
import Link from "next/link";
import { entreesDe, occupationsDe } from "@/lib/calendrier";
import { ajouterJours, ajouterMois, aujourdhui } from "@/lib/dates";
import { lireDossier } from "@/lib/donnees";
import { estCourteDuree } from "@/lib/moteur/famille";
import { batimentDe } from "@/lib/quartier";
import { EnTete } from "@/components/app/en-tete";
import {
  fichesCalendrier,
  moisDemande,
  personnesConnues,
} from "@/components/calendrier/preparer";
import { Rails } from "@/components/calendrier/rails";
import { Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Calendrier — Mes biens" };

/** Tâches en attente montrées d'office ; les autres sont sur les rails. */
const A_FAIRE = 6;

export default async function PageCalendrier({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string | string[] }>;
}) {
  const [{ biens, suivi }, params] = await Promise.all([
    lireDossier(),
    searchParams,
  ]);

  if (biens.length === 0) {
    return (
      <div>
        <EnTete titre="Calendrier" />
        <Volet titre="Aucun bien enregistré" className="mt-6">
          <p className="px-5 py-4">
            <Link href="/app/biens/nouveau" className="lien">
              Ajouter un bien
            </Link>
          </p>
        </Volet>
      </div>
    );
  }

  const jour = aujourdhui();
  const mois = moisDemande(params.mois, jour);
  const du = ajouterMois(mois, -2);
  const au = ajouterJours(ajouterMois(mois, 6), -1);
  const aFaire = biens
    .flatMap((b) => entreesDe(b, suivi, ajouterMois(jour, -3), ajouterMois(jour, 3)))
    .filter((e) => e.fait === false)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, A_FAIRE);

  return (
    <Rails
      lignes={biens.map((b) => ({
        id: b.id,
        nom: b.nom ?? "Sans nom",
        batiment: batimentDe(b),
        courte: estCourteDuree(b),
        terme: b.type === "appartement" ? b.bail_fin : null,
        occupations: occupationsDe(b, suivi.evenements),
        entrees: entreesDe(b, suivi, du, au),
      }))}
      biens={fichesCalendrier(biens, suivi.evenements)}
      personnes={personnesConnues(suivi.evenements)}
      aFaire={aFaire}
      mois={mois}
      du={du}
      au={au}
      jour={jour}
    />
  );
}
