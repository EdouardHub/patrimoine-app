import type { Bien, Profil, Valeur } from "@/lib/types";
import { capitalRestantDu } from "@/lib/suivi";
import { estCourteDuree } from "@/lib/moteur/famille";
import {
  creerBien,
  dire,
  emprunter,
  type CleProjet,
  type Contrat,
  type Fiche,
  type Partie,
} from "./etat";
import { CLES_VILLE, VILLES, type CleVille } from "./lieux";
import {
  estLogement,
  loyerMarche,
  provisionsDe,
  valeurDe,
  type Sorte,
  type Traits,
} from "./logement";
import { DEBUT, mondeAu } from "./monde";
import { partieVierge, toitDe } from "./personnages";

/*
  Partir de sa situation : les biens de « Mes biens » deviennent ceux de la
  partie, à leur valeur et à leur loyer réels. Tout reste dans le navigateur, et
  rien ne revient jamais dans le dossier.
*/

/** Un bien vendu garde sa fiche dans « Mes biens » ; il n'est plus à emmener. */
export const encoreLa = (b: Bien) => !("vendu_le" in b && b.vendu_le);

/** Ce que le jeu retient d'un dossier : ni nom de locataire, ni adresse complète. */
export interface DossierReel {
  biens: Bien[];
  valeurs: Pick<Valeur, "bien_id" | "date" | "montant">[];
  profil: Pick<Profil, "regime_foncier" | "regime_meuble" | "regime_foncier_depuis" | "regime_meuble_depuis"> | null;
}

export interface Reponses {
  prenom: string;
  age: number;
  ville: CleVille;
  metier: string;
  contrat: Extract<Contrat, "titulaire" | "cdi" | "independant" | "retraite" | "chomage">;
  /** Net mensuel avant impôt. */
  salaire: number;
  /** Ancienneté, en mois. */
  depuis: number;
  conjoint: { prenom: string; salaire: number } | null;
  /** Âges des enfants. */
  enfants: number[];
  epargne: number;
  toit:
    | { mode: "locataire"; loyer: number; surface: number }
    | {
        mode: "chez-soi";
        maison: boolean;
        surface: number;
        valeur: number;
        /** Restant dû et années restantes ; 0 : payé. */
        du: number;
        reste: number;
      };
  projet: CleProjet;
  annees: number;
}

const simplifier = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-");

export function villeDuBien(b: Pick<Bien, "ville" | "code_postal">): CleVille {
  const nom = simplifier(b.ville ?? "");
  return CLES_VILLE.find((c) => nom === c || nom.startsWith(`${c}-`)) ?? "ailleurs";
}

function sorteDe(b: Bien): Sorte {
  if (b.type !== "appartement") return b.type;
  const s = b.surface_m2 ?? 40;
  return s < 30 ? "studio" : s < 50 ? "t2" : s < 72 ? "t3" : "t4";
}

/** Une saisie aberrante ne doit pas fausser vingt ans de partie. */
const borner = (v: number) => Math.max(0.25, Math.min(4, v));
/** Taux d'un prêt en cours quand la fiche ne le dit pas. */
const TAUX_SUPPOSE = 2;

/** Les traits d'un bien réel ; ce que la fiche ne dit pas prend une valeur ordinaire. */
export function traitsReels(b: Bien, valeur: number | null): Traits {
  const sorte = sorteDe(b);
  const surface = b.surface_m2 ?? (estLogement(sorte) ? 40 : 12);
  const t: Traits = {
    ville: villeDuBien(b),
    sorte,
    surface,
    situation: 2,
    epoque: "annees-80",
    etage: estLogement(sorte) ? 1 : 0,
    dpe: estLogement(sorte) ? (b.classe_dpe ?? "D") : null,
    etat: 2,
    atout: null,
    copro: b.en_copropriete
      ? {
          sante: 64,
          charges: Math.max(
            4,
            Math.min(60, Math.round((b.charges_copro_annuelles ?? 0) / (estLogement(sorte) ? surface : 9)) || 14)
          ),
          ascenseur: false,
        }
      : null,
  };
  const monde = mondeAu(1, 0);
  const meuble = b.location_meublee && !estCourteDuree(b);
  const prix = valeur && valeur > 0 ? valeur / valeurDe(t, monde) : 1;
  const loyer = b.loyer_mensuel && b.loyer_mensuel > 0 ? b.loyer_mensuel / loyerMarche(t, monde, meuble) : 1;
  return { ...t, calage: { prix: borner(prix), loyer: borner(loyer) } };
}

export function valeurReelle(b: Bien, valeurs: DossierReel["valeurs"]): number | null {
  const l = valeurs.filter((v) => v.bien_id === b.id).sort((x, y) => x.date.localeCompare(y.date));
  return l.at(-1)?.montant ?? b.prix_achat;
}

function reprendre(e: Partie, b0: Bien, d: DossierReel) {
  const traits = traitsReels(b0, valeurReelle(b0, d.valeurs));
  const courte = estCourteDuree(b0);
  const loue = b0.actuellement_loue && (courte || (b0.loyer_mensuel ?? 0) > 0);
  const usage: Fiche["usage"] = !loue
    ? "vide"
    : courte
      ? "sejours"
      : b0.location_meublee
        ? "meuble"
        : "nu";
  const monde = mondeAu(e.graine, 0);
  const locataire = loue && !courte;
  const b: Bien = {
    ...b0,
    user_id: "",
    nom: b0.nom ?? b0.adresse ?? "Votre bien",
    bail_locataire: locataire ? "Votre locataire" : null,
    bail_debut: locataire ? (b0.bail_debut ?? "2026-01-01") : null,
    bail_fin: locataire && b0.bail_fin && b0.bail_fin > DEBUT ? b0.bail_fin : locataire ? "2027-12-31" : null,
    charges_recuperables_mensuelles:
      b0.charges_recuperables_mensuelles ?? (locataire ? provisionsDe(traits, monde) : null),
  };
  // Un prêt dont on ne connaît que le restant dû : l'échéancier du jeu repart de là.
  if (b.credit && (!b.credit_montant || !b.credit_taux || !b.credit_duree_mois)) {
    const du = capitalRestantDu(b, DEBUT);
    b.credit = du != null && du > 0;
    if (b.credit) {
      b.credit_montant = du;
      b.credit_taux = b.credit_taux ?? TAUX_SUPPOSE;
      b.credit_duree_mois = 120;
      b.credit_mensualite = null;
      b.credit_date_debut = "2027-02-01";
      b.credit_crd = null;
      b.credit_crd_date = null;
    }
  }
  e.biens.push(b);
  e.fiches[b.id] = {
    traits,
    usage,
    locataire: locataire
      ? {
          nom: "Votre locataire",
          situation: "En CDI",
          revenu: Math.round(((b.loyer_mensuel ?? 0) * 3.1) / 10) * 10,
          garantie: "aucune",
          projet: "long",
          entree: -12,
          soin: 0.65,
          envie: 66,
          du: 0,
          impaye: 0,
          procedure: null,
          couvert: false,
        }
      : null,
    demande: null,
    vacantDepuis: usage === "vide" ? 0 : null,
    dernierLoyer: b.loyer_mensuel,
    agence: (b0.frais_gestion_annuels ?? 0) > 0,
    gli: (b0.assurance_gli_annuelle ?? 0) > 0,
    revise: true,
    chantier: null,
    defauts: [],
    cache: null,
    vente: null,
    cession: null,
    usure: 30,
    marques: b0.location_meublee ? { meuble: 0 } : {},
    amorti: b0.amortissements_deduits ?? 0,
    part: 1,
    cumul: {},
  };
}

/** Le logement que l'on possède et où l'on vit : une valeur, un reste à payer. */
function habiter(e: Partie, ville: CleVille, t: Extract<Reponses["toit"], { mode: "chez-soi" }>) {
  const traits: Traits = {
    ville,
    sorte: t.maison ? "maison" : t.surface < 30 ? "studio" : t.surface < 50 ? "t2" : t.surface < 72 ? "t3" : "t4",
    surface: t.surface,
    situation: 2,
    epoque: "annees-80",
    etage: t.maison ? 0 : 1,
    dpe: "D",
    etat: 2,
    atout: null,
    copro: t.maison ? null : { sante: 64, charges: 14, ascenseur: false },
  };
  const prix = t.valeur / valeurDe(traits, mondeAu(1, 0));
  const v = VILLES[ville];
  const b = creerBien(e, {
    traits: { ...traits, calage: { prix: borner(prix), loyer: 1 } },
    adresse: "Votre logement",
    ville: ville === "ailleurs" ? "" : v.nom,
    codePostal: v.codePostal,
    prix: t.valeur,
    frais: 0,
  });
  if (t.du > 0 && t.reste > 0)
    emprunter(b, { montant: t.du, taux: TAUX_SUPPOSE, annees: t.reste, assurance: t.du * 0.003 }, "2027-02-01");
  e.fiches[b.id].usage = "habite";
  e.fiches[b.id].vacantDepuis = null;
  e.toit = { mode: "chez-soi", bienId: b.id };
}

export function partirDe(r: Reponses, d: DossierReel, graine: number): Partie {
  const ville = r.ville;
  const e = partieVierge({
    graine,
    projet: r.projet,
    annees: r.annees,
    personne: {
      prenom: r.prenom.trim() || "Vous",
      figurine: "vous",
      age: r.age,
      ville,
      enfants: r.enfants.map((a) => -Math.round(a * 12) - 1),
      travail: {
        metier: r.metier.trim() || "Votre métier",
        contrat: r.contrat,
        salaire: r.salaire,
        depuis: r.depuis,
        temps: 1,
        jusqua: r.contrat === "chomage" ? 12 : null,
      },
      conjoint: r.conjoint && {
        prenom: r.conjoint.prenom.trim() || "Votre moitié",
        metier: "",
        contrat: "cdi",
        salaire: r.conjoint.salaire,
        depuis: 36,
        temps: 1,
        jusqua: null,
      },
      train: "normal",
      bricoleur: false,
      heures: 52,
      retraite: Math.max(64, r.age),
      formation: null,
      demande: -12,
      elan: null,
    },
    epargne: r.epargne,
    loyer: r.toit.mode === "locataire" ? r.toit.loyer : 0,
    surface: r.toit.surface,
  });
  if (r.toit.mode === "chez-soi") habiter(e, ville, r.toit);
  for (const b of d.biens) reprendre(e, b, d);
  e.profil = {
    ...e.profil,
    regime_foncier: d.profil?.regime_foncier === "reel" ? "reel" : "micro",
    regime_meuble: d.profil?.regime_meuble === "reel" ? "reel" : "micro",
    regime_foncier_depuis: d.profil?.regime_foncier_depuis ?? null,
    regime_meuble_depuis: d.profil?.regime_meuble_depuis ?? null,
  };
  dire(e, {
    objet: "valise",
    titre: "Votre situation, et la suite",
    detail: e.biens.length ? `${e.biens.length} bien${e.biens.length > 1 ? "s" : ""} au départ` : undefined,
    poids: 3,
  });
  return e;
}

/** Un loyer plausible pour le formulaire, quand on ne le connaît pas. */
export const loyerPropose = (ville: CleVille, surface: number) =>
  toitDe(ville === "ailleurs" ? "limoges" : ville, surface, 2);
export const NOMS_VILLES = [...CLES_VILLE, "ailleurs" as const].map((c) => ({
  cle: c,
  nom: c === "ailleurs" ? "Une autre ville" : VILLES[c].nom,
}));
