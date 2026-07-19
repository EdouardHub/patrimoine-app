import type { Bien, BpEtatLogement, BpNiveauLoyer } from "../types";

/*
  Statut du bailleur privé — art. 47, loi n° 2026-103 du 19/02/2026 (LF 2026).
  Amortissement en location NUE pour les acquisitions du 21/02/2026 au
  31/12/2028. Paramètres DÉFINITIFS (aucun décret attendu : confirmation
  ministérielle du 20/03/2026). Référentiel : docs/fiscalite-appartement-nu.md
  §10 bis, vérifié en ligne le 19/07/2026.

  Module pur, imports relatifs uniquement : compilable seul pour les tests
  node hors Next (même doctrine que comparateur.ts).
*/

export const BP_DEBUT_FENETRE = "2026-02-21"; // lendemain de la publication au JO
export const BP_FIN_FENETRE = "2028-12-31";
export const BP_BASE_AMORTISSABLE = 0.8; // part foncière exclue forfaitairement à 20 %
export const BP_ENGAGEMENT_ANS = 9;
const TAUX_PS = 0.172;

/** Taux annuels d'amortissement (art. 47 LF 2026). */
export const BP_TAUX: Record<BpEtatLogement, Record<BpNiveauLoyer, number>> = {
  neuf: { intermediaire: 0.035, social: 0.045, tres_social: 0.055 },
  ancien_rehabilite: { intermediaire: 0.03, social: 0.035, tres_social: 0.04 },
};

/** Plafonds annuels de déduction (confirmés, définitifs). */
export const BP_PLAFONDS: Record<
  BpEtatLogement,
  Record<BpNiveauLoyer, number>
> = {
  neuf: { intermediaire: 8_000, social: 10_000, tres_social: 12_000 },
  ancien_rehabilite: {
    intermediaire: 10_700,
    social: 10_700,
    tres_social: 10_700,
  },
};

export interface EligibiliteBailleurPrive {
  /** L'utilisateur a déclaré le statut sur ce bien (dispositif_fiscal). */
  opte: boolean;
  /** Toutes les conditions détectables sont réunies. */
  eligible: boolean;
  /** Conditions manquantes ou non renseignées (libellés courts). */
  motifs: string[];
  /** Acquisition dans la fenêtre 21/02/2026 - 31/12/2028 ; null si date inconnue. */
  fenetre: boolean | null;
}

/**
 * Éligibilité détectable sur les champs saisis. Les conditions invérifiables
 * ici (plafonds de loyers et de ressources du locataire, immeuble collectif
 * au sens strict, location hors famille) restent à la charge de l'utilisateur
 * et sont rappelées dans les textes, jamais présumées.
 */
export function eligibiliteBailleurPrive(bien: Bien): EligibiliteBailleurPrive {
  const opte = bien.dispositif_fiscal === "bailleur_prive";
  const motifs: string[] = [];

  if (bien.type !== "appartement") motifs.push("réservé aux logements");
  if (bien.location_meublee)
    motifs.push("location meublée (le statut exige une location nue)");
  if (bien.mode_acquisition !== "achat")
    motifs.push("acquisition à titre onéreux requise (achat)");

  let fenetre: boolean | null = null;
  if (bien.date_achat == null) {
    motifs.push("date d'achat non renseignée");
  } else {
    const d = bien.date_achat.slice(0, 10);
    fenetre = d >= BP_DEBUT_FENETRE && d <= BP_FIN_FENETRE;
    if (!fenetre)
      motifs.push("acquisition hors fenêtre 21/02/2026 - 31/12/2028");
  }

  if (!bien.en_copropriete)
    motifs.push("logement en immeuble collectif requis (maisons exclues)");
  if (bien.classe_dpe !== "A" && bien.classe_dpe !== "B")
    motifs.push(
      "classe DPE A ou B requise (neuf récent ou réhabilitation avec travaux d'au moins 30 % du prix)"
    );

  return { opte, eligible: motifs.length === 0, motifs, fenetre };
}

export interface AmortissementBailleurPrive {
  /** 80 % du prix d'acquisition ; null sans prix. */
  base: number | null;
  /** Amortissement annuel après plafond. min = max quand le calcul est exact. */
  annuel: { min: number; max: number } | null;
  /** true si niveau de loyer + état du logement connus (calcul exact). */
  exact: boolean;
  /** Plafond appliqué au scénario exact, null en fourchette. */
  plafond: number | null;
  /** Taux appliqué au scénario exact, null en fourchette. */
  taux: number | null;
}

const arrondi = (v: number) => Math.round(v * 100) / 100;

/**
 * Amortissement annuel. Exact si le niveau de loyer et l'état du logement
 * sont renseignés ; sinon fourchette sur les six combinaisons possibles.
 */
export function amortissementBailleurPrive(
  bien: Bien
): AmortissementBailleurPrive {
  const prix = bien.prix_achat;
  if (prix == null || prix <= 0)
    return { base: null, annuel: null, exact: false, plafond: null, taux: null };

  const base = arrondi(prix * BP_BASE_AMORTISSABLE);
  const niveau = bien.bp_niveau_loyer;
  const etat = bien.bp_etat_logement;

  if (niveau != null && etat != null) {
    const taux = BP_TAUX[etat][niveau];
    const plafond = BP_PLAFONDS[etat][niveau];
    const montant = arrondi(Math.min(base * taux, plafond));
    return {
      base,
      annuel: { min: montant, max: montant },
      exact: true,
      plafond,
      taux,
    };
  }

  const etats: BpEtatLogement[] = ["neuf", "ancien_rehabilite"];
  const niveaux: BpNiveauLoyer[] = ["intermediaire", "social", "tres_social"];
  const montants = etats.flatMap((e) =>
    niveaux.map((n) => Math.min(base * BP_TAUX[e][n], BP_PLAFONDS[e][n]))
  );
  return {
    base,
    annuel: {
      min: arrondi(Math.min(...montants)),
      max: arrondi(Math.max(...montants)),
    },
    exact: false,
    plafond: null,
    taux: null,
  };
}

export interface EffetBailleurPrive {
  amortissement: AmortissementBailleurPrive;
  /**
   * Déduction effective retenue : amortissement borné par le résultat foncier
   * positif du bien. Hypothèse prudente affichée : l'articulation avec le
   * déficit foncier n'étant pas tranchée par une doctrine publiée, on ne fait
   * jamais créer de déficit à l'amortissement.
   */
  deduction: { min: number; max: number } | null;
  /** true si la déduction est bornée par le résultat (assiette < amortissement). */
  borneParResultat: boolean;
  /** Économie annuelle IR + PS si TMI connue. */
  economie: { min: number; max: number } | null;
  /** Part prélèvements sociaux seuls (chiffrable sans TMI). */
  economiePS: { min: number; max: number } | null;
}

export function effetBailleurPrive(entree: {
  bien: Bien;
  /** Assiette imposable du régime réel (0 si déficit). */
  assietteReel: number;
  tmi: number | null;
}): EffetBailleurPrive {
  const { bien, assietteReel, tmi } = entree;
  const amortissement = amortissementBailleurPrive(bien);
  if (amortissement.annuel == null) {
    return {
      amortissement,
      deduction: null,
      borneParResultat: false,
      economie: null,
      economiePS: null,
    };
  }

  const assiette = Math.max(0, assietteReel);
  const deduction = {
    min: arrondi(Math.min(amortissement.annuel.min, assiette)),
    max: arrondi(Math.min(amortissement.annuel.max, assiette)),
  };
  const borneParResultat = amortissement.annuel.max > assiette;
  const economiePS = {
    min: arrondi(deduction.min * TAUX_PS),
    max: arrondi(deduction.max * TAUX_PS),
  };
  const economie =
    tmi == null
      ? null
      : {
          min: arrondi(deduction.min * (tmi + TAUX_PS)),
          max: arrondi(deduction.max * (tmi + TAUX_PS)),
        };
  return { amortissement, deduction, borneParResultat, economie, economiePS };
}

export function libelleNiveauLoyer(n: BpNiveauLoyer): string {
  return n === "intermediaire"
    ? "intermédiaire"
    : n === "social"
      ? "social"
      : "très social";
}

export function libelleEtatLogement(e: BpEtatLogement): string {
  return e === "neuf" ? "neuf" : "ancien réhabilité";
}
