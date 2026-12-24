import { PROFIL_VIDE } from "@/lib/moteur/fiscal";
import { VILLES, type CleVilleReelle } from "./lieux";
import { loyerMarche, provisionsDe, valeurDe, type Traits } from "./logement";
import { mondeAu } from "./monde";
import {
  creerBien,
  dire,
  VERSION,
  type CleProjet,
  type Contrat,
  type Dette,
  type Figurine,
  type Partie,
  type Personne,
  type Travail,
} from "./etat";

/*
  Les vies proposées. Personnes et chiffres sont inventés ; les salaires sont des
  ordres de grandeur, les loyers ceux du marché de leur ville.
*/

export interface Personnage {
  cle: Exclude<Figurine, "vous">;
  prenom: string;
  /** « 26 ans, infirmière à Brest ». */
  ligne: string;
  mot: string;
  dossier: "solide" | "à construire" | "fragile";
  projet: CleProjet;
  epargne: number;
  loyer: { surface: number; etat: 1 | 2 | 3 };
  dettes: Dette[];
  personne: Omit<
    Personne,
    "figurine" | "formation" | "demande" | "train" | "elan"
  >;
}

const emploi = (
  metier: string,
  contrat: Contrat,
  salaire: number,
  depuis: number
): Travail => ({ metier, contrat, salaire, depuis, temps: 1, jusqua: null });

export const PERSONNAGES: Personnage[] = [
  {
    cle: "ines",
    prenom: "Inès",
    ligne: "26 ans, infirmière à Brest",
    mot: "Titulaire depuis deux ans. Des nuits, peu d'épargne, un dossier que les banques aiment.",
    dossier: "solide",
    projet: "chez-soi",
    epargne: 13_000,
    loyer: { surface: 34, etat: 2 },
    dettes: [],
    personne: {
      prenom: "Inès",
      age: 26,
      ville: "brest",
      enfants: [],
      travail: emploi("Infirmière", "titulaire", 2180, 26),
      conjoint: null,
      bricoleur: false,
      heures: 56,
      retraite: 64,
    },
  },
  {
    cle: "karim",
    prenom: "Karim",
    ligne: "31 ans, développeur indépendant à Lyon",
    mot: "Le meilleur revenu, aucune fiche de paie. La banque veut trois bilans, il en a un.",
    dossier: "à construire",
    projet: "lever-le-pied",
    epargne: 42_000,
    loyer: { surface: 41, etat: 2 },
    dettes: [],
    personne: {
      prenom: "Karim",
      age: 31,
      ville: "lyon",
      enfants: [],
      travail: emploi("Développeur indépendant", "independant", 3900, 15),
      conjoint: null,
      bricoleur: false,
      heures: 64,
      retraite: 65,
    },
  },
  {
    cle: "camille",
    prenom: "Camille et Thomas",
    ligne: "34 ans, deux salaires et un enfant à Toulouse",
    mot: "Deux emplois stables, un loyer qui en prend le quart, et une chambre de moins qu'il ne faudrait.",
    dossier: "solide",
    projet: "un-toit-chacun",
    epargne: 38_000,
    loyer: { surface: 62, etat: 2 },
    dettes: [],
    personne: {
      prenom: "Camille",
      age: 34,
      ville: "toulouse",
      enfants: [-26],
      travail: emploi("Technicienne qualité", "cdi", 2520, 62),
      conjoint: {
        prenom: "Thomas",
        ...emploi("Professeur des écoles", "titulaire", 2210, 98),
      },
      bricoleur: false,
      heures: 38,
      retraite: 64,
    },
  },
  {
    cle: "sylvie",
    prenom: "Sylvie",
    ligne: "47 ans, responsable de magasin à Limoges",
    mot: "Une épargne solide et une fille qui part étudier. Les banques comptent aussi les années qui restent.",
    dossier: "solide",
    projet: "lever-le-pied",
    epargne: 71_000,
    loyer: { surface: 66, etat: 2 },
    dettes: [],
    personne: {
      prenom: "Sylvie",
      age: 47,
      ville: "limoges",
      enfants: [-206],
      travail: emploi("Responsable de magasin", "cdi", 2680, 134),
      conjoint: null,
      bricoleur: false,
      heures: 46,
      retraite: 64,
    },
  },
  {
    cle: "mateo",
    prenom: "Mateo",
    ligne: "29 ans, plombier-chauffagiste à Marseille",
    mot: "Il fait ses travaux lui-même, à moitié prix. Il les paie en week-ends.",
    dossier: "à construire",
    projet: "libre",
    epargne: 17_000,
    loyer: { surface: 38, etat: 1 },
    dettes: [],
    personne: {
      prenom: "Mateo",
      age: 29,
      ville: "marseille",
      enfants: [],
      travail: emploi("Plombier-chauffagiste", "cdi", 2320, 46),
      conjoint: null,
      bricoleur: true,
      heures: 58,
      retraite: 62,
    },
  },
  {
    cle: "helene",
    prenom: "Hélène",
    ligne: "39 ans, professeure à Rennes, deux enfants",
    mot: "La maison de famille à La Rochelle, pour moitié à son frère. Il lui laisse deux ans pour racheter sa part.",
    dossier: "à construire",
    projet: "la-maison",
    epargne: 31_000,
    loyer: { surface: 64, etat: 2 },
    dettes: [],
    personne: {
      prenom: "Hélène",
      age: 39,
      ville: "rennes",
      enfants: [-118, -80],
      travail: emploi("Professeure de lettres", "titulaire", 2890, 170),
      conjoint: null,
      bricoleur: false,
      heures: 50,
      retraite: 64,
    },
  },
  {
    cle: "marc",
    prenom: "Marc",
    ligne: "44 ans, conducteur de bus au Havre",
    mot: "Une séparation, un crédit à finir, presque rien de côté. Tout est à refaire, et il a le temps.",
    dossier: "fragile",
    projet: "repartir",
    epargne: 1_400,
    loyer: { surface: 46, etat: 1 },
    dettes: [
      { libelle: "Crédit voiture", mensualite: 214, reste: 38, credit: true },
    ],
    personne: {
      prenom: "Marc",
      age: 44,
      ville: "le-havre",
      enfants: [-140],
      travail: emploi("Conducteur de bus", "cdi", 2140, 88),
      conjoint: null,
      bricoleur: false,
      heures: 60,
      retraite: 64,
    },
  },
];

/** Le logement que le personnage loue en arrivant : une valeur de marché, pas une saisie. */
export function toitDe(ville: CleVilleReelle, surface: number, etat: 1 | 2 | 3) {
  const traits: Traits = {
    ville,
    sorte: surface < 30 ? "studio" : surface < 50 ? "t2" : surface < 72 ? "t3" : "t4",
    surface,
    situation: 2,
    epoque: "annees-80",
    etage: 2,
    dpe: "D",
    etat,
    atout: null,
    copro: { sante: 60, charges: 14, ascenseur: false },
  };
  const monde = mondeAu(1, 0);
  return Math.round((loyerMarche(traits, monde) + provisionsDe(traits, monde)) / 5) * 5;
}

export function partieVierge(o: {
  graine: number;
  projet: CleProjet;
  annees: number;
  personne: Personne;
  epargne: number;
  loyer: number;
  surface: number;
  dettes?: Dette[];
}): Partie {
  return {
    version: VERSION,
    graine: o.graine,
    projet: o.projet,
    mois: 0,
    fin: o.annees * 12,
    moi: o.personne,
    toit: {
      mode: "locataire",
      ville: o.personne.ville,
      loyer: o.loyer,
      surface: o.surface,
    },
    compte: o.epargne,
    biens: [],
    anciens: [],
    fiches: {},
    suivi: { valeurs: [], loyers: [], depenses: [], evenements: [], pieces: [] },
    profil: {
      user_id: "",
      ...PROFIL_VIDE,
      regime_foncier: "micro",
      regime_meuble: "micro",
    },
    achat: null,
    vues: {},
    prises: [],
    dettes: o.dettes ?? [],
    courrier: [],
    journal: [],
    flux: [],
    releves: [],
    impots: [],
    reserves: { foncier: 0, bic: 0, amortissements: 0 },
    decouverts: [],
    humeurs: [],
    vecus: {},
    promesses: [],
    decisions: {},
    tranquillite: 66,
    heures: o.personne.heures,
    temps: { biens: 0, enPlus: 0 },
    suite: 0,
    terminee: false,
  };
}

/** La maison d'Hélène : à elle pour moitié, vide depuis l'été. */
const MAISON_DE_FAMILLE: Traits = {
  ville: "la-rochelle",
  sorte: "maison",
  surface: 92,
  situation: 1,
  epoque: "apres-guerre",
  etage: 0,
  dpe: "E",
  etat: 1,
  atout: "jardin",
  copro: null,
};
/** Mois au bout duquel le frère demande la vente. */
export const DELAI_RACHAT = 24;

export function commencer(
  cle: Personnage["cle"],
  o: { graine: number; projet?: CleProjet; annees?: number }
): Partie {
  const p = PERSONNAGES.find((x) => x.cle === cle)!;
  const ville = p.personne.ville as CleVilleReelle;
  const e = partieVierge({
    graine: o.graine,
    projet: o.projet ?? p.projet,
    annees: o.annees ?? 20,
    personne: {
      ...p.personne,
      enfants: [...p.personne.enfants],
      travail: { ...p.personne.travail },
      conjoint: p.personne.conjoint && { ...p.personne.conjoint },
      figurine: p.cle,
      formation: null,
      demande: -12,
      train: "normal",
      elan: null,
    },
    epargne: p.epargne,
    loyer: toitDe(ville, p.loyer.surface, p.loyer.etat),
    surface: p.loyer.surface,
    dettes: p.dettes.map((d) => ({ ...d })),
  });
  if (cle === "helene") {
    const v = VILLES["la-rochelle"];
    const valeur = Math.round(valeurDe(MAISON_DE_FAMILLE, mondeAu(o.graine, 0)));
    const b = creerBien(e, {
      traits: { ...MAISON_DE_FAMILLE },
      adresse: "rue du Phare",
      ville: v.nom,
      codePostal: v.codePostal,
      prix: Math.round(valeur / 2),
      frais: 0,
      mode: "succession",
    });
    b.nom = "La maison";
    e.fiches[b.id].part = 0.5;
    e.fiches[b.id].marques.famille = 0;
  }
  dire(e, {
    objet: "valise",
    titre: "Une vie commence",
    detail: p.ligne,
    poids: 3,
  });
  return e;
}
