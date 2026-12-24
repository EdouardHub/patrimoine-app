import type {
  Bien,
  Depense,
  Loyer,
  NatureDepense,
  OrigineValeur,
  Suivi,
  Valeur,
} from "./types";
import { NATURES_DEPENSE } from "./types";
import { ajouterMois, anneeDe, moisDe, moisDeLAnnee } from "./dates";
import { estCourteDuree } from "./moteur/famille";

/*
  Le suivi : ce que vaut chaque bien, ce qu'il reste à rembourser, ce qui est
  réellement entré et sorti. Pur et sans date implicite : le jour est toujours
  passé en argument. Une donnée absente donne null, jamais une estimation muette.

  Conventions : montants à la part de l'utilisateur ; loyers hors charges, les
  provisions du locataire comptées à part ; une dépense de copropriété est
  l'appel de fonds payé, en entier. La fiche, elle, porte la part non récupérable
  d'une année ordinaire.
*/

const arrondi = (v: number) => Math.round(v * 100) / 100;
const somme = (l: number[]) => arrondi(l.reduce((s, v) => s + v, 0));

export const LIBELLE_NATURE: Record<NatureDepense, string> = {
  taxe_fonciere: "Taxe foncière",
  copropriete: "Copropriété, appels de fonds",
  assurance: "Assurance (PNO, impayés)",
  gestion: "Gestion et honoraires",
  travaux: "Travaux et entretien",
  travaux_energie: "Travaux énergétiques",
  fonctionnement: "Ménage, linge, équipement (meublé)",
  cfe: "CFE (meublé)",
  autre: "Autre, non déductible",
};

export const LIBELLE_ORIGINE: Record<OrigineValeur, string> = {
  personnelle: "Estimation personnelle",
  agence: "Avis d'agence",
  notaire: "Notaire",
  ventes_comparables: "Ventes comparables",
  expertise: "Expertise",
};

/* ── Coût, valeur ─────────────────────────────────────────────────────────── */

export function coutAcquisition(b: Bien): number | null {
  if (b.prix_achat == null) return null;
  return b.prix_achat + (b.frais_notaire ?? 0) + (b.frais_agence ?? 0);
}

export interface ValeurRetenue {
  montant: number;
  date: string | null;
  /** « achat » : aucune estimation saisie, on s'en tient au prix d'entrée hors frais. */
  origine: OrigineValeur | "achat";
}

/** Dernière estimation connue à une date ; à défaut le prix d'achat. null : bien pas encore acquis, ou prix inconnu. */
export function valeurAu(
  bien: Bien,
  valeurs: Valeur[],
  date: string
): ValeurRetenue | null {
  if (bien.date_achat && bien.date_achat > date) return null;
  let derniere: Valeur | null = null;
  for (const v of valeurs) {
    if (v.bien_id !== bien.id || v.date > date) continue;
    if (!derniere || v.date > derniere.date) derniere = v;
  }
  if (derniere) {
    return {
      montant: derniere.montant,
      date: derniere.date,
      origine: derniere.origine,
    };
  }
  if (bien.prix_achat == null) return null;
  return { montant: bien.prix_achat, date: bien.date_achat, origine: "achat" };
}

/* ── Prêt ─────────────────────────────────────────────────────────────────── */

export interface EcheancePret {
  date: string;
  interets: number;
  capital: number;
  /** Capital restant dû après l'échéance. */
  restant: number;
}

export interface Pret {
  echeances: EcheancePret[];
  mensualite: number;
  /** La première échéance n'est pas saisie : supposée un mois après l'achat. */
  debutSuppose: boolean;
}

export function mensualiteTheorique(
  montant: number,
  tauxAnnuel: number,
  mois: number
): number {
  const i = tauxAnnuel / 1200;
  return i === 0
    ? montant / mois
    : (montant * i) / (1 - Math.pow(1 + i, -mois));
}

/**
 * Échéancier mois par mois. Un capital restant dû relevé à la banque recale la
 * suite : renégociation, remboursement anticipé et modulation y sont compris.
 * null : données insuffisantes, ou mensualité qui ne couvre pas les intérêts.
 */
export function pretDe(bien: Bien): Pret | null {
  if (!bien.credit || bien.credit_taux == null) return null;
  const i = bien.credit_taux / 1200;
  const releve =
    bien.credit_crd != null && bien.credit_crd_date != null
      ? { capital: bien.credit_crd, date: bien.credit_crd_date }
      : null;
  const premiere =
    bien.credit_date_debut ??
    (bien.date_achat ? ajouterMois(bien.date_achat, 1) : null);
  const contrat = bien.credit_montant != null && premiere != null;
  if (!contrat && !releve) return null;

  const mensualite =
    bien.credit_mensualite ??
    (bien.credit_montant != null && bien.credit_duree_mois
      ? mensualiteTheorique(
          bien.credit_montant,
          bien.credit_taux,
          bien.credit_duree_mois
        )
      : null);
  if (mensualite == null || mensualite <= 0) return null;

  const depart = contrat ? premiere! : ajouterMois(releve!.date, 1);
  let restant = contrat ? bien.credit_montant! : releve!.capital;
  let recale = !contrat || !releve;
  const echeances: EcheancePret[] = [];
  for (let k = 0; k < 600; k++) {
    const date = ajouterMois(depart, k);
    if (!recale && date > releve!.date) {
      restant = releve!.capital;
      recale = true;
    }
    if (restant < 0.01) {
      if (recale) break;
      continue;
    }
    const interets = restant * i;
    if (mensualite <= interets) return null;
    const capital = Math.min(mensualite - interets, restant);
    restant -= capital;
    echeances.push({ date, interets, capital, restant });
  }
  return {
    echeances,
    mensualite,
    debutSuppose: contrat && bien.credit_date_debut == null,
  };
}

/** null : crédit déclaré mais incomplet. 0 : pas de crédit, ou soldé. */
export function capitalRestantDu(bien: Bien, date: string): number | null {
  if (!bien.credit) return 0;
  const releve =
    bien.credit_crd != null &&
    bien.credit_crd_date != null &&
    bien.credit_crd_date <= date
      ? { capital: bien.credit_crd, date: bien.credit_crd_date }
      : null;
  const pret = pretDe(bien);
  const payees = pret?.echeances.filter((e) => e.date <= date) ?? [];
  const derniere = payees.at(-1);
  if (releve && (!derniere || derniere.date <= releve.date)) {
    return arrondi(releve.capital);
  }
  if (derniere) return arrondi(derniere.restant);
  if (!pret) return null;
  // Avant la première échéance : fonds débloqués à l'achat.
  if (bien.date_achat && date < bien.date_achat) return 0;
  return bien.credit_montant;
}

export interface CreditAnnee {
  interets: number;
  capital: number;
  assurance: number;
  mensualites: number;
}

/** Échéances payées dans l'année, jusqu'au jour donné. null : crédit incomplet. */
export function creditAnnee(
  bien: Bien,
  annee: number,
  jusquA: string
): CreditAnnee | null {
  if (!bien.credit)
    return { interets: 0, capital: 0, assurance: 0, mensualites: 0 };
  const pret = pretDe(bien);
  if (!pret) return null;
  const e = pret.echeances.filter(
    (x) => anneeDe(x.date) === annee && x.date <= jusquA
  );
  return {
    interets: somme(e.map((x) => x.interets)),
    capital: somme(e.map((x) => x.capital)),
    assurance: arrondi(((bien.credit_assurance_annuelle ?? 0) / 12) * e.length),
    mensualites: e.length,
  };
}

export function finDuPret(bien: Bien): string | null {
  return pretDe(bien)?.echeances.at(-1)?.date ?? null;
}

/* ── Loyers ───────────────────────────────────────────────────────────────── */

export type EtatMois =
  | "recu"
  | "partiel"
  | "impaye"
  | "vacant"
  | "a_pointer"
  | "a_venir"
  | "vide";

export interface CaseMois {
  mois: string;
  etat: EtatMois;
  ligne: Loyer | null;
}

/** Part hors charges de ce qui est arrivé : un paiement partiel couvre d'abord le loyer. */
export function loyerHorsCharges(l: Loyer): number {
  return l.recu <= l.loyer ? l.recu : Math.max(l.loyer, l.recu - l.charges);
}

export function resteDu(l: Loyer): number {
  return Math.max(0, arrondi(l.loyer + l.charges - l.recu));
}

function etatLigne(l: Loyer): EtatMois {
  if (l.loyer + l.charges === 0 && l.recu === 0) return "vacant";
  if (resteDu(l) === 0) return "recu";
  return l.recu > 0 ? "partiel" : "impaye";
}

/**
 * Les douze mois d'un bien. Un mois sans pointage n'est réclamé qu'à partir du
 * début du suivi (création de la fiche ou premier pointage) et du bail en cours :
 * on ne demande pas à l'utilisateur de reconstituer son passé.
 */
export function casesLoyers(
  bien: Bien,
  loyers: Loyer[],
  annee: number,
  jour: string
): CaseMois[] {
  const siens = loyers.filter((l) => l.bien_id === bien.id);
  const parMois = new Map(siens.map((l) => [l.mois, l]));
  const debutSuivi = [moisDe(bien.created_at), ...siens.map((l) => l.mois)]
    .sort()[0];
  const debutBail = moisDe(bien.bail_debut ?? bien.date_achat ?? debutSuivi);
  const debut = debutBail > debutSuivi ? debutBail : debutSuivi;
  // En courte durée, un mois sans séjour est vide, pas en attente.
  const attendu =
    bien.actuellement_loue &&
    (bien.loyer_mensuel ?? 0) > 0 &&
    !estCourteDuree(bien);

  return moisDeLAnnee(annee).map((mois) => {
    const ligne = parMois.get(mois) ?? null;
    if (ligne) return { mois, ligne, etat: etatLigne(ligne) };
    if (mois > jour) return { mois, ligne, etat: "a_venir" };
    return {
      mois,
      ligne,
      etat: attendu && mois >= debut ? "a_pointer" : "vide",
    };
  });
}

/* ── Chantiers ────────────────────────────────────────────────────────────── */

export interface GroupeDepenses {
  /** Une dépense seule, ou un chantier et ses achats, du plus récent au plus ancien. */
  chantier: string | null;
  bienId: string;
  depenses: Depense[];
  total: number;
  du: string;
  au: string;
}

/** Les achats d'un même chantier réunis, le reste tel quel ; le plus récent d'abord. */
export function parChantier(depenses: Depense[]): GroupeDepenses[] {
  const groupes = new Map<string, Depense[]>();
  for (const d of depenses) {
    const cle = d.chantier ? `${d.bien_id}|${d.chantier}` : d.id;
    groupes.set(cle, [...(groupes.get(cle) ?? []), d]);
  }
  return [...groupes.values()]
    .map((l) => {
      const tries = [...l].sort((a, b) => b.date.localeCompare(a.date));
      return {
        chantier: l[0].chantier,
        bienId: l[0].bien_id,
        depenses: tries,
        total: somme(l.map((d) => d.montant)),
        du: tries.at(-1)!.date,
        au: tries[0].date,
      };
    })
    .sort((a, b) => b.au.localeCompare(a.au));
}

/* ── Une année ────────────────────────────────────────────────────────────── */

export interface BilanAnnee {
  annee: number;
  /** Loyers hors charges encaissés. */
  loyers: number;
  /** Provisions pour charges encaissées. */
  provisions: number;
  resteDu: number;
  moisPointes: number;
  moisVacants: number;
  depenses: Record<NatureDepense, number>;
  totalDepenses: number;
  nbDepenses: number;
  credit: CreditAnnee | null;
}

export function bilanAnnee(
  bien: Bien,
  suivi: Pick<Suivi, "loyers" | "depenses">,
  annee: number,
  jour: string
): BilanAnnee {
  const loyers = suivi.loyers.filter(
    (l) => l.bien_id === bien.id && anneeDe(l.mois) === annee
  );
  const depenses = suivi.depenses.filter(
    (d) => d.bien_id === bien.id && anneeDe(d.date) === annee
  );
  const parNature = Object.fromEntries(
    NATURES_DEPENSE.map((n) => [
      n,
      somme(depenses.filter((d) => d.nature === n).map((d) => d.montant)),
    ])
  ) as Record<NatureDepense, number>;
  const encaisses = somme(loyers.map(loyerHorsCharges));
  const totalDepenses = somme(depenses.map((d) => d.montant));
  return {
    annee,
    loyers: encaisses,
    provisions: arrondi(somme(loyers.map((l) => l.recu)) - encaisses),
    resteDu: somme(loyers.map(resteDu)),
    moisPointes: loyers.length,
    moisVacants: loyers.filter((l) => etatLigne(l) === "vacant").length,
    depenses: parNature,
    totalDepenses,
    nbDepenses: depenses.length,
    credit: creditAnnee(bien, annee, jour),
  };
}

/** Trésorerie d'un ou plusieurs biens sur une année, à l'euro : la ligne s'additionne telle qu'affichée. */
export interface Tresorerie {
  /** Loyers et provisions : les dépenses comprennent les charges du locataire. */
  encaisse: number;
  depenses: number;
  /** Échéances payées, assurance comprise. null : un prêt est incomplet. */
  prets: number | null;
  /** Avant impôt. */
  solde: number | null;
}

/** null : rien n'est enregistré sur l'année. Un bien sans suivi n'entre pas dans le compte. */
export function tresorerieDe(bilans: BilanAnnee[]): Tresorerie | null {
  const suivis = bilans.filter((b) => b.moisPointes > 0 || b.nbDepenses > 0);
  if (!suivis.length) return null;
  const euros = (f: (b: BilanAnnee) => number) =>
    Math.round(suivis.reduce((s, b) => s + f(b), 0));
  const encaisse = euros((b) => b.loyers + b.provisions);
  const depenses = euros((b) => b.totalDepenses);
  const prets = suivis.some((b) => !b.credit)
    ? null
    : euros((b) => b.credit!.interets + b.credit!.assurance) +
      euros((b) => b.credit!.capital);
  return {
    encaisse,
    depenses,
    prets,
    solde: prets == null ? null : encaisse - depenses - prets,
  };
}

/** Années pour lesquelles quelque chose est enregistré, la courante comprise, récentes d'abord. */
export function anneesSuivies(suivi: Suivi, jour: string): number[] {
  const annees = new Set<number>([anneeDe(jour)]);
  suivi.loyers.forEach((l) => annees.add(anneeDe(l.mois)));
  suivi.depenses.forEach((d) => annees.add(anneeDe(d.date)));
  suivi.valeurs.forEach((v) => annees.add(anneeDe(v.date)));
  return [...annees].filter((a) => a <= anneeDe(jour)).sort((a, b) => b - a);
}

/** Situation d'un bien à une date, à l'euro : les colonnes du parc s'additionnent telles qu'affichées. */
export interface Situation {
  valeur: ValeurRetenue | null;
  dette: number | null;
  net: number | null;
}

export function situationAu(
  bien: Bien,
  valeurs: Valeur[],
  date: string
): Situation {
  const retenue = valeurAu(bien, valeurs, date);
  const valeur = retenue && {
    ...retenue,
    montant: Math.round(retenue.montant),
  };
  const restant =
    bien.date_achat && bien.date_achat > date
      ? 0
      : capitalRestantDu(bien, date);
  const dette = restant == null ? null : Math.round(restant);
  return {
    valeur,
    dette,
    net: valeur && dette != null ? valeur.montant - dette : null,
  };
}

/** Totaux du parc à une date, avec ce qui manque pour qu'ils soient complets. */
export interface SituationParc {
  valeur: number;
  dette: number;
  net: number;
  /** Biens sans aucune valeur ni prix d'achat. */
  sansValeur: number;
  /** Biens comptés à leur prix d'achat, faute d'estimation. */
  auPrixAchat: number;
  detteInconnue: number;
}

export function situationParc(
  biens: Bien[],
  valeurs: Valeur[],
  date: string
): SituationParc {
  const detenus = biens.filter((b) => !b.date_achat || b.date_achat <= date);
  const s = detenus.map((b) => situationAu(b, valeurs, date));
  const valeur = somme(s.map((x) => x.valeur?.montant ?? 0));
  const dette = somme(s.map((x) => x.dette ?? 0));
  return {
    valeur,
    dette,
    net: valeur - dette,
    sansValeur: s.filter((x) => !x.valeur).length,
    auPrixAchat: s.filter((x) => x.valeur?.origine === "achat").length,
    detteInconnue: s.filter((x) => x.dette == null).length,
  };
}

/** Encaissements nets de dépenses rapportés au coût d'acquisition, sur une année pleine. */
export function rendementNet(bien: Bien, b: BilanAnnee): number | null {
  const cout = coutAcquisition(bien);
  if (!cout || b.moisPointes < 12) return null;
  return ((b.loyers + b.provisions - b.totalDepenses) / cout) * 100;
}
