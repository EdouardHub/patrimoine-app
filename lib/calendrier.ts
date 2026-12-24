import type { Bien, Evenement, Loyer, Suivi, TypeEvenement } from "./types";
import {
  ajouterJours,
  ajouterMois,
  anneesRevolues,
  ecartJours,
  moisDe,
  rangSemaine,
} from "./dates";
import { formatDateCourte } from "./format";
import { estCourteDuree } from "./moteur/famille";
import { finDuPret, LIBELLE_NATURE } from "./suivi";

/*
  Le calendrier d'un bien : ce qui y est noté (séjours, ménages, interventions),
  plus ce que le reste du dossier sait déjà dater (bail, dépenses, prêt, DPE).
  Rien n'est à saisir deux fois.
*/

export const LIBELLE_EVENEMENT: Record<TypeEvenement, string> = {
  sejour: "Séjour",
  menage: "Ménage",
  entretien: "Entretien, intervention",
  achat: "Achat",
  visite: "Visite",
  etat_des_lieux: "État des lieux",
  echeance: "Échéance",
  autre: "Autre",
};

/** Les types proposés à la saisie, les plus courants pour ce bien d'abord. */
export function typesProposes(b: Bien): [TypeEvenement, string][] {
  const ordre: TypeEvenement[] = estCourteDuree(b)
    ? ["sejour", "menage", "achat", "entretien", "echeance", "autre"]
    : b.type === "appartement"
      ? ["entretien", "echeance", "visite", "etat_des_lieux", "achat", "menage", "sejour", "autre"]
      : ["entretien", "echeance", "visite", "sejour", "autre"];
  return ordre.map((t) => [
    t,
    t === "sejour" && !estCourteDuree(b) ? "Locataire passé" : LIBELLE_EVENEMENT[t],
  ]);
}

/** Ce qui se prévoit puis se fait : une case à cocher. */
const TACHES: readonly TypeEvenement[] = [
  "menage",
  "entretien",
  "visite",
  "etat_des_lieux",
  "echeance",
  "autre",
];
export const estTache = (t: TypeEvenement) => TACHES.includes(t);

/** Les types dont le montant payé rejoint le journal des dépenses, et sous quelle nature. */
export const NATURE_DE = {
  menage: "fonctionnement",
  achat: "fonctionnement",
  entretien: "travaux",
} as const satisfies Partial<Record<TypeEvenement, keyof typeof LIBELLE_NATURE>>;

/* ── Occupation ───────────────────────────────────────────────────────────── */

export interface Occupation {
  cle: string;
  /** null : depuis toujours, ou date inconnue. */
  debut: string | null;
  /** Jour du départ. null : toujours là. */
  fin: string | null;
  nom: string | null;
}

export function occupationsDe(bien: Bien, evenements: Evenement[]): Occupation[] {
  const sejours = evenements
    .filter((e) => e.bien_id === bien.id && e.type === "sejour")
    .map((e) => ({ cle: e.id, debut: e.debut, fin: e.fin, nom: e.personne }));
  // Un bail se reconduit : le terme est une échéance, pas un départ.
  const bail =
    bien.actuellement_loue && !estCourteDuree(bien)
      ? [
          {
            cle: `bail-${bien.id}`,
            debut: bien.bail_debut,
            fin: null,
            nom: bien.bail_locataire,
          },
        ]
      : [];
  return [...sejours, ...bail].sort((a, b) =>
    (a.debut ?? "").localeCompare(b.debut ?? "")
  );
}

/** Un trait d'occupation posé sur une suite de jours : positions en jours, fractions comprises. */
export interface Trait {
  cle: string;
  nom: string | null;
  de: number;
  a: number;
  arrivee: boolean;
  depart: boolean;
}

/** Le jour d'un départ et d'une arrivée se partage : l'un finit le matin, l'autre commence l'après-midi. */
export function traits(occupations: Occupation[], jours: string[]): Trait[] {
  const premier = jours[0];
  const dernier = jours[jours.length - 1];
  return occupations.flatMap((o) => {
    if ((o.debut && o.debut > dernier) || (o.fin && o.fin < premier)) return [];
    const arrivee = o.debut != null && o.debut >= premier;
    const depart = o.fin != null && o.fin <= dernier;
    return {
      cle: o.cle,
      nom: o.nom,
      de: arrivee ? ecartJours(premier, o.debut!) + 0.54 : 0,
      a: depart ? ecartJours(premier, o.fin!) + 0.46 : jours.length,
      arrivee,
      depart,
    };
  });
}

/** Le séjour existant que ces dates recouvrent. Partir le jour où l'autre arrive ne gêne pas. */
export function chevauchement(
  sejours: Pick<Evenement, "id" | "type" | "debut" | "fin">[],
  debut: string,
  fin: string,
  saufId?: string | null
) {
  return sejours.find(
    (e) =>
      e.type === "sejour" &&
      e.id !== saufId &&
      e.fin != null &&
      e.debut < fin &&
      e.fin > debut
  );
}

/** Nuits occupées et recettes d'un mois de séjours. */
export function moisDeSejours(
  bien: Bien,
  evenements: Evenement[],
  mois: string
): { nuits: number; sur: number; recettes: number | null } {
  const suivant = ajouterMois(mois, 1);
  const sejours = evenements.filter(
    (e) => e.bien_id === bien.id && e.type === "sejour" && e.fin
  );
  const nuits = sejours.reduce((s, e) => {
    const de = e.debut > mois ? e.debut : mois;
    const a = e.fin! < suivant ? e.fin! : suivant;
    return s + Math.max(0, ecartJours(de, a));
  }, 0);
  const payes = sejours.filter(
    (e) => e.montant != null && moisDe(e.debut) === mois
  );
  return {
    nuits,
    sur: ecartJours(mois, suivant),
    recettes: payes.length ? payes.reduce((s, e) => s + e.montant!, 0) : null,
  };
}

/** Nuits occupées d'un mois, d'après les seules dates. */
export function nuitsDuMois(
  occupations: Occupation[],
  mois: string
): { nuits: number; sur: number } {
  const suivant = ajouterMois(mois, 1);
  const nuits = occupations.reduce((s, o) => {
    const de = o.debut && o.debut > mois ? o.debut : mois;
    const a = o.fin && o.fin < suivant ? o.fin : suivant;
    return s + Math.max(0, ecartJours(de, a));
  }, 0);
  return { nuits, sur: ecartJours(mois, suivant) };
}

/**
 * Départs des trente jours à venir sans ménage noté avant l'arrivée suivante.
 * Seulement pour un bien dont les ménages sont suivis ici : qui les fait
 * lui-même n'a pas à être rappelé à l'ordre.
 */
export function menagesAPrevoir(
  bien: Bien,
  evenements: Evenement[],
  jour: string
): { depart: string; arrivee: string | null }[] {
  if (!estCourteDuree(bien)) return [];
  const siens = evenements.filter((e) => e.bien_id === bien.id);
  if (!siens.some((e) => e.type === "menage")) return [];
  const sejours = siens
    .filter((e) => e.type === "sejour" && e.fin)
    .sort((a, b) => a.debut.localeCompare(b.debut));
  const horizon = ajouterJours(jour, 30);
  return sejours.flatMap((s) => {
    const depart = s.fin!;
    if (depart < jour || depart > horizon) return [];
    const arrivee = sejours.find((x) => x.debut >= depart)?.debut ?? null;
    const limite = arrivee ?? ajouterJours(depart, 14);
    const prevu = siens.some(
      (e) => e.type === "menage" && e.debut >= depart && e.debut <= limite
    );
    return prevu ? [] : { depart, arrivee };
  });
}

/**
 * Les séjours payés font le loyer de leur mois d'arrivée, sauf si ce mois a été
 * pointé à la main : la saisie l'emporte toujours.
 */
export function avecSejours(
  loyers: Loyer[],
  evenements: Evenement[],
  jour: string
): Loyer[] {
  const pointes = new Set(loyers.map((l) => `${l.bien_id} ${l.mois}`));
  const sommes = new Map<string, Loyer>();
  for (const e of evenements) {
    if (e.type !== "sejour" || e.montant == null || e.debut > jour) continue;
    const mois = moisDe(e.debut);
    const cle = `${e.bien_id} ${mois}`;
    if (pointes.has(cle)) continue;
    const l = sommes.get(cle) ?? {
      id: `sejours-${cle}`,
      bien_id: e.bien_id,
      mois,
      loyer: 0,
      charges: 0,
      recu: 0,
      recu_le: null,
      calcule: true as const,
    };
    l.loyer = Math.round((l.loyer + e.montant) * 100) / 100;
    l.recu = l.loyer;
    sommes.set(cle, l);
  }
  return sommes.size ? [...loyers, ...sommes.values()] : loyers;
}

/* ── Ce que la fiche sait dater ───────────────────────────────────────────── */

/**
 * Fin de validité d'un DPE : dix ans, écourtés pour les anciens modèles
 * (décret n° 2020-1610).
 */
export function finValiditeDpe(date: string): string {
  if (date < "2018-01-01") return "2022-12-31";
  if (date < "2021-07-01") return "2024-12-31";
  return ajouterMois(date, 120);
}

/** Préavis du bailleur pour un logement, en mois (loi du 6 juillet 1989). */
export const preavisBailleur = (b: Bien) =>
  b.type !== "appartement" ? 0 : b.location_meublee ? 3 : 6;

interface EcheanceFiche {
  date: string;
  titre: string;
  detail: string | null;
  ancre: string;
}

export function echeancesFiche(b: Bien, du: string, au: string): EcheanceFiche[] {
  const l: EcheanceFiche[] = [];
  if (b.actuellement_loue && !estCourteDuree(b)) {
    if (b.bail_debut) {
      l.push({ date: b.bail_debut, titre: "Début du bail", detail: b.bail_locataire, ancre: "location" });
      const gele = b.classe_dpe === "F" || b.classe_dpe === "G";
      if (b.bail_irl && !gele) {
        const n = du > b.bail_debut ? anneesRevolues(b.bail_debut, du) : 0;
        for (let k = Math.max(1, n); k <= n + 3; k++) {
          l.push({
            date: ajouterMois(b.bail_debut, 12 * k),
            titre: "Révision du loyer possible",
            detail: `IRL ${b.bail_irl}`,
            ancre: "location",
          });
        }
      }
    }
    if (b.bail_fin) {
      const preavis = preavisBailleur(b);
      if (preavis) {
        l.push({
          date: ajouterMois(b.bail_fin, -preavis),
          titre: "Dernier jour pour un congé",
          detail: `bail au ${formatDateCourte(b.bail_fin)}`,
          ancre: "location",
        });
      }
      l.push({ date: b.bail_fin, titre: "Terme du bail", detail: b.bail_locataire, ancre: "location" });
    }
  }
  const pret = b.credit ? finDuPret(b) : null;
  if (pret) l.push({ date: pret, titre: "Dernière échéance du prêt", detail: null, ancre: "pret" });
  if (b.type === "appartement" && b.dpe_date) {
    l.push({
      date: finValiditeDpe(b.dpe_date),
      titre: "Fin de validité du DPE",
      detail: b.classe_dpe && `classe ${b.classe_dpe}`,
      ancre: "bien",
    });
  }
  return l.filter((x) => x.date >= du && x.date <= au);
}

/* ── Les entrées, toutes sources réunies ──────────────────────────────────── */

export interface Entree {
  cle: string;
  bienId: string;
  genre: TypeEvenement | "depense" | "fiche";
  date: string;
  fin: string | null;
  titre: string;
  detail: string | null;
  montant: number | null;
  /** null : ne se coche pas. */
  fait: boolean | null;
  /** Où se corrige ce qui ne vient pas du calendrier. */
  href: string | null;
  evenement: Evenement | null;
}

export function entreesDe(
  bien: Bien,
  suivi: Pick<Suivi, "evenements" | "depenses">,
  du: string,
  au: string
): Entree[] {
  const courte = estCourteDuree(bien);
  const depenses = suivi.depenses.filter((d) => d.bien_id === bien.id);
  const siens = suivi.evenements.filter((e) => e.bien_id === bien.id);
  const liees = new Set(siens.map((e) => e.depense_id));

  const notees = siens
    .filter((e) => e.debut <= au && (e.fin ?? e.debut) >= du)
    .map((e): Entree => {
      const type =
        e.type === "sejour" && !courte ? "Locataire passé" : LIBELLE_EVENEMENT[e.type];
      const titre = e.libelle ?? (e.type === "sejour" ? e.personne : null) ?? type;
      return {
        cle: e.id,
        bienId: bien.id,
        genre: e.type,
        date: e.debut,
        fin: e.fin,
        titre,
        detail:
          [
            titre !== type && type,
            e.personne !== titre && e.personne,
            e.repete_mois && RYTHME[e.repete_mois],
          ]
            .filter(Boolean)
            .join(", ") || null,
        montant:
          e.type === "sejour"
            ? e.montant
            : (depenses.find((d) => d.id === e.depense_id)?.montant ?? null),
        fait: estTache(e.type) ? e.fait : null,
        href: null,
        evenement: e,
      };
    });

  const payees = depenses
    .filter((d) => !liees.has(d.id) && d.date >= du && d.date <= au)
    .map((d): Entree => ({
      cle: d.id,
      bienId: bien.id,
      genre: "depense",
      date: d.date,
      fin: null,
      titre: d.libelle ?? LIBELLE_NATURE[d.nature],
      detail:
        [d.libelle && LIBELLE_NATURE[d.nature], d.fournisseur]
          .filter(Boolean)
          .join(", ") || null,
      montant: d.montant,
      fait: null,
      href: `/app/depenses?annee=${d.date.slice(0, 4)}&bien=${bien.id}`,
      evenement: null,
    }));

  const fiche = echeancesFiche(bien, du, au).map((x): Entree => ({
    cle: `${bien.id}-${x.titre}-${x.date}`,
    bienId: bien.id,
    genre: "fiche",
    date: x.date,
    fin: null,
    titre: x.titre,
    detail: x.detail,
    montant: null,
    fait: null,
    href: `/app/biens/${bien.id}/modifier#${x.ancre}`,
    evenement: null,
  }));

  return [...notees, ...payees, ...fiche].sort(parDate);
}

/** Le même jour, l'arrivée vient en dernier : le ménage passe avant elle. */
export function parDate(a: Entree, b: Entree): number {
  return (
    a.date.localeCompare(b.date) ||
    Number(a.genre === "sejour") - Number(b.genre === "sejour")
  );
}

export const RYTHME: Record<number, string> = {
  1: "tous les mois",
  3: "tous les 3 mois",
  6: "tous les 6 mois",
  12: "tous les ans",
};

/* ── Mise en grille ───────────────────────────────────────────────────────── */

export function joursDuMois(mois: string): string[] {
  const n = ecartJours(mois, ajouterMois(mois, 1));
  return Array.from({ length: n }, (_, i) => ajouterJours(mois, i));
}

/** Les semaines du mois, du lundi au dimanche, complétées par les jours voisins. */
export function semainesDuMois(mois: string): string[][] {
  const jours = joursDuMois(mois);
  const debut = ajouterJours(mois, -rangSemaine(mois));
  const n = Math.ceil((rangSemaine(mois) + jours.length) / 7);
  return Array.from({ length: n }, (_, s) =>
    Array.from({ length: 7 }, (_, j) => ajouterJours(debut, s * 7 + j))
  );
}
