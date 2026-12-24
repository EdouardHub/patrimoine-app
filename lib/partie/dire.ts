import type { Bien } from "@/lib/types";
import { ajouterMois } from "@/lib/dates";
import { formatEuros } from "@/lib/format";
import { mondeDe, type Contrat, type Partie } from "./etat";
import { provisionsDe } from "./logement";
import { DEBUT } from "./monde";

/* Les mots de l'écran : dates, états, situations. */

const enMois = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString("fr-FR", { timeZone: "UTC", ...o });

/** « mars 2029 ». */
export const moisEnMots = (mois: number) =>
  enMois(ajouterMois(DEBUT, mois), { month: "long", year: "numeric" });
/** « mars », ou « mars 2030 » si ce n'est pas l'année en cours. */
export function moisBref(mois: number, depuis: number): string {
  const jour = ajouterMois(DEBUT, mois);
  const memeAnnee = jour.slice(0, 4) === ajouterMois(DEBUT, depuis).slice(0, 4);
  return enMois(jour, memeAnnee ? { month: "long" } : { month: "long", year: "numeric" });
}
export const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** « 3 ans et 2 mois », « 5 mois ». */
export function duree(mois: number): string {
  const ans = Math.floor(mois / 12);
  const reste = mois % 12;
  if (!ans) return `${reste} mois`;
  const a = `${ans} an${ans > 1 ? "s" : ""}`;
  return reste ? `${a} et ${reste} mois` : a;
}

export const CONTRATS: Record<Contrat, string> = {
  titulaire: "titulaire",
  cdi: "en CDI",
  essai: "en période d'essai",
  independant: "à son compte",
  chomage: "sans emploi",
  arret: "en arrêt",
  retraite: "à la retraite",
};

export interface EtatBien {
  mot: string;
  /** Quelqu'un y dort : les fenêtres s'allument. */
  allume: boolean;
  ton: "calme" | "attente" | "souci";
}

/** L'état d'un bien en quelques mots, pour son étiquette. */
export function etatBien(e: Partie, b: Bien): EtatBien {
  const f = e.fiches[b.id];
  const loyer = () => formatEuros(b.loyer_mensuel ?? 0);
  if (f.cession)
    return { mot: `Vendu, acte en ${moisBref(f.cession.acte, e.mois)}`, allume: !!f.locataire, ton: "calme" };
  if (f.chantier)
    return { mot: `Travaux jusqu'en ${moisBref(f.chantier.fin, e.mois)}`, allume: false, ton: "attente" };
  if (f.usage === "habite") return { mot: "Chez vous", allume: true, ton: "calme" };
  if (f.locataire) {
    if (f.locataire.impaye > 0 && !f.locataire.couvert)
      return { mot: "Loyer impayé", allume: true, ton: "souci" };
    return { mot: `Loué ${loyer()}`, allume: f.locataire.entree <= e.mois, ton: "calme" };
  }
  if (f.usage === "sejours") return { mot: "Loué à la semaine", allume: true, ton: "calme" };
  if (f.vente)
    return { mot: `En vente ${formatEuros(f.vente.prix)}`, allume: false, ton: "attente" };
  if (f.demande != null) {
    const vide = e.mois - (f.vacantDepuis ?? e.mois);
    return {
      mot: vide > 1 ? `Vacant depuis ${vide} mois` : "À louer",
      allume: false,
      ton: vide > 3 ? "souci" : "attente",
    };
  }
  return { mot: "Vide", allume: false, ton: "attente" };
}

/** Loyer charges comprises qu'un locataire verse. */
export const loyerCC = (e: Partie, b: Bien) =>
  (b.loyer_mensuel ?? 0) +
  (b.charges_recuperables_mensuelles ?? provisionsDe(e.fiches[b.id].traits, mondeDe(e)));
