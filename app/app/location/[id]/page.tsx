import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { aujourdhui } from "@/lib/dates";
import { lireDossier, lireDossiersLocation } from "@/lib/donnees";
import {
  aPreciser,
  bilan,
  LIBELLE_LOCATION,
  piecesAttendues,
  TRAITS_VIERGES,
  typeLocation,
} from "@/lib/location/pieces";
import { EnTete } from "@/components/app/en-tete";
import { ListePieces } from "@/components/location/liste-pieces";
import { Traits } from "@/components/location/traits";
import { Miniature, Resume, Volet } from "@/components/suivi/tableau";

type Params = { params: Promise<{ id: string }> };

async function trouver(id: string) {
  const [{ biens, suivi }, dossiers] = await Promise.all([
    lireDossier(),
    lireDossiersLocation(),
  ]);
  return { bien: biens.find((b) => b.id === id), suivi, dossier: dossiers.get(id) };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { bien } = await trouver((await params).id);
  return { title: `Location, ${bien?.nom ?? "bien"} — Mes biens` };
}

export default async function PageDossierLocation({ params }: Params) {
  const { bien, suivi, dossier } = await trouver((await params).id);
  if (!bien) notFound();
  const jour = aujourdhui();
  const type = typeLocation(bien);
  const traits = dossier ?? TRAITS_VIERGES;
  const attendues = piecesAttendues({
    bien,
    traits,
    pieces: suivi.pieces,
    evenements: suivi.evenements,
    jour,
  });
  const residence = type === "vide" || type === "meublee";
  const formulaire = (
    <Traits
      bienId={bien.id}
      traits={traits}
      logement={type !== "stationnement"}
      residence={residence}
    />
  );

  return (
    <div>
      <EnTete
        retour={{ href: "/app/location", libelle: "Mise en location" }}
        titre={bien.nom ?? "Sans nom"}
        detail={
          <span className="flex items-center gap-3">
            <Miniature bien={bien} className="m-0 size-16" />
            <span>
              <span className="block first-letter:uppercase">{LIBELLE_LOCATION[type]}</span>
              {bilan(attendues) ?? "Dossier complet"}
            </span>
          </span>
        }
        actions={
          <Link href={`/app/biens/${bien.id}`} className="bouton-2">
            Fiche du bien
          </Link>
        }
      />
      <div className="mt-6 space-y-6">
        {aPreciser(attendues).length > 0 ? (
          <Volet
            titre="Le bien"
            detail={
              type === "stationnement"
                ? "Sa commune décide de l'état des risques."
                : "Son âge et sa commune décident des diagnostics exigés."
            }
          >
            {formulaire}
          </Volet>
        ) : (
          <details className="volet group">
            <Resume>{type === "stationnement" ? "Zone à risques" : "Âge du bien, installations et zones"}</Resume>
            <div className="border-t border-border">{formulaire}</div>
          </details>
        )}
        <ListePieces
          bienId={bien.id}
          dossier={bien.user_id}
          jour={jour}
          attendues={attendues}
          autres={suivi.pieces.filter(
            (p) => p.bien_id === bien.id && p.nature === "autre"
          )}
          candidat={residence}
        />
      </div>
    </div>
  );
}
