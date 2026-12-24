import type { Bien } from "@/lib/types";
import { anneeDe } from "@/lib/dates";
import { amortissementEstime, fiscalAnnee } from "@/lib/moteur/fiscal";
import { DERNIER_MILLESIME, type Millesime } from "@/lib/moteur/millesimes";
import { formatEuros } from "@/lib/format";
import { impotSalaires, trancheMarginale } from "./budget";
import {
  anneeCourante,
  bouger,
  demander,
  dire,
  loues,
  payer,
  type Categorie,
  type ImpotLoyers,
  type Partie,
} from "./etat";

/*
  L'impôt sur les loyers. L'assiette de chaque régime vient du moteur de « Mes
  biens » ; ce module ajoute ce qu'une partie de vingt ans demande : le barème
  appliqué au foyer entier, et les déficits et amortissements des années passées.
  Les règles de 2026 sont supposées durer.
*/

const regle = (annee: number): Millesime => ({ ...DERNIER_MILLESIME, annee });
/** Un expert-comptable, pour la liasse d'un meublé au réel. */
export const COMPTABLE = 480;
/** En dessous, on ne dérange pas. */
const SEUIL = 120;

/** Un logement vide que personne ne propose ne se déclare pas, et ses charges ne se déduisent pas. */
const enLocation = (e: Partie, b: Bien, annee: number) => {
  const f = e.fiches[b.id];
  return (
    f.locataire != null ||
    f.demande != null ||
    f.chantier != null ||
    f.usage === "sejours" ||
    e.suivi.loyers.some((l) => l.bien_id === b.id && l.recu > 0 && anneeDe(l.mois) === annee)
  );
};

/** Le 31 décembre, l'année est arrêtée : un prêt renégocié ensuite n'y change rien. */
export function arreterAnnee(e: Partie) {
  const annee = anneeCourante(e);
  const biens = [
    ...loues(e).filter((b) => enLocation(e, b, annee)),
    ...e.anciens.filter((a) => anneeDe(a.venduLe) === annee),
  ];
  if (!biens.length) return;
  const f = fiscalAnnee({
    biens,
    suivi: e.suivi,
    profil: { ...e.profil, tmi: trancheMarginale(e) },
    annee,
    jour: `${annee}-12-31`,
    m: regle(annee),
  });
  const i: ImpotLoyers = { annee, foncier: null, meuble: null, paye: null };
  if (f.foncier) {
    const v = f.foncier;
    i.foncier = {
      recettes: v.recettes,
      micro: v.microFerme ? null : v.micro.assiette,
      reel: v.resultat,
      imputable: v.deficit?.imputable ?? 0,
      reportable: v.deficit?.reportable ?? 0,
      amortissement: 0,
      amortissementReporte: 0,
    };
  }
  if (f.meuble) {
    const v = f.meuble;
    i.meuble = {
      recettes: v.recettes,
      micro: v.microFerme ? null : v.micro.assiette,
      reel: v.resultat,
      imputable: 0,
      reportable: v.deficitReportable,
      amortissement: v.amortissementUtilise,
      amortissementReporte: v.amortissementReporte,
    };
  }
  if (i.foncier || i.meuble) e.impots.push(i);
}

type Regime = "micro" | "reel";
const regimeDe = (c: Categorie | null, choisi: unknown): Regime =>
  !c || c.micro == null || choisi === "reel" ? "reel" : "micro";

/** Ce que coûteraient ces loyers, au régime demandé pour chaque catégorie. */
export function coutImpot(e: Partie, i: ImpotLoyers, foncier: Regime, meuble: Regime) {
  let revenu = 0;
  let baseFoncier = 0;
  let baseMeuble = 0;
  if (i.foncier) {
    if (foncier === "micro") baseFoncier = i.foncier.micro ?? 0;
    else if (i.foncier.reel >= 0)
      baseFoncier = Math.max(0, i.foncier.reel - e.reserves.foncier);
    else revenu -= i.foncier.imputable;
  }
  if (i.meuble) {
    if (meuble === "micro") baseMeuble = i.meuble.micro ?? 0;
    else
      baseMeuble = Math.max(
        0,
        i.meuble.reel - e.reserves.bic - e.reserves.amortissements
      );
  }
  revenu += baseFoncier + baseMeuble;
  const ir = impotSalaires(e, revenu) - impotSalaires(e);
  const ps =
    baseFoncier * DERNIER_MILLESIME.psFoncier + baseMeuble * DERNIER_MILLESIME.psBic;
  return { ir, ps: Math.round(ps), total: Math.round(ir + ps), baseFoncier, baseMeuble };
}

/** Mai : la déclaration. On ne demande que si l'autre régime coûte vraiment moins. */
export function declarer(e: Partie) {
  const i = e.impots.at(-1);
  if (!i || i.paye != null || i.annee !== anneeCourante(e) - 1) return;
  const actuel = {
    foncier: regimeDe(i.foncier, e.profil.regime_foncier),
    meuble: regimeDe(i.meuble, e.profil.regime_meuble),
  };
  const cout = (f: Regime, m: Regime) =>
    coutImpot(e, i, f, m).total + (i.meuble && m === "reel" ? COMPTABLE : 0);
  const base = cout(actuel.foncier, actuel.meuble);
  for (const cat of ["foncier", "meuble"] as const) {
    const c = i[cat];
    if (!c || c.micro == null) continue;
    const autre: Regime = actuel[cat] === "micro" ? "reel" : "micro";
    const depuis = e.profil[`regime_${cat}_depuis`];
    // Le réel foncier engage trois ans.
    if (
      cat === "foncier" &&
      autre === "micro" &&
      depuis != null &&
      i.annee - depuis < 3
    )
      continue;
    const total =
      cat === "foncier" ? cout(autre, actuel.meuble) : cout(actuel.foncier, autre);
    if (base - total < SEUIL) continue;
    const quoi = cat === "foncier" ? "vos locations nues" : "vos locations meublées";
    demander(e, {
      cle: `declaration-${cat}`,
      objet: "courrier",
      titre: `Déclaration des loyers ${i.annee}`,
      texte: `Pour ${quoi}, le régime ${autre === "reel" ? "réel" : "micro"} coûterait ${formatEuros(base - total)} de moins cette année${
        cat === "meuble" && autre === "reel" ? ", comptable compris" : ""
      }.${cat === "foncier" && autre === "reel" ? " Il engage pour trois ans." : ""}`,
      donnees: { annee: i.annee, regime: autre },
      choix: [
        {
          cle: "changer",
          libelle: autre === "reel" ? "Passer au réel" : "Revenir au micro",
          effet:
            total < 0
              ? `Un déficit, et ${formatEuros(-total)} d'impôt en moins`
              : `${formatEuros(total)} au lieu de ${formatEuros(base)}`,
        },
        { cle: "garder", libelle: "Ne rien changer" },
      ],
    });
    // Une question à la fois : l'autre catégorie attendra l'an prochain.
    return;
  }
}

export function repondreDeclaration(
  e: Partie,
  cat: "foncier" | "meuble",
  regime: Regime,
  annee: number
) {
  e.profil[`regime_${cat}`] = regime;
  e.profil[`regime_${cat}_depuis`] = annee;
  dire(e, {
    objet: "releve",
    titre: `Loyers ${cat === "foncier" ? "nus" : "meublés"} au ${regime === "reel" ? "réel" : "micro"}`,
    detail: `À partir des revenus ${annee}`,
    poids: 1,
  });
}

/** Septembre : l'avis d'imposition. */
export function solder(e: Partie) {
  const i = e.impots.at(-1);
  if (!i || i.paye != null || i.annee !== anneeCourante(e) - 1) return;
  const foncier = regimeDe(i.foncier, e.profil.regime_foncier);
  const meuble = regimeDe(i.meuble, e.profil.regime_meuble);
  const c = coutImpot(e, i, foncier, meuble);
  if (i.foncier && foncier === "reel") {
    if (i.foncier.reel >= 0)
      e.reserves.foncier = Math.max(0, e.reserves.foncier - i.foncier.reel);
    else e.reserves.foncier += i.foncier.reportable;
  }
  if (i.meuble && meuble === "reel") {
    const reste = Math.max(0, i.meuble.reel - e.reserves.bic);
    const bic = Math.max(0, e.reserves.bic - Math.max(0, i.meuble.reel));
    const uses = Math.min(reste, e.reserves.amortissements);
    e.reserves.bic = bic + i.meuble.reportable;
    e.reserves.amortissements += i.meuble.amortissementReporte - uses;
    // Ce qui a été déduit reviendra dans la plus-value.
    const meubles = e.biens.filter((b) => b.location_meublee);
    const dotations = meubles.map((b) => amortissementEstime(b, i.annee));
    const total = dotations.reduce((s, v) => s + v, 0);
    meubles.forEach((b, k) => {
      if (total > 0)
        e.fiches[b.id].amorti += Math.round(
          ((i.meuble!.amortissement + uses) * dotations[k]) / total
        );
    });
    if (meubles[0]) payer(e, meubles[0], "gestion", COMPTABLE, "Expert-comptable");
  }
  i.paye = c.total;
  bouger(e, "impot", -c.total);
  if (Math.abs(c.total) > 40) {
    dire(e, {
      objet: "recu",
      titre: c.total > 0 ? "Impôt sur les loyers" : "Déficit foncier, impôt en moins",
      detail: formatEuros(Math.abs(c.total)),
      poids: 1,
    });
  }
}
