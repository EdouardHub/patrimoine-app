import type { Bien } from "@/lib/types";
import { anneesRevolues } from "@/lib/dates";
import { formatEuros } from "@/lib/format";
import { calculerPlusValue, type ResultatPlusValue } from "@/lib/moteur/plusvalue";
import {
  bouger,
  dire,
  jourDe,
  mondeDe,
  restantDu,
  valeurBien,
  type Partie,
} from "./etat";
import { tension, VILLES } from "./lieux";
import { loyerMarche, provisionsDe, type Traits } from "./logement";

/*
  Vendre : le prix, ce que la banque et l'impôt reprennent, ce qui reste. La
  plus-value est celle du moteur de « Mes biens ».
*/

/** Honoraires d'agence, à la charge du vendeur. */
export const HONORAIRES = 0.035;
/** Un logement vendu avec son locataire se paie moins cher. */
export const DECOTE_OCCUPE = 0.1;

export interface Decompte {
  prix: number;
  honoraires: number;
  impot: number;
  plusValue: ResultatPlusValue | null;
  restant: number;
  penalites: number;
  net: number;
}

/** Trois pour cent du restant, ou six mois d'intérêts si c'est moins. */
export function penalites(b: Bien, restant: number): number {
  const semestre = (restant * (b.credit_taux ?? 0)) / 100 / 2;
  return Math.round(Math.min(restant * 0.03, semestre));
}

export function decompte(e: Partie, b: Bien, prix: number): Decompte {
  const f = e.fiches[b.id];
  const jour = jourDe(e);
  const mien = Math.round(prix * f.part);
  const honoraires = Math.round(mien * HONORAIRES);
  const restant = Math.round(restantDu(b, jour));
  const pv =
    f.usage === "habite"
      ? null
      : calculerPlusValue({
          prixCession: mien - honoraires,
          prixAcquisition: b.prix_achat ?? 0,
          fraisAcquisitionReels: b.frais_notaire,
          acquisitionTitreOnereux: b.mode_acquisition === "achat",
          anneesDetention: b.date_achat ? anneesRevolues(b.date_achat, jour) : 0,
          appliquerForfaitTravaux: true,
          amortissementsReintegres: f.amorti,
        });
  const impot = pv?.impotTotal ?? 0;
  const ira = penalites(b, restant);
  return {
    prix: mien,
    honoraires,
    impot,
    plusValue: pv,
    restant,
    penalites: ira,
    net: mien - honoraires - impot - restant - ira,
  };
}

/** Prix auquel il partirait en quelques mois. */
export function prixMarche(e: Partie, b: Bien): number {
  const f = e.fiches[b.id];
  const occupe = f.locataire && b.type === "appartement";
  return Math.round(
    (valeurBien(e, b) / f.part) * (occupe ? 1 - DECOTE_OCCUPE : 1)
  );
}

/** Chance qu'un acheteur se présente ce mois-ci, à ce prix. */
export function chanceVendre(e: Partie, b: Bien, prix: number): number {
  const monde = mondeDe(e);
  const v = VILLES[e.fiches[b.id].traits.ville];
  const climat = { calme: 1, elan: 1.45, taux: 0.75, repli: 0.55 }[monde.phase];
  const ecart = prix / prixMarche(e, b) - 1;
  return Math.max(
    0.01,
    Math.min(0.85, 0.3 * climat * (0.55 + tension(v) * 0.6) * Math.exp(-13 * ecart))
  );
}

/** Se reloger en location, quand on quitte un logement à soi. */
export function seReloger(e: Partie, ville: Partie["moi"]["ville"], surface: number) {
  const traits: Traits = {
    ville,
    sorte: surface < 30 ? "studio" : surface < 50 ? "t2" : surface < 72 ? "t3" : "t4",
    surface,
    situation: 2,
    epoque: "annees-80",
    etage: 2,
    dpe: "D",
    etat: 2,
    atout: null,
    copro: { sante: 60, charges: 14, ascenseur: false },
  };
  const monde = mondeDe(e);
  e.toit = {
    mode: "locataire",
    ville,
    surface,
    loyer:
      Math.round((loyerMarche(traits, monde) + provisionsDe(traits, monde)) / 5) * 5,
  };
}

export function vendre(e: Partie, b: Bien, prix: number, forcee = false) {
  const f = e.fiches[b.id];
  const d = decompte(e, b, prix);
  bouger(e, "vente", d.net, b.id);
  dire(e, {
    objet: "cles",
    titre: `${b.nom} : ${forcee ? "vente forcée" : "c'est vendu"}`,
    detail: `${formatEuros(d.prix)}, ${
      d.net >= 0 ? `il en reste ${formatEuros(d.net)}` : `il manque ${formatEuros(-d.net)} pour solder le prêt`
    }`,
    bienId: b.id,
    poids: 3,
  });
  const jour = jourDe(e);
  e.anciens.push({
    ...b,
    actuellement_loue: false,
    credit_crd: b.credit ? 0 : b.credit_crd,
    credit_crd_date: b.credit ? jour : b.credit_crd_date,
    venduLe: jour,
    venduA: d.prix,
  });
  e.biens = e.biens.filter((x) => x.id !== b.id);
  if (e.toit.mode === "chez-soi" && e.toit.bienId === b.id) {
    seReloger(e, f.traits.ville, Math.min(80, f.traits.surface));
  }
  return d;
}
