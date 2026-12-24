import { budget, reserve, revenus } from "./budget";
import { trajet } from "./lieux";
import { LIBELLE_SORTE } from "./logement";
import { mensualites, type Partie } from "./etat";

/*
  Le temps et la tranquillité, à côté de l'argent. Chaque chiffre se détaille :
  ce qui le fait monter, ce qui le fait baisser.
*/

export interface Ligne {
  libelle: string;
  valeur: number;
}

/** Heures à soi dans le mois. */
export function detailHeures(e: Partie): Ligne[] {
  const { moi } = e;
  const l: Ligne[] = [{ libelle: "Après le travail et la maison", valeur: moi.heures }];
  const ajouter = (libelle: string, valeur: number) => {
    if (Math.round(valeur) !== 0) l.push({ libelle, valeur: Math.round(valeur) });
  };
  if (moi.travail.contrat === "chomage" || moi.travail.contrat === "arret") {
    ajouter("Sans emploi du temps", 60);
  } else if (moi.travail.contrat === "retraite") {
    ajouter("À la retraite", 110);
  } else if (moi.travail.temps < 1) {
    ajouter(
      moi.travail.temps === 0.8 ? "Un jour de moins par semaine" : "Deux jours de moins",
      (1 - moi.travail.temps) * 152
    );
  }
  const partage = moi.conjoint ? 0.65 : 1;
  const enfants = moi.enfants.reduce((s, n) => {
    const age = (e.mois - n) / 12;
    if (age < 0 || age >= 18) return s;
    return s + (age < 3 ? 20 : age < 10 ? 11 : 5);
  }, 0);
  ajouter("Les enfants", -enfants * partage);
  if (moi.formation != null) ajouter("La formation", -12);
  for (const d of e.dettes) if (d.heures) ajouter(d.libelle, -d.heures);
  for (const b of e.biens) {
    const f = e.fiches[b.id];
    if (f.usage === "habite" && !f.chantier) continue;
    let h = f.usage === "habite" ? 0 : f.agence ? 0.5 : 1.4;
    if (f.usage === "sejours") h = f.agence ? 2 : 11;
    if (!f.agence) h += trajet(moi.ville, f.traits.ville) / 7;
    if (f.demande != null && !f.locataire && !f.chantier) h += f.agence ? 0.5 : 3.5;
    if (f.locataire?.impaye) h += f.agence ? 1 : 3;
    if (f.chantier) h += moi.bricoleur ? 24 : 5;
    ajouter(b.nom ?? LIBELLE_SORTE[f.traits.sorte], -Math.max(1, h));
  }
  if (e.achat) ajouter("L'achat en cours", -4);
  if (e.temps.enPlus) ajouter("Visites et démarches", -e.temps.enPlus);
  return l;
}
const somme = (l: Ligne[]) => l.reduce((s, x) => s + x.valeur, 0);
export const heuresDe = (e: Partie) => somme(detailHeures(e));
/** Ce que les biens prennent, à eux seuls. */
export function heuresBiens(e: Partie): number {
  const noms = new Set(e.biens.map((b) => b.nom));
  return -detailHeures(e)
    .filter(
      (l) =>
        noms.has(l.libelle) ||
        l.libelle === "L'achat en cours" ||
        l.libelle === "Visites et démarches"
    )
    .reduce((s, l) => s + l.valeur, 0);
}

/** Surface qu'il faudrait au foyer, d'après sa taille. */
export function surfaceVoulue(e: Partie): number {
  const enfants = e.moi.enfants.filter(
    (n) => n <= e.mois && e.mois - n < 19 * 12
  ).length;
  return 24 + (e.moi.conjoint ? 14 : 0) + enfants * 15;
}
export function surfaceToit(e: Partie): number {
  const t = e.toit;
  if (t.mode === "locataire") return t.surface;
  return e.fiches[t.bienId]?.traits.surface ?? 0;
}

/** Vers quoi la tranquillité tend, de 0 à 100. */
export function detailTranquillite(e: Partie, heures = e.heures): Ligne[] {
  const l: Ligne[] = [{ libelle: "D'ordinaire", valeur: 66 }];
  const ajouter = (libelle: string, valeur: number) => {
    if (Math.round(valeur) !== 0) l.push({ libelle, valeur: Math.round(valeur) });
  };
  const r = reserve(e);
  if (e.compte < 0) ajouter("Le compte est à découvert", -30);
  else if (r < 1) ajouter("Moins d'un mois devant vous", -20);
  else if (r < 3) ajouter("Moins de trois mois devant vous", -9);
  else if (r >= 12) ajouter("Un an devant vous", 11);
  else if (r >= 6) ajouter("Six mois devant vous", 6);
  if (budget(e).reste < -50) ajouter("Chaque mois finit plus bas", -8);
  const effort = mensualites(e) / Math.max(1, revenus(e));
  if (effort > 0.45) ajouter("Les mensualités pèsent lourd", -9);
  else if (effort > 0.33) ajouter("Les mensualités pèsent", -4);
  const impayes = e.biens.filter((b) => e.fiches[b.id].locataire?.impaye).length;
  if (impayes) ajouter(impayes > 1 ? "Des loyers impayés" : "Un loyer impayé", -7 * impayes);
  const { contrat } = e.moi.travail;
  if (contrat === "chomage") ajouter("Sans emploi", -15);
  if (contrat === "essai") ajouter("Période d'essai", -4);
  if (contrat === "arret") ajouter("En arrêt", -6);
  if (e.moi.conjoint?.contrat === "chomage")
    ajouter(`${e.moi.conjoint.prenom} sans emploi`, -8);
  if (heures < 12) ajouter("Plus une heure à vous", -16);
  else if (heures < 25) ajouter("Peu d'heures à vous", -7);
  else if (heures > 70) ajouter("Du temps", 6);
  if (e.moi.train === "serre") ajouter("Un budget serré", -6);
  if (e.moi.train === "aise") ajouter("Une vie à l'aise", 6);
  if (e.toit.mode === "chez-soi") ajouter("Chez vous", 5);
  const manque = 1 - surfaceToit(e) / surfaceVoulue(e);
  if (manque > 0.12) ajouter("À l'étroit", -Math.min(12, manque * 34));
  if (e.biens.some((b) => e.fiches[b.id].chantier)) ajouter("Un chantier en cours", -3);
  for (const h of e.humeurs) ajouter(h.libelle, h.valeur);
  return l;
}
export const tranquilliteVisee = (e: Partie, heures = e.heures) =>
  Math.max(0, Math.min(100, somme(detailTranquillite(e, heures))));

export function direTranquillite(v: number): string {
  if (v >= 80) return "Au calme";
  if (v >= 62) return "Tranquille";
  if (v >= 45) return "Ça va";
  if (v >= 28) return "Sous tension";
  return "À bout";
}

/* ── Le mur ───────────────────────────────────────────────────────────────── */

const UNITES = [500, 1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000, 200_000];
/** La valeur des biens en pierres : la plus petite unité qui tient en six rangs, et ce qui reste dû. */
export function enPierres(valeur: number, dette: number) {
  const unite = UNITES.find((u) => valeur / u <= 54) ?? UNITES[UNITES.length - 1];
  const total = Math.round(valeur / unite);
  if (total < 1) return null;
  const dues = Math.max(0, Math.min(total, Math.round(dette / unite)));
  return { unite, payees: total - dues, dues };
}
