import type { Bien, NatureDepense, Profil, Suivi } from "@/lib/types";
import { bienVierge } from "@/lib/bien";
import { ajouterMois, anneeDe } from "@/lib/dates";
import { capitalRestantDu, mensualiteTheorique, pretDe } from "@/lib/suivi";
import type { Objet } from "@/lib/quartier";
import type { CleVille } from "./lieux";
import {
  assurancePno,
  chargesCopro,
  estLogement,
  taxeFonciere,
  typeBien,
  valeurDe,
  type CleChantier,
  type Traits,
} from "./logement";
import type { Annonce, CleDefaut } from "./marche";
import { DEBUT, mondeAu, type Monde } from "./monde";

/*
  L'état d'une partie : des données simples, enregistrables telles quelles dans
  le navigateur. Biens, loyers et dépenses gardent la forme de « Mes biens », et
  passent donc par les mêmes calculs. Ce qui n'existe que dans le jeu vit à côté,
  dans une fiche par bien.
*/

export const VERSION = 1;

/* ── Qui joue ─────────────────────────────────────────────────────────────── */

export type Contrat =
  | "titulaire"
  | "cdi"
  | "essai"
  | "independant"
  | "chomage"
  | "arret"
  | "retraite";

export interface Travail {
  metier: string;
  contrat: Contrat;
  /** Net mensuel avant impôt, à temps plein. */
  salaire: number;
  /** Mois passés dans ce poste. */
  depuis: number;
  temps: 1 | 0.8 | 0.6;
  /** Mois de fin de l'essai, de l'arrêt ou des droits. */
  jusqua: number | null;
  /** Contrat retrouvé à la fin d'un arrêt. */
  retour?: Contrat;
}

export type Train = "serre" | "normal" | "aise";
export const FIGURINES = [
  "ines",
  "karim",
  "camille",
  "sylvie",
  "mateo",
  "helene",
  "marc",
  "vous",
] as const;
export type Figurine = (typeof FIGURINES)[number];

export interface Personne {
  prenom: string;
  figurine: Figurine;
  /** Au départ de la partie. */
  age: number;
  ville: CleVille;
  /** Mois de naissance des enfants, comptés depuis le départ : − 24 a deux ans. */
  enfants: number[];
  travail: Travail;
  conjoint: (Travail & { prenom: string }) | null;
  train: Train;
  bricoleur: boolean;
  /** Heures à soi dans un mois, avant de s'occuper d'un bien. */
  heures: number;
  retraite: number;
  /** Formation en cours : mois de fin. */
  formation: number | null;
  /** Dernier mois où une augmentation a été demandée. */
  demande: number;
  /** Activité au-dessus ou au-dessous de l'ordinaire, jusqu'à un mois donné. */
  elan: { facteur: number; fin: number } | null;
}

export type Toit =
  | { mode: "locataire"; ville: CleVille; loyer: number; surface: number }
  | { mode: "chez-soi"; bienId: string };

/* ── Un bien ──────────────────────────────────────────────────────────────── */

export type Garantie = "aucune" | "garant" | "visale";

export interface Candidat {
  nom: string;
  situation: string;
  /** Revenu mensuel net du foyer. */
  revenu: number;
  garantie: Garantie;
  /** Combien de temps la personne pense rester. */
  projet: "court" | "long";
}
export interface Locataire extends Candidat {
  entree: number;
  /** Soin apporté au logement, de 0 à 1. Jamais affiché. */
  soin: number;
  /** Envie de rester, de 0 à 100. */
  envie: number;
  /** Loyers dus, charges comprises. */
  du: number;
  /** Mois sans paiement encore à venir. */
  impaye: number;
  /** Mois où la procédure a commencé. */
  procedure: number | null;
  /** Un impayé serait pris en charge : garantie Visale, ou assurance du bailleur. */
  couvert: boolean;
}

export type Usage = "vide" | "habite" | "nu" | "meuble" | "sejours";

export interface Fiche {
  traits: Traits;
  usage: Usage;
  locataire: Locataire | null;
  /** Loyer demandé, hors charges. null : le bien n'est pas proposé. */
  demande: number | null;
  vacantDepuis: number | null;
  /** Loyer du dernier locataire : en zone tendue, il borne le suivant. */
  dernierLoyer: number | null;
  agence: boolean;
  gli: boolean;
  /** Révise le loyer chaque année selon l'indice. */
  revise: boolean;
  chantier: { cle: CleChantier | "remise"; fin: number } | null;
  defauts: CleDefaut[];
  /** Défaut que personne n'a vu. */
  cache: CleDefaut | null;
  vente: { prix: number; depuis: number } | null;
  cession: { prix: number; acte: number } | null;
  /** Mois depuis le dernier cran d'entretien. */
  usure: number;
  /** Ce que des décisions passées ont laissé : clé, mois. */
  marques: Record<string, number>;
  /** Amortissements déjà déduits au réel. */
  amorti: number;
  /** Part détenue, de 0 à 1. */
  part: number;
  /** Ce qu'il a rapporté et coûté depuis le départ, par genre. */
  cumul: Partial<Record<GenreFlux, number>>;
}

/* ── Un achat en cours ────────────────────────────────────────────────────── */

export type CleBanque = "habituelle" | "cooperative" | "en-ligne";

export interface Financement {
  banque: CleBanque;
  courtier: boolean;
  montant: number;
  apport: number;
  taux: number;
  annees: number;
  /** Par an. */
  assurance: number;
  mensualite: number;
}

export interface Achat {
  annonce: Annonce;
  prix: number;
  /** Mois de l'accord avec le vendeur. */
  accord: number;
  usage: "louer" | "habiter";
  chantier: CleChantier | null;
  /** null : le prêt reste à trouver, ou l'achat se fait comptant. */
  financement: Financement | null;
  comptant: boolean;
  /** Mois de la signature chez le notaire. */
  acte: number | null;
  /** Rachat de la part d'un proche dans un bien déjà détenu. */
  rachat: string | null;
}

/* ── Ce qui arrive ────────────────────────────────────────────────────────── */

/** Miniatures propres au jeu, en plus de celles du quartier. */
export type ObjetJeu = Objet | "banque" | "panneau" | "echafaudage" | "tirelire";

export interface Choix {
  cle: string;
  libelle: string;
  /** Ce qu'on sait de la suite au moment de choisir. */
  effet?: string;
  /** Pourquoi ce choix est fermé. */
  ferme?: string;
}
export interface Message {
  id: string;
  cle: string;
  mois: number;
  objet: ObjetJeu;
  titre: string;
  texte: string;
  bienId?: string;
  choix: Choix[];
  donnees?: Record<string, number | string>;
  candidats?: Candidat[];
}

export interface Fait {
  mois: number;
  objet: ObjetJeu;
  titre: string;
  detail?: string;
  bienId?: string;
  /** 3 : un tournant, gardé pour le récit de fin. */
  poids: 1 | 2 | 3;
}

export type GenreFlux =
  | "salaire"
  | "epargne"
  | "vie"
  | "toit"
  | "impot"
  | "loyer"
  | "charge"
  | "travaux"
  | "pret"
  | "achat"
  | "vente"
  | "autre";
export interface Flux {
  genre: GenreFlux;
  montant: number;
  bienId?: string;
}

export interface Releve {
  mois: number;
  compte: number;
  valeur: number;
  dette: number;
  heures: number;
  tranquillite: number;
}

/** L'impôt sur les loyers d'une année, arrêté au 31 décembre. */
export interface ImpotLoyers {
  annee: number;
  foncier: Categorie | null;
  meuble: Categorie | null;
  paye: number | null;
}
export interface Categorie {
  recettes: number;
  /** Base imposable de chaque régime ; en déficit, négative au réel. */
  micro: number | null;
  reel: number;
  /** Part d'un déficit foncier qui descend sur le revenu global. */
  imputable: number;
  reportable: number;
  amortissement: number;
  amortissementReporte: number;
}

/** Un crédit à la consommation, ou un engagement de tous les mois. */
export interface Dette {
  libelle: string;
  mensualite: number;
  /** Mois restants. */
  reste: number;
  /** La banque le compte dans le taux d'effort. */
  credit: boolean;
  heures?: number;
}

export type CleProjet =
  | "chez-soi"
  | "lever-le-pied"
  | "un-toit-chacun"
  | "la-maison"
  | "repartir"
  | "libre";

/** Ce qu'on sait d'une annonce : visite, défaut trouvé, dernière réponse du vendeur. */
export interface Vue {
  visite: boolean;
  /** Visitée avec un artisan. */
  artisan?: boolean;
  trouve?: boolean;
  /** Mois du dernier refus. */
  refus?: number;
  /** Contre-proposition du vendeur, et son mois. */
  contre?: { prix: number; mois: number };
}

export interface Humeur {
  libelle: string;
  valeur: number;
}

export interface Partie {
  version: number;
  graine: number;
  projet: CleProjet;
  mois: number;
  /** Dernier mois. */
  fin: number;
  moi: Personne;
  toit: Toit;
  compte: number;
  biens: Bien[];
  /** Biens vendus, gardés pour l'impôt de leur dernière année et pour le récit. */
  anciens: (Bien & { venduLe: string; venduA: number })[];
  fiches: Record<string, Fiche>;
  suivi: Suivi;
  profil: Profil;
  achat: Achat | null;
  vues: Record<string, Vue>;
  prises: string[];
  dettes: Dette[];
  courrier: Message[];
  journal: Fait[];
  flux: Flux[];
  releves: Releve[];
  impots: ImpotLoyers[];
  /** Déficits et amortissements des années passées, pas encore utilisés. */
  reserves: { foncier: number; bic: number; amortissements: number };
  /** Mois passés à découvert. */
  decouverts: number[];
  humeurs: Humeur[];
  /** Dernier mois où chaque aléa est arrivé, et rendez-vous pris pour plus tard. */
  vecus: Record<string, number>;
  promesses: { mois: number; cle: string; montant: number }[];
  /** Réponses et choix de vie, par mois : de quoi rejouer la même vie autrement. */
  decisions: Record<string, string>;
  tranquillite: number;
  heures: number;
  /** Heures passées sur ses biens depuis le départ, et ce mois-ci à venir. */
  temps: { biens: number; enPlus: number };
  suite: number;
  terminee: boolean;
}

/* ── Aides ────────────────────────────────────────────────────────────────── */

export const jourDe = (e: Pick<Partie, "mois">) => ajouterMois(DEBUT, e.mois);
export const mondeDe = (e: Pick<Partie, "graine" | "mois">): Monde =>
  mondeAu(e.graine, e.mois);
export const ageDe = (e: Partie) => e.moi.age + Math.floor(e.mois / 12);

/** Une copie qu'on peut modifier : les listes et les fiches sont neuves, leurs lignes non. */
export function copier(e: Partie): Partie {
  return {
    ...e,
    moi: {
      ...e.moi,
      enfants: [...e.moi.enfants],
      travail: { ...e.moi.travail },
      conjoint: e.moi.conjoint && { ...e.moi.conjoint },
    },
    toit: { ...e.toit },
    biens: e.biens.map((b) => ({ ...b })),
    anciens: [...e.anciens],
    fiches: Object.fromEntries(
      Object.entries(e.fiches).map(([id, f]) => [
        id,
        {
          ...f,
          traits: { ...f.traits, copro: f.traits.copro && { ...f.traits.copro } },
          locataire: f.locataire && { ...f.locataire },
          marques: { ...f.marques },
          cumul: { ...f.cumul },
          defauts: [...f.defauts],
        },
      ])
    ),
    suivi: {
      ...e.suivi,
      valeurs: [...e.suivi.valeurs],
      loyers: [...e.suivi.loyers],
      depenses: [...e.suivi.depenses],
    },
    profil: { ...e.profil },
    vues: { ...e.vues },
    prises: [...e.prises],
    dettes: e.dettes.map((d) => ({ ...d })),
    courrier: [...e.courrier],
    journal: [...e.journal],
    flux: [...e.flux],
    releves: [...e.releves],
    impots: e.impots.map((i) => ({ ...i })),
    reserves: { ...e.reserves },
    decouverts: [...e.decouverts],
    humeurs: e.humeurs.map((h) => ({ ...h })),
    vecus: { ...e.vecus },
    promesses: [...e.promesses],
    decisions: { ...e.decisions },
    temps: { ...e.temps },
  };
}

export function numero(e: Partie): string {
  e.suite++;
  return `j${e.suite}`;
}

export function dire(e: Partie, f: Omit<Fait, "mois">) {
  e.journal.push({ mois: e.mois, ...f });
}

export function bouger(e: Partie, genre: GenreFlux, montant: number, bienId?: string) {
  if (!montant) return;
  e.compte += montant;
  e.flux.push({ genre, montant, bienId });
  const f = bienId ? e.fiches[bienId] : undefined;
  if (f) f.cumul[genre] = (f.cumul[genre] ?? 0) + montant;
}

/** Un plan de surendettement court cinq ans, pendant lesquels personne ne prête. */
export const DUREE_PLAN = 60;
export const enPlan = (e: Partie) =>
  e.vecus.surendettement != null && e.mois - e.vecus.surendettement < DUREE_PLAN;

/** Une émotion qui s'efface en quelques mois. */
export function ressentir(e: Partie, libelle: string, valeur: number) {
  e.humeurs.push({ libelle, valeur });
}

/**
 * Une dépense pour un bien loué ou à louer entre dans le suivi, donc dans la
 * déclaration ; pour le toit du joueur, elle sort seulement du compte.
 */
export function payer(
  e: Partie,
  b: Bien,
  nature: NatureDepense,
  montant: number,
  libelle: string | null = null,
  options: { jour?: number; ordures?: number; genre?: GenreFlux } = {}
) {
  const m = Math.round(montant);
  if (!m) return;
  const travaux = nature === "travaux" || nature === "travaux_energie";
  bouger(e, options.genre ?? (travaux ? "travaux" : "charge"), -m, b.id);
  if (e.fiches[b.id].usage === "habite") return;
  e.suivi.depenses.push({
    id: numero(e),
    bien_id: b.id,
    date: `${jourDe(e).slice(0, 8)}${String(options.jour ?? 12).padStart(2, "0")}`,
    nature,
    montant: m,
    libelle,
    chantier: null,
    fournisseur: null,
    ordures_menageres: nature === "taxe_fonciere" ? (options.ordures ?? 0) : null,
  });
}

/* ── Prêts ────────────────────────────────────────────────────────────────── */

const prets = new WeakMap<Bien, ReturnType<typeof pretDe>>();
const cles = new Map<string, ReturnType<typeof pretDe>>();

/** L'échéancier d'un bien, gardé en mémoire : il ne change qu'avec le contrat. */
export function pretMemorise(b: Bien) {
  let p = prets.get(b);
  if (p !== undefined) return p;
  const cle = [
    b.credit_montant,
    b.credit_taux,
    b.credit_duree_mois,
    b.credit_mensualite,
    b.credit_date_debut,
    b.date_achat,
    b.credit_crd,
    b.credit_crd_date,
    b.credit,
  ].join("|");
  p = cles.get(cle);
  if (p === undefined) {
    p = pretDe(b);
    if (cles.size > 200) cles.clear();
    cles.set(cle, p);
  }
  prets.set(b, p);
  return p;
}

export function restantDu(b: Bien, jour: string): number {
  if (!b.credit) return 0;
  if (b.credit_crd != null) return capitalRestantDu(b, jour) ?? 0;
  const p = pretMemorise(b);
  if (!p) return 0;
  let reste = b.credit_montant ?? 0;
  for (const e of p.echeances) {
    if (e.date > jour) break;
    reste = e.restant;
  }
  return reste;
}

export function echeanceDuMois(b: Bien, jour: string): number {
  const p = b.credit ? pretMemorise(b) : null;
  const mois = jour.slice(0, 7);
  const e = p?.echeances.find((x) => x.date.slice(0, 7) === mois);
  return e ? e.interets + e.capital + (b.credit_assurance_annuelle ?? 0) / 12 : 0;
}

/** Mensualités en cours, assurances et crédits à la consommation compris. */
export function mensualites(e: Partie): number {
  const jour = jourDe(e);
  return (
    e.biens.reduce((s, b) => s + echeanceDuMois(b, jour), 0) +
    e.dettes.reduce((s, d) => s + (d.credit ? d.mensualite : 0), 0)
  );
}

export function emprunter(
  b: Bien,
  f: Pick<Financement, "montant" | "taux" | "annees" | "assurance">,
  premiere: string
) {
  b.credit = true;
  b.credit_montant = Math.round(f.montant);
  b.credit_taux = f.taux;
  b.credit_duree_mois = Math.round(f.annees * 12);
  b.credit_mensualite =
    Math.round(mensualiteTheorique(f.montant, f.taux, Math.round(f.annees * 12)) * 100) / 100;
  b.credit_assurance_annuelle = Math.round(f.assurance);
  b.credit_date_debut = premiere;
  b.credit_crd = null;
  b.credit_crd_date = null;
}

/* ── Patrimoine ───────────────────────────────────────────────────────────── */

export function valeurBien(e: Partie, b: Bien, monde = mondeDe(e)): number {
  const f = e.fiches[b.id];
  return valeurDe(f.traits, monde) * f.part;
}
export function valeurs(e: Partie): number {
  const monde = mondeDe(e);
  return e.biens.reduce((s, b) => s + valeurBien(e, b, monde), 0);
}
export function dettes(e: Partie): number {
  const jour = jourDe(e);
  return (
    e.biens.reduce((s, b) => s + restantDu(b, jour), 0) +
    e.dettes.reduce((s, d) => s + (d.credit ? d.mensualite * d.reste : 0), 0)
  );
}
export const patrimoine = (e: Partie) => e.compte + valeurs(e) - dettes(e);

/* ── Création d'un bien ───────────────────────────────────────────────────── */

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** « Rue de Siam », ou « 12 rue de Siam » si le nom est déjà pris. */
export function nomDe(e: Pick<Partie, "biens" | "anciens">, adresse: string): string {
  const rue = majuscule(adresse.replace(/^\d+\s*/, ""));
  const pris = [...e.biens, ...e.anciens].some((b) => b.nom === rue);
  return pris ? adresse : rue;
}

export function creerBien(
  e: Partie,
  o: {
    traits: Traits;
    adresse: string;
    ville: string;
    codePostal: string;
    prix: number;
    frais: number;
    mode?: Bien["mode_acquisition"];
  }
): Bien {
  const monde = mondeDe(e);
  const jour = jourDe(e);
  const { traits } = o;
  const tf = taxeFonciere(traits, monde);
  const b = bienVierge({
    id: `b${numero(e)}`,
    type: typeBien(traits.sorte),
    usage_principal: traits.sorte === "box" ? "stockage" : "stationnement",
    nom: nomDe(e, o.adresse),
    adresse: o.adresse,
    ville: o.ville,
    code_postal: o.codePostal,
    en_copropriete: traits.copro != null,
    mode_acquisition: o.mode ?? "achat",
    actuellement_loue: false,
    prix_achat: Math.round(o.prix),
    date_achat: jour,
    frais_notaire: Math.round(o.frais),
    taxe_fonciere: tf.taxe + tf.ordures,
    charges_copro_annuelles: traits.copro
      ? Math.round((estLogement(traits.sorte) ? traits.surface : 9) * traits.copro.charges)
      : null,
    assurance_pno_annuelle: assurancePno(traits, monde),
    surface_m2: estLogement(traits.sorte) ? traits.surface : null,
    classe_dpe: traits.dpe,
    dpe_date: traits.dpe ? jour : null,
    created_at: `${jour}T00:00:00Z`,
    updated_at: `${jour}T00:00:00Z`,
  });
  e.biens.push(b);
  e.fiches[b.id] = {
    traits,
    usage: "vide",
    locataire: null,
    demande: null,
    vacantDepuis: e.mois,
    dernierLoyer: null,
    agence: false,
    gli: false,
    revise: true,
    chantier: null,
    defauts: [],
    cache: null,
    vente: null,
    cession: null,
    usure: 0,
    marques: {},
    amorti: 0,
    part: 1,
    cumul: {},
  };
  return b;
}

/** Recale les charges annuelles de la fiche sur le mois en cours. */
export function coutsAnnuels(e: Partie, b: Bien) {
  const { traits } = e.fiches[b.id];
  const monde = mondeDe(e);
  const tf = taxeFonciere(traits, monde);
  return {
    taxe: tf.taxe + tf.ordures,
    ordures: tf.ordures,
    copro: chargesCopro(traits, monde),
    assurance: assurancePno(traits, monde),
  };
}

export const loues = (e: Partie) =>
  e.biens.filter((b) => e.fiches[b.id].usage !== "habite");
export const anneeCourante = (e: Partie) => anneeDe(jourDe(e));

/* ── Demander une décision ────────────────────────────────────────────────── */

export function demander(e: Partie, m: Omit<Message, "id" | "mois">) {
  e.courrier.push({ id: numero(e), mois: e.mois, ...m });
}
