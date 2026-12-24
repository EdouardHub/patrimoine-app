import type { ClasseDpe } from "@/lib/types";
import { tirage } from "./hasard";
import { VILLES, type CleVille, type CleVilleReelle, type Situation } from "./lieux";
import {
  estLogement,
  LIBELLE_ATOUT,
  LIBELLE_EPOQUE,
  LIBELLE_ETAT,
  LIBELLE_SORTE,
  loyerMarche,
  valeurDe,
  type Atout,
  type Epoque,
  type Etat,
  type Sorte,
  type Traits,
} from "./logement";
import { mondeAu, type Monde } from "./monde";

/*
  Les annonces d'une ville : fonction pure de la graine et du mois. Une annonce
  paraît, reste quelques mois, baisse un peu, puis disparaît.
*/

export type CleDefaut =
  | "humidite"
  | "electricite"
  | "toiture"
  | "bruit"
  | "merule"
  | "termites"
  | "syndic"
  | "surface";

export interface Defaut {
  libelle: string;
  /** Ce que la visite révèle. */
  constat: string;
  /** Coût de la remise en ordre. null : rien n'y fera. */
  cout: { forfait: number; parM2: number } | null;
}
export const DEFAUTS: Record<CleDefaut, Defaut> = {
  humidite: {
    libelle: "Humidité",
    constat: "Une tache derrière l'armoire de la chambre : le mur est humide.",
    cout: { forfait: 1800, parM2: 55 },
  },
  electricite: {
    libelle: "Électricité d'origine",
    constat: "Tableau d'origine, pas de prise de terre. À refaire avant de louer.",
    cout: { forfait: 1200, parM2: 85 },
  },
  toiture: {
    libelle: "Toiture à refaire",
    constat: "Le procès-verbal d'assemblée parle de la toiture. Le vote est pour bientôt.",
    cout: { forfait: 1500, parM2: 90 },
  },
  bruit: {
    libelle: "Bar au rez-de-chaussée",
    constat: "La terrasse est sous les fenêtres, et ferme à deux heures.",
    cout: null,
  },
  merule: {
    libelle: "Mérule",
    constat: "Un champignon dans le plancher de la salle de bains : la mérule.",
    cout: { forfait: 5500, parM2: 95 },
  },
  termites: {
    libelle: "Termites",
    constat: "Le diagnostic signale des termites dans les poutres.",
    cout: { forfait: 2600, parM2: 40 },
  },
  syndic: {
    libelle: "Copropriété endettée",
    constat: "Plusieurs copropriétaires ne paient plus leurs charges. Les autres avancent.",
    cout: null,
  },
  surface: {
    libelle: "Surface surestimée",
    constat: "Le mesurage donne sept pour cent de moins que l'annonce.",
    cout: null,
  },
};

export type Vendeur = "presse" | "succession" | "investisseur" | "tranquille";
export const LIBELLE_VENDEUR: Record<Vendeur, string> = {
  presse: "Vendeur pressé, il a déjà racheté",
  succession: "Succession, trois héritiers",
  investisseur: "Bailleur qui arrête",
  tranquille: "Vendeur qui a le temps",
};

export interface Annonce {
  id: string;
  /** Mois de parution. */
  mois: number;
  traits: Traits;
  adresse: string;
  /** Prix demandé, honoraires compris. */
  prix: number;
  vendeur: Vendeur;
  defaut: CleDefaut | null;
  /** Vendu avec son locataire. */
  occupe: { loyer: number } | null;
  /** Prix sous lequel le vendeur ne descend pas, rapporté à la valeur. Jamais affiché. */
  plancher: number;
}

const RUES: Record<CleVilleReelle, readonly string[]> = {
  brest: ["rue de Siam", "rue Jean-Jaurès", "rue de Glasgow", "rue Anatole-France", "rue du Bois-d'Amour", "quai de la Douane"],
  rennes: ["rue de Saint-Malo", "rue de Fougères", "rue de Vern", "boulevard de Verdun", "rue de l'Alma", "rue de Lorient"],
  "la-rochelle": ["rue Saint-Nicolas", "avenue des Cordeliers", "rue de la Scierie", "rue Gambetta", "quai Louis-Durand", "avenue Coligny"],
  "le-havre": ["rue de Paris", "rue d'Étretat", "rue du Général-Chanzy", "avenue Foch", "rue Aristide-Briand", "rue Massillon"],
  lille: ["rue Solférino", "rue de Wazemmes", "rue du Faubourg-des-Postes", "rue Nationale", "rue de Cambrai", "rue Pierre-Legrand"],
  paris: ["rue de Charonne", "rue des Pyrénées", "rue Marcadet", "rue de Tolbiac", "rue Oberkampf", "avenue de Clichy"],
  limoges: ["avenue Garibaldi", "rue François-Chénieux", "rue de Bellac", "avenue de Naugeat", "rue Aristide-Briand", "rue des Tanneries"],
  "saint-etienne": ["rue Michelet", "rue Bergson", "cours Fauriel", "rue de la Mulatière", "rue Antoine-Durafour", "place Jacquard"],
  lyon: ["rue de Marseille", "avenue Berthelot", "rue Paul-Bert", "cours Gambetta", "montée de la Grande-Côte", "rue de Gerland"],
  toulouse: ["avenue de Lombez", "rue des Amidonniers", "avenue Camille-Pujol", "rue Pargaminières", "route d'Agde", "allée de Brienne"],
  marseille: ["rue de Lodi", "boulevard Chave", "rue d'Endoume", "avenue de la Corse", "rue Breteuil", "boulevard Baille"],
};

const MIX: Record<Sorte, number> = {
  studio: 18,
  t2: 26,
  t3: 20,
  t4: 9,
  maison: 11,
  parking: 7,
  box: 5,
  garage: 4,
};
const SURFACES: Partial<Record<Sorte, [number, number]>> = {
  studio: [17, 29],
  t2: [31, 48],
  t3: [52, 69],
  t4: [74, 94],
  maison: [76, 122],
};
/** Répartition des étiquettes selon l'âge du bâtiment. Réglage du jeu, calé sur l'allure du parc. */
const ETIQUETTES: Record<Epoque, Partial<Record<ClasseDpe, number>>> = {
  ancien: { C: 13, D: 31, E: 29, F: 16, G: 11 },
  "apres-guerre": { C: 18, D: 37, E: 30, F: 10, G: 5 },
  "annees-80": { B: 3, C: 33, D: 42, E: 18, F: 4 },
  recent: { A: 16, B: 38, C: 40, D: 6 },
};

/** Durée de parution : courte où l'on se bat pour acheter. */
function parution(h: ReturnType<typeof tirage>, monde: Monde): number {
  const max = monde.phase === "elan" ? 3 : monde.phase === "calme" ? 5 : 7;
  return h.entier(2, max);
}

function annonce(graine: number, ville: CleVilleReelle, mois: number, rang: number) {
  const h = tirage(graine, mois, "annonce", ville, rang);
  const v = VILLES[ville];
  const monde = mondeAu(graine, mois);
  // À Paris on vend surtout du petit ; ailleurs, le tout-venant.
  const poids =
    ville === "paris" ? { ...MIX, studio: 40, maison: 0, t4: 4 } : MIX;
  const sorte = h.selon<Sorte>(poids);
  const logement = estLogement(sorte);
  const [min, max] = SURFACES[sorte] ?? [10, 16];
  const petit = ville === "paris" && sorte === "studio" ? -7 : 0;
  const surface = Math.round(h.entre(min + petit, max));
  const situation = h.selon<`${Situation}`>({ 0: 14, 1: 26, 2: 30, 3: 20, 4: 10 });
  const epoque = h.selon<Epoque>(
    ville === "le-havre" || ville === "brest"
      ? { ancien: 14, "apres-guerre": 52, "annees-80": 22, recent: 12 }
      : { ancien: 40, "apres-guerre": 28, "annees-80": 18, recent: 14 }
  );
  const etat = epoque === "recent"
    ? h.selon<`${Etat}`>({ 2: 55, 3: 45 })
    : h.selon<`${Etat}`>({ 0: 16, 1: 34, 2: 36, 3: 14 });
  const copro = sorte !== "maison" && sorte !== "garage";
  const ascenseur = copro && logement && h.chance(epoque === "ancien" ? 0.12 : 0.6);
  const rang5 = Number(situation) as Situation;
  const traits: Traits = {
    ville,
    sorte,
    surface,
    situation: rang5,
    epoque,
    etage: sorte === "maison" || !logement ? 0 : h.entier(0, 5),
    dpe: logement ? h.selon<ClasseDpe>(ETIQUETTES[epoque]) : null,
    etat: logement ? (Number(etat) as Etat) : 2,
    atout: logement && h.chance(0.36)
      ? sorte === "maison"
        ? "jardin"
        : h.parmi<Atout>(["balcon", "dernier-etage", "cave", "tram"])
      : null,
    copro: copro
      ? {
          sante: Math.round(
            Math.max(
              8,
              Math.min(
                98,
                (epoque === "recent" ? 84 : epoque === "annees-80" ? 68 : 56) +
                  (rang5 - 2) * 7 +
                  16 * h.normale()
              )
            )
          ),
          charges: Math.round((logement ? 11 : 6) + (ascenseur ? 5 : 0) + h.entre(0, 6)),
          ascenseur,
        }
      : null,
  };
  const humide = ["brest", "rennes", "le-havre"].includes(ville);
  const chaud = ["marseille", "toulouse", "la-rochelle"].includes(ville);
  const defaut =
    logement && epoque !== "recent" && h.chance(0.46)
      ? h.selon<CleDefaut>({
          humidite: 4,
          electricite: etat === "3" ? 0 : 4,
          toiture: copro ? 4 : 0,
          bruit: copro ? 2 : 0,
          merule: humide && epoque === "ancien" ? 3 : 0,
          termites: chaud && epoque === "ancien" ? 3 : 0,
          syndic: copro && traits.copro!.sante < 55 ? 5 : 0,
          surface: 2,
        })
      : null;
  if (defaut === "syndic") traits.copro!.sante = Math.min(traits.copro!.sante, 32);
  const vendeur = h.selon<Vendeur>({
    presse: 20,
    succession: 22,
    investisseur: 22,
    tranquille: 36,
  });
  const occupe =
    vendeur === "investisseur" && logement && h.chance(0.55)
      ? { loyer: Math.round(loyerMarche(traits, monde) * h.entre(0.8, 0.98)) }
      : null;
  const valeur = valeurDe(traits, monde) * (occupe ? 0.9 : 1);
  const demande = valeur * (h.entre(0.97, 1.13) + (vendeur === "tranquille" ? 0.02 : 0));
  const pas = demande < 40_000 ? 500 : 1000;
  const marge = {
    presse: h.entre(0.88, 0.95),
    succession: h.entre(0.9, 0.97),
    investisseur: h.entre(0.93, 0.99),
    tranquille: h.entre(0.97, 1.03),
  }[vendeur];
  return {
    duree: parution(h, monde),
    fiche: {
      id: `${ville}-${mois}-${rang}`,
      mois,
      traits,
      adresse: `${h.entier(2, 118)} ${h.parmi(RUES[ville])}`,
      prix: Math.round(demande / pas) * pas,
      vendeur,
      defaut,
      occupe,
      plancher: marge,
      nom: v.nom,
    },
  };
}

const PAR_MOIS = 2;
const GARDE = 7;
const memoire = new Map<string, ReturnType<typeof annonce>>();

function lire(graine: number, ville: CleVilleReelle, mois: number, rang: number) {
  const cle = `${graine}|${ville}|${mois}|${rang}`;
  let a = memoire.get(cle);
  if (!a) {
    if (memoire.size > 4000) memoire.clear();
    a = annonce(graine, ville, Math.max(0, mois), rang);
    memoire.set(cle, a);
  }
  return a;
}

/** Ce qui est à vendre dans une ville, ce mois-ci, le plus récent d'abord. */
export function annoncesAu(
  graine: number,
  ville: CleVilleReelle,
  mois: number
): Annonce[] {
  const vues: Annonce[] = [];
  for (let k = 0; k < GARDE; k++) {
    for (let r = 0; r < PAR_MOIS; r++) {
      // Avant le début de la partie, d'autres rangs : les annonces déjà en ligne.
      const parue = mois - k;
      const a = lire(graine, ville, parue, parue < 0 ? r - parue * 10 : r);
      if (k >= a.duree) continue;
      const baisse = k >= 3 ? 0.96 : 1;
      const pas = a.fiche.prix < 40_000 ? 500 : 1000;
      vues.push({
        id: a.fiche.id,
        mois: parue,
        traits: a.fiche.traits,
        adresse: a.fiche.adresse,
        prix: Math.round((a.fiche.prix * baisse) / pas) * pas,
        vendeur: a.fiche.vendeur,
        defaut: a.fiche.defaut,
        occupe: a.fiche.occupe,
        plancher: a.fiche.plancher,
      });
    }
  }
  return vues;
}

export function coutDefaut(cle: CleDefaut, t: Traits, monde: Monde): number | null {
  const c = DEFAUTS[cle].cout;
  return c && Math.round(((c.forfait + c.parM2 * t.surface) * monde.vie) / 100) * 100;
}

/** Ce que le défaut retire à la valeur, une fois connu. */
export function decote(cle: CleDefaut | null, t: Traits, monde: Monde): number {
  if (!cle) return 0;
  const cout = coutDefaut(cle, t, monde);
  if (cout) return cout;
  return valeurDe(t, monde) * (cle === "bruit" ? 0.07 : cle === "syndic" ? 0.09 : 0.07);
}

export type ReponseVendeur =
  | { accord: "oui"; prix: number }
  | { accord: "contre"; prix: number }
  | { accord: "non" };

/** Le vendeur : il ne connaît que son plancher, et ce que la visite a mis sur la table. */
export function repondreOffre(
  a: Annonce,
  offre: number,
  monde: Monde,
  defautConnu: boolean
): ReponseVendeur {
  const valeur = valeurDe(a.traits, monde) * (a.occupe ? 0.9 : 1);
  const climat = { calme: 0, elan: 0.025, repli: -0.035, taux: -0.015 }[monde.phase];
  const attente = Math.min(0.05, (monde.mois - a.mois) * 0.008);
  const plancher = Math.min(
    a.prix,
    Math.max(
      a.prix * 0.8,
      valeur * (a.plancher + climat - attente) -
        (defautConnu ? decote(a.defaut, a.traits, monde) * 0.7 : 0)
    )
  );
  if (offre >= plancher) return { accord: "oui", prix: Math.round(offre) };
  if (offre >= plancher * 0.94) {
    const pas = a.prix < 40_000 ? 250 : 500;
    return { accord: "contre", prix: Math.min(a.prix, Math.ceil(plancher / pas) * pas) };
  }
  return { accord: "non" };
}

/* ── Dire une annonce ─────────────────────────────────────────────────────── */

const ETAGES = ["rez-de-chaussée", "1er étage", "2e étage", "3e étage", "4e étage", "5e étage"];

export function titreAnnonce(t: Traits): string {
  const nom = LIBELLE_SORTE[t.sorte];
  return estLogement(t.sorte) ? `${nom}, ${t.surface} m²` : nom;
}

/** « 3e étage sans ascenseur, années 1960, balcon ». */
export function detailsAnnonce(t: Traits): string {
  if (!estLogement(t.sorte)) {
    return t.sorte === "parking" ? "En sous-sol, copropriété" : "Fermé, accès de plain-pied";
  }
  return [
    t.sorte !== "maison" &&
      `${ETAGES[t.etage]}${t.etage > 1 ? (t.copro?.ascenseur ? " avec ascenseur" : " sans ascenseur") : ""}`,
    `${t.sorte === "maison" ? "construite " : ""}${LIBELLE_EPOQUE[t.epoque]}`,
    t.atout && LIBELLE_ATOUT[t.atout],
  ]
    .filter(Boolean)
    .join(", ");
}
export { LIBELLE_ETAT };

/** Les villes dans l'ordre où l'on peut y aller. */
export const estReelle = (c: CleVille): c is CleVilleReelle => c !== "ailleurs";
