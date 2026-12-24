import { impotRevenu, BAREME_2026 } from "@/lib/moteur/revenu";
import { sejoursMarche } from "./logement";
import {
  coutsAnnuels,
  echeanceDuMois,
  jourDe,
  mondeDe,
  type Partie,
  type Train,
  type Travail,
} from "./etat";

/*
  Un mois ordinaire : ce qui entre, ce qui sort. Sert à la banque, aux mesures
  et à l'écran des comptes. Les dépenses courantes sont des réglages du jeu.
*/

/** Part de ce qui reste, une fois l'indispensable payé, que l'on dépense. */
const PART_LIBRE: Record<Train, number> = { serre: 0.38, normal: 0.62, aise: 0.9 };
const INDISPENSABLE: Record<Train, number> = { serre: 0.9, normal: 1, aise: 1.08 };
export const LIBELLE_TRAIN: Record<Train, string> = {
  serre: "Serré",
  normal: "Normal",
  aise: "À l'aise",
};

/** Ce que touche une personne ce mois-ci, avant impôt, hors aléas d'activité. */
export function revenuDe(t: Travail, mois: number): number {
  if (t.contrat === "chomage") {
    // L'allocation, puis un minimum une fois les droits épuisés.
    return t.jusqua != null && mois > t.jusqua ? 640 : t.salaire * 0.68;
  }
  if (t.contrat === "arret") return t.salaire * 0.85;
  return t.salaire * t.temps;
}

export function revenus(e: Partie): number {
  const { travail, conjoint } = e.moi;
  return (
    revenuDe(travail, e.mois) + (conjoint ? revenuDe(conjoint, e.mois) : 0)
  );
}

/** Enfants encore à charge : jusqu'à 22 ans. */
export const aCharge = (e: Partie) =>
  e.moi.enfants.filter((n) => n <= e.mois && e.mois - n < 22 * 12);

export function impotSalaires(e: Partie, autres = 0): number {
  return impotRevenu(
    {
      adultes: e.moi.conjoint ? 2 : 1,
      enfants: aCharge(e).length,
      salaires: revenus(e) * 12,
      autres,
    },
    BAREME_2026,
    mondeDe(e).vie
  ).montant;
}
export function trancheMarginale(e: Partie): number {
  return impotRevenu(
    {
      adultes: e.moi.conjoint ? 2 : 1,
      enfants: aCharge(e).length,
      salaires: revenus(e) * 12,
    },
    BAREME_2026,
    mondeDe(e).vie
  ).tranche;
}

/**
 * Se nourrir, se déplacer, se soigner : un socle selon le foyer, puis une part
 * de ce qui reste. On vit donc un peu mieux quand on gagne plus.
 */
export function coutVie(e: Partie, train: Train = e.moi.train): number {
  const enfants = aCharge(e).reduce(
    (s, n) => s + (e.mois - n < 14 * 12 ? 230 : 340),
    0
  );
  const socle =
    (760 + (e.moi.conjoint ? 380 : 0) + enfants) *
    INDISPENSABLE[train] *
    (e.moi.ville === "paris" ? 1.12 : 1) *
    mondeDe(e).vie;
  const { toit } = e;
  const chez = toit.mode === "chez-soi" && e.biens.find((b) => b.id === toit.bienId);
  const libre =
    revenus(e) -
    impotSalaires(e) / 12 -
    coutToit(e) -
    (chez ? echeanceDuMois(chez, jourDe(e)) : 0) -
    e.dettes.reduce((s, d) => s + d.mensualite, 0) -
    socle;
  return socle + Math.max(0, libre) * PART_LIBRE[train];
}

/** Se loger : un loyer, ou les charges de son propre logement, hors prêt. */
export function coutToit(e: Partie): number {
  const t = e.toit;
  if (t.mode === "locataire") return t.loyer;
  const b = e.biens.find((x) => x.id === t.bienId);
  if (!b) return 0;
  const c = coutsAnnuels(e, b);
  return (c.taxe + c.copro + c.assurance) / 12 + 35 * mondeDe(e).vie;
}

export interface Budget {
  salaires: number;
  loyers: number;
  impot: number;
  vie: number;
  toit: number;
  /** Prêts de tous les biens, assurance comprise. */
  prets: number;
  /** Crédits à la consommation. */
  dettes: number;
  /** Taxes, copropriété, assurances et gestion des biens loués. */
  charges: number;
  reste: number;
}

export function budget(e: Partie): Budget {
  const jour = jourDe(e);
  const monde = mondeDe(e);
  let loyers = 0;
  let charges = 0;
  for (const b of e.biens) {
    const f = e.fiches[b.id];
    if (f.usage === "habite") continue;
    const c = coutsAnnuels(e, b);
    charges += (c.taxe + c.copro + c.assurance) / 12;
    if (f.usage === "sejours") {
      const brut = sejoursMarche(f.traits, monde) * f.part;
      loyers += brut * (f.agence ? 0.78 : 1);
    } else if (f.locataire && b.loyer_mensuel) {
      const cc = b.loyer_mensuel + (b.charges_recuperables_mensuelles ?? 0);
      loyers += cc;
      charges += (f.agence ? cc * 0.075 : 0) + (f.gli ? cc * 0.029 : 0);
    }
  }
  const b = {
    salaires: revenus(e),
    loyers,
    impot: impotSalaires(e) / 12,
    vie: coutVie(e),
    toit: coutToit(e),
    prets: e.biens.reduce((s, x) => s + echeanceDuMois(x, jour), 0),
    dettes: e.dettes.reduce((s, d) => s + d.mensualite, 0),
    charges,
  };
  return {
    ...b,
    reste:
      b.salaires + b.loyers - b.impot - b.vie - b.toit - b.prets - b.dettes - b.charges,
  };
}

/** Tout ce qui sort dans un mois ordinaire. */
export const sorties = (b: Budget) =>
  b.impot + b.vie + b.toit + b.prets + b.dettes + b.charges;

/** Combien de mois l'épargne tiendrait, sans aucun revenu. */
export function reserve(e: Partie, compte = e.compte): number {
  return compte / Math.max(1, sorties(budget(e)));
}
