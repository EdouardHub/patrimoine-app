import type { Bien, Profil, TypeLocationMeublee } from "../types";
import { comparerRegimes, type Comparaison } from "./comparateur";
import { comparerBic, type ComparaisonBic } from "./comparateur-bic";
import { familleFiscale } from "./famille";

/*
  Export « prêt pour la déclaration » — traduit la sortie des comparateurs
  (comparateur.ts / comparateur-bic.ts) en lignes à reporter sur les formulaires
  officiels, selon la famille fiscale et le RÉGIME ACTUELLEMENT choisi (celui que
  l'utilisateur va réellement déposer), pas le régime conseillé.

  Cases et lignes : docs/fiscalite-declaration.md (vérifié en ligne le 17/07/2026).
  Doctrine : aucun numéro de mémoire ; le meublé de tourisme (cases remaniées par la
  loi Le Meur) est marqué `aVerifier`, pas deviné.

  Imports relatifs uniquement : module compilable seul pour les tests node.
*/

export interface LigneDeclaration {
  /** Case 2042 / 2042-C-PRO à renseigner (ex. "4BE", "4BA", "5ND"). */
  caseDecl?: string;
  /** Ligne du formulaire 2044 (réel foncier), ex. "211". */
  ligne2044?: string;
  libelle: string;
  montant: number;
  /** Case dont le numéro doit être confirmé sur le millésime (flux Le Meur). */
  aVerifier?: boolean;
}

export interface Declaration {
  applicable: boolean;
  /** Motif si non applicable (vacant sans loyer, services/BIC hors champ...). */
  motif?: string;
  famille: "foncier" | "meuble";
  regime: "micro" | "reel";
  /** Formulaire(s) concerné(s), pour l'en-tête. */
  formulaire: string;
  /** Montants à reporter dans les cases 2042 / 2042-C-PRO. */
  reports: LigneDeclaration[];
  /** Détail des lignes 2044 (réel foncier uniquement). */
  detail2044?: LigneDeclaration[];
  /** Détail du calcul réel BIC (meublé au réel). */
  detailBic?: {
    charges: LigneDeclaration[];
    totalCharges: number;
    amortUtilise: number;
    amortDiffere: number;
    resultat: number;
    deficitBic: number;
  };
  /** Rappels et bornes honnêtes (4BD à compléter, amortissement différé...). */
  notes: string[];
  /** Avertissements repris du comparateur + régime conseillé si différent. */
  avertissements: string[];
}

const arrondi = (v: number) => Math.round(v * 100) / 100;

/** Ligne 2044 correspondant à chaque charge produite par le comparateur foncier. */
function ligne2044Pour(libelle: string): string | undefined {
  if (libelle.startsWith("Taxe foncière")) return "227";
  if (libelle.startsWith("Charges de copropriété")) return "229";
  if (libelle.startsWith("Assurance PNO")) return "223";
  if (libelle.startsWith("Garantie loyers impayés")) return "223";
  if (libelle.startsWith("Travaux")) return "224";
  if (libelle.startsWith("Frais de gestion")) return "221";
  if (libelle.startsWith("Forfait de gestion")) return "222";
  if (libelle.startsWith("Intérêts d'emprunt")) return "250";
  if (libelle.startsWith("Assurance emprunteur")) return "250";
  return undefined;
}

/** Cases micro-BIC selon le sous-type de meublé (déclarant 1). */
function caseMicroBic(sousType: TypeLocationMeublee): {
  caseDecl: string;
  aVerifier: boolean;
} {
  switch (sousType) {
    case "tourisme_classe":
      return { caseDecl: "5NG", aVerifier: true };
    case "tourisme_non_classe":
      return { caseDecl: "5NH", aVerifier: true };
    case "longue_duree":
    default:
      return { caseDecl: "5ND", aVerifier: false };
  }
}

function declarationNonApplicable(
  famille: "foncier" | "meuble",
  regime: "micro" | "reel",
  motif: string
): Declaration {
  return {
    applicable: false,
    motif,
    famille,
    regime,
    formulaire: "—",
    reports: [],
    notes: [],
    avertissements: [],
  };
}

/** Déclaration foncière (nu) à partir d'une comparaison déjà calculée. */
function declarationFoncier(bien: Bien, c: Comparaison): Declaration {
  const regime: "micro" | "reel" = bien.regime_actuel === "reel" ? "reel" : "micro";
  const notes: string[] = [];
  const avertissements = [...c.avertissements];

  if (!c.applicable) {
    return declarationNonApplicable(
      "foncier",
      regime,
      c.motifNonApplicable ??
        "Rien à reporter pour l'instant (bien vacant ou données incomplètes)."
    );
  }
  if (c.projectionVacant) {
    return declarationNonApplicable(
      "foncier",
      regime,
      "Bien vacant : pas de loyer effectivement encaissé cette année, donc rien à déclarer. Les montants affichés ailleurs sont une projection."
    );
  }

  // Régime réel obligatoire mais l'utilisateur est resté en micro : on prévient
  // et on bascule l'export sur le réel (ce qu'il devra réellement déposer).
  const microForce = regime === "micro" && !c.microPossible;
  const regimeEffectif: "micro" | "reel" = microForce ? "reel" : regime;
  if (microForce && c.motifMicroImpossible) {
    avertissements.unshift(
      `${c.motifMicroImpossible} L'export ci-dessous suit le régime réel.`
    );
  }

  // Conseil doux si le comparateur recommande l'autre régime.
  if (
    c.microPossible &&
    !c.dejaOptimal &&
    ((c.gagnant === "reel" && regimeEffectif === "micro") ||
      (c.gagnant === "micro" && regimeEffectif === "reel"))
  ) {
    avertissements.push(
      `Le comparateur estime l'autre régime (${
        c.gagnant === "reel" ? "réel" : "micro-foncier"
      }) plus avantageux ici. Cet export suit votre régime actuel ; changez-le depuis la fiche si vous le souhaitez.`
    );
  }

  if (regimeEffectif === "micro") {
    return {
      applicable: true,
      famille: "foncier",
      regime: "micro",
      formulaire: "Déclaration 2042 — case 4BE",
      reports: [
        {
          caseDecl: "4BE",
          libelle: "Loyers bruts encaissés (hors charges récupérables)",
          montant: arrondi(c.loyers),
        },
      ],
      notes: [
        "L'abattement forfaitaire de 30 % est appliqué automatiquement par l'administration : ne le déduisez pas vous-même.",
        "Le seuil du micro-foncier (15 000 € de revenus fonciers bruts) s'apprécie sur l'ensemble du foyer, tous biens nus confondus.",
      ],
      avertissements,
    };
  }

  // Réel : détail 2044 + report 2042
  const detail2044: LigneDeclaration[] = [
    { ligne2044: "211", libelle: "Loyers bruts encaissés", montant: arrondi(c.loyers) },
    ...c.charges.map((ch) => ({
      ligne2044: ligne2044Pour(ch.libelle),
      libelle: ch.libelle,
      montant: arrondi(ch.montant),
    })),
  ];

  const reports: LigneDeclaration[] = [];
  if (c.deficit) {
    if (c.deficit.imputableRevenuGlobal > 0) {
      reports.push({
        caseDecl: "4BC",
        libelle: `Déficit imputable sur le revenu global (plafond ${c.plafondDeficit.toLocaleString(
          "fr-FR"
        )} €)`,
        montant: c.deficit.imputableRevenuGlobal,
      });
    }
    if (c.deficit.reportable > 0) {
      reports.push({
        caseDecl: "4BB",
        libelle:
          "Déficit imputable sur les revenus fonciers (part financière et surplus, reportable 10 ans)",
        montant: c.deficit.reportable,
      });
    }
    notes.push(
      "Contrainte de conservation : le bien doit rester loué jusqu'au 31 décembre de la 3e année suivant l'imputation du déficit sur le revenu global."
    );
  } else {
    reports.push({
      caseDecl: "4BA",
      libelle: "Bénéfice foncier (résultat 2044)",
      montant: arrondi(c.reel.assiette),
    });
  }
  notes.push(
    "Case 4BD : si votre foyer a des déficits fonciers d'années précédentes non encore imputés, reportez-les vous-même (l'app ne les connaît pas)."
  );
  notes.push(
    "Option pour le réel = engagement de 3 ans (dépôt d'une 2044)."
  );

  return {
    applicable: true,
    famille: "foncier",
    regime: "reel",
    formulaire: "Déclaration 2044, puis report sur la 2042",
    reports,
    detail2044,
    notes,
    avertissements,
  };
}

/** Déclaration meublé LMNP (BIC) à partir d'une comparaison BIC déjà calculée. */
function declarationMeuble(bien: Bien, c: ComparaisonBic): Declaration {
  const regime: "micro" | "reel" = bien.regime_actuel === "reel" ? "reel" : "micro";
  const avertissements = [...c.avertissements];

  if (!c.applicable) {
    return declarationNonApplicable(
      "meuble",
      regime,
      c.motifNonApplicable ??
        "Rien à reporter pour l'instant (bien vacant ou données incomplètes)."
    );
  }
  if (c.projectionVacant) {
    return declarationNonApplicable(
      "meuble",
      regime,
      "Bien vacant : pas de recettes effectivement encaissées cette année, donc rien à déclarer."
    );
  }

  const microForce = regime === "micro" && !c.microPossible;
  const regimeEffectif: "micro" | "reel" = microForce ? "reel" : regime;
  if (microForce && c.motifMicroImpossible) {
    avertissements.unshift(
      `${c.motifMicroImpossible} L'export ci-dessous suit le régime réel.`
    );
  }
  if (
    c.microPossible &&
    !c.dejaOptimal &&
    ((c.gagnant === "reel" && regimeEffectif === "micro") ||
      (c.gagnant === "micro" && regimeEffectif === "reel"))
  ) {
    avertissements.push(
      `Le comparateur estime l'autre régime (${
        c.gagnant === "reel" ? "réel" : "micro-BIC"
      }) plus avantageux ici. Cet export suit votre régime actuel.`
    );
  }

  if (regimeEffectif === "micro") {
    const { caseDecl, aVerifier } = caseMicroBic(c.sousType);
    const notes = [
      `L'abattement forfaitaire (${Math.round(
        c.abattementMicro * 100
      )} %, minimum 305 €) est appliqué automatiquement : reportez les recettes brutes.`,
    ];
    if (aVerifier) {
      notes.push(
        "Meublé de tourisme : les cases et abattements ont été remaniés par la loi Le Meur. Vérifiez le numéro de case sur votre 2042-C-PRO du millésime."
      );
    }
    return {
      applicable: true,
      famille: "meuble",
      regime: "micro",
      formulaire: "Déclaration 2042-C-PRO — locations meublées non professionnelles",
      reports: [
        {
          caseDecl,
          libelle: "Recettes brutes encaissées",
          montant: arrondi(c.recettes),
          aVerifier,
        },
      ],
      notes,
      avertissements,
    };
  }

  // Réel BIC : résultat déterminé sur la 2031, reporté sur la 2042-C-PRO.
  const d = c.detailReel;
  const reports: LigneDeclaration[] = [];
  if (d.deficitBic > 0) {
    reports.push({
      caseDecl: "5NY",
      libelle: "Déficit BIC de l'année (charges seules)",
      montant: d.deficitBic,
    });
  } else {
    reports.push({
      caseDecl: "5NA",
      libelle: "Bénéfice (résultat après amortissements)",
      montant: d.resultat,
    });
  }

  const notes = [
    "Le régime réel BIC passe par une liasse 2031/2033 (comptabilité), le plus souvent via un expert-comptable. L'app estime le résultat mais ne produit pas la liasse.",
    "L'amortissement ne peut pas créer ni aggraver un déficit (art. 39 C CGI) : l'excédent est reporté sans limite de durée.",
    "Le déficit BIC n'est PAS imputable sur le revenu global (à la différence du foncier) : il se reporte 10 ans sur les BIC non professionnels de même nature.",
    "Cases 5GA à 5GJ : déficits BIC antérieurs non encore imputés, à reporter vous-même.",
  ];
  if (d.amortDiffere > 0) {
    notes.unshift(
      `Amortissement différé cette année (reporté sans limite) : ${d.amortDiffere.toLocaleString(
        "fr-FR"
      )} €.`
    );
  }

  return {
    applicable: true,
    famille: "meuble",
    regime: "reel",
    formulaire: "Liasse 2031, puis report sur la 2042-C-PRO",
    reports,
    detailBic: {
      charges: d.charges.map((ch) => ({ libelle: ch.libelle, montant: arrondi(ch.montant) })),
      totalCharges: d.totalCharges,
      amortUtilise: d.amortUtilise,
      amortDiffere: d.amortDiffere,
      resultat: d.resultat,
      deficitBic: d.deficitBic,
    },
    notes,
    avertissements,
  };
}

/**
 * Construit l'export déclaration d'un bien. Route selon la famille fiscale et
 * réutilise le comparateur adéquat (aucun recalcul divergent).
 */
export function construireDeclaration(entree: {
  bien: Bien;
  profil: Profil | null;
  biens: Bien[];
}): Declaration {
  const { bien, profil, biens } = entree;
  if (familleFiscale(bien) === "meuble") {
    return declarationMeuble(bien, comparerBic({ bien, profil }));
  }
  return declarationFoncier(
    bien,
    comparerRegimes({ bien, profil, biensParking: biens })
  );
}
