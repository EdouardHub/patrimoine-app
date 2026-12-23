import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  entreesDe,
  joursDuMois,
  moisDeSejours,
  occupationsDe,
  typesProposes,
} from "@/lib/calendrier";
import { ajouterJours, ajouterMois, dateValide, moisDe } from "@/lib/dates";
import { formatDate, formatEuros, formatMois, formatMoisCourt } from "@/lib/format";
import { estCourteDuree } from "@/lib/moteur/famille";
import type { Bien, Evenement, Suivi, TypeEvenement } from "@/lib/types";
import { Calendrier } from "./calendrier";
import { Echelle, Frise } from "./frise";
import type { BienCalendrier } from "./saisie";

/** Le mois demandé dans l'URL (« 2026-12 »), ou celui du jour. Premier du mois. */
export function moisDemande(brut: string | string[] | undefined, jour: string) {
  const iso = `${typeof brut === "string" ? brut : ""}-01`;
  return dateValide(iso) ? iso : moisDe(jour);
}

export function fichesCalendrier(
  biens: Bien[],
  evenements: Evenement[]
): BienCalendrier[] {
  return biens.map((b) => {
    const menages = evenements.filter(
      (e) => e.bien_id === b.id && e.type === "menage"
    );
    return {
      id: b.id,
      nom: b.nom ?? "Sans nom",
      courte: estCourteDuree(b),
      types: typesProposes(b),
      menagePar:
        menages.filter((e) => e.personne).sort((x, y) => y.debut.localeCompare(x.debut))[0]
          ?.personne ?? null,
      menageSuivi: menages.length > 0,
    };
  });
}

/** Les prestataires déjà notés, par type. Pas les occupants : ils ne reviennent guère. */
export function personnesConnues(
  evenements: Evenement[]
): Partial<Record<TypeEvenement, string[]>> {
  const r: Partial<Record<TypeEvenement, string[]>> = {};
  for (const e of evenements) {
    if (!e.personne || e.type === "sejour") continue;
    const l = (r[e.type] ??= []);
    if (!l.includes(e.personne)) l.push(e.personne);
  }
  return r;
}

export function Periode({
  libelle,
  avant,
  apres,
  retour,
}: {
  libelle: string;
  avant: string;
  apres: string;
  /** Vers la période du jour ; absent si on y est. */
  retour?: string;
}) {
  const fleche =
    "flex size-11 items-center justify-center rounded-[3px] hover:bg-muted";
  return (
    <nav aria-label="Période" className="flex items-center max-sm:-ml-3">
      {retour && (
        <Link href={retour} scroll={false} className="lien mr-2 py-2.5 font-semibold">
          Aujourd&apos;hui
        </Link>
      )}
      <Link href={avant} scroll={false} aria-label="Période précédente" className={fleche}>
        <ChevronLeft className="size-5" />
      </Link>
      <span className="text-center font-semibold first-letter:uppercase sm:min-w-32">
        {libelle}
      </span>
      <Link href={apres} scroll={false} aria-label="Période suivante" className={fleche}>
        <ChevronRight className="size-5" />
      </Link>
    </nav>
  );
}

/** Le calendrier d'un bien, à la mesure de sa location. */
export function CalendrierBien({
  bien,
  suivi,
  mois,
  jour,
  chemin,
}: {
  bien: Bien;
  suivi: Suivi;
  /** Premier du mois affiché. */
  mois: string;
  jour: string;
  /** Page qui l'accueille, sans paramètre. null : exemple, sans navigation. */
  chemin: string;
}) {
  const courte = estCourteDuree(bien);
  const lien = (m: string) => `${chemin}?mois=${m.slice(0, 7)}`;
  const occupations = occupationsDe(bien, suivi.evenements);
  const commun = {
    titre: "Calendrier",
    biens: fichesCalendrier([bien], suivi.evenements),
    personnes: personnesConnues(suivi.evenements),
    jour,
  };

  if (courte) {
    const au = ajouterJours(ajouterMois(mois, 1), -1);
    const { nuits, sur, recettes } = moisDeSejours(bien, suivi.evenements, mois);
    return (
      <Calendrier
        {...commun}
        detail={
          `${nuits} nuit${nuits > 1 ? "s" : ""} occupée${nuits > 1 ? "s" : ""} sur ${sur}` +
          (recettes != null ? `, ${formatEuros(recettes)} de séjours` : "")
        }
        periode={
          <Periode
            libelle={formatMois(mois)}
            avant={lien(ajouterMois(mois, -1))}
            apres={lien(ajouterMois(mois, 1))}
            retour={mois === moisDe(jour) ? undefined : lien(jour)}
          />
        }
        du={mois}
        au={au}
        entrees={entreesDe(bien, suivi, mois, au)}
        grille={{ mois, occupations }}
        vide="Rien de noté ce mois-ci. Touchez un jour pour ajouter un séjour."
      />
    );
  }

  // Un bail bouge peu : douze mois, dont deux déjà passés.
  const du = ajouterMois(mois, -2);
  const au = ajouterJours(ajouterMois(mois, 10), -1);
  const graduations = Array.from({ length: 12 }, (_, i) => ajouterMois(du, i));
  const jours = graduations.flatMap(joursDuMois);
  const present = occupations.find((o) => !o.fin);
  const entrees = entreesDe(bien, suivi, du, au);
  return (
    <Calendrier
      {...commun}
      detail={
        present
          ? `${present.nom ?? "Loué"}${present.debut ? `, depuis le ${formatDate(present.debut)}` : ""}`
          : "Vacant"
      }
      periode={
        <Periode
          libelle={`${formatMoisCourt(du)} à ${formatMoisCourt(au)}`}
          avant={lien(ajouterMois(mois, -6))}
          apres={lien(ajouterMois(mois, 6))}
          retour={mois === moisDe(jour) ? undefined : lien(jour)}
        />
      }
      du={du}
      au={au}
      entrees={entrees}
      vide="Rien de daté sur ces douze mois."
    >
      <div className="px-5 py-3">
        <Echelle jours={jours} graduations={graduations} />
        <Frise
          jours={jours}
          graduations={graduations}
          jour={jour}
          occupations={occupations}
          entrees={entrees}
        />
      </div>
    </Calendrier>
  );
}
