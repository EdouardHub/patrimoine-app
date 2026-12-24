import type { Bien } from "@/lib/types";
import { ajouterJours, ajouterMois } from "@/lib/dates";
import { resteDu } from "@/lib/suivi";
import {
  bouger,
  dire,
  jourDe,
  mondeDe,
  numero,
  payer,
  type Candidat,
  type Garantie,
  type Locataire,
  type Partie,
  type Usage,
} from "./etat";
import type { Tirage } from "./hasard";
import { tension, VILLES } from "./lieux";
import {
  estLogement,
  loyerMarche,
  louable,
  plafondLoyer,
  provisionsDe,
} from "./logement";

/*
  Louer : fixer un loyer, recevoir des dossiers, encaisser, relouer. Un candidat
  ne se décrit que par ce que la loi permet de demander : revenus, contrat,
  garantie. Son nom est tiré à part, sans lien avec le reste.
*/

const NOMS = [
  "Mme Lefèvre", "M. Diallo", "Mme Roche", "Mme Ortiz", "M. Keller",
  "Mme Benoît", "M. Sall", "Mme Nguyen", "M. Perrin", "Mme Aubry", "M. Costa",
  "Mme Haddad", "M. Lambert", "Mme Traoré", "M. Petit", "Mme Moreau",
  "M. Rahmani", "Mme Garnier", "M. Le Goff", "Mme Da Silva", "M. Fabre",
  "Mme Kaya", "M. Robin", "Mme Chevalier", "M. Benali", "Mme Colin",
  "M. Schmitt", "Mme Pham", "M. Marchand", "Mme Ndiaye", "M. Vidal",
  "Mme Rossi", "M. Guérin", "Mme Barbier", "M. Popescu", "Mme Olivier",
  "M. Mercier", "Mme Zerrouki", "M. Texier", "Mme Blanchard",
] as const;

interface Situation {
  libelle: string;
  /** Revenu rapporté au loyer charges comprises. */
  ratio: [number, number];
  risque: number;
  garanties: Partial<Record<Garantie, number>>;
  court: number;
}
const SITUATIONS: Record<string, Situation> = {
  cdi: { libelle: "En CDI", ratio: [2.5, 4.2], risque: 1, garanties: { aucune: 7, garant: 2, visale: 1 }, court: 0.25 },
  public: { libelle: "Fonction publique", ratio: [2.7, 4], risque: 0.5, garanties: { aucune: 8, garant: 1, visale: 1 }, court: 0.25 },
  cdd: { libelle: "En CDD", ratio: [2.1, 3.3], risque: 1.5, garanties: { aucune: 3, garant: 3, visale: 4 }, court: 0.55 },
  etudes: { libelle: "En études", ratio: [0.5, 1.1], risque: 0.8, garanties: { garant: 7, visale: 3 }, court: 0.8 },
  interim: { libelle: "En intérim", ratio: [2, 3.2], risque: 1.7, garanties: { aucune: 4, garant: 2, visale: 4 }, court: 0.45 },
  retraite: { libelle: "À la retraite", ratio: [2.1, 3.6], risque: 0.4, garanties: { aucune: 8, garant: 2 }, court: 0.1 },
  compte: { libelle: "À son compte", ratio: [2.3, 4.8], risque: 1.4, garanties: { aucune: 7, garant: 3 }, court: 0.3 },
};
export const LIBELLE_GARANTIE: Record<Garantie, string> = {
  aucune: "sans garant",
  garant: "un garant",
  visale: "garantie Visale",
};

export function candidat(h: Tirage, b: Bien, loyerCC: number): Candidat {
  const petit = (b.surface_m2 ?? 0) < 34;
  const cle = h.selon({
    cdi: 40,
    public: 14,
    cdd: 13,
    etudes: petit ? 26 : 4,
    interim: 8,
    retraite: petit ? 4 : 10,
    compte: 7,
  });
  const s = SITUATIONS[cle];
  return {
    nom: h.parmi(NOMS),
    situation: s.libelle,
    revenu: Math.round((loyerCC * h.entre(...s.ratio)) / 10) * 10,
    garantie: h.selon(s.garanties),
    projet: h.chance(s.court) ? "court" : "long",
  };
}
export const risqueDe = (c: Candidat): number =>
  Object.values(SITUATIONS).find((s) => s.libelle === c.situation)?.risque ?? 1;

/** Le dossier qu'une agence retiendrait : garanti d'abord, solvable ensuite. */
export function meilleur(l: Candidat[], loyerCC: number): Candidat {
  const note = (c: Candidat) =>
    c.revenu / loyerCC +
    (c.garantie === "visale" ? 2 : c.garantie === "garant" ? 1.4 : 0) -
    risqueDe(c) * 0.6 +
    (c.projet === "long" ? 0.3 : 0);
  return [...l].sort((a, b) => note(b) - note(a))[0];
}

/** L'assurance n'accepte que les revenus stables, à 2,7 fois le loyer. */
export const assurable = (c: Candidat, loyerCC: number) =>
  c.revenu >= loyerCC * 2.7 &&
  ["En CDI", "Fonction publique", "À la retraite"].includes(c.situation);

/* ── Fixer le loyer ───────────────────────────────────────────────────────── */

export interface BornesLoyer {
  marche: number;
  max: number;
  /** Pourquoi on ne peut pas aller plus haut. */
  raison: string | null;
}

export function bornesLoyer(e: Partie, b: Bien, meuble: boolean): BornesLoyer {
  const f = e.fiches[b.id];
  const monde = mondeDe(e);
  const v = VILLES[f.traits.ville];
  const marche = Math.round(loyerMarche(f.traits, monde, meuble));
  let max = Math.round(marche * 1.35);
  let raison: string | null = null;
  const plafond = plafondLoyer(f.traits, monde, meuble);
  if (plafond != null && plafond < max) {
    max = plafond;
    raison = `Loyer plafonné ${v.a}`;
  }
  if (v.tendue && estLogement(f.traits.sorte) && f.dernierLoyer != null) {
    const borne = Math.round(
      f.dernierLoyer * (f.usage === "meuble" || !meuble ? 1 : 1.14)
    );
    if (borne < max) {
      max = borne;
      raison = "Zone tendue : pas plus que le locataire précédent, sauf gros travaux";
    }
  }
  return { marche, max, raison };
}

/** Part des mois où un dossier arrive, à ce loyer. */
export function chanceLouer(e: Partie, b: Bien, loyer: number, meuble: boolean): number {
  const f = e.fiches[b.id];
  const v = VILLES[f.traits.ville];
  const marche = loyerMarche(f.traits, mondeDe(e), meuble);
  const prix = Math.exp(-6.5 * (loyer / marche - 1));
  const quartier = 0.86 + f.traits.situation * 0.07;
  const base = estLogement(f.traits.sorte) ? tension(v) : 0.34 + tension(v) * 0.3;
  return Math.max(0.03, Math.min(0.97, base * prix * quartier));
}
/** « moins d'un mois », « deux à trois mois ». */
export function delaiLouer(p: number): string {
  if (p > 0.8) return "moins d'un mois";
  if (p > 0.55) return "un à deux mois";
  if (p > 0.33) return "deux à trois mois";
  if (p > 0.18) return "quatre à six mois";
  return "plus de six mois";
}

/* ── Le bail ──────────────────────────────────────────────────────────────── */

export function installer(e: Partie, b: Bien, c: Candidat, h: Tirage) {
  const f = e.fiches[b.id];
  const monde = mondeDe(e);
  const jour = ajouterMois(jourDe(e), 1);
  const loyer = f.demande ?? Math.round(loyerMarche(f.traits, monde, f.usage === "meuble"));
  const logement = estLogement(f.traits.sorte);
  f.locataire = {
    ...c,
    entree: e.mois + 1,
    soin: h.entre(0.25, 1),
    envie: 66,
    du: 0,
    impaye: 0,
    procedure: null,
    couvert:
      c.garantie === "visale" ||
      (f.gli && assurable(c, loyer + provisionsDe(f.traits, monde))),
  } satisfies Locataire;
  f.vacantDepuis = null;
  f.dernierLoyer = loyer;
  b.actuellement_loue = true;
  b.location_meublee = logement && f.usage === "meuble";
  b.type_location_meublee = b.location_meublee ? "longue_duree" : null;
  b.loyer_mensuel = loyer;
  b.charges_recuperables_mensuelles = provisionsDe(f.traits, monde);
  b.bail_locataire = c.nom;
  b.bail_debut = jour;
  b.bail_fin = logement
    ? ajouterJours(ajouterMois(jour, b.location_meublee ? 12 : 36), -1)
    : null;
  b.bail_depot = logement ? loyer * (b.location_meublee ? 2 : 1) : null;
  if (f.agence) {
    payer(e, b, "gestion", loyer * 0.8, "Honoraires de mise en location");
  }
}

export function liberer(e: Partie, b: Bien) {
  const f = e.fiches[b.id];
  f.locataire = null;
  f.vacantDepuis = e.mois;
  b.actuellement_loue = false;
  b.bail_locataire = null;
  b.bail_debut = null;
  b.bail_fin = null;
  b.bail_depot = null;
}

/** Met en location à partir de ce mois-ci. */
export function proposer(e: Partie, b: Bien, usage: Extract<Usage, "nu" | "meuble">, loyer: number) {
  const f = e.fiches[b.id];
  f.usage = usage;
  f.demande = Math.round(loyer);
  f.vacantDepuis ??= e.mois;
}

export const peutLouer = (e: Partie, b: Bien): string | null => {
  const f = e.fiches[b.id];
  if (f.chantier) return "Un chantier est en cours";
  if (f.cession) return "Le bien est vendu, l'acte se prépare";
  if (!louable(f.traits.dpe, jourDe(e)))
    return `Classé ${f.traits.dpe} : interdit à la location`;
  const bloque = f.defauts.find((d) => d === "electricite" || d === "merule");
  if (bloque)
    return bloque === "merule"
      ? "La mérule est à traiter avant de louer"
      : "L'électricité est à refaire avant de louer";
  return null;
};

/* ── Encaisser ────────────────────────────────────────────────────────────── */

/** Le loyer du mois : dû, et reçu ou non. */
export function pointer(e: Partie, b: Bien, recu: boolean) {
  const f = e.fiches[b.id];
  const loyer = Math.round((b.loyer_mensuel ?? 0) * f.part);
  const charges = Math.round((b.charges_recuperables_mensuelles ?? 0) * f.part);
  const jour = jourDe(e);
  e.suivi.loyers.push({
    id: numero(e),
    bien_id: b.id,
    mois: jour,
    loyer,
    charges,
    recu: recu ? loyer + charges : 0,
    recu_le: recu ? `${jour.slice(0, 8)}05` : null,
  });
  if (recu) bouger(e, "loyer", loyer + charges, b.id);
  else f.locataire!.du += loyer + charges;
}

/** Un rattrapage : les plus vieux loyers d'abord. */
export function encaisser(e: Partie, b: Bien, montant: number) {
  let reste = Math.round(montant);
  const jour = `${jourDe(e).slice(0, 8)}20`;
  e.suivi.loyers = e.suivi.loyers.map((l) => {
    if (reste <= 0 || l.bien_id !== b.id) return l;
    const du = resteDu(l);
    if (!du) return l;
    const part = Math.min(du, reste);
    reste -= part;
    return { ...l, recu: l.recu + part, recu_le: jour };
  });
  const f = e.fiches[b.id];
  if (f.locataire) f.locataire.du = Math.max(0, f.locataire.du - Math.round(montant));
  bouger(e, "loyer", Math.round(montant), b.id);
}

/** Les loyers que personne ne paiera plus : le suivi garde la trace, pas l'attente. */
export function abandonner(e: Partie, b: Bien) {
  const f = e.fiches[b.id];
  if (f.locataire) f.locataire.du = 0;
  dire(e, {
    objet: "courrier",
    titre: "Loyers perdus",
    detail: b.nom ?? undefined,
    bienId: b.id,
    poids: 2,
  });
}
