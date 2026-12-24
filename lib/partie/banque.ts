import { mensualiteTheorique } from "@/lib/suivi";
import { formatEuros } from "@/lib/format";
import { aCharge, budget, coutToit, coutVie } from "./budget";
import {
  ageDe,
  jourDe,
  mensualites,
  mondeDe,
  type CleBanque,
  type Financement,
  type Partie,
  type Travail,
} from "./etat";
import { tirage } from "./hasard";
import { estLogement, louable, type Traits } from "./logement";
import { tension, VILLES } from "./lieux";
import { tauxPour } from "./monde";

/*
  La banque. Deux règles sont celles du Haut Conseil de stabilité financière :
  35 % d'effort, assurance comprise, et vingt-cinq ans. Le reste est ce que
  toutes regardent, avec des seuils propres au jeu. Chaque réponse dit pourquoi.
*/

export const EFFORT_MAX = 0.35;
/** Part des loyers retenue dans les revenus. */
const PART_LOYERS = 0.7;
const MINIMUM = 20_000;

export interface Etablissement {
  cle: CleBanque;
  nom: string;
  mot: string;
  /** Note à partir de laquelle elle prête. */
  seuil: number;
  ecart: number;
  /** Mois d'activité demandés à un indépendant. */
  bilans: number;
  apport: number;
  ageFin: number;
}
export const BANQUES: Record<CleBanque, Etablissement> = {
  habituelle: {
    cle: "habituelle",
    nom: "Votre banque",
    mot: "Elle a vos relevés sous les yeux. Elle finance aussi les travaux.",
    seuil: 54,
    ecart: 0.05,
    bilans: 36,
    apport: 0,
    ageFin: 75,
  },
  cooperative: {
    cle: "cooperative",
    nom: "La coopérative",
    mot: "Plus chère, plus patiente : deux bilans lui suffisent, et une première acquisition lui plaît.",
    seuil: 47,
    ecart: 0.2,
    bilans: 24,
    apport: 0.05,
    ageFin: 80,
  },
  "en-ligne": {
    cle: "en-ligne",
    nom: "La banque en ligne",
    mot: "Le meilleur taux, pour les dossiers sans aspérité : ni travaux, ni indépendants, ni logements classés E, F ou G.",
    seuil: 68,
    ecart: -0.2,
    bilans: 999,
    apport: 0.1,
    ageFin: 70,
  },
};

export type ClePoste = "stabilite" | "effort" | "epargne" | "tenue" | "bien";
export interface Poste {
  cle: ClePoste;
  libelle: string;
  points: number;
  max: number;
  mot: string;
  /** Ce qui ferait monter la note. */
  conseil: string | null;
}

const borner = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const pourcent = (v: number) => `${Math.round(v * 100)} %`;

/** Revenu qu'une banque accepte de compter. */
function retenu(t: Travail, bilans: number): number {
  switch (t.contrat) {
    case "titulaire":
    case "cdi":
      return t.salaire * t.temps;
    case "independant":
      return t.depuis >= bilans ? t.salaire * t.temps * 0.9 : 0;
    case "arret":
      return t.salaire * 0.8;
    case "retraite":
      return t.salaire;
    default:
      return 0;
  }
}

function stabiliteDe(t: Travail, bilans: number): Pick<Poste, "points" | "mot" | "conseil"> {
  const an = t.depuis >= 24 ? `${Math.floor(t.depuis / 12)} ans` : `${t.depuis} mois`;
  switch (t.contrat) {
    case "titulaire":
      return { points: 25, mot: `Titulaire depuis ${an}`, conseil: null };
    case "cdi":
      return {
        points: Math.round(11 + Math.min(12, t.depuis / 2.5)),
        mot: `En CDI depuis ${an}`,
        conseil: t.depuis < 24 ? "L'ancienneté compte jusqu'à deux ans et demi" : null,
      };
    case "essai":
      return {
        points: 2,
        mot: "Période d'essai en cours",
        conseil: "Attendre la fin de l'essai",
      };
    case "independant":
      return t.depuis >= bilans
        ? { points: Math.min(20, 14 + Math.floor((t.depuis - bilans) / 6)), mot: `À votre compte depuis ${an}`, conseil: null }
        : {
            points: 4,
            mot: `À votre compte depuis ${an} seulement`,
            conseil:
              bilans > 100
                ? "Cette banque ne prête qu'aux salariés"
                : `Encore ${bilans - t.depuis} mois d'activité`,
          };
    case "arret":
      return { points: 8, mot: "En arrêt de travail", conseil: "Reprendre le travail" };
    case "retraite":
      return { points: 20, mot: "Une pension, versée chaque mois", conseil: null };
    case "chomage":
      return { points: 0, mot: "Sans emploi", conseil: "Retrouver un contrat stable" };
  }
}

function stabilite(e: Partie, bilans: number): Poste {
  const { travail, conjoint } = e.moi;
  const a = stabiliteDe(travail, bilans);
  const socle = { cle: "stabilite", libelle: "Stabilité", max: 25 } as const;
  if (!conjoint) return { ...socle, ...a };
  const b = stabiliteDe(conjoint, bilans);
  const faible = a.points <= b.points ? a : b;
  const qui = a.points <= b.points ? e.moi.prenom : conjoint.prenom;
  return {
    ...socle,
    points: Math.round(borner((a.points + b.points) / 2 + 2, 0, 25)),
    mot: `Deux revenus. ${qui} : ${faible.mot.charAt(0).toLowerCase()}${faible.mot.slice(1)}`,
    conseil: faible.conseil,
  };
}

function epargnePoste(mois: number): Poste {
  const points =
    mois <= 0 ? 0 : mois < 3 ? mois * 2.7 : mois < 12 ? 8 + ((mois - 3) / 9) * 12 : 20;
  return {
    cle: "epargne",
    libelle: "Épargne",
    max: 20,
    points: Math.round(points),
    mot:
      mois <= 0
        ? "Rien de côté"
        : `${mois.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} mois de dépenses de côté`,
    conseil: mois < 6 ? "Viser six mois de dépenses" : null,
  };
}

function tenuePoste(e: Partie): Poste {
  const recents = e.decouverts.filter((m) => e.mois - m < 12);
  const dernier = recents.at(-1);
  return {
    cle: "tenue",
    libelle: "Tenue du compte",
    max: 15,
    points: Math.max(0, 15 - recents.length * 6),
    mot: recents.length
      ? `À découvert il y a ${e.mois - dernier! || 1} mois`
      : "Aucun découvert depuis un an",
    conseil: recents.length
      ? `Encore ${12 - (e.mois - dernier!)} mois sans découvert`
      : null,
  };
}

function effortPoste(effort: number): Poste {
  const points = effort <= 0.18 ? 25 : effort >= 0.4 ? 0 : 25 - ((effort - 0.18) / 0.22) * 25;
  return {
    cle: "effort",
    libelle: "Taux d'effort",
    max: 25,
    points: Math.round(points),
    mot: Number.isFinite(effort)
      ? `${pourcent(effort)} des revenus retenus vont aux prêts`
      : "Aucun revenu retenu",
    conseil: effort > 0.28 ? "Un apport plus élevé, ou une durée plus longue" : null,
  };
}

function revenusRetenus(e: Partie, bilans: number): number {
  const { travail, conjoint } = e.moi;
  const loyers = e.biens.reduce((s, b) => {
    const f = e.fiches[b.id];
    if (f.usage === "sejours") return s; // trop variable pour elle
    return s + (f.locataire ? (b.loyer_mensuel ?? 0) * PART_LOYERS : 0);
  }, 0);
  return retenu(travail, bilans) + (conjoint ? retenu(conjoint, bilans) : 0) + loyers;
}

const DE_COTE = (e: Partie, compte: number) => compte / (coutVie(e) + coutToit(e));

/** La note de tous les jours, avant même un projet, sur 100. */
export function confiance(e: Partie): { note: number; postes: Poste[] } {
  const bilans = BANQUES.habituelle.bilans;
  const r = revenusRetenus(e, bilans);
  const postes = [
    stabilite(e, bilans),
    effortPoste(r > 0 ? mensualites(e) / r : mensualites(e) ? Infinity : 0),
    epargnePoste(DE_COTE(e, e.compte)),
    tenuePoste(e),
  ];
  const max = postes.reduce((s, p) => s + p.max, 0);
  return {
    note: Math.round((postes.reduce((s, p) => s + p.points, 0) / max) * 100),
    postes,
  };
}

/* ── Une demande de prêt ──────────────────────────────────────────────────── */

export interface Demande {
  prix: number;
  frais: number;
  travaux: number;
  apport: number;
  annees: number;
  usage: "louer" | "habiter";
  /** Loyer attendu, hors charges ; 0 pour y habiter. */
  loyer: number;
  traits: Traits;
  /** Valeur de marché estimée par la banque. */
  valeur: number;
  /** Les travaux prévus sortent le logement de F ou G. */
  dpeApres: Traits["dpe"];
}

export interface Reponse {
  banque: CleBanque;
  accord: boolean;
  note: number;
  postes: Poste[];
  /** Pourquoi c'est non. Vide si c'est oui. */
  motifs: string[];
  effort: number;
  financement: Financement;
}

export function tauxAssurance(age: number): number {
  return age < 35 ? 0.0026 : age < 45 ? 0.0033 : age < 55 ? 0.0044 : 0.0062;
}

function bienPoste(e: Partie, d: Demande, mensualite: number): Poste {
  const v = VILLES[d.traits.ville];
  let points = 6;
  const plus: string[] = [];
  const moins: string[] = [];
  if (!estLogement(d.traits.sorte)) points += 2;
  else if (d.dpeApres === "F" || d.dpeApres === "G") {
    points -= 5;
    moins.push(`classé ${d.dpeApres}`);
  } else if (d.dpeApres !== "E") points += 2;
  const t = tension(v);
  if (t > 0.75) {
    points += 3;
    plus.push("ville où l'on loue vite");
  } else if (t < 0.5) {
    points -= 1;
    moins.push("ville où beaucoup de logements sont vides");
  } else points += 1;
  if (d.prix <= d.valeur * 0.97) {
    points += 2;
    plus.push("prix sous le marché");
  } else if (d.prix > d.valeur * 1.05) {
    points -= 3;
    moins.push("prix au-dessus du marché");
  }
  if (d.usage === "louer") {
    const couverture = d.loyer / Math.max(1, mensualite);
    points += couverture >= 1.15 ? 3 : couverture >= 0.95 ? 1 : -1;
    if (couverture >= 1.15) plus.push("le loyer couvre la mensualité");
  } else points += 2;
  const mots = moins.length ? moins : plus;
  const texte = mots.join(", ") || "rien à signaler";
  return {
    cle: "bien",
    libelle: "Le bien",
    max: 15,
    points: borner(points, 0, 15),
    mot: texte.charAt(0).toUpperCase() + texte.slice(1),
    conseil: null,
  };
}

/** Une fois par trimestre, une banque peut déroger pour une résidence principale. */
function deroge(e: Partie, cle: CleBanque): boolean {
  return tirage(e.graine, Math.floor(e.mois / 3), "derogation", cle).chance(0.5);
}

export function etudier(
  e: Partie,
  d: Demande,
  cle: CleBanque,
  courtier = false
): Reponse {
  const b = BANQUES[cle];
  const monde = mondeDe(e);
  const montant = Math.max(0, d.prix + d.frais + d.travaux - d.apport);
  const age = ageDe(e);
  const assurance = montant * tauxAssurance(age);
  const calcul = (taux: number) =>
    mensualiteTheorique(montant, taux, d.annees * 12) + assurance / 12;
  const taux0 = tauxPour(monde, d.annees) + b.ecart;
  const retenus =
    revenusRetenus(e, b.bilans) + (d.usage === "louer" ? d.loyer * PART_LOYERS : 0);
  const autres = mensualites(e);
  const effort = retenus > 0 ? (autres + calcul(taux0)) / retenus : Infinity;
  const reste = e.compte - d.apport;
  const postes = [
    stabilite(e, b.bilans),
    effortPoste(effort),
    epargnePoste(DE_COTE(e, reste)),
    tenuePoste(e),
    bienPoste(e, d, calcul(taux0)),
  ];
  const premier = !e.biens.length && !e.anciens.length;
  const note = Math.min(
    100,
    postes.reduce((s, p) => s + p.points, 0) +
      (cle === "cooperative" && premier ? 4 : 0)
  );

  const motifs: string[] = [];
  const { travail, conjoint } = e.moi;
  const stables = [travail, conjoint].filter(
    (t): t is Travail => t != null && retenu(t, b.bilans) > 0
  );
  if (!stables.length) {
    motifs.push(
      travail.contrat === "independant"
        ? b.bilans > 100
          ? "Elle ne prête qu'aux salariés"
          : `Il lui faut ${b.bilans / 12} bilans, vous avez ${travail.depuis} mois d'activité`
        : travail.contrat === "essai"
          ? "Période d'essai en cours"
          : "Aucun revenu stable"
    );
  } else if (effort > EFFORT_MAX) {
    const marge = d.usage === "habiter" && effort <= 0.375 && note >= 70 && deroge(e, cle);
    if (!marge) motifs.push(`Taux d'effort de ${pourcent(effort)}, au-delà des 35 % permis`);
  }
  if (montant < MINIMUM) {
    motifs.push(`Trop peu pour un prêt immobilier : moins de ${formatEuros(MINIMUM)}`);
  }
  if (d.apport < d.frais + d.prix * b.apport - 1) {
    motifs.push(
      b.apport
        ? `L'apport doit couvrir les frais et ${pourcent(b.apport)} du prix`
        : "L'apport doit au moins couvrir les frais"
    );
  }
  if (reste < 0) motifs.push("L'apport dépasse votre épargne");
  if (age + d.annees > b.ageFin) {
    motifs.push(`Le prêt finirait à ${age + d.annees} ans, elle s'arrête à ${b.ageFin}`);
  }
  if (e.decouverts.some((m) => e.mois - m < 3)) motifs.push("Un découvert ces trois derniers mois");
  if (e.vecus.surendettement != null && e.mois - e.vecus.surendettement < 60) {
    motifs.push("Un plan de surendettement est en cours");
  }
  if (d.usage === "louer" && !louable(d.dpeApres, jourDe(e))) {
    motifs.push(`Classé ${d.dpeApres} : interdit à la location sans travaux`);
  }
  if (cle === "en-ligne") {
    if (d.travaux > 0) motifs.push("Elle ne finance pas les travaux");
    if (!estLogement(d.traits.sorte)) motifs.push("Elle ne finance que des logements");
    if (d.traits.dpe && d.traits.dpe >= "E") motifs.push(`Logement classé ${d.traits.dpe}`);
  }
  const loyerActuel = e.toit.mode === "locataire" && d.usage !== "habiter" ? e.toit.loyer : 0;
  const minimum =
    (680 + (conjoint ? 330 : 0) + aCharge(e).length * 230) * monde.vie;
  if (stables.length && retenus - autres - calcul(taux0) - loyerActuel < minimum) {
    motifs.push("Il ne resterait pas assez pour vivre");
  }
  if (!motifs.length && note < b.seuil) {
    const faible = [...postes].sort((x, y) => x.points / x.max - y.points / y.max)[0];
    motifs.push(`Dossier à ${note} sur 100, il lui en faut ${b.seuil}. Le point faible : ${faible.libelle.toLowerCase()}`);
  }

  const taux =
    Math.round(
      (taux0 + (note >= 80 ? -0.15 : note >= 65 ? 0 : 0.2) - (courtier ? 0.12 : 0)) * 100
    ) / 100;
  return {
    banque: cle,
    accord: !motifs.length,
    note,
    postes,
    motifs,
    effort,
    financement: {
      banque: cle,
      courtier,
      montant: Math.round(montant),
      apport: Math.round(d.apport),
      taux,
      annees: d.annees,
      assurance: Math.round(assurance),
      mensualite: Math.round(calcul(taux)),
    },
  };
}

export const fraisCourtier = (montant: number) =>
  Math.round(borner(montant * 0.01, 900, 2500) / 50) * 50;

/** Le montant qu'une banque suivrait, sur vingt-cinq ans, avant de connaître le bien. */
export function capacite(e: Partie, loyer = 0): number {
  const bilans = BANQUES.habituelle.bilans;
  const age = ageDe(e);
  const annees = borner(Math.min(25, BANQUES.habituelle.ageFin - age), 5, 25);
  const taux = tauxPour(mondeDe(e), annees) + BANQUES.habituelle.ecart;
  const revenu = revenusRetenus(e, bilans) + loyer * PART_LOYERS;
  const libre = revenu * EFFORT_MAX - mensualites(e);
  const parEuro =
    mensualiteTheorique(1, taux, annees * 12) + tauxAssurance(age) / 12;
  return Math.max(0, Math.floor(libre / parEuro / 1000) * 1000);
}

/** Ce qu'il reste d'un mois ordinaire, pour situer un projet. */
export const margeMensuelle = (e: Partie) => budget(e).reste;
