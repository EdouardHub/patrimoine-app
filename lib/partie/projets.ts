import { formatEuros } from "@/lib/format";
import { aCharge, budget, coutToit, coutVie, reserve } from "./budget";
import { dettes, jourDe, restantDu, type CleProjet, type Partie } from "./etat";
import { estLogement } from "./logement";

/*
  Le projet de vie donne le but de la partie. Il se vérifie sur l'état du jour :
  des étapes, chacune faite ou non, et un avancement entre 0 et 1.
*/

export interface Projet {
  cle: CleProjet;
  titre: string;
  /** Ce que cela veut dire, en une phrase. */
  mot: string;
}
export const PROJETS: Record<CleProjet, Projet> = {
  "chez-soi": {
    cle: "chez-soi",
    titre: "Un chez-soi",
    mot: "Vivre dans vos murs, et en avoir payé la plus grande part.",
  },
  "lever-le-pied": {
    cle: "lever-le-pied",
    titre: "Lever le pied",
    mot: "Travailler moins, et que les mois tiennent quand même.",
  },
  "un-toit-chacun": {
    cle: "un-toit-chacun",
    titre: "Un toit pour chacun",
    mot: "Autant de logements que d'enfants, et peu de dettes derrière eux.",
  },
  "la-maison": {
    cle: "la-maison",
    titre: "Garder la maison",
    mot: "Racheter la part de votre frère, puis remettre la maison en état.",
  },
  repartir: {
    cle: "repartir",
    titre: "Repartir",
    mot: "Une épargne qui protège, un toit à vous, et plus de découverts.",
  },
  libre: {
    cle: "libre",
    titre: "Sans but précis",
    mot: "Vivre, et regarder ce que cela donne.",
  },
};

export interface Etape {
  libelle: string;
  /** Où l'on en est. */
  mot: string;
  /** De 0 à 1. */
  part: number;
}
export interface Avancement {
  etapes: Etape[];
  part: number;
  atteint: boolean;
}

const borne = (v: number) => Math.max(0, Math.min(1, v));
const pct = (v: number) => `${Math.round(v * 100)} %`;
const mois = (v: number) =>
  `${Math.max(0, v).toLocaleString("fr-FR", { maximumFractionDigits: v < 3 ? 1 : 0 })} mois`;

/** Part remboursée de la valeur de son propre logement. */
function partPayee(e: Partie): number | null {
  if (e.toit.mode !== "chez-soi") return null;
  const { bienId } = e.toit;
  const b = e.biens.find((x) => x.id === bienId);
  if (!b?.prix_achat) return null;
  return borne(1 - restantDu(b, jourDe(e)) / b.prix_achat);
}
const epargne = (e: Partie, voulus: number): Etape => {
  const r = reserve(e);
  return {
    libelle: voulus === 12 ? "Un an de dépenses de côté" : "Six mois de dépenses de côté",
    mot: mois(r),
    part: borne(r / voulus),
  };
};

function etapes(e: Partie): Etape[] {
  switch (e.projet) {
    case "chez-soi": {
      const p = partPayee(e);
      return [
        {
          libelle: "Vivre chez vous",
          mot: p == null ? "En location" : "C'est fait",
          part: p == null ? 0 : 1,
        },
        {
          libelle: "En avoir payé les trois quarts",
          mot: p == null ? "Pas encore" : pct(p),
          part: borne((p ?? 0) / 0.75),
        },
        { ...epargne(e, 6) },
      ];
    }
    case "lever-le-pied": {
      const { travail } = e.moi;
      const b = budget(e);
      const retraite = travail.contrat === "retraite";
      const libere = !retraite && travail.temps < 1;
      // À mi-temps près : ce que le mois donnerait avec un jour de travail en moins.
      const aRemplacer = travail.salaire * 0.2;
      const net = libere ? b.reste : b.reste - aRemplacer;
      return [
        {
          libelle: "Un mois qui tient avec un jour de travail en moins",
          mot: `${net >= 0 ? "+ " : "− "}${formatEuros(Math.abs(net))} par mois`,
          part: borne(1 + net / Math.max(1, aRemplacer * 1.5)),
        },
        epargne(e, 6),
        {
          libelle: "Travailler quatre jours par semaine, ou moins",
          mot: libere
            ? "C'est fait"
            : retraite
              ? "La retraite est arrivée avant"
              : "Temps plein",
          part: libere ? 1 : 0,
        },
      ];
    }
    case "un-toit-chacun": {
      const voulus = Math.max(1, aCharge(e).length || e.moi.enfants.length);
      const autres = e.biens.filter(
        (b) => estLogement(e.fiches[b.id].traits.sorte) && e.fiches[b.id].usage !== "habite"
      );
      const du = autres.reduce((s, b) => s + restantDu(b, jourDe(e)), 0);
      const vaut = autres.reduce((s, b) => s + (b.prix_achat ?? 0), 0);
      const paye = vaut ? 1 - du / vaut : 0;
      return [
        {
          libelle: voulus > 1 ? `${voulus} logements, en plus du vôtre` : "Un logement, en plus du vôtre",
          mot: `${autres.length} sur ${voulus}`,
          part: borne(autres.length / voulus),
        },
        {
          libelle: "Payés à plus de moitié",
          mot: autres.length ? pct(borne(paye)) : "Pas encore",
          part: borne(paye / 0.5),
        },
        epargne(e, 6),
      ];
    }
    case "la-maison": {
      const b = e.biens.find((x) => e.fiches[x.id].marques.famille != null);
      if (!b) return [{ libelle: "La maison est à vous", mot: "Vendue", part: 0 }];
      const f = e.fiches[b.id];
      const { etat, dpe } = f.traits;
      return [
        {
          libelle: "La maison entière est à vous",
          mot: f.part >= 1 ? "C'est fait" : "La moitié",
          part: f.part >= 1 ? 1 : 0.35,
        },
        {
          libelle: "En bon état",
          mot: etat >= 2 ? "C'est fait" : etat === 1 ? "À rafraîchir" : "À refaire",
          part: etat >= 2 ? 1 : etat / 2,
        },
        {
          libelle: "Bien isolée, classée D au moins",
          mot: `Classée ${dpe}`,
          part: dpe && dpe <= "D" ? 1 : 0,
        },
      ];
    }
    case "repartir": {
      const dernier = e.decouverts.at(-1);
      const calme = (e.mois - (dernier ?? 0)) / 60;
      return [
        epargne(e, 12),
        {
          libelle: "Un toit à vous",
          mot: e.toit.mode === "chez-soi" ? "C'est fait" : "En location",
          part: e.toit.mode === "chez-soi" ? 1 : 0,
        },
        {
          libelle: "Cinq ans sans découvert",
          mot: `${Math.min(5, Math.floor(calme * 5))} sur 5`,
          part: borne(calme),
        },
      ];
    }
    case "libre":
      return [];
  }
}

export function avancement(e: Partie): Avancement {
  const l = etapes(e);
  return {
    etapes: l,
    part: l.length ? l.reduce((s, x) => s + x.part, 0) / l.length : 0,
    atteint: l.length > 0 && l.every((x) => x.part >= 1),
  };
}

/** Ce qu'il faudrait chaque mois pour vivre sans travailler. */
export const besoinMensuel = (e: Partie) => coutVie(e) + coutToit(e);
/** Ce que valent les biens une fois les prêts rendus, rapporté à leur valeur. */
export const endettement = (e: Partie, valeur: number) =>
  valeur > 0 ? dettes(e) / valeur : 0;
