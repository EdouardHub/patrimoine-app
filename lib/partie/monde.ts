import { CLES_VILLE, VILLES, type CleVille } from "./lieux";
import { tirage } from "./hasard";
import { ajouterMois } from "@/lib/dates";

/*
  Ce qui arrive à tout le monde : taux, prix, loyers, inflation. Le départ est
  celui de décembre 2026, la suite est inventée. Fonction pure de la graine et
  du mois : rien de ce que fait le joueur ne change le monde.
*/

export const DEBUT = "2027-01-01";

export type Phase = "calme" | "elan" | "repli" | "taux";

export const PHASES: Record<Phase, string> = {
  calme: "Marché calme",
  elan: "Les prix montent",
  repli: "Les prix baissent",
  taux: "Taux élevés",
};

/** Hausse annuelle des prix, taux visé sur vingt ans, inflation, risque sur l'emploi. */
const REGLAGES: Record<
  Phase,
  { prix: number; taux: number; vie: number; emploi: number; duree: [number, number] }
> = {
  calme: { prix: 0.016, taux: 3.4, vie: 0.016, emploi: 1, duree: [26, 52] },
  elan: { prix: 0.05, taux: 2.7, vie: 0.019, emploi: 0.7, duree: [18, 34] },
  repli: { prix: -0.04, taux: 3.1, vie: 0.011, emploi: 1.9, duree: [16, 28] },
  taux: { prix: -0.012, taux: 4.7, vie: 0.027, emploi: 1.2, duree: [14, 28] },
};
const SUITE: Record<Phase, Partial<Record<Phase, number>>> = {
  calme: { elan: 5, repli: 3, taux: 3 },
  elan: { taux: 5, repli: 3, calme: 2 },
  repli: { calme: 7, elan: 2 },
  taux: { repli: 4, calme: 6 },
};

/** Taux moyens négociés, décembre 2026 (Meilleurtaux) : 3,55 % sur 15 ans, 3,80 % sur 20, 3,90 % sur 25. */
export const TAUX_DEPART = 3.8;
/** Indice de référence des loyers, 3e trimestre 2026 (Insee) : + 1,57 % sur un an. */
export const IRL_DEPART = 1.57;

export interface Monde {
  mois: number;
  jour: string;
  phase: Phase;
  /** Mois écoulés depuis le début de la phase. */
  depuis: number;
  /** Taux moyen d'un prêt sur vingt ans, en %. */
  taux: number;
  /** 1 au départ. */
  prix: Record<CleVille, number>;
  loyers: number;
  vie: number;
  /** Hausse permise par l'IRL ce mois-ci, en %. */
  irl: number;
  /** Multiplie le risque de perdre son emploi. */
  emploi: number;
  /** L'encadrement des loyers est voté jusqu'en novembre 2028. Ensuite, on ne sait pas. */
  encadrement: boolean;
}

/** Novembre 2028 : terme de la loi du 21 novembre 2026. */
export const TERME_ENCADREMENT = 22;

const TOUTES: CleVille[] = [...CLES_VILLE, "ailleurs"];
const memoire = new Map<number, Monde[]>();

function premier(): Monde {
  return {
    mois: 0,
    jour: DEBUT,
    phase: "taux",
    depuis: 0,
    taux: TAUX_DEPART,
    prix: Object.fromEntries(TOUTES.map((c) => [c, 1])) as Monde["prix"],
    loyers: 1,
    vie: 1,
    irl: IRL_DEPART,
    emploi: REGLAGES.taux.emploi,
    encadrement: true,
  };
}

function suivant(graine: number, avant: Monde): Monde {
  const mois = avant.mois + 1;
  const h = tirage(graine, mois, "monde");
  let { phase, depuis } = avant;
  depuis++;
  // La première phase est déjà bien entamée quand la partie commence.
  const [min, max] = phase === "taux" && avant.mois - depuis < 0
    ? [6, 16]
    : REGLAGES[phase].duree;
  if (depuis >= min && h.f() < 1 / Math.max(1, max - depuis)) {
    phase = h.selon(SUITE[phase]);
    depuis = 0;
  }
  const r = REGLAGES[phase];
  const taux = Math.min(
    7,
    Math.max(1.3, avant.taux + 0.055 * (r.taux - avant.taux) + 0.055 * h.normale())
  );
  const prix = { ...avant.prix };
  for (const c of TOUTES) {
    const v = VILLES[c];
    const p = tirage(graine, mois, "prix", c);
    prix[c] *=
      1 + (r.prix * v.nerf + v.pente / 100) / 12 + 0.0028 * v.nerf * p.normale();
  }
  const vie = avant.vie * (1 + r.vie / 12 + 0.0006 * h.normale());
  return {
    mois,
    jour: ajouterMois(DEBUT, mois),
    phase,
    depuis,
    taux,
    prix,
    loyers: avant.loyers * (1 + (r.vie * 0.92) / 12 + 0.0008 * h.normale()),
    vie,
    irl: Math.max(0, avant.irl + 0.08 * (r.vie * 100 - avant.irl)),
    emploi: r.emploi,
    encadrement:
      mois < TERME_ENCADREMENT || tirage(graine, "encadrement").chance(0.6),
  };
}

export function mondeAu(graine: number, mois: number): Monde {
  let suite = memoire.get(graine);
  if (!suite) {
    suite = [premier()];
    if (memoire.size > 24) memoire.delete(memoire.keys().next().value!);
    memoire.set(graine, suite);
  }
  while (suite.length <= mois) suite.push(suivant(graine, suite[suite.length - 1]));
  return suite[mois];
}

/**
 * Taux du livret A, en % : la moitié de l'inflation, la moitié du taux auquel les
 * banques se prêtent au jour le jour, ici deux points sous celui des prêts. Un
 * plancher à 0,5 %. En décembre 2026 : 1,7 %.
 */
export function tauxLivret(monde: Pick<Monde, "irl" | "taux">): number {
  return Math.max(0.5, Math.round((monde.irl + monde.taux - 1.9) * 5) / 10);
}

/** Taux moyen selon la durée, en années. */
export function tauxPour(monde: Monde, annees: number): number {
  const ecart = annees <= 10 ? -0.4 : annees <= 15 ? -0.25 : annees <= 20 ? 0 : 0.1;
  return Math.round((monde.taux + ecart) * 100) / 100;
}
