import type {
  Bien,
  ChoixRegime,
  Complement,
  LigneComplement,
  Loyer,
  Profil,
  Suivi,
  TypeLocationMeublee,
} from "../types";
import {
  bilanAnnee,
  coutAcquisition,
  creditAnnee,
} from "../suivi";
import { anneeDe, moisDe, moisDeLAnnee } from "../dates";
import { familleFiscale } from "./famille";
import type { Millesime } from "./millesimes";

/*
  L'impôt sur les loyers d'une année, au niveau du FOYER : c'est là que se prend
  l'option micro / réel, que se compensent les résultats et que s'applique une
  seule fois le plafond du déficit. Deux catégories étanches : location nue
  (revenus fonciers) et location meublée (BIC non professionnels).

  Le calcul part de ce qui est enregistré dans l'année (loyers pointés, dépenses
  payées, échéancier du prêt). Un poste sans rien d'enregistré est repris de la
  fiche du bien, et la ligne le dit.

  Copropriété en location nue : tous les appels de fonds payés se déduisent ligne
  229, et la part qui n'aurait pas dû l'être (charges du locataire, dépenses non
  déductibles) se reprend ligne 230 l'année suivante, quand le syndic a rendu ses
  comptes. En meublé : provisions en recettes, appels de fonds en charges.

  Laissés de côté, des deux côtés de la comparaison : CSG déductible (6,8 %),
  déficits et amortissements en réserve des années passées, régime LMP, sociétés.
*/

/** À l'euro, comme les imprimés : chaque poste d'abord, pour que les totaux s'additionnent. */
const arrondi = Math.round;

export type Regime = "micro" | "reel";

export interface ChargeFiscale {
  cle:
    | "gestion"
    | "forfait"
    | "assurance"
    | "travaux"
    | "travaux_energie"
    | "non_recuperees"
    | "eviction"
    | "taxe_fonciere"
    | "copropriete"
    | "regularisation"
    | "fonctionnement"
    | "cfe";
  /** Ligne de la 2044 ; sans objet en meublé. */
  ligne: string;
  libelle: string;
  /** Négatif pour la seule ligne 230, qui réduit les charges. */
  montant: number;
}

export interface LigneFiscale {
  bienId: string;
  nom: string;
  /** Hors charges. */
  loyers: number;
  /** Provisions encaissées : comptées dans les recettes d'un meublé, neutres ailleurs. */
  provisions: number;
  /** Subventions et indemnités d'assurance reçues, location nue (ligne 213). */
  autresRecettes: number;
  /** Total des recettes : loyers et autres recettes en nu, loyers et provisions en meublé. */
  recettes: number;
  charges: ChargeFiscale[];
  totalCharges: number;
  /** Intérêts, assurance emprunteur et frais d'emprunt. */
  interets: number;
  /** Dont assurance emprunteur. */
  assurancePret: number;
  /** Meublé : dotation de l'année. Nu : bailleur privé uniquement. */
  amortissement: number;
  amortissementEstime: boolean;
  /** Avant amortissement. */
  resultat: number;
  sousType: TypeLocationMeublee | null;
  /** Entretien d'une année ordinaire, d'après la fiche : pour juger hors gros travaux. */
  travauxOrdinaires: number;
  /** La fiche porte une taxe foncière, l'année n'en compte aucune : charges incomplètes. */
  taxeManquante: boolean;
  /** Même chose pour la copropriété. */
  coproManquante: boolean;
  /** Appels de fonds en entier (enregistrés), et non part non récupérable (fiche). */
  coproBrute: boolean;
  /** Location nue : taxes foncières dont la part d'ordures ménagères n'est pas renseignée. */
  orduresInconnues: { depenseId: string; montant: number }[];
  /**
   * Ligne 230, attendue quand des provisions ont été déduites l'année d'avant.
   * null : sans objet. `estimee` : à défaut de saisie, les provisions du locataire.
   */
  regularisation: { montant: number; estimee: boolean } | null;
  /** Dépenses énergétiques sortant un logement de E, F ou G. */
  energieEligible: number;
  /** Le bien relève d'un dispositif incompatible avec le micro-foncier. */
  reelImpose: boolean;
  /** Postes repris de la fiche, faute d'enregistrement dans l'année. */
  repris: ("loyers" | "charges" | "intérêts")[];
}

/* ── Bailleur privé (LF 2026, art. 47) ────────────────────────────────────── */

const BP_TAUX = {
  neuf: { intermediaire: 0.035, social: 0.045, tres_social: 0.055 },
  ancien_rehabilite: { intermediaire: 0.03, social: 0.035, tres_social: 0.04 },
} as const;
const BP_PLAFONDS = {
  intermediaire: 8_000,
  social: 10_000,
  tres_social: 12_000,
} as const;

/** 80 % du prix, au taux du niveau de loyer. 0 tant que le dossier est incomplet. */
function amortissementBailleurPrive(b: Bien): number {
  if (
    b.dispositif_fiscal !== "bailleur_prive" ||
    b.prix_achat == null ||
    !b.bp_etat_logement ||
    !b.bp_niveau_loyer
  )
    return 0;
  return Math.min(
    b.prix_achat * 0.8 * BP_TAUX[b.bp_etat_logement][b.bp_niveau_loyer],
    BP_PLAFONDS[b.bp_niveau_loyer]
  );
}

/* ── Amortissement du meublé, à défaut de la dotation de la liasse ─────────── */

export const PART_TERRAIN_DEFAUT = 15; // %
export const DUREE_BATI_ANS = 30;
export const DUREE_MOBILIER_ANS = 7;

/** Linéaire, chaque part s'arrêtant au bout de sa durée quand la date d'achat est connue. */
export function amortissementEstime(b: Bien, annee: number): number {
  const terrain = Math.min(100, b.part_terrain_pct ?? PART_TERRAIN_DEFAUT) / 100;
  const age = b.date_achat ? annee - anneeDe(b.date_achat) : 0;
  const part = (base: number, duree: number) =>
    age < duree ? base / duree : 0;
  return arrondi(
    part((coutAcquisition(b) ?? 0) * (1 - terrain), DUREE_BATI_ANS) +
      part(b.valeur_mobilier ?? 0, DUREE_MOBILIER_ANS)
  );
}

/** Postes que la fiche du bien peut remplacer, faute de dépense enregistrée. */
const DE_LA_FICHE = new Set<ChargeFiscale["cle"]>([
  "gestion",
  "assurance",
  "travaux",
  "taxe_fonciere",
  "copropriete",
]);

/* ── D'un bien à sa ligne fiscale ─────────────────────────────────────────── */

/** Mois de l'année couverts par la détention et le bail en cours, d'après la fiche. */
function moisLoues(b: Bien, annee: number): number {
  const debut = [b.date_achat, b.bail_debut].reduce<string>(
    (max, d) => (d && d > max ? d : max),
    ""
  );
  if (!debut) return 12;
  return moisDeLAnnee(annee).filter((m) => m >= moisDe(debut)).length;
}

/** Un loyer se déclare l'année où il est encaissé ; sans date d'encaissement, l'année de son mois. */
const aLEncaissement = (loyers: Loyer[]): Loyer[] =>
  loyers.map((l) => (l.recu_le ? { ...l, mois: l.recu_le } : l));

export function ligneFiscale(
  bien: Bien,
  suiviSaisi: Pick<Suivi, "loyers" | "depenses">,
  annee: number,
  jour: string,
  m: Millesime,
  contexte: {
    complements?: Complement[];
    /** L'année d'avant était déjà au réel : ses provisions de copropriété ont été déduites. */
    reelAvant?: boolean;
  } = {}
): LigneFiscale {
  const meuble = familleFiscale(bien) === "meuble";
  const suivi = { ...suiviSaisi, loyers: aLEncaissement(suiviSaisi.loyers) };
  const bilan = bilanAnnee(bien, suivi, annee, jour);
  /** Location nue seulement : ces lignes sont celles de la 2044. */
  const complement = (ligne: LigneComplement): number | null =>
    meuble
      ? null
      : (contexte.complements?.find(
          (c) => c.bien_id === bien.id && c.annee === annee && c.ligne === ligne
        )?.montant ?? null);
  const repris: LigneFiscale["repris"] = [];

  let loyers = bilan.loyers;
  let provisions = bilan.provisions;
  if (bilan.moisPointes === 0 && bien.actuellement_loue) {
    const mois = moisLoues(bien, annee);
    loyers = (bien.loyer_mensuel ?? 0) * mois;
    provisions = (bien.charges_recuperables_mensuelles ?? 0) * mois;
    if (loyers > 0) repris.push("loyers");
  }
  loyers = arrondi(loyers);
  provisions = arrondi(provisions);

  const reel = bilan.nbDepenses > 0;
  const poste = (enregistre: number, fiche: number | null) =>
    reel ? enregistre : (fiche ?? 0);
  const d = bilan.depenses;
  const autresRecettes = arrondi(complement("213") ?? 0);

  // Les ordures ménagères se récupèrent sur le locataire : hors des revenus
  // fonciers. En meublé, elles restent en charge et leur refacturation en recette.
  const taxes = meuble
    ? []
    : suivi.depenses.filter(
        (x) =>
          x.bien_id === bien.id &&
          x.nature === "taxe_fonciere" &&
          anneeDe(x.date) === annee
      );
  const ordures = taxes.reduce((s, x) => s + (x.ordures_menageres ?? 0), 0);

  // Ligne 230 : saisie d'après le décompte du syndic, sinon les provisions du
  // locataire, qui en sont l'essentiel.
  let regularisation: LigneFiscale["regularisation"] = null;
  if (!meuble && contexte.reelAvant) {
    const avant = bilanAnnee(bien, suivi, annee - 1, `${annee - 1}-12-31`);
    const saisie = complement("230");
    if (saisie != null || avant.depenses.copropriete > 0) {
      regularisation = {
        montant: arrondi(
          saisie ?? Math.min(avant.provisions, avant.depenses.copropriete)
        ),
        estimee: saisie == null,
      };
    }
  }

  const passoire =
    bien.classe_dpe === "E" || bien.classe_dpe === "F" || bien.classe_dpe === "G";
  // Dépense ponctuelle : seul un paiement daté compte, jamais la fiche.
  const energie = d.travaux_energie;
  const charges: ChargeFiscale[] = [
    {
      cle: "gestion" as const,
      ligne: "221",
      libelle: "Gestion et honoraires",
      montant: poste(d.gestion, bien.frais_gestion_annuels),
    },
    {
      cle: "forfait" as const,
      ligne: "222",
      libelle: `Autres frais de gestion (${m.forfaitGestionParLocal}\u00a0€ par local)`,
      montant: meuble || loyers === 0 ? 0 : m.forfaitGestionParLocal,
    },
    {
      cle: "assurance" as const,
      ligne: "223",
      libelle: "Assurances",
      montant: poste(
        d.assurance,
        (bien.assurance_pno_annuelle ?? 0) + (bien.assurance_gli_annuelle ?? 0)
      ),
    },
    {
      cle: "travaux" as const,
      ligne: "224",
      libelle: "Travaux et entretien",
      montant: poste(d.travaux, bien.travaux_annuels),
    },
    {
      // 224 bis ouvre le plafond relevé du déficit : réservée aux sorties de E, F ou G.
      cle: "travaux_energie" as const,
      ligne: !meuble && passoire ? "224 bis" : "224",
      libelle: "Travaux énergétiques",
      montant: energie,
    },
    {
      cle: "non_recuperees" as const,
      ligne: "225",
      libelle: "Charges non récupérées au départ du locataire",
      montant: complement("225") ?? 0,
    },
    {
      cle: "eviction" as const,
      ligne: "226",
      libelle: "Indemnités d'éviction",
      montant: complement("226") ?? 0,
    },
    {
      cle: "taxe_fonciere" as const,
      ligne: "227",
      libelle: "Taxe foncière",
      montant: poste(d.taxe_fonciere - ordures, bien.taxe_fonciere),
    },
    {
      cle: "copropriete" as const,
      ligne: "229",
      libelle: "Copropriété",
      // La fiche porte la part non récupérable : en meublé, on y ajoute celle du
      // locataire, puisque ses provisions sont en recettes.
      montant: poste(
        d.copropriete,
        (bien.charges_copro_annuelles ?? 0) + (meuble ? provisions : 0)
      ),
    },
    {
      cle: "regularisation" as const,
      ligne: "230",
      libelle: `Régularisation des provisions ${annee - 1}`,
      montant: -(regularisation?.montant ?? 0),
    },
    {
      // Charge d'exploitation d'un meublé ; rien de tel en revenus fonciers.
      cle: "fonctionnement" as const,
      ligne: "",
      libelle: "Ménage, linge, équipement",
      montant: meuble ? d.fonctionnement : 0,
    },
    {
      cle: "cfe" as const,
      ligne: "",
      libelle: "CFE",
      montant: meuble ? d.cfe : 0,
    },
  ]
    .map((c) => ({ ...c, montant: arrondi(c.montant) }))
    .filter((c) => c.montant !== 0);
  if (!reel && charges.some((c) => DE_LA_FICHE.has(c.cle))) repris.push("charges");

  const credit = creditAnnee(bien, annee, jour);
  const assurancePret = arrondi(
    credit ? credit.assurance : (bien.credit_assurance_annuelle ?? 0)
  );
  let interets =
    arrondi(credit ? credit.interets : (bien.credit_interets_annuels ?? 0)) +
    assurancePret;
  if (!credit && interets > 0) repris.push("intérêts");
  interets += arrondi(complement("250") ?? 0);

  const totalCharges = charges.reduce((s, c) => s + c.montant, 0);
  const recettes = loyers + (meuble ? provisions : autresRecettes);
  const sans = (cle: ChargeFiscale["cle"]) => !charges.some((c) => c.cle === cle);
  return {
    bienId: bien.id,
    nom: bien.nom ?? "Sans nom",
    loyers,
    provisions,
    autresRecettes,
    recettes,
    charges,
    totalCharges,
    interets,
    assurancePret,
    amortissement: meuble
      ? arrondi(bien.amortissement_annuel ?? amortissementEstime(bien, annee))
      : arrondi(amortissementBailleurPrive(bien)),
    amortissementEstime: meuble && bien.amortissement_annuel == null,
    resultat: recettes - totalCharges - interets,
    sousType: meuble ? (bien.type_location_meublee ?? "longue_duree") : null,
    taxeManquante: (bien.taxe_fonciere ?? 0) > 0 && sans("taxe_fonciere"),
    coproManquante:
      (bien.charges_copro_annuelles ?? 0) > 0 && sans("copropriete"),
    coproBrute: reel || meuble,
    orduresInconnues: taxes
      .filter((x) => x.ordures_menageres == null)
      .map((x) => ({ depenseId: x.id, montant: x.montant })),
    regularisation,
    travauxOrdinaires: arrondi(bien.travaux_annuels ?? 0),
    energieEligible: passoire ? arrondi(energie) : 0,
    reelImpose:
      bien.dispositif_fiscal === "loc_avantages" ||
      bien.dispositif_fiscal === "bailleur_prive",
    repris,
  };
}

/* ── Les deux régimes ─────────────────────────────────────────────────────── */

export interface Cote {
  assiette: number;
  /** null : tranche marginale inconnue. */
  ir: number | null;
  ps: number;
  total: number | null;
}

function cote(assiette: number, tmi: number | null, ps: number): Cote {
  const base = arrondi(assiette);
  const cotisation = arrondi(base * ps);
  const ir = tmi == null ? null : arrondi(base * tmi);
  return {
    assiette: base,
    ir,
    ps: cotisation,
    total: ir == null ? null : ir + cotisation,
  };
}

export interface VueRegimes {
  lignes: LigneFiscale[];
  loyers: number;
  /** Autres recettes en nu, provisions en meublé : comprises. */
  recettes: number;
  charges: number;
  interets: number;
  amortissement: number;
  /** Résultat au réel, amortissement utilisé déduit. Négatif : déficit. */
  resultat: number;
  micro: Cote;
  /** Pourquoi le micro est fermé ; null s'il est ouvert. */
  microFerme: string | null;
  reel: Cote;
  /** Micro − réel. Positif : le réel coûte moins. null : micro fermé ou tranche inconnue. */
  ecart: number | null;
}

export interface VueFoncier extends VueRegimes {
  /** Loyers nus retenus pour le seuil (biens suivis, ou total déclaré du foyer). */
  brutFoyer: number;
  deficit: {
    imputable: number;
    reportable: number;
    plafond: number;
    /** Impôt évité sur le revenu global ; déjà déduit du total au réel. */
    ir: number | null;
  } | null;
}

export interface VueMeuble extends VueRegimes {
  amortissementUtilise: number;
  amortissementReporte: number;
  deficitReportable: number;
  /** Recettes de l'année au-dessus d'un plafond du micro, sans qu'il soit fermé pour autant. */
  plafondDepasse: number | null;
  /** Recettes au-delà du seuil LMP : le statut dépend alors des autres revenus. */
  lmpPossible: boolean;
}

const total = (l: LigneFiscale[], f: (x: LigneFiscale) => number) =>
  arrondi(l.reduce((s, x) => s + f(x), 0));

const euros = (v: number) => `${v.toLocaleString("fr-FR")} €`;

export function foncierDuFoyer(
  lignes: LigneFiscale[],
  profil: Pick<Profil, "tmi" | "revenus_fonciers_foyer">,
  m: Millesime
): VueFoncier {
  const { tmi } = profil;
  const loyers = total(lignes, (l) => l.loyers);
  const recettes = total(lignes, (l) => l.recettes);
  const charges = total(lignes, (l) => l.totalCharges);
  const interets = total(lignes, (l) => l.interets);
  const brutFoyer = Math.max(recettes, profil.revenus_fonciers_foyer ?? 0);

  const micro = cote(recettes * (1 - m.microFoncier.abattement), tmi, m.psFoncier);
  const microFerme =
    brutFoyer > m.microFoncier.plafond
      ? `Plus de ${euros(m.microFoncier.plafond)} de loyers nus dans le foyer`
      : lignes.some((l) => l.reelImpose)
        ? "Un bien est sous convention (Loc'Avantages ou bailleur privé)"
        : null;

  const avant = arrondi(recettes - charges - interets);
  // Bailleur privé : l'amortissement efface un bénéfice, on ne lui fait pas
  // creuser un déficit (aucune doctrine publiée ne le confirme).
  const amortissement = Math.min(
    Math.max(0, avant),
    total(lignes, (l) => l.amortissement)
  );
  const resultat = arrondi(avant - amortissement);

  let reel = cote(Math.max(0, resultat), tmi, m.psFoncier);
  let deficit: VueFoncier["deficit"] = null;
  if (resultat < 0) {
    // Méthode 2044 : les intérêts s'imputent d'abord sur les loyers ; seul le
    // déficit né des autres charges descend sur le revenu global.
    const plafond = Math.min(
      m.deficitEnergie,
      m.deficitGlobal + total(lignes, (l) => l.energieEligible)
    );
    const horsInterets = Math.max(0, Math.min(charges, -resultat));
    const imputable = arrondi(Math.min(horsInterets, plafond));
    const ir = tmi == null ? null : arrondi(-imputable * tmi);
    deficit = {
      imputable,
      reportable: arrondi(-resultat - imputable),
      plafond,
      ir: ir == null ? null : -ir,
    };
    reel = { assiette: 0, ir, ps: 0, total: ir };
  }

  return {
    lignes,
    loyers,
    recettes,
    charges,
    interets,
    amortissement: arrondi(amortissement),
    resultat,
    brutFoyer,
    micro,
    microFerme,
    reel,
    deficit,
    ecart:
      microFerme || micro.total == null || reel.total == null
        ? null
        : arrondi(micro.total - reel.total),
  };
}

/** Recettes meublées d'une année, provisions comprises, par plafond de micro-BIC. */
export interface RecettesBic {
  autres: number;
  nonClasse: number;
}

export function meubleDuFoyer(
  lignes: LigneFiscale[],
  profil: Pick<Profil, "tmi">,
  m: Millesime,
  /**
   * Recettes des deux années précédentes : le micro ne se ferme qu'après deux
   * années de suite au-dessus du plafond (art. 50-0 CGI). Absent : régime de
   * croisière, l'année simulée se répète.
   */
  passe?: [RecettesBic, RecettesBic]
): VueMeuble {
  const { tmi } = profil;
  const recettesDe = (l: LigneFiscale) => l.recettes;
  const nonClasse = lignes.filter((l) => l.sousType === "tourisme_non_classe");
  const autres = lignes.filter((l) => l.sousType !== "tourisme_non_classe");
  const categories = [
    {
      cle: "autres" as const,
      recettes: total(autres, recettesDe),
      regle: m.microBic,
    },
    {
      cle: "nonClasse" as const,
      recettes: total(nonClasse, recettesDe),
      regle: m.microBicNonClasse,
    },
  ].filter((c) => c.recettes > 0);

  const assietteMicro = categories.reduce((s, { recettes, regle }) => {
    const abattement = Math.max(
      m.abattementBicMinimum,
      recettes * regle.abattement
    );
    return s + Math.max(0, recettes - abattement);
  }, 0);
  const depasse = categories.find((c) => c.recettes > c.regle.plafond);
  const ferme = passe
    ? categories.find((c) => passe.every((a) => a[c.cle] > c.regle.plafond))
    : depasse;
  const micro = cote(assietteMicro, tmi, m.psBic);

  const loyers = total(lignes, (l) => l.loyers);
  const charges = total(lignes, (l) => l.totalCharges);
  const interets = total(lignes, (l) => l.interets);
  const amortissement = total(lignes, (l) => l.amortissement);
  const recettes = total(lignes, recettesDe);
  const avant = arrondi(recettes - charges - interets);
  // Art. 39 C : l'amortissement ramène le résultat à zéro au plus.
  const utilise = arrondi(Math.min(amortissement, Math.max(0, avant)));
  const resultat = arrondi(avant - utilise);
  const reel = cote(Math.max(0, resultat), tmi, m.psBic);

  return {
    lignes,
    loyers,
    charges,
    interets,
    amortissement,
    resultat,
    recettes,
    micro,
    microFerme: ferme
      ? `Recettes au-dessus de ${euros(ferme.regle.plafond)}${passe ? " deux années de suite" : ""}`
      : null,
    reel,
    ecart:
      ferme || micro.total == null || reel.total == null
        ? null
        : arrondi(micro.total - reel.total),
    amortissementUtilise: utilise,
    amortissementReporte: arrondi(amortissement - utilise),
    deficitReportable: Math.max(0, -resultat),
    plafondDepasse: ferme ? null : (depasse?.regle.plafond ?? null),
    lmpPossible: recettes > m.seuilLmp,
  };
}

/* ── Le foyer entier ──────────────────────────────────────────────────────── */

export interface FiscalAnnee {
  annee: number;
  foncier: VueFoncier | null;
  meuble: VueMeuble | null;
  /** Régime appliqué, par catégorie : celui du foyer, ou le réel quand le micro est fermé. */
  declare: { foncier: Regime; meuble: Regime };
  /** Biens laissés hors du calcul, et pourquoi. */
  exclus: { nom: string; motif: string }[];
}

export const PROFIL_VIDE: Omit<Profil, "user_id"> = {
  tmi: null,
  revenus_fonciers_foyer: null,
  regime_foncier: null,
  regime_foncier_depuis: null,
  regime_meuble: null,
  regime_meuble_depuis: null,
  regime_foncier_garde: null,
  regime_meuble_garde: null,
};

export function fiscalAnnee(entree: {
  biens: Bien[];
  suivi: Pick<Suivi, "loyers" | "depenses">;
  complements?: Complement[];
  profil: Profil | null;
  annee: number;
  jour: string;
  m: Millesime;
}): FiscalAnnee {
  const { biens, suivi, complements, annee, jour, m } = entree;
  const profil = entree.profil ?? PROFIL_VIDE;
  const depuisNu = profil.regime_foncier_depuis;
  const reelAvant =
    profil.regime_foncier === "reel" && (depuisNu == null || depuisNu < annee);
  const exclus: FiscalAnnee["exclus"] = [];
  const nus: LigneFiscale[] = [];
  const meubles: LigneFiscale[] = [];
  for (const bien of biens) {
    const nom = bien.nom ?? "Sans nom";
    if (bien.date_achat && anneeDe(bien.date_achat) > annee) continue;
    if (bien.mode_detention === "societe") {
      exclus.push({ nom, motif: "détenu par une société" });
      continue;
    }
    const meuble = familleFiscale(bien) === "meuble";
    if (bien.services_fournis && !meuble) {
      exclus.push({ nom, motif: "loué avec services (BIC)" });
      continue;
    }
    const ligne = ligneFiscale(bien, suivi, annee, jour, m, {
      complements,
      reelAvant,
    });
    if (!ligne.recettes && !ligne.charges.length && !ligne.interets) continue;
    // Un bien vacant toute l'année et sans charge n'a rien à déclarer ; vacant
    // avec des charges, il compte tant qu'il reste proposé à la location.
    (meuble ? meubles : nus).push(ligne);
  }
  const foncier = nus.length ? foncierDuFoyer(nus, profil, m) : null;
  const encaisse = { ...suivi, loyers: aLEncaissement(suivi.loyers) };
  const passe = (a: number): RecettesBic => {
    const r: RecettesBic = { autres: 0, nonClasse: 0 };
    for (const bien of biens) {
      if (bien.mode_detention === "societe") continue;
      if (familleFiscale(bien) !== "meuble") continue;
      const b = bilanAnnee(bien, encaisse, a, `${a}-12-31`);
      r[
        bien.type_location_meublee === "tourisme_non_classe"
          ? "nonClasse"
          : "autres"
      ] += b.loyers + b.provisions;
    }
    return r;
  };
  const meuble = meubles.length
    ? meubleDuFoyer(meubles, profil, m, [passe(annee - 1), passe(annee - 2)])
    : null;
  /** Régime d'une année : sans réponse, le micro, qui s'applique de plein droit. */
  const applique = (
    v: VueRegimes | null,
    choix: ChoixRegime | null,
    depuis: number | null
  ): Regime => {
    if (v?.microFerme) return "reel";
    const reel = choix === "reel";
    return (depuis == null || annee >= depuis ? reel : !reel && choix === "micro")
      ? "reel"
      : "micro";
  };
  return {
    annee,
    foncier,
    meuble,
    declare: {
      foncier: applique(
        foncier,
        profil.regime_foncier,
        profil.regime_foncier_depuis
      ),
      meuble: applique(
        meuble,
        profil.regime_meuble,
        profil.regime_meuble_depuis
      ),
    },
    exclus,
  };
}
