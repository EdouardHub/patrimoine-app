import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { aujourdhui } from "@/lib/dates";
import { lireDossier, lireDossiersLocation } from "@/lib/donnees";
import { formatDateCourte } from "@/lib/format";
import { bailPropose, enEntier, type Bail } from "@/lib/location/bail";
import {
  DIAGNOSTICS_ANNEXES,
  piecesAttendues,
  TRAITS_VIERGES,
  typeLocation,
  type NomDocument,
  type TypeLocation,
} from "@/lib/location/pieces";
import { EnTete } from "@/components/app/en-tete";
import { Atelier } from "@/components/location/atelier";

type Params = {
  params: Promise<{ id: string; document: string }>;
  searchParams: Promise<{ sejour?: string | string[] }>;
};

const TITRES: Record<NomDocument, string> = {
  annonce: "Annonce",
  bail: "Bail",
  "etat-des-lieux": "État des lieux",
  inventaire: "Inventaire du mobilier",
  caution: "Acte de cautionnement",
};

/** Ce qui n'existe pas pour ce type de location n'a pas de page. */
const existe = (d: string, t: TypeLocation): d is NomDocument =>
  d in TITRES &&
  !(d === "inventaire" && (t === "vide" || t === "stationnement")) &&
  !(d === "caution" && (t === "tourisme" || t === "stationnement"));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { document } = await params;
  return { title: `${TITRES[document as NomDocument] ?? "Document"} — Mes biens` };
}

export default async function PageDocument({ params, searchParams }: Params) {
  const [{ id, document }, { sejour }, { biens, suivi }, dossiers] = await Promise.all([
    params,
    searchParams,
    lireDossier(),
    lireDossiersLocation(),
  ]);
  const bien = biens.find((b) => b.id === id);
  if (!bien) notFound();
  const type = typeLocation(bien);
  if (!existe(document, type)) notFound();
  const jour = aujourdhui();
  const dossier = dossiers.get(id);
  const traits = dossier ?? TRAITS_VIERGES;

  const depart = bailPropose({
    bien,
    enregistre: dossier?.bail ?? {},
    autres: [...dossiers.values()].filter((d) => d.bien_id !== id).map((d) => d.bail),
    loyers: suivi.loyers,
    depenses: suivi.depenses,
    evenements: suivi.evenements,
    jour,
  });

  const sejours =
    type === "tourisme" && document !== "annonce"
      ? suivi.evenements
          .filter((e) => e.bien_id === id && e.type === "sejour" && e.fin && e.fin >= jour)
          .sort((a, b) => a.debut.localeCompare(b.debut))
      : [];
  const choisi = sejours.find((e) => e.id === sejour);
  const duSejour: Bail = choisi
    ? {
        locataires: choisi.personne,
        debut: choisi.debut,
        fin: choisi.fin,
        loyer: enEntier(bien, choisi.montant),
        locataire_adresse: null,
        locataire_email: null,
        locataire_telephone: null,
      }
    : {};

  const attendues = piecesAttendues({
    bien,
    traits,
    pieces: suivi.pieces,
    evenements: suivi.evenements,
    jour,
  });
  const requises = attendues.filter(
    (p) => p.etat !== "sans_objet" && p.etat !== "a_preciser" && p.etat !== "facultative"
  );
  const jointes = requises.filter(
    (p) =>
      DIAGNOSTICS_ANNEXES.includes(p.nature) ||
      ["reglement", "notice", "inventaire"].includes(p.nature) ||
      (p.nature === "etat_des_lieux" && type !== "stationnement") ||
      (p.nature === "permis_louer" && traits.permis_louer === "autorisation")
  );
  // Ce qui se joint à la signature ; l'état des lieux et l'inventaire viennent avec les clés.
  const aJoindre =
    document === "bail" && type !== "tourisme"
      ? jointes
          .filter((p) => p.etat !== "en_regle" && p.moment !== "cles")
          .map((p) => (p.etat === "perimee" ? `${p.libelle} (périmé)` : p.libelle))
      : [];
  const annexes =
    type === "tourisme"
      ? ["Inventaire du mobilier"]
      : jointes.map((p) =>
            p.nature === "etat_des_lieux"
              ? "État des lieux, établi à la remise des clés"
              : p.nature === "inventaire"
                ? "Inventaire et état détaillé du mobilier, établis à la remise des clés"
                : p.libelle
          );

  return (
    <div>
      <EnTete
        retour={{ href: `/app/location/${id}`, libelle: bien.nom ?? "Sans nom" }}
        titre={document === "bail" && type === "tourisme" ? "Contrat de séjour" : TITRES[document]}
        detail={
          sejours.length > 0 && (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              Séjours à venir :
              {sejours.slice(0, 6).map((e) => (
                <Link
                  key={e.id}
                  href={`?sejour=${e.id}`}
                  aria-current={e.id === choisi?.id ? "true" : undefined}
                  className="lien inline-flex min-h-11 items-center aria-[current]:font-bold aria-[current]:text-foreground sm:min-h-0"
                >
                  {e.personne ?? "Sans nom"}, {formatDateCourte(e.debut)}
                </Link>
              ))}
            </span>
          )
        }
      />
      <Atelier
        // Un autre séjour : un autre contrat, le formulaire repart de ses valeurs.
        key={choisi?.id ?? "contrat"}
        bien={bien}
        type={type}
        document={document}
        depart={{ ...depart, ...duSejour }}
        annexes={annexes}
        aJoindre={aJoindre}
        construction={traits.annee_construction}
        risques={traits.zone_risques}
        jour={jour}
      />
    </div>
  );
}
