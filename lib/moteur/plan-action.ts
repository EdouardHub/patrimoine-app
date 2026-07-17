import type { Bien, Profil } from "../types";
import { formatEuros } from "../format";
import { comparerRegimes, type Comparaison } from "./comparateur";
import { comparerBic, type ComparaisonBic } from "./comparateur-bic";
import {
  evaluerChecklist,
  evaluerChecklistMeuble,
  type ItemChecklist,
  type RegleFiscale,
} from "./checklist";
import { familleFiscale, libelleBien } from "./famille";
import type { StrategieEvaluee } from "./strategies";

/*
  Plan d'action priorisé (P-D) — la « mise en scène » de l'optimisation.

  Le moteur est profond mais les gains sont éparpillés (reco micro/réel par bien,
  leviers de chaque fiche, stratégies foyer). Ce module AGRÈGE tout en une liste
  d'actions triée par € / effort, avec un total chiffré HONNÊTE et le bruit
  (ok/info/na, non applicable) mis à part. Il ne recalcule rien : il réutilise
  comparerRegimes / comparerBic / evaluerChecklist(Meuble) et les stratégies déjà
  évaluées, puis normalise leurs sorties.

  Imports relatifs uniquement : compilable seul pour les tests node hors Next.
*/

export type SourceAction = "regime" | "levier" | "strategie";

export interface ActionPrioritaire {
  /** Clé stable (source + bien + slug). */
  id: string;
  titre: string;
  source: SourceAction;
  /** Renseignés pour les actions rattachées à un bien précis. */
  bienId?: string;
  bienNom?: string;
  gainMin: number | null;
  gainMax: number | null;
  gainUnite: "an" | "unique";
  /** Étiquette formatée ("+205 €/an", "1 900 à 2 600 €/an"), ou null si non chiffré. */
  gainLabel: string | null;
  /** true ⇒ gain sûr et autonome, sommable dans le total ferme. */
  additif: boolean;
  echeance: string | null;
  effort: string | null;
  /** Piste à valider avec un professionnel : upside, jamais vendue comme ferme. */
  aEtudier: boolean;
  href: string;
}

/** Ligne du repli « déjà en place / pour info / sans objet » : un résumé, pas le détail. */
export interface ElementBruit {
  titre: string;
  detail: string;
  href: string;
}

export interface PlanAction {
  /** Tier 1 — à faire, triées par gain décroissant. */
  actions: ActionPrioritaire[];
  /** Tier 2 — à vérifier / échéances (vigilances légales, sans € ferme). */
  vigilances: ActionPrioritaire[];
  /** Repli — résumés par bien + stratégies sans objet. */
  bruit: ElementBruit[];
  /** Socle annuel : somme des gains ADDITIFS haute confiance (régimes + stratégies vertes fermes). */
  totalFermeMin: number;
  totalFermeMax: number;
  /** « + jusqu'à Y €/an » des pistes à étudier (fourchettes hautes). */
  upsideMax: number;
  /** Au moins une action porte un gain ponctuel (transmission) non mêlé à l'annuel. */
  gainsPonctuels: boolean;
  nbActions: number;
  nbVigilances: number;
  nbBruit: number;
}

/**
 * Leviers dont l'effet est DÉJÀ chiffré par la reco de régime (comparateur) :
 * ne jamais les compter deux fois ni les afficher comme action distincte. Les
 * deux `choix-*` PORTENT le gain `economieAnnuelle` (doublon direct de la source
 * « régime ») ; les autres sont des composantes du scénario réel (déficit, CSG,
 * charges déductibles, amortissement) déjà incluses dans l'économie du régime.
 */
const LEVIERS_COMPOSANTE_REGIME: ReadonlySet<string> = new Set([
  "choix-micro-vs-reel",
  "choix-micro-bic-vs-reel",
  "deficit-foncier",
  "renovation-energetique-deficit",
  "etalement-travaux-deficit",
  "charges-deductibles-reel",
  "csg-deductible",
  "amortissement-lmnp",
  "frais-comptabilite",
]);

function formaterGainStrat(
  gain: StrategieEvaluee["champs"]["gain"]
): string | null {
  if (!gain) return null;
  const suffixe = gain.unite === "an" ? "/an" : " une fois";
  if (Math.abs(gain.max - gain.min) < 1) {
    return `${formatEuros(gain.min)}${suffixe}`;
  }
  return `${formatEuros(gain.min)} à ${formatEuros(gain.max)}${suffixe}`;
}

/**
 * Clé de tri : annuel ferme > upside annuel > ponctuel > non chiffré. On teste
 * le ponctuel AVANT l'upside : un gain « une fois » (transmission) ne se compare
 * pas en magnitude à un gain annuel, il passe toujours après l'annuel.
 */
function cleTri(a: ActionPrioritaire): number {
  if (a.gainUnite === "an" && a.additif && !a.aEtudier) {
    return 3_000_000 + (a.gainMin ?? 0);
  }
  if (a.gainUnite === "an" && a.aEtudier && a.gainMax != null) {
    return 2_000_000 + a.gainMax;
  }
  if (a.gainUnite === "unique" && a.gainMax != null) {
    return 1_000_000 + a.gainMax / 1000;
  }
  return 0;
}

export function construirePlanAction(entree: {
  biens: Bien[];
  profil: Profil | null;
  /** Toutes les règles de l'année (tous types) : filtrées par famille par bien. */
  regles: (RegleFiscale & { type_bien: string })[];
  /** Stratégies foyer déjà évaluées (evaluerStrategies), ou [] si profil non renseigné. */
  strategies: StrategieEvaluee[];
}): PlanAction {
  const { biens, profil, regles, strategies } = entree;

  const actions: ActionPrioritaire[] = [];
  const vigilances: ActionPrioritaire[] = [];
  const bruit: ElementBruit[] = [];
  let nbBruit = 0;
  let gainsPonctuels = false;

  /* ── Par bien : reco de régime + leviers ── */
  for (const bien of biens) {
    const famille = familleFiscale(bien);
    const meuble = famille === "meuble";
    const reglesBien = regles.filter((r) => r.type_bien === famille);
    const href = `/app/biens/${bien.id}#optimisation`;
    const nom = bien.nom ?? libelleBien(bien);

    let comparaison: Comparaison | null = null;
    let comparaisonBic: ComparaisonBic | null = null;
    let checklist: ItemChecklist[];
    if (meuble) {
      comparaisonBic = comparerBic({ bien, profil });
      checklist = evaluerChecklistMeuble({
        bien,
        profil,
        regles: reglesBien,
        comparaison: comparaisonBic,
      });
    } else {
      comparaison = comparerRegimes({ bien, profil, biensParking: biens });
      checklist = evaluerChecklist({
        bien,
        biensParking: biens,
        profil,
        regles: reglesBien,
        comparaison,
      });
    }

    // Reco de régime (source « régime ») — l'action n°1 potentielle du bien.
    const comp = (meuble ? comparaisonBic : comparaison)!;
    if (comp.applicable && !comp.dejaOptimal) {
      const versReel = comp.gagnant === "reel";
      const titre = versReel
        ? meuble
          ? "Passer au régime réel (BIC)"
          : "Passer au régime réel"
        : meuble
          ? "Revenir au micro-BIC"
          : "Revenir au micro-foncier";

      let gainMin: number | null = null;
      let gainMax: number | null = null;
      let gainLabel: string | null = null;
      let additif = false;
      if (comp.economieAnnuelle != null) {
        gainMin = comp.economieAnnuelle;
        gainMax = comp.economieAnnuelle;
        gainLabel = `${formatEuros(comp.economieAnnuelle, { signe: true })}/an`;
        additif = true;
      } else if (comp.economiePSSeuls > 0) {
        // TMI inconnue : les prélèvements sociaux sont un plancher certain.
        gainMin = comp.economiePSSeuls;
        gainMax = comp.economiePSSeuls;
        gainLabel = `au moins ${formatEuros(comp.economiePSSeuls)}/an`;
        additif = true;
      } else {
        gainLabel = "à chiffrer (renseignez votre TMI)";
      }

      actions.push({
        id: `regime-${bien.id}`,
        titre,
        source: "regime",
        bienId: bien.id,
        bienNom: nom,
        gainMin,
        gainMax,
        gainUnite: "an",
        gainLabel,
        additif,
        echeance: null,
        effort: versReel
          ? "démarche déclarative · engagement 3 ans au réel"
          : "démarche déclarative",
        aEtudier: false,
        href,
      });
    }

    // Leviers du bien : action → Tier 1, attention → vigilance, reste → bruit.
    let enPlace = 0;
    let pourInfo = 0;
    let sansObjet = 0;
    for (const item of checklist) {
      // Les composantes du régime sont déjà couvertes par la reco : jamais
      // ré-affichées ni recomptées (ni en action, ni en bruit).
      if (LEVIERS_COMPOSANTE_REGIME.has(item.slug)) continue;

      if (item.statut === "action") {
        actions.push({
          id: `levier-${bien.id}-${item.slug}`,
          titre: item.titre,
          source: "levier",
          bienId: bien.id,
          bienNom: nom,
          gainMin: item.gain,
          gainMax: item.gain,
          gainUnite: "an",
          gainLabel: item.gain != null ? `${formatEuros(item.gain, { signe: true })}/an` : null,
          additif: false, // hors régime, aucun levier ne porte de gain ferme sommable
          echeance: null,
          effort: null,
          aEtudier: false,
          href,
        });
      } else if (item.statut === "attention") {
        vigilances.push({
          id: `vigilance-${bien.id}-${item.slug}`,
          titre: item.titre,
          source: "levier",
          bienId: bien.id,
          bienNom: nom,
          gainMin: null,
          gainMax: null,
          gainUnite: "an",
          gainLabel: null,
          additif: false,
          echeance: null,
          effort: null,
          aEtudier: false,
          href,
        });
      } else if (item.statut === "ok") {
        enPlace += 1;
      } else if (item.statut === "info") {
        pourInfo += 1;
      } else {
        sansObjet += 1;
      }
    }

    const totalBruitBien = enPlace + pourInfo + sansObjet;
    if (totalBruitBien > 0) {
      nbBruit += totalBruitBien;
      const morceaux = [
        enPlace > 0 ? `${enPlace} en place` : null,
        pourInfo > 0 ? `${pourInfo} pour info` : null,
        sansObjet > 0 ? `${sansObjet} sans objet` : null,
      ].filter(Boolean);
      bruit.push({
        titre: nom,
        detail: morceaux.join(" · "),
        href,
      });
    }
  }

  /* ── Stratégies foyer ── */
  let stratSansObjet = 0;
  for (const s of strategies) {
    // Les préventions (« à éviter ») restent dans leur bloc rouge dédié.
    if (s.statut === "prevention") continue;

    const gain = s.champs.gain;
    const href = "#strategies-foyer";

    if (s.statut === "recommandee") {
      const annuelFerme = !!gain && gain.unite === "an" && !s.renvoiPro;
      if (gain && gain.unite === "unique") gainsPonctuels = true;
      actions.push({
        id: `strategie-${s.slug}`,
        titre: s.titre,
        source: "strategie",
        gainMin: gain ? gain.min : null,
        gainMax: gain ? gain.max : null,
        gainUnite: gain?.unite ?? "an",
        gainLabel: formaterGainStrat(gain),
        additif: annuelFerme,
        echeance: s.champs.echeance,
        effort: s.champs.coutTemps,
        aEtudier: s.renvoiPro,
        href,
      });
    } else if (s.statut === "a_etudier" || (s.statut === "information" && !!gain)) {
      if (gain && gain.unite === "unique") gainsPonctuels = true;
      actions.push({
        id: `strategie-${s.slug}`,
        titre: s.titre,
        source: "strategie",
        gainMin: gain ? gain.min : null,
        gainMax: gain ? gain.max : null,
        gainUnite: gain?.unite ?? "an",
        gainLabel: formaterGainStrat(gain),
        additif: false,
        echeance: s.champs.echeance,
        effort: s.champs.coutTemps,
        aEtudier: true,
        href,
      });
    } else {
      // information sans gain, ou non applicable → bruit foyer.
      stratSansObjet += 1;
    }
  }
  if (stratSansObjet > 0) {
    nbBruit += stratSansObjet;
    bruit.push({
      titre: "Stratégies du foyer",
      detail: `${stratSansObjet} sans objet aujourd'hui`,
      href: "#strategies-foyer",
    });
  }

  /* ── Totaux honnêtes ── */
  let totalFermeMin = 0;
  let totalFermeMax = 0;
  let upsideMax = 0;
  for (const a of actions) {
    if (a.gainUnite !== "an") continue;
    if (a.additif && !a.aEtudier) {
      totalFermeMin += a.gainMin ?? 0;
      totalFermeMax += a.gainMax ?? 0;
    } else if (a.aEtudier) {
      upsideMax += a.gainMax ?? 0;
    }
  }

  actions.sort((a, b) => cleTri(b) - cleTri(a));
  vigilances.sort((a, b) => a.titre.localeCompare(b.titre, "fr"));

  return {
    actions,
    vigilances,
    bruit,
    totalFermeMin: Math.round(totalFermeMin),
    totalFermeMax: Math.round(totalFermeMax),
    upsideMax: Math.round(upsideMax),
    gainsPonctuels,
    nbActions: actions.length,
    nbVigilances: vigilances.length,
    nbBruit,
  };
}
