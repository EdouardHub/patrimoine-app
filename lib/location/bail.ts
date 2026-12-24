import type { Bien, Depense, Evenement, Loyer, TypeLocationMeublee } from "../types";
import { ajouterJours, ajouterMois, anneeDe } from "../dates";
import { formatDate, formatEuros } from "../format";
import type { Lecteur } from "../saisie";
import { typeLocation, type NomDocument, type TypeLocation } from "./pieces";

/*
  Le contenu des documents d'une location : les champs, qui les demande, ce que
  la fiche du bien en sait déjà. Les documents eux-mêmes sont dans
  components/location. Montants du logement entier, comme sur un bail : la fiche,
  elle, garde la part de l'utilisateur.
*/

export interface Bail {
  /* Parties */
  bailleur?: string | null;
  bailleur_adresse?: string | null;
  bailleur_qualite?: "physique" | "sci_familiale" | "morale" | null;
  bailleur_email?: string | null;
  bailleur_telephone?: string | null;
  /** Un nom par ligne. */
  locataires?: string | null;
  locataire_adresse?: string | null;
  locataire_email?: string | null;
  locataire_telephone?: string | null;
  etudiant?: boolean | null;
  /* Lieux */
  complement?: string | null;
  identifiant_fiscal?: string | null;
  habitat?: "collectif" | "individuel" | null;
  nb_pieces?: number | null;
  annexes?: string | null;
  equipements?: string | null;
  chauffage?: string | null;
  eau_chaude?: string | null;
  privatifs?: string | null;
  communs?: string | null;
  internet?: string | null;
  usage?: "habitation" | "mixte" | null;
  residence_principale?: boolean | null;
  remis?: string | null;
  /* Durée */
  debut?: string | null;
  /** Séjour de tourisme seulement ; ailleurs, le terme se calcule. */
  fin?: string | null;
  duree_mois?: number | null;
  motif_duree?: string | null;
  preavis_mois?: number | null;
  /* Argent */
  loyer?: number | null;
  charges?: number | null;
  charges_mode?: "provisions" | "forfait" | "reel" | null;
  depot?: number | null;
  jour_paiement?: number | null;
  terme?: "echoir" | "echu" | null;
  irl?: string | null;
  dernier_loyer?: number | null;
  dernier_loyer_le?: string | null;
  dernier_loyer_revise_le?: string | null;
  zone_tendue?: "oui" | "non" | null;
  loyer_reference?: number | null;
  loyer_majore?: number | null;
  complement_loyer?: number | null;
  complement_motif?: string | null;
  classe_climat?: "A" | "B" | "C" | "D" | "E" | "F" | "G" | null;
  energie?: string | null;
  energie_annee?: string | null;
  travaux?: string | null;
  /* Clauses */
  clause_assurance?: boolean | null;
  clause_troubles?: boolean | null;
  conditions?: string | null;
  /* Séjour */
  enregistrement?: string | null;
  personnes?: number | null;
  arrivee_heure?: string | null;
  depart_heure?: string | null;
  taxe_sejour?: number | null;
  avance?: number | null;
  avance_nature?: "arrhes" | "acompte" | null;
  annulation?: string | null;
  /* Caution */
  caution?: string | null;
  caution_naissance?: string | null;
  caution_adresse?: string | null;
  caution_solidaire?: boolean | null;
  caution_maximum?: number | null;
  caution_jusquau?: string | null;
  caution_pour?: string | null;
  /* Remise des clés */
  etat?: "entree" | "sortie" | null;
  etat_le?: string | null;
  salles?: string | null;
  compteurs?: string | null;
  cles?: string | null;
  mobilier?: string | null;
  /* Annonce */
  annonce?: string | null;
  disponible_le?: string | null;
  /* Signature */
  fait_a?: string | null;
  fait_le?: string | null;
}

type Genre = "texte" | "long" | "montant" | "nombre" | "date" | "choix" | "case";

export interface Contexte {
  bien: Bien;
  type: TypeLocation;
  document: NomDocument;
  bail: Bail;
}

export interface Champ {
  cle: keyof Bail;
  libelle: string;
  genre: Genre;
  groupe: string;
  docs: NomDocument[];
  types?: TypeLocation[];
  si?: (c: Contexte) => boolean;
  /** Sans lui, le document est incomplet : la loi ou le bon sens le demande. */
  requis?: boolean | ((c: Contexte) => boolean);
  options?: readonly (readonly [string, string])[];
  suffixe?: string;
  aide?: string | ((c: Contexte) => string | undefined);
  /** Où trouver la réponse. */
  lien?: { href: string; libelle: string };
  /** Sur toute la largeur du formulaire. */
  large?: boolean;
}

const RESIDENCE: TypeLocation[] = ["vide", "meublee"];
const LOGEMENT: TypeLocation[] = ["vide", "meublee", "tourisme"];
const LETTRES = ["A", "B", "C", "D", "E", "F", "G"] as const;
const SIGNES: NomDocument[] = ["bail", "etat-des-lieux", "inventaire", "caution"];
const plusieurs = (c: Contexte) => locatairesDe(c.bail).length > 1;

export const CHAMPS: Champ[] = [
  /* ── Annonce ───────────────────────────────────────────────────────────── */
  { cle: "annonce", libelle: "Description", genre: "long", groupe: "Annonce", docs: ["annonce"], large: true },
  { cle: "disponible_le", libelle: "Disponible le", genre: "date", groupe: "Annonce", docs: ["annonce"], types: ["vide", "meublee", "stationnement"] },

  /* ── Parties ───────────────────────────────────────────────────────────── */
  { cle: "bailleur", libelle: "Propriétaire", genre: "texte", groupe: "Parties", docs: SIGNES, requis: true, aide: "Prénom et nom, ou société." },
  { cle: "bailleur_adresse", libelle: "Son adresse", genre: "texte", groupe: "Parties", docs: SIGNES, requis: true },
  {
    cle: "bailleur_qualite", libelle: "Qualité", genre: "choix", groupe: "Parties", docs: ["bail", "caution"], types: RESIDENCE,
    options: [["physique", "Particulier"], ["sci_familiale", "SCI familiale"], ["morale", "Autre société"]],
  },
  { cle: "bailleur_email", libelle: "Son e-mail", genre: "texte", groupe: "Parties", docs: ["bail"], aide: "Facultatif." },
  { cle: "bailleur_telephone", libelle: "Son téléphone", genre: "texte", groupe: "Parties", docs: ["bail"], aide: "Facultatif." },
  { cle: "locataires", libelle: "Locataire", genre: "long", groupe: "Parties", docs: SIGNES, requis: true, aide: "Prénom et nom, un par ligne." },
  { cle: "locataire_adresse", libelle: "Son adresse actuelle", genre: "texte", groupe: "Parties", docs: ["bail"], types: ["stationnement", "tourisme"], requis: true },
  { cle: "locataire_email", libelle: "Son e-mail", genre: "texte", groupe: "Parties", docs: ["bail"], aide: "Facultatif." },
  { cle: "locataire_telephone", libelle: "Son téléphone", genre: "texte", groupe: "Parties", docs: ["bail"], aide: "Facultatif." },
  { cle: "etudiant", libelle: "Locataire étudiant, bail de 9 mois", genre: "case", groupe: "Parties", docs: ["bail"], types: ["meublee"] },

  /* ── Séjour ────────────────────────────────────────────────────────────── */
  { cle: "debut", libelle: "Arrivée", genre: "date", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true },
  { cle: "arrivee_heure", libelle: "À partir de", genre: "texte", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true },
  { cle: "fin", libelle: "Départ", genre: "date", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true },
  { cle: "depart_heure", libelle: "Avant", genre: "texte", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true },
  { cle: "personnes", libelle: "Personnes au plus", genre: "nombre", groupe: "Séjour", docs: ["bail", "annonce"], types: ["tourisme"], requis: true },
  { cle: "loyer", libelle: "Prix du séjour", genre: "montant", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true },
  { cle: "taxe_sejour", libelle: "Taxe de séjour", genre: "montant", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true, aide: "Montant du séjour. 0 si la plateforme la perçoit." },
  { cle: "depot", libelle: "Dépôt de garantie", genre: "montant", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], requis: true, aide: "0 s'il n'y en a pas." },
  { cle: "avance", libelle: "Versé à la réservation", genre: "montant", groupe: "Séjour", docs: ["bail"], types: ["tourisme"] },
  { cle: "avance_nature", libelle: "À titre de", genre: "choix", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], options: [["arrhes", "Arrhes"], ["acompte", "Acompte"]] },
  { cle: "annulation", libelle: "Autres conditions d'annulation", genre: "long", groupe: "Séjour", docs: ["bail"], types: ["tourisme"], large: true },

  /* ── Lieux ─────────────────────────────────────────────────────────────── */
  { cle: "complement", libelle: "Bâtiment, étage, porte ou numéro", genre: "texte", groupe: "Lieux", docs: [...SIGNES, "annonce"] },
  { cle: "enregistrement", libelle: "Numéro d'enregistrement", genre: "texte", groupe: "Lieux", docs: ["bail", "annonce"], types: ["tourisme"], aide: "S'il a été délivré." },
  {
    cle: "identifiant_fiscal", libelle: "Identifiant fiscal du logement", genre: "texte", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, requis: true,
    aide: "Sur impots.gouv.fr, « Biens immobiliers ». Exigé depuis 2024.",
  },
  { cle: "habitat", libelle: "Habitat", genre: "choix", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, options: [["collectif", "Immeuble collectif"], ["individuel", "Individuel"]] },
  { cle: "nb_pieces", libelle: "Pièces principales", genre: "nombre", groupe: "Lieux", docs: ["bail", "annonce"], types: LOGEMENT, requis: true, aide: "Séjour et chambres." },
  { cle: "chauffage", libelle: "Chauffage", genre: "texte", groupe: "Lieux", docs: ["bail", "annonce"], types: RESIDENCE, requis: true, aide: "Individuel électrique, collectif au gaz réparti par compteur…" },
  { cle: "eau_chaude", libelle: "Eau chaude", genre: "texte", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, requis: true, aide: "Individuelle ou collective, et sa répartition." },
  { cle: "equipements", libelle: "Équipements", genre: "long", groupe: "Lieux", docs: ["bail", "annonce"], types: LOGEMENT, aide: "Cuisine équipée, sanitaires…" },
  { cle: "annexes", libelle: "Autres parties du logement", genre: "texte", groupe: "Lieux", docs: ["bail", "annonce"], types: LOGEMENT, aide: "Balcon, grenier, jardin…" },
  { cle: "privatifs", libelle: "Annexes réservées au locataire", genre: "texte", groupe: "Lieux", docs: ["bail", "annonce"], types: RESIDENCE, aide: "Cave, parking, garage…" },
  { cle: "communs", libelle: "Parties et équipements communs", genre: "texte", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, si: (c) => c.bail.habitat !== "individuel", aide: "Ascenseur, local à vélos, gardien…" },
  { cle: "internet", libelle: "Télévision et internet", genre: "texte", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, aide: "Fibre, antenne collective…" },
  { cle: "usage", libelle: "Usage", genre: "choix", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, options: [["habitation", "Habitation"], ["mixte", "Habitation et profession"]] },
  { cle: "residence_principale", libelle: "Secteur réservé aux résidences principales par le PLU", genre: "case", groupe: "Lieux", docs: ["bail"], types: RESIDENCE, large: true },
  { cle: "remis", libelle: "Remis au locataire", genre: "texte", groupe: "Lieux", docs: ["bail"], types: ["stationnement"], requis: true, aide: "Une clé, un badge, une télécommande…" },

  /* ── Durée ─────────────────────────────────────────────────────────────── */
  { cle: "debut", libelle: "Date d'effet", genre: "date", groupe: "Durée", docs: ["bail", "caution"], types: ["vide", "meublee", "stationnement"], requis: true },
  { cle: "duree_mois", libelle: "Durée", genre: "nombre", suffixe: "mois", groupe: "Durée", docs: ["bail"], types: ["vide", "meublee", "stationnement"], requis: true },
  { cle: "preavis_mois", libelle: "Préavis", genre: "nombre", suffixe: "mois", groupe: "Durée", docs: ["bail"], types: ["stationnement"], requis: true },
  {
    cle: "motif_duree", libelle: "Événement qui justifie une durée réduite", genre: "texte", groupe: "Durée", docs: ["bail"], types: ["vide"], large: true,
    si: (c) => (c.bail.duree_mois ?? 99) < dureeMinimale(c.type, c.bail), requis: true,
    aide: "Familial ou professionnel, d'un an au moins, à confirmer deux mois avant le terme.",
  },

  /* ── Loyer ─────────────────────────────────────────────────────────────── */
  { cle: "loyer", libelle: "Loyer hors charges", genre: "montant", groupe: "Loyer", docs: ["bail", "caution", "annonce"], types: ["vide", "meublee", "stationnement"], requis: true, aide: "Par mois." },
  { cle: "charges", libelle: "Charges", genre: "montant", groupe: "Loyer", docs: ["bail", "caution", "annonce"], types: ["vide", "meublee", "stationnement"], requis: true, aide: "Par mois. 0 s'il n'y en a pas." },
  {
    cle: "charges_mode", libelle: "Réglées par", genre: "choix", groupe: "Loyer", docs: ["bail"], types: ["meublee"],
    options: [["provisions", "Provisions et régularisation"], ["forfait", "Forfait"], ["reel", "Paiement au réel"]],
  },
  {
    cle: "charges_mode", libelle: "Réglées par", genre: "choix", groupe: "Loyer", docs: ["bail"], types: ["vide"],
    options: [["provisions", "Provisions et régularisation"], ["reel", "Paiement au réel"]],
  },
  {
    cle: "depot", libelle: "Dépôt de garantie", genre: "montant", groupe: "Loyer", docs: ["bail", "annonce"], types: ["vide", "meublee", "stationnement"], requis: true,
    aide: (c) => (c.type === "stationnement" ? "0 s'il n'y en a pas." : `Au plus ${c.type === "vide" ? "un mois" : "deux mois"} de loyer hors charges.`),
  },
  { cle: "jour_paiement", libelle: "Payé le", genre: "nombre", suffixe: "du mois", groupe: "Loyer", docs: ["bail"], types: ["vide", "meublee", "stationnement"], requis: true },
  { cle: "terme", libelle: "Terme", genre: "choix", groupe: "Loyer", docs: ["bail"], types: ["vide", "meublee", "stationnement"], options: [["echoir", "À échoir"], ["echu", "Échu"]] },
  {
    cle: "irl", libelle: "IRL de référence", genre: "texte", groupe: "Loyer", docs: ["bail", "caution"], types: ["vide", "meublee", "stationnement"],
    aide: "Le dernier publié à la signature, par exemple T3 2026. Vide : loyer non révisable.",
  },
  { cle: "dernier_loyer", libelle: "Dernier loyer du précédent locataire", genre: "montant", groupe: "Loyer", docs: ["bail"], types: RESIDENCE, aide: "Obligatoire s'il est parti depuis moins de 18 mois." },
  { cle: "dernier_loyer_le", libelle: "Versé le", genre: "date", groupe: "Loyer", docs: ["bail"], types: RESIDENCE, si: (c) => !!c.bail.dernier_loyer, requis: true },
  { cle: "dernier_loyer_revise_le", libelle: "Révisé pour la dernière fois le", genre: "date", groupe: "Loyer", docs: ["bail"], types: RESIDENCE, si: (c) => !!c.bail.dernier_loyer },
  {
    cle: "zone_tendue", libelle: "Commune en zone tendue", genre: "choix", groupe: "Loyer", docs: ["bail"], types: RESIDENCE, requis: true,
    options: [["", "Non renseigné"], ["oui", "Oui"], ["non", "Non"]],
    // Une commune où le loyer est plafonné est toujours en zone tendue.
    si: (c) => !c.bien.zone_encadrement,
    lien: { href: "https://www.service-public.gouv.fr/simulateur/calcul/zones-tendues", libelle: "Vérifier la commune" },
  },
  { cle: "loyer_reference", libelle: "Loyer de référence", genre: "montant", suffixe: "€/m²", groupe: "Loyer", docs: ["bail", "annonce"], types: RESIDENCE, si: (c) => c.bien.zone_encadrement, requis: true },
  { cle: "loyer_majore", libelle: "Loyer de référence majoré", genre: "montant", suffixe: "€/m²", groupe: "Loyer", docs: ["bail", "annonce"], types: RESIDENCE, si: (c) => c.bien.zone_encadrement, requis: true },
  { cle: "complement_loyer", libelle: "Complément de loyer", genre: "montant", groupe: "Loyer", docs: ["bail", "annonce"], types: RESIDENCE, si: (c) => c.bien.zone_encadrement, aide: "Compris dans le loyer." },
  { cle: "complement_motif", libelle: "Ce qui justifie le complément", genre: "texte", groupe: "Loyer", docs: ["bail"], types: RESIDENCE, large: true, si: (c) => c.bien.zone_encadrement && !!c.bail.complement_loyer, requis: true },

  /* ── Énergie et travaux ────────────────────────────────────────────────── */
  { cle: "energie", libelle: "Dépenses annuelles d'énergie", genre: "texte", groupe: "Énergie et travaux", docs: ["bail", "annonce"], types: RESIDENCE, requis: true, aide: "Sur le DPE : « entre 620 et 890 € »." },
  { cle: "energie_annee", libelle: "Prix de l'énergie de", genre: "texte", groupe: "Énergie et travaux", docs: ["bail", "annonce"], types: RESIDENCE, requis: true, aide: "Année de référence, sur le DPE." },
  { cle: "classe_climat", libelle: "Classe climat", genre: "choix", groupe: "Énergie et travaux", docs: ["annonce"], types: RESIDENCE, requis: true, options: [["", "Non renseignée"], ...LETTRES.map((x) => [x, x] as const)], aide: "Seconde lettre du DPE." },
  { cle: "travaux", libelle: "Travaux depuis le dernier locataire", genre: "long", groupe: "Énergie et travaux", docs: ["bail"], types: RESIDENCE, large: true, aide: "Nature et montant : amélioration ou mise aux normes de décence. À part, ceux des six derniers mois." },

  /* ── Clauses ───────────────────────────────────────────────────────────── */
  { cle: "clause_assurance", libelle: "Résiliation à défaut d'assurance", genre: "case", groupe: "Clauses", docs: ["bail"], types: RESIDENCE, large: true },
  { cle: "clause_troubles", libelle: "Résiliation pour troubles de voisinage jugés", genre: "case", groupe: "Clauses", docs: ["bail"], types: RESIDENCE, large: true },
  { cle: "conditions", libelle: "Conditions particulières", genre: "long", groupe: "Clauses", docs: ["bail"], large: true },

  /* ── Caution ───────────────────────────────────────────────────────────── */
  { cle: "caution", libelle: "Caution", genre: "texte", groupe: "Caution", docs: ["caution"], requis: true, aide: "Prénom et nom." },
  { cle: "caution_naissance", libelle: "Née le, à", genre: "texte", groupe: "Caution", docs: ["caution"], requis: true },
  { cle: "caution_adresse", libelle: "Son adresse", genre: "texte", groupe: "Caution", docs: ["caution"], requis: true, large: true },
  { cle: "caution_solidaire", libelle: "Caution solidaire", genre: "case", groupe: "Caution", docs: ["caution"], large: true },
  { cle: "caution_pour", libelle: "Colocataire garanti", genre: "texte", groupe: "Caution", docs: ["caution"], si: plusieurs, requis: true, large: true, aide: "Son départ met fin à l'engagement. Sans ce nom, l'acte est nul." },
  { cle: "caution_maximum", libelle: "Montant maximal", genre: "montant", groupe: "Caution", docs: ["caution"], requis: true, aide: "Loyers, charges et réparations compris." },
  { cle: "caution_jusquau", libelle: "Jusqu'au", genre: "date", groupe: "Caution", docs: ["caution"], aide: "Vide : durée indéterminée, résiliable par la caution au terme du bail." },

  /* ── Remise des clés ───────────────────────────────────────────────────── */
  { cle: "etat_le", libelle: "Établi le", genre: "date", groupe: "Remise des clés", docs: ["etat-des-lieux", "inventaire"], aide: "Vide : à dater à la main." },
  { cle: "salles", libelle: "Pièces à décrire", genre: "long", groupe: "Remise des clés", docs: ["etat-des-lieux"], requis: true, large: true, aide: "Une par ligne." },
  { cle: "compteurs", libelle: "Compteurs", genre: "long", groupe: "Remise des clés", docs: ["etat-des-lieux"], types: LOGEMENT, aide: "Un par ligne." },
  { cle: "cles", libelle: "Clés et accès", genre: "long", groupe: "Remise des clés", docs: ["etat-des-lieux"], aide: "Une ligne par accès : ce que la clé ouvre." },
  { cle: "mobilier", libelle: "Mobilier", genre: "long", groupe: "Remise des clés", docs: ["inventaire"], requis: true, large: true, aide: "Un par ligne, avec le nombre : « Assiettes : 6 ». Les premiers sont ceux que le décret impose." },

  /* ── Signature ─────────────────────────────────────────────────────────── */
  { cle: "fait_a", libelle: "Fait à", genre: "texte", groupe: "Signature", docs: ["bail", "caution"], aide: "Vide : à écrire à la main." },
  { cle: "fait_le", libelle: "Le", genre: "date", groupe: "Signature", docs: ["bail", "caution"] },
];

export function champsDe(c: Contexte): Champ[] {
  return CHAMPS.filter(
    (x) =>
      x.docs.includes(c.document) &&
      (!x.types || x.types.includes(c.type)) &&
      (!x.si || x.si(c))
  );
}

/** Lit les champs présents dans un formulaire ; les autres gardent leur valeur. */
export function lireBail(l: Lecteur, c: Contexte): Bail {
  const lus: Record<string, unknown> = {};
  for (const x of CHAMPS) {
    if (!x.docs.includes(c.document) || (x.types && !x.types.includes(c.type))) continue;
    const lu =
      x.genre === "montant"
        ? l.montant(x.cle, 10_000_000)
        : x.genre === "nombre"
          ? l.montant(x.cle, 1200)
          : x.genre === "date"
            ? l.date(x.cle)
            : x.genre === "case"
              ? l.coche(x.cle)
              : x.genre === "choix"
                ? l.choix(x.cle, x.options!.map(([v]) => v).filter(Boolean))
                : l.texte(x.cle, x.genre === "long" ? 4000 : 300);
    lus[x.cle] = x.genre === "nombre" && lu != null ? Math.round(lu as number) : lu;
  }
  // Un champ masqué n'est pas dans le formulaire : sa valeur n'est pas « vide ».
  const suite: Bail = { ...c.bail, ...lus };
  for (const x of CHAMPS) {
    if (x.cle in lus && x.si && !x.si({ ...c, bail: suite })) {
      (suite as Record<string, unknown>)[x.cle] = c.bail[x.cle] ?? null;
    }
  }
  return suite;
}

/** Les champs exigés et vides, dans l'ordre du formulaire. */
export function manquants(c: Contexte): Champ[] {
  return champsDe(c).filter((x) => {
    const requis = typeof x.requis === "function" ? x.requis(c) : x.requis;
    return requis && c.bail[x.cle] == null;
  });
}

/** Ce que l'acte prend sur la fiche du bien, et qu'elle n'a pas. */
export function manquantsFiche({ bien: b, type, document }: Contexte): string[] {
  const residence = type === "vide" || type === "meublee";
  const l: string[] = [];
  if (!b.adresse || !b.code_postal || !b.ville) l.push("adresse complète");
  if (document === "bail" || document === "annonce") {
    if (type !== "stationnement" && b.surface_m2 == null) l.push("surface");
    if (residence && !b.classe_dpe) l.push("classe DPE");
  }
  return l;
}

export const locatairesDe = (b: Bail): string[] =>
  (b.locataires ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

export const lignesDe = (v: string | null | undefined): string[] =>
  (v ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

/* ── Règles ───────────────────────────────────────────────────────────────── */

export function dureeMinimale(type: TypeLocation, b: Bail): number {
  if (type === "vide") return b.bailleur_qualite === "morale" ? 72 : 36;
  if (type === "meublee") return b.etudiant ? 9 : 12;
  return 1;
}

/** Dernier jour du bail. */
export function termeDe(b: Bail): string | null {
  return b.debut && b.duree_mois
    ? ajouterJours(ajouterMois(b.debut, b.duree_mois), -1)
    : null;
}

/** Les départements d'outre-mer ont leur propre calendrier de décence énergétique. */
export const enMetropole = (b: Pick<Bien, "code_postal">) =>
  !(b.code_postal ?? "").startsWith("97");

/** Premier jour où la classe du logement interdit un nouveau bail. */
export function finDeLocation(b: Pick<Bien, "code_postal" | "classe_dpe">): string | null {
  const dates: Partial<Record<NonNullable<Bien["classe_dpe"]>, string>> = enMetropole(b)
    ? { G: "2025-01-01", F: "2028-01-01", E: "2034-01-01" }
    : { G: "2028-01-01", F: "2031-01-01" };
  return (b.classe_dpe && dates[b.classe_dpe]) ?? null;
}

/** Ce qui contredit la loi dans ce qui est saisi. Une donnée absente ne produit rien. */
export function controles(c: Contexte, jour: string): string[] {
  const { bien, bail: b, type, document } = c;
  const l: string[] = [];
  const residence = type === "vide" || type === "meublee";
  if (residence && document !== "etat-des-lieux" && document !== "inventaire") {
    const dpe = bien.classe_dpe;
    const fin = finDeLocation(bien);
    if (fin && (b.debut ?? jour) >= fin)
      l.push(`DPE ${dpe} : ce logement ne peut plus être loué depuis ${anneeDe(fin)}.`);
    if (b.dernier_loyer != null && b.loyer != null && b.loyer > b.dernier_loyer) {
      const avant = formatEuros(b.dernier_loyer, { decimales: 2 });
      if (dpe === "F" || dpe === "G")
        l.push(`DPE ${dpe} : le loyer ne peut pas dépasser celui du précédent locataire, ${avant}.`);
      else if (bien.zone_encadrement || b.zone_tendue === "oui")
        l.push(
          `Zone tendue : au-dessus des ${avant} du précédent locataire, il faut une révision IRL non faite depuis un an, ou des travaux.`
        );
    }
    if (b.depot != null && b.loyer != null) {
      const mois = type === "vide" ? 1 : 2;
      if (b.depot > b.loyer * mois + 0.005)
        l.push(
          `Dépôt de garantie au-dessus du maximum, ${formatEuros(b.loyer * mois, { decimales: 2 })}.`
        );
    }
    const plafond =
      bien.zone_encadrement && b.loyer_majore && bien.surface_m2
        ? b.loyer_majore * bien.surface_m2 + (b.complement_loyer ?? 0)
        : null;
    if (plafond != null && b.loyer != null && b.loyer > plafond + 0.005)
      l.push(
        `Loyer au-dessus du plafond, ${formatEuros(plafond, { decimales: 2 })} pour ${bien.surface_m2!.toLocaleString("fr-FR")} m².`
      );
  }
  if (document === "bail" && residence && b.duree_mois != null) {
    const minimum = dureeMinimale(type, b);
    if (type === "vide" ? b.duree_mois < 12 : b.duree_mois < minimum)
      l.push(`Durée trop courte : ${type === "vide" ? 12 : minimum} mois au moins.`);
  }
  if (document === "bail" && type === "tourisme" && b.debut && b.fin) {
    if (b.fin <= b.debut) l.push("Le départ précède l'arrivée.");
    else if (b.fin > ajouterJours(b.debut, 90))
      l.push("Un même client ne peut pas rester plus de 90 jours.");
  }
  if (document === "caution" && bien.assurance_gli_annuelle && !b.etudiant)
    l.push(
      "Assurance loyers impayés sur la fiche : une caution ne peut s'y ajouter que pour un étudiant ou un apprenti."
    );
  if (document === "caution" && b.bailleur_qualite === "morale")
    l.push(
      "Bailleur société, hors SCI familiale : la caution d'un particulier n'est permise que pour un étudiant non boursier."
    );
  return l;
}

/* ── Ce que le dossier sait déjà ──────────────────────────────────────────── */

/** Le mobilier qu'impose le décret n° 2015-981, dans son ordre. */
export const MOBILIER_OBLIGATOIRE = [
  "Literie avec couette ou couverture : 1",
  "Volets ou rideaux dans les chambres : 1",
  "Plaques de cuisson : 1",
  "Four ou micro-ondes : 1",
  "Réfrigérateur avec congélateur ou compartiment à -6 °C : 1",
  "Assiettes : 6",
  "Verres : 6",
  "Couverts : 6",
  "Casseroles et poêles : 3",
  "Ustensiles de cuisine : 5",
  "Table : 1",
  "Sièges : 2",
  "Étagères de rangement : 2",
  "Luminaires : 3",
  "Balai, serpillière ou aspirateur : 1",
];

function sallesDe(type: TypeLocation, nb: number | null | undefined): string {
  if (type === "stationnement") return "Emplacement";
  const chambres = Math.max(0, (nb ?? 1) - 1);
  return [
    "Entrée",
    chambres ? "Séjour" : "Pièce principale",
    "Cuisine",
    ...Array.from({ length: chambres }, (_, i) => (chambres > 1 ? `Chambre ${i + 1}` : "Chambre")),
    "Salle d'eau",
    "WC",
  ].join("\n");
}

const rangMois = (iso: string) => anneeDe(iso) * 12 + Number(iso.slice(5, 7));
const arrondi = (v: number) => Math.round(v * 100) / 100;

/** De la part de l'utilisateur au montant entier, et retour. */
export const enEntier = (b: Pick<Bien, "quote_part">, v: number | null) =>
  v == null ? null : arrondi((v * 100) / (b.quote_part || 100));
export const enPart = (b: Pick<Bien, "quote_part">, v: number | null | undefined) =>
  v == null ? null : arrondi((v * (b.quote_part || 100)) / 100);

/** Le bailleur se saisit une fois : les autres biens le reprennent. */
const DU_BAILLEUR = [
  "bailleur",
  "bailleur_adresse",
  "bailleur_qualite",
  "bailleur_email",
  "bailleur_telephone",
] as const satisfies readonly (keyof Bail)[];

/** Ce qui change avec le locataire ; le reste décrit le bien et se garde. */
export const DU_LOCATAIRE = [
  "locataires", "locataire_adresse", "locataire_email", "locataire_telephone", "etudiant",
  "debut", "fin", "duree_mois", "motif_duree", "loyer", "charges", "depot", "irl",
  "dernier_loyer", "dernier_loyer_le", "dernier_loyer_revise_le", "loyer_reference",
  "loyer_majore", "travaux", "caution", "caution_naissance", "caution_adresse",
  "caution_maximum", "caution_jusquau", "caution_pour", "etat_le", "compteurs", "fait_le",
  "disponible_le",
] as const satisfies readonly (keyof Bail)[];

/** Dernier IRL paru : l'Insee publie celui d'un trimestre au milieu du mois qui le suit. */
export function irlPublie(jour: string): string {
  const [annee, mois, j] = jour.split("-").map(Number);
  // Avant le 17 du premier mois d'un trimestre, le précédent n'est pas encore sûr d'être paru.
  const rang = annee * 4 + Math.floor((mois - 1) / 3) - (mois % 3 === 1 && j < 17 ? 2 : 1);
  return `T${(rang % 4) + 1} ${Math.floor(rang / 4)}`;
}

export function bailPropose({
  bien: b,
  enregistre,
  autres,
  loyers,
  depenses,
  evenements,
  jour,
}: {
  bien: Bien;
  enregistre: Bail;
  /** Contenus des dossiers des autres biens. */
  autres: Bail[];
  loyers: Loyer[];
  depenses: Depense[];
  evenements: Evenement[];
  jour: string;
}): Bail {
  const type = typeLocation(b);
  const connu = autres.find((x) => x.bailleur);
  // Bien occupé dont on prépare déjà le bail suivant : le contrat nomme quelqu'un d'autre, ou personne.
  const suivant =
    b.actuellement_loue &&
    enregistre.locataires !== undefined &&
    locatairesDe(enregistre).join(", ") !== (b.bail_locataire ?? "");
  const loue = b.actuellement_loue && type !== "tourisme" && !suivant;
  const depart = evenements
    .filter((e) => e.bien_id === b.id && e.type === "sejour" && e.fin && e.fin <= jour)
    .map((e) => e.fin!)
    .sort()
    .at(-1);
  // Vacant : le dernier loyer pointé est celui du précédent locataire.
  const dernier =
    loue || type === "tourisme" || type === "stationnement"
      ? undefined
      : loyers
          .filter((x) => x.bien_id === b.id && x.loyer > 0 && x.mois >= ajouterMois(jour, -18))
          .sort((x, y) => y.mois.localeCompare(x.mois))[0];
  const faits = depenses
    .filter(
      (d) =>
        d.bien_id === b.id &&
        (d.nature === "travaux" || d.nature === "travaux_energie") &&
        !loue && depart != null && d.date >= depart
    )
    .map((d) => `${d.chantier ?? d.libelle ?? "Travaux"} : ${formatEuros(enEntier(b, d.montant)!, { decimales: 2 })}`);

  const propose: Bail = {
    ...(connu && Object.fromEntries(DU_BAILLEUR.map((k) => [k, connu[k] ?? null]))),
    bailleur_qualite: connu?.bailleur_qualite ?? (b.mode_detention === "societe" ? "sci_familiale" : "physique"),
    locataires: loue ? b.bail_locataire : null,
    habitat: b.en_copropriete ? "collectif" : null,
    usage: "habitation",
    debut: loue ? b.bail_debut : null,
    loyer: type === "tourisme" ? null : enEntier(b, b.loyer_mensuel),
    charges: type === "tourisme" ? null : enEntier(b, b.charges_recuperables_mensuelles),
    charges_mode: "provisions",
    depot: loue ? enEntier(b, b.bail_depot) : null,
    jour_paiement: 5,
    terme: "echoir",
    irl: loue ? (b.bail_irl ?? (b.bail_debut && irlPublie(b.bail_debut))) : irlPublie(jour),
    dernier_loyer: enEntier(
      b,
      suivant && (type === "vide" || type === "meublee")
        ? b.loyer_mensuel
        : (dernier?.loyer ?? null)
    ),
    dernier_loyer_le: dernier?.recu_le ?? null,
    travaux: faits.length ? [...new Set(faits)].join("\n") : null,
    preavis_mois: 1,
    clause_assurance: true,
    clause_troubles: true,
    caution_solidaire: true,
    arrivee_heure: "16 h",
    depart_heure: "10 h",
    avance_nature: "arrhes",
    compteurs: ["Électricité", "Eau froide"].join("\n"),
    cles: type === "stationnement" ? "Clé\nTélécommande ou badge" : "Porte d'entrée\nImmeuble\nBoîte aux lettres",
    mobilier: MOBILIER_OBLIGATOIRE.join("\n"),
    ...enregistre,
  };
  propose.salles ??= sallesDe(type, propose.nb_pieces);
  if (type !== "tourisme") {
    const reelle =
      loue && b.bail_debut && b.bail_fin && propose.debut === b.bail_debut
        ? rangMois(ajouterJours(b.bail_fin, 1)) - rangMois(b.bail_debut)
        : 0;
    propose.duree_mois ??=
      reelle > 0 ? reelle : type === "stationnement" ? 12 : dureeMinimale(type, propose);
  }
  if (propose.caution_maximum == null && propose.loyer != null && propose.duree_mois) {
    propose.caution_maximum = arrondi((propose.loyer + (propose.charges ?? 0)) * propose.duree_mois);
  }
  return propose;
}

/** Le bail signé, reporté sur la fiche du bien. */
export function ficheDuBail(b: Bien, d: Bail) {
  return {
    actuellement_loue: true,
    bail_locataire: locatairesDe(d).join(", ").slice(0, 200) || null,
    bail_debut: d.debut ?? null,
    bail_fin: termeDe(d),
    bail_depot: enPart(b, d.depot),
    bail_irl: d.irl?.slice(0, 20) ?? null,
    loyer_mensuel: enPart(b, d.loyer),
    charges_recuperables_mensuelles: enPart(b, d.charges),
  };
}

export const LIBELLE_CLASSEMENT: Record<TypeLocationMeublee, string> = {
  longue_duree: "",
  tourisme_classe: "Meublé de tourisme classé",
  tourisme_non_classe: "Meublé de tourisme non classé",
};

/** Le texte de l'annonce, avec les mentions que la loi exige. */
export function texteAnnonce(b: Bien, d: Bail, type: TypeLocation, risques: boolean | null): string {
  const e = (v: number) => formatEuros(v, { decimales: Number.isInteger(v) ? 0 : 2 });
  const ville = [b.ville, b.code_postal && `(${b.code_postal})`].filter(Boolean).join(" ");
  const quoi =
    type === "stationnement"
      ? { parking: "Place de parking", garage: "Garage", box: "Box", appartement: "" }[b.type]
      : [
          type === "vide" ? "Appartement" : "Appartement meublé",
          d.nb_pieces && `${d.nb_pieces} pièce${d.nb_pieces > 1 ? "s" : ""}`,
          b.surface_m2 && `${b.surface_m2.toLocaleString("fr-FR")} m²`,
        ]
          .filter(Boolean)
          .join(", ");
  const residence = type === "vide" || type === "meublee";
  const total = (d.loyer ?? 0) + (d.charges ?? 0);
  const passoire = b.classe_dpe === "F" || b.classe_dpe === "G";
  return [
    `${quoi}${ville ? `, ${ville}` : ""}`,
    d.annonce,
    [d.equipements, d.annexes, d.privatifs].filter(Boolean).map((x) => x!.replace(/\n/g, ", ")).join(". "),
    d.chauffage && residence && `Chauffage : ${d.chauffage.toLowerCase()}`,
    type === "tourisme" && d.personnes && `${d.personnes} personne${d.personnes > 1 ? "s" : ""} au plus`,
    type === "tourisme" && d.enregistrement && `Numéro d'enregistrement : ${d.enregistrement}`,
    type !== "tourisme" &&
      d.loyer != null &&
      `Loyer : ${e(total)} par mois${d.charges ? ` charges comprises, dont ${e(d.charges)} de charges` : ""}`,
    type !== "tourisme" && d.depot != null && (d.depot ? `Dépôt de garantie : ${e(d.depot)}` : "Sans dépôt de garantie"),
    b.zone_encadrement && residence && d.loyer_majore &&
      `Loyer encadré. Loyer de référence majoré : ${e(d.loyer_majore)}/m²${d.complement_loyer ? `, complément de loyer : ${e(d.complement_loyer)}` : ""}`,
    type !== "tourisme" && d.disponible_le && `Disponible le ${formatDate(d.disponible_le)}`,
    residence && b.classe_dpe &&
      `Classe énergie : ${b.classe_dpe}${d.classe_climat ? `. Classe climat : ${d.classe_climat}` : ""}`,
    residence && passoire && "Logement à consommation énergétique excessive",
    residence && d.energie &&
      `Montant estimé des dépenses annuelles d'énergie pour un usage standard : ${d.energie}${d.energie_annee ? ` (prix de l'énergie de ${d.energie_annee})` : ""}`,
    risques &&
      "Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques : www.georisques.gouv.fr",
  ]
    .filter(Boolean)
    .join("\n\n");
}
