import type { Bien, TypeLocationMeublee } from "./types";
import { bienVierge } from "./bien";
import { parseMontant } from "./format";
import { creditAnnee } from "./suivi";
import { fiscalAnnee, PROFIL_VIDE, type VueFoncier, type VueMeuble } from "./moteur/fiscal";
import { DERNIER_MILLESIME, type Millesime } from "./moteur/millesimes";

/*
  Simulation publique d'un achat : une première année pleine, avec le moteur de
  l'espace connecté. Pur, sans React.
*/

/** Trois familles, parce que la fiscalité ne distingue que ces trois cas. */
export type Famille = "stationnement" | "appartement" | "meuble";

export interface Saisie {
  famille: Famille;
  prix: string;
  frais: string;
  loyer: string;
  /** Mois sans loyer dans l'année. */
  vacance: string;
  taxe_fonciere: string;
  copropriete: string;
  assurance: string;
  entretien: string;
  credit: boolean;
  credit_montant: string;
  credit_taux: string;
  credit_duree: string;
  credit_assurance: string;
  tmi: string;
  mobilier: string;
  type_meuble: TypeLocationMeublee;
}

export const SAISIE_VIDE: Saisie = {
  famille: "stationnement",
  prix: "",
  frais: "",
  loyer: "",
  vacance: "1",
  taxe_fonciere: "",
  copropriete: "",
  assurance: "",
  entretien: "",
  credit: false,
  credit_montant: "",
  credit_taux: "",
  credit_duree: "",
  credit_assurance: "",
  tmi: "0.3",
  mobilier: "",
  type_meuble: "longue_duree",
};

/** null si vide, invalide ou négatif. */
export function nombre(s: string): number | null {
  const v = parseMontant(s);
  return v == null || Number.isNaN(v) || v < 0 ? null : v;
}

function bienSimule(s: Saisie, annee: number): Bien {
  const meuble = s.famille === "meuble";
  const vacance = Math.min(12, nombre(s.vacance) ?? 0);
  const duree = nombre(s.credit_duree);
  return bienVierge({
    nom: "Simulation",
    type: s.famille === "stationnement" ? "parking" : "appartement",
    location_meublee: meuble,
    prix_achat: nombre(s.prix),
    frais_notaire: nombre(s.frais),
    loyer_mensuel: ((nombre(s.loyer) ?? 0) * (12 - vacance)) / 12,
    taxe_fonciere: nombre(s.taxe_fonciere),
    charges_copro_annuelles: nombre(s.copropriete),
    assurance_pno_annuelle: nombre(s.assurance),
    travaux_annuels: nombre(s.entretien),
    credit: s.credit,
    credit_montant: nombre(s.credit_montant),
    credit_taux: nombre(s.credit_taux),
    credit_duree_mois: duree ? Math.round(duree * 12) : null,
    credit_assurance_annuelle: nombre(s.credit_assurance),
    // Douze échéances dans l'année simulée.
    credit_date_debut: `${annee}-01-05`,
    type_location_meublee: meuble ? s.type_meuble : null,
    valeur_mobilier: meuble ? nombre(s.mobilier) : null,
  });
}

export interface ResultatSimulation {
  annee: number;
  cout: number;
  loyers: number;
  charges: number;
  interets: number;
  capital: number;
  /** Prêt annoncé mais montant, taux ou durée manquants : rien n'est compté. */
  pretIncomplet: boolean;
  /** Impôt et prélèvements de l'année ; null : régime fermé ou tranche inconnue. */
  impotMicro: number | null;
  impotReel: number | null;
  microFerme: string | null;
  rendementBrut: number;
  foncier: VueFoncier | null;
  meuble: VueMeuble | null;
}

/** null tant qu'il manque le prix ou le loyer. */
export function simuler(
  s: Saisie,
  m: Millesime = DERNIER_MILLESIME
): ResultatSimulation | null {
  const prix = nombre(s.prix);
  const loyer = nombre(s.loyer);
  if (!prix || !loyer) return null;
  const { annee } = m;
  const jour = `${annee}-12-31`;
  const bien = bienSimule(s, annee);
  const f = fiscalAnnee({
    biens: [bien],
    suivi: { loyers: [], depenses: [] },
    profil: {
      ...PROFIL_VIDE,
      user_id: "",
      tmi: s.tmi === "" ? null : Number(s.tmi),
    },
    annee,
    jour,
    m,
  });
  const vue = f.foncier ?? f.meuble;
  const credit = creditAnnee(bien, annee, jour);
  const cout = prix + (nombre(s.frais) ?? 0);
  // Le forfait de 20 € par local est une déduction, pas une dépense.
  const charges = Math.round(
    [
      bien.taxe_fonciere,
      bien.charges_copro_annuelles,
      bien.assurance_pno_annuelle,
      bien.travaux_annuels,
    ].reduce<number>((t, v) => t + (v ?? 0), 0)
  );
  return {
    annee,
    cout,
    loyers: Math.round((bien.loyer_mensuel ?? 0) * 12),
    charges,
    interets: credit ? Math.round(credit.interets + credit.assurance) : 0,
    capital: Math.round(credit?.capital ?? 0),
    pretIncomplet: credit == null,
    impotMicro: vue && !vue.microFerme ? vue.micro.total : null,
    impotReel: vue ? vue.reel.total : null,
    microFerme: vue?.microFerme ?? null,
    rendementBrut: ((loyer * 12) / cout) * 100,
    foncier: f.foncier,
    meuble: f.meuble,
  };
}
