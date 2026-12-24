import type { Bien, ChoixRegime, Profil } from "../types";
import { anneeDe } from "../dates";
import { familleFiscale } from "./famille";
import {
  foncierDuFoyer,
  PROFIL_VIDE,
  type ChargeFiscale,
  type FiscalAnnee,
  type LigneFiscale,
  type Regime,
  type VueRegimes,
} from "./fiscal";
import { ENGAGEMENT_REEL_ANS, type Millesime } from "./millesimes";

/*
  Le régime du foyer est-il renseigné, et tient-il ? Un choix qui tient ne donne
  rien à dire. On ne parle que d'un choix absent, impossible, ou qui coûte.

  Quand change-t-on ?
  - Location nue : l'option pour le réel se prend en déposant la 2044 avec la
    déclaration de l'année elle-même, pour trois ans. Ensuite le retour au micro
    est libre (BOI-RFPI-DECLA-10, § 210 à 250).
  - Location meublée : l'option se prend dans le délai de déclaration de l'année
    PRÉCÉDENTE, la renonciation dans celui de la liasse, plus court (début mai).
    L'option vaut un an, reconduite tacitement (BOI-BIC-DECLA-10-30, § 10, 80,
    110 et 130). La première année d'activité fait exception (§ 50).
*/

/** Écart annuel sous lequel changer de régime n'en vaut pas la peine. */
export const SEUIL_ECART = 100;
/** Passer un meublé au réel, c'est tenir une liasse : l'écart doit la payer. Choix de l'application, pas une règle. */
export const SEUIL_ECART_LIASSE = 400;

export type AvisRegime =
  /** Jamais renseigné. */
  | { cas: "inconnu" }
  /** Première déclaration à venir. null : l'année ne se juge pas encore, ou il manque de quoi. */
  | {
      cas: "a_choisir";
      conseil: Regime | null;
      ecart: number | null;
      manque?: Manque | null;
    }
  /** Micro renseigné, mais fermé au foyer. */
  | { cas: "impose"; motif: string }
  /** Le micro coûterait moins, mais l'option court encore. */
  | { cas: "engage"; jusqua: number }
  | {
      cas: "a_revoir";
      vers: Regime;
      /** Ce que coûte le régime actuel, par an. */
      ecart: number;
      /** Première année de revenus que le changement peut toucher. */
      effet: number;
      /** Location nue vers le réel : écart cumulé sur l'engagement, hors gros travaux ensuite. */
      surTroisAns: number | null;
    }
  /** Rien à dire. `manque` : le choix n'a pas pu être vérifié. */
  | { cas: "tient"; manque?: Manque | null };

/** Ce qui empêche de juger. */
export type Manque = "tranche" | "charges";

export interface AvisFoyer {
  foncier: AvisRegime | null;
  meuble: AvisRegime | null;
}

/** Ce qui ne revient pas chaque année. */
const PONCTUELS = new Set<ChargeFiscale["cle"]>([
  "travaux",
  "travaux_energie",
  "non_recuperees",
  "eviction",
  "regularisation",
]);

/**
 * La même année sans rien d'exceptionnel : ce que vaudra le réel ensuite. La
 * copropriété y compte pour sa part non récupérable, une fois déduite la
 * régularisation qui suit chaque année de provisions.
 */
function anneeOrdinaire(l: LigneFiscale): LigneFiscale {
  const charges = l.charges
    .filter((c) => !PONCTUELS.has(c.cle))
    .map((c) =>
      c.cle === "copropriete" && l.coproBrute
        ? { ...c, montant: Math.max(0, c.montant - l.provisions) }
        : c
    );
  const totalCharges =
    charges.reduce((s, c) => s + c.montant, 0) + l.travauxOrdinaires;
  return {
    ...l,
    autresRecettes: 0,
    recettes: l.loyers,
    charges,
    totalCharges,
    energieEligible: 0,
    resultat: l.loyers - totalCharges - l.interets,
  };
}

/** Charges absentes, ou taxe foncière oubliée : le réel paraîtrait trop cher. */
const sansCharges = (v: VueRegimes) =>
  v.lignes.some(
    (l) => l.taxeManquante || !l.charges.some((c) => c.cle !== "forfait")
  );

export function avisRegimes(entree: {
  f: FiscalAnnee;
  profil: Profil | null;
  biens: Bien[];
  jour: string;
  m: Millesime;
}): AvisFoyer {
  const { f, biens, jour, m } = entree;
  const profil = entree.profil ?? PROFIL_VIDE;
  const { annee } = f;
  // Avant l'automne, l'année est trop incomplète pour juger ; après la campagne
  // de déclaration, elle ne se change plus.
  const jugeable = jour >= `${annee}-10-01` && jour <= `${annee + 1}-06-15`;

  function avis(
    v: VueRegimes | null,
    choix: ChoixRegime | null,
    depuis: number | null,
    garde: number | null,
    juger: (ecart: number, choix: ChoixRegime) => AvisRegime
  ): AvisRegime | null {
    if (!v) return null;
    if (v.microFerme) {
      return choix === "micro"
        ? { cas: "impose", motif: v.microFerme }
        : { cas: "tient" };
    }
    if (choix === null) return { cas: "inconnu" };
    // Changement déjà décidé, il prend effet plus tard.
    if (depuis != null && depuis > annee) return { cas: "tient" };
    const manque =
      v.ecart == null ? "tranche" : sansCharges(v) ? "charges" : null;
    // Des charges inconnues ne peuvent que rendre le réel plus intéressant : un
    // micro déjà trop cher le reste, tout autre verdict attend.
    const aveugle =
      v.ecart == null ||
      (manque === "charges" && !(choix === "micro" && v.ecart > 0));
    if (!jugeable || aveugle) {
      const motif = jugeable ? manque : null;
      return choix === "aucun"
        ? { cas: "a_choisir", conseil: null, ecart: null, manque: motif }
        : { cas: "tient", manque: motif };
    }
    const a = juger(v.ecart!, choix);
    // Gardé en connaissance de cause : on n'y revient pas cette année.
    return a.cas === "a_revoir" && garde != null && garde >= annee
      ? { cas: "tient" }
      : a;
  }

  const foncier = avis(
    f.foncier,
    profil.regime_foncier,
    profil.regime_foncier_depuis,
    profil.regime_foncier_garde,
    (ecart, choix) => {
      const ensuite = foncierDuFoyer(
        f.foncier!.lignes.map(anneeOrdinaire),
        profil,
        m
      ).ecart;
      const surTroisAns = ecart + (ENGAGEMENT_REEL_ANS - 1) * (ensuite ?? 0);
      const reelGagne = ecart >= SEUIL_ECART && surTroisAns >= SEUIL_ECART;
      if (choix === "aucun") {
        return { cas: "a_choisir", conseil: reelGagne ? "reel" : "micro", ecart };
      }
      if (choix === "micro") {
        return reelGagne
          ? { cas: "a_revoir", vers: "reel", ecart, effet: annee, surTroisAns }
          : { cas: "tient" };
      }
      if (ecart > -SEUIL_ECART) return { cas: "tient" };
      const depuis = profil.regime_foncier_depuis;
      const jusqua = depuis == null ? null : depuis + ENGAGEMENT_REEL_ANS - 1;
      if (jusqua != null && jusqua >= annee) return { cas: "engage", jusqua };
      return {
        cas: "a_revoir",
        vers: "micro",
        ecart: -ecart,
        effet: annee,
        surTroisAns: null,
      };
    }
  );

  const meuble = avis(
    f.meuble,
    profil.regime_meuble,
    profil.regime_meuble_depuis,
    profil.regime_meuble_garde,
    (ecart, choix) => {
      if (choix === "aucun") {
        return {
          cas: "a_choisir",
          conseil: ecart >= SEUIL_ECART_LIASSE ? "reel" : "micro",
          ecart,
        };
      }
      const reel = choix === "reel";
      const tient = reel ? ecart > -SEUIL_ECART : ecart < SEUIL_ECART_LIASSE;
      // Passé fin avril, la renonciation attend l'année suivante.
      if (tient || (reel && jour > `${annee + 1}-04-30`)) return { cas: "tient" };
      return {
        cas: "a_revoir",
        vers: reel ? "micro" : "reel",
        ecart: Math.abs(ecart),
        effet: premiereAnnee(biens) === annee ? annee : annee + 1,
        surTroisAns: null,
      };
    }
  );

  return { foncier, meuble };
}

/** Année où l'activité de location meublée a commencé, d'après les fiches. */
function premiereAnnee(biens: Bien[]): number | null {
  const debuts = biens
    .filter((b) => familleFiscale(b) === "meuble")
    .map((b) => b.date_achat ?? b.bail_debut);
  if (!debuts.length || debuts.some((d) => d == null)) return null;
  return Math.min(...(debuts as string[]).map(anneeDe));
}

export type Categorie = "foncier" | "meuble";

export const NOM_REGIME: Record<Categorie, Record<Regime, string>> = {
  foncier: { micro: "Micro-foncier", reel: "Réel" },
  meuble: { micro: "Micro-BIC", reel: "Réel" },
};
export const NOM_CATEGORIE: Record<Categorie, string> = {
  foncier: "Location nue",
  meuble: "Location meublée",
};
