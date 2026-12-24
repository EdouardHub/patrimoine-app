import type { Bien } from "@/lib/types";
import { ajouterJours, ajouterMois } from "@/lib/dates";
import { formatEuros } from "@/lib/format";
import { mensualiteTheorique } from "@/lib/suivi";
import { repondreAlea, survenir, tenirPromesses, vivreConjoint } from "./aleas";
import { acheter, demanderUsage, repondreUsage } from "./achat";
import { budget, coutVie, impotSalaires, revenuDe, revenus } from "./budget";
import { decompte, chanceVendre, prixMarche, vendre } from "./cession";
import {
  ageDe,
  bouger,
  copier,
  coutsAnnuels,
  demander,
  dettes,
  dire,
  DUREE_PLAN,
  echeanceDuMois,
  enPlan,
  jourDe,
  mondeDe,
  numero,
  payer,
  ressentir,
  valeurBien,
  valeurs,
  type Choix,
  type Fiche,
  type Message,
  type Partie,
  type Travail,
} from "./etat";
import { tirage, type Tirage } from "./hasard";
import { arreterAnnee, declarer, repondreDeclaration, solder } from "./impots";
import {
  abandonner,
  bornesLoyer,
  candidat,
  chanceLouer,
  delaiLouer,
  encaisser,
  installer,
  liberer,
  LIBELLE_GARANTIE,
  meilleur,
  peutLouer,
  pointer,
  risqueDe,
} from "./location";
import { VILLES } from "./lieux";
import {
  apresChantier,
  CHANTIERS,
  coutChantier,
  estLogement,
  provisionsDe,
  saison,
  sejoursMarche,
  type Etat,
} from "./logement";
import { DEFAUTS } from "./marche";
import { heuresBiens, heuresDe, tranquilliteVisee } from "./mesures";
import { mondeAu, PHASES, tauxLivret, TERME_ENCADREMENT, type Phase } from "./monde";
import { DELAI_RACHAT } from "./personnages";
import { avancement, PROJETS } from "./projets";

/*
  Un mois. L'ordre est celui d'un vrai mois : le salaire, la vie, les prêts, les
  loyers, puis ce qui arrive. Une question posée arrête le temps.
*/

const eur = (v: number) => formatEuros(v);
const civil = (e: Partie) => Number(jourDe(e).slice(5, 7));

/* ── Le travail et la vie ─────────────────────────────────────────────────── */

function avancerContrat(e: Partie, t: Travail, prenom: string | null) {
  t.depuis++;
  if (t.jusqua == null || e.mois < t.jusqua) return;
  if (t.contrat === "essai") {
    t.contrat = "cdi";
    t.jusqua = null;
    dire(e, {
      objet: "releve",
      titre: prenom ? `${prenom} : essai transformé` : "Fin de l'essai, vous restez",
      poids: 1,
    });
  } else if (t.contrat === "arret") {
    t.contrat = t.retour ?? "cdi";
    t.jusqua = null;
    dire(e, { objet: "releve", titre: "Vous reprenez le travail", poids: 1 });
  }
}

function travailler(e: Partie) {
  const { moi } = e;
  const t = moi.travail;
  const h = tirage(e.graine, e.mois, "travail");
  avancerContrat(e, t, null);
  if (moi.conjoint) avancerContrat(e, moi.conjoint, moi.conjoint.prenom);

  if (civil(e) === 1) {
    const inflation = mondeDe(e).vie / mondeAu(e.graine, Math.max(0, e.mois - 12)).vie - 1;
    for (const [x, cle] of [[t, "a"], [moi.conjoint, "b"]] as const) {
      if (!x || x.contrat === "chomage") continue;
      const plus = tirage(e.graine, e.mois, "hausse", cle).entre(0, 0.013);
      x.salaire = Math.round(
        x.salaire * (1 + inflation * (x.contrat === "titulaire" ? 0.8 : 0.92) + plus)
      );
    }
  }
  if (moi.formation != null && e.mois >= moi.formation) {
    moi.formation = null;
    t.salaire = Math.round(t.salaire * 1.13);
    dire(e, {
      objet: "releve",
      titre: "Diplôme en poche",
      detail: `${eur(t.salaire)} par mois désormais`,
      poids: 2,
    });
  }
  if (ageDe(e) >= moi.retraite && t.contrat !== "retraite") {
    t.salaire = Math.round(t.salaire * t.temps * 0.68);
    Object.assign(t, { contrat: "retraite", temps: 1, jusqua: null });
    dire(e, {
      objet: "releve",
      titre: "La retraite",
      detail: `${eur(t.salaire)} de pension par mois`,
      poids: 3,
    });
  }
  if (moi.elan && e.mois >= moi.elan.fin) moi.elan = null;

  let paie = revenuDe(t, e.mois) * (moi.elan?.facteur ?? 1);
  if (t.contrat === "independant") {
    paie *= Math.max(0.65, Math.min(1.4, 1 + 0.11 * h.normale()));
  }
  bouger(e, "salaire", Math.round(paie));
  if (moi.conjoint) bouger(e, "salaire", Math.round(revenuDe(moi.conjoint, e.mois)));
}

/** Ce qui dort sur le compte est placé, sauf de quoi passer le mois. Les intérêts tombent en janvier. */
const COURANT = 1500;
function placer(e: Partie) {
  if (civil(e) !== 1) return;
  const interets = Math.round(
    e.releves
      .slice(-12)
      .reduce(
        (s, r) =>
          s + (Math.max(0, r.compte - COURANT) * tauxLivret(mondeAu(e.graine, r.mois))) / 1200,
        0
      )
  );
  if (interets < 1) return;
  bouger(e, "epargne", interets);
  if (interets < 20) return;
  dire(e, {
    objet: "tirelire",
    titre: "Intérêts de l'épargne",
    detail: `${eur(interets)}, livret à ${tauxLivret(mondeDe(e)).toLocaleString("fr-FR")} %`,
    poids: 1,
  });
}

function vivre(e: Partie) {
  const monde = mondeDe(e);
  bouger(e, "vie", -Math.round(coutVie(e)));
  bouger(e, "impot", -Math.round(impotSalaires(e) / 12));
  if (e.toit.mode === "locataire") {
    if (civil(e) === 1) e.toit.loyer = Math.round(e.toit.loyer * (1 + monde.irl / 100));
    bouger(e, "toit", -e.toit.loyer);
  }
  for (const d of e.dettes) {
    bouger(e, d.credit ? "pret" : "vie", -d.mensualite);
    d.reste--;
    if (d.reste === 0)
      dire(e, { objet: "recu", titre: `${d.libelle} : c'est fini`, poids: 1 });
  }
  e.dettes = e.dettes.filter((d) => d.reste > 0);
  if (e.compte > 0) {
    bouger(e, "autre", Math.round((e.compte * Math.max(0.7, monde.taux - 1.7)) / 1200));
  }
}

/* ── Un bien, un mois ─────────────────────────────────────────────────────── */

const DUREE_ETAT: Record<Etat, number> = { 3: 84, 2: 108, 1: 150, 0: Infinity };

function vieillir(e: Partie, b: Bien, f: Fiche) {
  const { traits } = f;
  if (!estLogement(traits.sorte) || f.chantier) return;
  const abime = f.defauts.includes("humidite") || f.defauts.includes("termites") ? 1 : 0;
  f.usure +=
    abime +
    (f.usage === "sejours"
      ? 1.5
      : f.locataire
        ? 1.25 - f.locataire.soin * 0.5
        : f.usage === "habite"
          ? 0.8
          : 0.5);
  if (f.usure >= DUREE_ETAT[traits.etat] && traits.etat > 0) {
    f.usure = 0;
    traits.etat = (traits.etat - 1) as Etat;
    dire(e, {
      objet: "note",
      titre: `${b.nom} : un coup de vieux`,
      detail: traits.etat === 0 ? "Tout serait à refaire" : "Peintures ternes, joints noircis",
      bienId: b.id,
      poids: 1,
    });
  }
}

function regler(e: Partie, b: Bien, f: Fiche) {
  const m = civil(e);
  const c = coutsAnnuels(e, b);
  const echeance = echeanceDuMois(b, jourDe(e));
  if (echeance) bouger(e, "pret", -Math.round(echeance), b.id);
  if (m === 10)
    payer(e, b, "taxe_fonciere", c.taxe * f.part, null, {
      jour: 15,
      ordures: Math.round(c.ordures * f.part),
    });
  if (m % 3 === 1 && c.copro)
    payer(e, b, "copropriete", (c.copro / 4) * f.part, null, { jour: 5 });
  if (m === 1) payer(e, b, "assurance", c.assurance * f.part, null, { jour: 10 });
  if (m % 3 === 0 && f.locataire) {
    const cc = (b.loyer_mensuel ?? 0) + (b.charges_recuperables_mensuelles ?? 0);
    if (f.agence) payer(e, b, "gestion", cc * 3 * 0.075, "Honoraires de gestion", { jour: 28 });
    if (f.gli) payer(e, b, "assurance", cc * 3 * 0.029, "Loyers impayés", { jour: 28 });
  }
  if (m === 12 && b.location_meublee && b.actuellement_loue) {
    payer(e, b, "cfe", 210 * mondeDe(e).vie, null, { jour: 15 });
  }
  if (m === 1 && f.usage !== "habite") {
    e.suivi.valeurs.push({
      id: numero(e),
      bien_id: b.id,
      date: jourDe(e),
      montant: Math.round(valeurBien(e, b) / 100) * 100,
      origine: "ventes_comparables",
    });
  }
}

function finirChantier(e: Partie, b: Bien, f: Fiche) {
  if (!f.chantier || e.mois < f.chantier.fin) return;
  const { cle } = f.chantier;
  f.chantier = null;
  if (cle !== "remise") {
    const apres = apresChantier(cle, f.traits);
    if (apres) {
      const copro = f.traits.copro;
      f.traits = { ...apres, copro };
      f.usure = 0;
      if (cle === "renover") f.defauts = f.defauts.filter((d) => d !== "electricite" && d !== "humidite");
      if (apres.dpe !== b.classe_dpe) {
        b.classe_dpe = apres.dpe;
        b.dpe_date = jourDe(e);
      }
    }
    // De vrais travaux libèrent du loyer précédent.
    if (cle !== "rafraichir") f.dernierLoyer = null;
    dire(e, {
      objet: "outils",
      titre: `${b.nom} : chantier terminé`,
      detail: cle === "energie" ? `Classé ${f.traits.dpe}` : CHANTIERS[cle].libelle,
      bienId: b.id,
      poids: 2,
    });
  } else {
    dire(e, { objet: "outils", titre: `${b.nom} : de nouveau habitable`, bienId: b.id, poids: 1 });
  }
  if (f.usage !== "habite" && f.usage !== "sejours") f.vacantDepuis = e.mois;
  if (f.demande != null && !f.locataire) {
    const { marche, max } = bornesLoyer(e, b, f.usage === "meuble");
    f.demande = Math.min(marche, max);
  }
  if (f.usage === "vide" && f.demande == null && !f.vente && !f.cession) demanderUsage(e, b);
}

function louer(e: Partie, b: Bien, f: Fiche) {
  const l = f.locataire!;
  if (l.entree > e.mois) return;
  const h = tirage(e.graine, e.mois, "locataire", b.id);
  const cc = Math.round(((b.loyer_mensuel ?? 0) + (b.charges_recuperables_mensuelles ?? 0)) * f.part);

  if (f.marques.conge != null && e.mois >= f.marques.conge) {
    delete f.marques.conge;
    partir(e, b, f, h, "Fin du bail, après votre congé");
    return;
  }
  // Le bail a un an de plus.
  if (e.mois > l.entree && (e.mois - l.entree) % 12 === 0) {
    const dpe = f.traits.dpe;
    if (f.revise && dpe !== "F" && dpe !== "G") {
      const irl = mondeDe(e).irl;
      b.loyer_mensuel = Math.round((b.loyer_mensuel ?? 0) * (1 + irl / 100));
      f.dernierLoyer = b.loyer_mensuel;
      l.envie = Math.max(0, l.envie - 2);
    }
    if (b.bail_fin && b.bail_fin <= jourDe(e)) {
      b.bail_fin = ajouterJours(ajouterMois(jourDe(e), b.location_meublee ? 12 : 36), -1);
    }
  }
  if (f.defauts.includes("humidite")) l.envie = Math.max(0, l.envie - 1.5);
  if (f.traits.etat === 0) l.envie = Math.max(0, l.envie - 0.8);
  if (f.defauts.includes("bruit")) l.envie = Math.max(0, l.envie - 0.4);

  /* Le loyer */
  if (l.impaye > 0) {
    pointer(e, b, l.couvert);
    l.impaye--;
    const depuis = l.procedure != null ? e.mois - l.procedure : 0;
    if (l.procedure != null && depuis >= 13 && l.impaye > 0) {
      partir(e, b, f, h, "La décision du tribunal est exécutée");
      return;
    }
    if (l.impaye === 0 && !l.couvert) {
      l.procedure = null;
      dire(e, { objet: "recu", titre: `${l.nom} paie de nouveau`, detail: l.du > 0 ? `Reste dû : ${eur(l.du)}` : undefined, bienId: b.id, poids: 1 });
    } else if (!l.couvert && l.impaye > 2 && Math.round(l.du / Math.max(1, cc)) === 4 && l.procedure == null) {
      demanderImpaye(e, b, f, true);
    }
    return;
  }
  pointer(e, b, true);
  if (l.du > 0) encaisser(e, b, Math.min(l.du, Math.ceil(cc * 0.4)));

  /* Un accident de parcours */
  const logement = estLogement(f.traits.sorte);
  const effort = l.revenu / Math.max(1, cc / f.part);
  const risque =
    0.0013 *
    risqueDe(l) *
    (l.garantie !== "aucune" && effort < 2 ? 1 : effort < 2.6 ? 1.9 : effort < 3 ? 1.2 : 0.7) *
    Math.sqrt(mondeDe(e).emploi) *
    (logement ? 1 : 0.8);
  if (h.chance(risque)) {
    l.impaye = h.chance(0.68) ? h.entier(2, 4) : h.entier(8, 17);
    if (l.couvert) {
      dire(e, {
        objet: "courrier",
        titre: `${l.nom} ne paie plus`,
        detail: l.garantie === "visale" ? "Visale règle les loyers à sa place" : "L'assurance règle les loyers à sa place",
        bienId: b.id,
        poids: 1,
      });
    } else demanderImpaye(e, b, f, false);
    return;
  }

  /* Un départ */
  if (e.mois - l.entree < (logement ? 6 : 3)) return;
  const s = f.traits.sorte;
  const base =
    s === "studio" ? 1 / 24 : s === "t2" ? 1 / 40 : s === "t3" ? 1 / 58 : logement ? 1 / 74 : 1 / 46;
  const envie = l.envie < 35 ? 2.1 : l.envie < 55 ? 1.25 : l.envie > 80 ? 0.65 : 1;
  const chez = l.projet === "court" ? 1.6 : 0.8;
  const tropCher = (b.loyer_mensuel ?? 0) > bornesLoyer(e, b, b.location_meublee).marche * 1.08 ? 1.35 : 1;
  if (h.chance(base * envie * chez * tropCher)) partir(e, b, f, h, null);
}

/** Le locataire rend les clés, et la question revient : à qui, à combien ? */
function partir(e: Partie, b: Bien, f: Fiche, h: Tirage, raison: string | null) {
  const l = f.locataire!;
  const logement = estLogement(f.traits.sorte);
  const depot = b.bail_depot ?? 0;
  if (l.du > 0) {
    encaisser(e, b, Math.min(l.du, depot));
    if (f.locataire!.du > 0) abandonner(e, b);
  }
  const abime = logement && l.soin < 0.42 && f.traits.etat > 0 && h.chance(0.55);
  if (abime) {
    f.traits.etat = (f.traits.etat - 1) as Etat;
    f.usure = 0;
    if (l.du === 0) bouger(e, "autre", Math.round(depot * 0.7), b.id);
  }
  liberer(e, b);
  const ans = Math.floor((e.mois - l.entree) / 12);
  const duree = ans >= 1 ? `${ans} an${ans > 1 ? "s" : ""}` : `${e.mois - l.entree} mois`;
  const meuble = f.usage === "meuble";
  const { marche, max, raison: borne } = bornesLoyer(e, b, meuble);
  const juste = Math.min(max, marche);
  const avant = f.dernierLoyer ?? juste;
  if (f.vente || f.cession) {
    f.demande = null;
    dire(e, { objet: "cles", titre: `${l.nom} rend les clés`, detail: b.nom ?? undefined, bienId: b.id, poids: 1 });
    return;
  }
  if (!logement || (f.agence && !peutLouer(e, b))) {
    f.demande = juste;
    dire(e, {
      objet: "cles",
      titre: `${l.nom} rend les clés`,
      detail: `${b.nom} : ${f.agence ? "l'agence le propose" : "de nouveau proposé"} à ${eur(juste)}`,
      bienId: b.id,
      poids: 1,
    });
    return;
  }
  f.demande = null;
  const interdit = peutLouer(e, b);
  const choix: Choix[] = [];
  if (interdit) {
    if (apresChantier("energie", f.traits)) {
      const cout = coutChantier("energie", f.traits, mondeDe(e), e.moi.bricoleur);
      choix.push({
        cle: "energie",
        libelle: "Rénover, puis relouer",
        effet: `${eur(cout)}, deux mois`,
        ...(e.compte < cout && { ferme: "Votre épargne n'y suffit pas" }),
      });
    }
  } else {
    if (Math.abs(avant - juste) / juste > 0.02 && avant <= max)
      choix.push({ cle: "avant", libelle: `Relouer ${eur(avant)}`, effet: "Le loyer d'avant" });
    choix.push({
      cle: "marche",
      libelle: `Relouer ${eur(juste)}`,
      effet: borne && juste === max && max < marche ? borne : `Le prix du marché, ${delaiLouer(chanceLouer(e, b, juste, meuble))}`,
    });
    if (f.traits.etat < 2) {
      const cout = coutChantier("rafraichir", f.traits, mondeDe(e), e.moi.bricoleur);
      choix.push({
        cle: "rafraichir",
        libelle: "Refaire peintures et sols d'abord",
        effet: `${eur(cout)}, un mois`,
        ...(e.compte < cout && { ferme: "Votre épargne n'y suffit pas" }),
      });
    }
  }
  choix.push({ cle: "garder", libelle: "Le laisser vide pour l'instant" });
  demander(e, {
    cle: "depart",
    objet: "cles",
    titre: `${l.nom} rend les clés`,
    texte: [
      raison ? `${raison}.` : `${b.nom}, après ${duree}.`,
      abime
        ? "Le logement a souffert, le dépôt de garantie n'en couvre qu'une partie."
        : "Le logement est rendu propre.",
      interdit ? `${interdit}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    bienId: b.id,
    donnees: { avant, juste },
    choix,
  });
}

function demanderImpaye(e: Partie, b: Bien, f: Fiche, encore: boolean) {
  const l = f.locataire!;
  if (e.courrier.some((m) => m.cle === "impaye" && m.bienId === b.id)) return;
  const frais = Math.round(190 * mondeDe(e).vie);
  demander(e, {
    cle: "impaye",
    objet: "courrier",
    titre: encore ? "Quatre mois sans loyer" : "Le loyer n'est pas arrivé",
    texte: encore
      ? `${l.nom} ne répond plus au téléphone. La lumière, elle, s'allume chaque soir.`
      : `${b.nom} : rien reçu de ${l.nom} ce mois-ci. ${l.garantie === "garant" ? "Un garant a signé." : "Personne ne s'est porté garant."}`,
    bienId: b.id,
    donnees: { frais },
    choix: [
      ...(l.garantie === "garant" && !encore
        ? [{ cle: "garant", libelle: "Appeler le garant", effet: "Trois fois sur quatre, il paie" }]
        : []),
      ...(encore
        ? [{ cle: "accord", libelle: "Effacer la dette contre les clés", effet: `${eur(l.du)} perdus, le logement libre` }]
        : [{ cle: "echeancier", libelle: "Proposer un échéancier" }]),
      { cle: "justice", libelle: "Saisir la justice", effet: `${eur(frais)}, puis un an de procédure` },
      { cle: "attendre", libelle: "Attendre" },
    ],
  });
}

function sejourner(e: Partie, b: Bien, f: Fiche) {
  if (f.chantier) return;
  const v = VILLES[f.traits.ville];
  const h = tirage(e.graine, e.mois, "sejours", b.id);
  const net = sejoursMarche(f.traits, mondeDe(e)) * saison(v, civil(e)) * h.entre(0.82, 1.18) * f.part;
  const recette = Math.round(net * 1.25);
  const jour = jourDe(e);
  e.suivi.loyers.push({ id: numero(e), bien_id: b.id, mois: jour, loyer: recette, charges: 0, recu: recette, recu_le: `${jour.slice(0, 8)}28` });
  bouger(e, "loyer", recette, b.id);
  payer(e, b, "fonctionnement", recette * 0.2, "Ménage, linge, plateforme", { jour: 28 });
  if (f.agence) payer(e, b, "gestion", net * 0.22, "Conciergerie", { jour: 28 });
}

function chercher(e: Partie, b: Bien, f: Fiche) {
  if (f.demande == null || f.locataire || f.chantier || f.cession || peutLouer(e, b)) return;
  const meuble = f.usage === "meuble";
  const logement = estLogement(f.traits.sorte);
  const h = tirage(e.graine, e.mois, "candidats", b.id);
  const p = chanceLouer(e, b, f.demande, meuble);
  if (!h.chance(p)) {
    const vide = e.mois - (f.vacantDepuis ?? e.mois);
    if (vide > 0 && vide % 4 === 0) {
      const { marche } = bornesLoyer(e, b, meuble);
      dire(e, {
        objet: "visite",
        titre: `${b.nom} : toujours personne`,
        detail:
          f.demande > marche * 1.04
            ? `${eur(f.demande)} demandés, le marché est à ${eur(marche)}`
            : `${vide} mois sans locataire`,
        bienId: b.id,
        poids: 1,
      });
    }
    return;
  }
  const cc = f.demande + provisionsDe(f.traits, mondeDe(e));
  const combien = 1 + (h.chance(p) ? 1 : 0) + (h.chance(p * p) ? 1 : 0);
  const liste = Array.from({ length: logement ? combien : 1 }, () => candidat(h, b, cc));
  if (!logement || f.agence) {
    const c = logement ? meilleur(liste, cc) : liste[0];
    installer(e, b, c, h);
    dire(e, { objet: "cles", titre: `${b.nom} : c'est loué`, detail: `${c.nom}, ${eur(f.demande)} par mois`, bienId: b.id, poids: 1 });
    return;
  }
  demander(e, {
    cle: "candidats",
    objet: "visite",
    titre: `${b.nom} : ${combien > 1 ? `${combien} dossiers` : "un dossier"}`,
    texte: `Loyer ${eur(cc)} charges comprises. Vous choisissez.`,
    bienId: b.id,
    candidats: liste,
    choix: [
      ...liste.map((c, i) => ({
        cle: `c${i}`,
        libelle: c.nom,
        effet: `${c.situation}, ${eur(c.revenu)} par mois, ${LIBELLE_GARANTIE[c.garantie]}`,
      })),
      { cle: "attendre", libelle: "Attendre d'autres dossiers" },
    ],
  });
}

function vendreEventuel(e: Partie, b: Bien, f: Fiche): boolean {
  if (f.cession) {
    if (e.mois < f.cession.acte) return false;
    vendre(e, b, f.cession.prix);
    return true;
  }
  if (!f.vente) return false;
  const h = tirage(e.graine, e.mois, "acheteurs", b.id);
  if (h.chance(chanceVendre(e, b, f.vente.prix))) {
    const offre = Math.round((f.vente.prix * h.entre(0.93, 1)) / 500) * 500;
    const d = decompte(e, b, offre);
    demander(e, {
      cle: "offre",
      objet: "panneau",
      titre: `${b.nom} : une offre`,
      texte: `${eur(offre)}, financement en règle. Une fois ${d.restant > 0 ? "le prêt remboursé et " : ""}les frais et l'impôt payés, il vous resterait ${eur(d.net)}.`,
      bienId: b.id,
      donnees: { offre },
      choix: [
        { cle: "oui", libelle: "Accepter", effet: "Signature dans trois mois" },
        { cle: "non", libelle: "Refuser et attendre" },
        { cle: "retirer", libelle: "Ne plus vendre" },
      ],
    });
  } else if ((e.mois - f.vente.depuis) % 6 === 5) {
    const marche = prixMarche(e, b);
    dire(e, {
      objet: "panneau",
      titre: `${b.nom} : pas d'acheteur`,
      detail: f.vente.prix > marche * 1.03 ? `Le marché est autour de ${eur(marche)}` : "Le marché est lent",
      bienId: b.id,
      poids: 1,
    });
  }
  return false;
}

function decouvrir(e: Partie, b: Bien, f: Fiche) {
  if (!f.cache || f.marques.achat == null || e.mois - f.marques.achat < 2) return;
  if (!tirage(e.graine, e.mois, "decouverte", b.id).chance(0.3)) return;
  const cle = f.cache;
  f.cache = null;
  if (cle === "surface") f.traits.surface = Math.round(f.traits.surface * 0.93);
  else f.defauts.push(cle);
  ressentir(e, "Une mauvaise surprise", -7);
  dire(e, {
    objet: "note",
    titre: DEFAUTS[cle].libelle,
    detail: `${b.nom}. ${DEFAUTS[cle].constat}`,
    bienId: b.id,
    poids: 2,
  });
}

function tenir(e: Partie, b: Bien) {
  const f = e.fiches[b.id];
  finirChantier(e, b, f);
  regler(e, b, f);
  decouvrir(e, b, f);
  if (f.locataire) louer(e, b, f);
  else if (f.usage === "sejours") sejourner(e, b, f);
  else {
    // Un mois vide s'enregistre aussi : c'est ce qui fait un taux d'occupation.
    if (f.usage !== "habite" && e.mois > (f.marques.achat ?? -1))
      e.suivi.loyers.push({ id: numero(e), bien_id: b.id, mois: jourDe(e), loyer: 0, charges: 0, recu: 0, recu_le: null });
    chercher(e, b, f);
  }
  vieillir(e, b, f);
  vendreEventuel(e, b, f);
}

/* ── Le compte dans le rouge ──────────────────────────────────────────────── */

function surveiller(e: Partie) {
  if (e.compte >= 0) return;
  if (e.vecus.effacement != null) {
    // Plus de découvert possible : ce qui manque, on s'en passe.
    bouger(e, "vie", -e.compte);
    ressentir(e, "Se priver", -4);
    return;
  }
  bouger(e, "autre", -Math.round((-e.compte * 0.16) / 12 + 9));
  const suite = [1, 2, 3].every((k) => e.decouverts.includes(e.mois - k));
  const dansLAnnee = e.decouverts.filter((m) => e.mois - m < 12).length;
  if (!e.decouverts.some((m) => e.mois - m < 4)) {
    dire(e, { objet: "banque", titre: "Compte à découvert", detail: "Les frais courent, et la banque le note", poids: 2 });
  }
  e.decouverts.push(e.mois);
  const revenu = Math.max(600, revenus(e));
  if (e.courrier.some((m) => m.cle === "convocation")) return;
  // Une vente est en route, ou la réponse précédente n'a pas eu le temps de porter : la banque attend.
  if (e.biens.some((b) => e.fiches[b.id].cession)) return;
  if (e.vecus.convocation != null && e.mois - e.vecus.convocation < 3) return;
  if (!suite && e.compte > -revenu) return;

  const meilleurBien = e.biens
    .map((b) => ({ b, net: decompte(e, b, prixMarche(e, b) * 0.92).net }))
    .filter((x) => x.net > 0)
    // Son propre toit en dernier.
    .sort((x, y) => {
      const chez = (b: Bien) => (e.fiches[b.id].usage === "habite" ? 1 : 0);
      return chez(x.b) - chez(y.b) || y.net - x.net;
    })[0];
  if (meilleurBien && (e.compte < -3.5 * revenu || dansLAnnee >= 9)) {
    vendre(e, meilleurBien.b, prixMarche(e, meilleurBien.b) * 0.86, true);
    return;
  }
  e.vecus.convocation = e.mois;
  const plan = enPlan(e);
  const loues = e.biens.some((b) => e.fiches[b.id].usage !== "habite");
  const montant = Math.ceil((-e.compte + 1500) / 100) * 100;
  const mensualite = Math.round(mensualiteTheorique(montant, 7.5, 48));
  const regroupes = e.dettes.filter((d) => d.libelle === "Regroupement").length;
  const aide = Math.min(4000, Math.ceil((-e.compte + 500) / 100) * 100);
  demander(e, {
    cle: "convocation",
    objet: "banque",
    titre: "La banque vous convoque",
    texte: `${eur(-e.compte)} de découvert. Le ton est aimable, le rendez-vous ne l'est pas.`,
    donnees: { montant, mensualite, aide, ...(meilleurBien && { bien: meilleurBien.b.id }) },
    choix: [
      ...(regroupes < 2 && !plan
        ? [{ cle: "pret", libelle: "Regrouper en un crédit", effet: `${eur(mensualite)} par mois pendant quatre ans` }]
        : []),
      ...(meilleurBien
        ? [{ cle: "vendre", libelle: "Vendre au plus vite", effet: `${meilleurBien.b.nom}, il resterait ${eur(meilleurBien.net)}` }]
        : []),
      ...(e.vecus.famille == null
        ? [{ cle: "famille", libelle: "Demander à la famille", effet: `${eur(aide)}, une seule fois` }]
        : []),
      // On peut déposer un dossier pour garder son toit, pas pour garder un bien loué qui paierait tout.
      ...(!plan && (!meilleurBien || e.fiches[meilleurBien.b.id].usage === "habite")
        ? [{ cle: "plan", libelle: "Déposer un dossier de surendettement", effet: `${loues ? "Les biens loués sont vendus, la dette étalée" : "La dette est étalée"}. Cinq ans sans pouvoir emprunter` }]
        : []),
      ...(plan && !meilleurBien
        ? [{ cle: "effacement", libelle: "Demander l'effacement des dettes", effet: `${e.biens.length ? "Tout est vendu, le reste s'éteint" : "Elles s'éteignent"}. Cinq ans sans prêt ni découvert` }]
        : []),
    ],
  });
}

/** Ce que la commission de surendettement fait vendre, et l'achat qu'elle arrête. */
function liquider(e: Partie, biens: Bien[]) {
  for (const b of biens) vendre(e, b, prixMarche(e, b) * 0.9, true);
  if (e.achat) {
    e.achat = null;
    dire(e, { objet: "banque", titre: "La banque retire son accord", detail: "Un dossier de surendettement est ouvert", poids: 1 });
  }
}

/** Le plan étale ce que le foyer peut rendre en vivant de peu ; ce qui dépasse est effacé. */
function etaler(e: Partie) {
  liquider(e, e.biens.filter((b) => e.fiches[b.id].usage !== "habite"));
  e.moi.train = "serre";
  const du =
    Math.max(0, -e.compte) +
    e.dettes.reduce((s, d) => s + (d.credit ? d.mensualite * d.reste : 0), 0);
  e.dettes = e.dettes.filter((d) => !d.credit);
  bouger(e, "autre", Math.max(0, -e.compte));
  const possible = Math.max(0, budget(e).reste) * 0.8;
  const mensualite = Math.round(Math.min(du / DUREE_PLAN, possible));
  const efface = Math.round((du - mensualite * DUREE_PLAN) / 100) * 100;
  if (mensualite > 0)
    e.dettes.push({ libelle: "Plan de surendettement", mensualite, reste: DUREE_PLAN, credit: true });
  e.vecus.surendettement = e.mois;
  ressentir(e, "Le dossier de surendettement", -14);
  dire(e, {
    objet: "banque",
    titre: "Dossier de surendettement accepté",
    detail: [
      mensualite > 0 && `${eur(mensualite)} par mois pendant cinq ans`,
      efface > 0 && `${eur(efface)} effacés`,
    ]
      .filter(Boolean)
      .join(", "),
    poids: 3,
  });
}

/* ── Le calendrier de tous ────────────────────────────────────────────────── */

const NOUVELLES: Record<Phase, string> = {
  calme: "Les ventes reprennent, sans hâte",
  elan: "Les annonces partent en trois jours",
  repli: "Les vendeurs attendent, les acheteurs négocient",
  taux: "Les banques relèvent leurs barèmes",
};

function nouvelles(e: Partie) {
  const monde = mondeDe(e);
  const avant = mondeAu(e.graine, e.mois - 1);
  if (monde.phase !== avant.phase) {
    dire(e, { objet: "note", titre: PHASES[monde.phase], detail: NOUVELLES[monde.phase], poids: 1 });
  }
  if (e.mois === TERME_ENCADREMENT) {
    dire(e, {
      objet: "note",
      titre: monde.encadrement ? "L'encadrement des loyers est prolongé" : "L'encadrement des loyers prend fin",
      detail: "Paris, Lille et Lyon",
      poids: 1,
    });
  }
  const jour = jourDe(e);
  for (const [date, classe] of [["2028-01-01", "F"], ["2034-01-01", "E"]] as const) {
    if (jour === ajouterMois(date, -12) || jour === date) {
      const touches = e.biens.filter((b) => b.classe_dpe === classe && e.fiches[b.id].usage !== "habite");
      if (touches.length || jour === date)
        dire(e, {
          objet: "courrier",
          titre: jour === date ? `Logements classés ${classe} : plus de nouveau bail` : `Classés ${classe} : dernier bail dans un an`,
          detail: touches.map((b) => b.nom).join(", ") || undefined,
          poids: touches.length ? 2 : 1,
        });
    }
  }
}

function famille(e: Partie) {
  const b = e.biens.find((x) => e.fiches[x.id].marques.famille != null && e.fiches[x.id].part < 1);
  if (!b || e.achat?.rachat === b.id) return;
  const part = Math.round(valeurBien(e, b) / 1000) * 1000;
  const f = e.fiches[b.id];
  if (e.mois === 1) {
    demander(e, {
      cle: "maison",
      objet: "cles",
      titre: "La maison",
      texte: `Votre frère n'y remettra pas les pieds. Il vous laisse deux ans pour racheter sa part, ${eur(part)} aujourd'hui. Louée l'été, elle pourrait en payer une partie.`,
      bienId: b.id,
      choix: [
        { cle: "sejours", libelle: "La louer à la semaine", effet: `Meubler : ${eur(coutChantier("meubler", f.traits, mondeDe(e)))}, et des samedis de ménage` },
        { cle: "attendre", libelle: "La garder fermée en attendant" },
      ],
    });
  } else if (e.mois === 14) {
    dire(e, { objet: "courrier", titre: "Votre frère demande où vous en êtes", detail: `Sa part vaut ${eur(part)}`, bienId: b.id, poids: 2 });
  } else if (e.mois === DELAI_RACHAT + (f.marques.sursis ? 8 : 0)) {
    demander(e, {
      cle: "frere",
      objet: "courrier",
      titre: "Les deux ans sont passés",
      texte: `Votre frère veut vendre. Une agence estime la maison à ${eur(part * 2)}.`,
      bienId: b.id,
      choix: [
        ...(f.marques.sursis ? [] : [{ cle: "sursis", libelle: "Demander huit mois de plus", effet: "Il dira oui, une fois" }]),
        { cle: "vendre", libelle: "Vendre la maison", effet: "La moitié pour chacun" },
      ],
    });
  }
}

/* ── Avancer, répondre ────────────────────────────────────────────────────── */

export const enAttente = (e: Partie) => e.courrier.length > 0;

export function avancer(avant: Partie): Partie {
  if (avant.terminee || enAttente(avant)) return avant;
  const e = copier(avant);
  e.mois++;
  e.flux = [];
  travailler(e);
  placer(e);
  vivre(e);
  vivreConjoint(e);
  for (const b of [...e.biens]) if (e.biens.includes(b)) tenir(e, b);
  acheter(e);
  tenirPromesses(e);
  famille(e);
  survenir(e);
  const m = civil(e);
  if (m === 5) declarer(e);
  if (m === 9) solder(e);
  if (m === 12) arreterAnnee(e);
  nouvelles(e);
  surveiller(e);

  e.humeurs = e.humeurs
    .map((h) => ({ ...h, valeur: h.valeur * 0.87 }))
    .filter((h) => Math.abs(h.valeur) >= 1);
  e.heures = heuresDe(e);
  e.temps.biens += Math.max(0, heuresBiens(e));
  e.temps.enPlus = 0;
  e.tranquillite += (tranquilliteVisee(e) - e.tranquillite) * 0.16;
  e.releves.push({
    mois: e.mois,
    compte: Math.round(e.compte),
    valeur: Math.round(valeurs(e)),
    dette: Math.round(dettes(e)),
    heures: Math.round(e.heures),
    tranquillite: Math.round(e.tranquillite),
  });
  if (e.vecus.projet == null && avancement(e).atteint) {
    e.vecus.projet = e.mois;
    ressentir(e, "Le projet accompli", 14);
    dire(e, { objet: "cles", titre: `${PROJETS[e.projet].titre} : c'est fait`, detail: PROJETS[e.projet].mot, poids: 3 });
  }
  // Le détail de deux ans suffit aux déclarations ; les totaux restent dans les fiches.
  if (m === 2) {
    const limite = `${Number(jourDe(e).slice(0, 4)) - 2}`;
    e.suivi.loyers = e.suivi.loyers.filter((l) => l.mois >= limite || l.recu < l.loyer + l.charges);
    e.suivi.depenses = e.suivi.depenses.filter((d) => d.date >= limite);
    const partis = new Set(e.anciens.filter((a) => a.venduLe < limite).map((a) => a.id));
    if (partis.size) {
      e.suivi.valeurs = e.suivi.valeurs.filter((v) => !partis.has(v.bien_id));
      e.suivi.loyers = e.suivi.loyers.filter((l) => !partis.has(l.bien_id));
    }
  }
  if (e.mois >= e.fin) {
    e.terminee = true;
    e.courrier = [];
  }
  return e;
}

export function repondre(avant: Partie, id: string, choix: string): Partie {
  const m = avant.courrier.find((x) => x.id === id);
  const c = m?.choix.find((x) => x.cle === choix);
  if (!m || !c || c.ferme) return avant;
  const e = copier(avant);
  e.courrier = e.courrier.filter((x) => x.id !== id);
  // Les réponses qui tiennent à la vie, pas aux murs, serviront à la rejouer.
  if (!m.bienId) e.decisions[`${m.mois}|${m.cle}`] = choix;
  const h = tirage(e.graine, m.mois, "reponse", m.cle, m.bienId ?? "");
  if (!repondreAlea(e, m, choix, h)) repondreSuite(e, m, choix, h);
  return e;
}

function repondreSuite(e: Partie, m: Message, choix: string, h: Tirage) {
  const nombre = (cle: string) => Number(m.donnees?.[cle] ?? 0);
  if (m.cle === "declaration-foncier" || m.cle === "declaration-meuble") {
    if (choix === "changer")
      repondreDeclaration(
        e,
        m.cle === "declaration-foncier" ? "foncier" : "meuble",
        m.donnees!.regime as "micro" | "reel",
        nombre("annee")
      );
    return;
  }
  if (m.cle === "convocation") return repondreBanque(e, m, choix);
  const b = e.biens.find((x) => x.id === m.bienId);
  if (!b) return;
  const f = e.fiches[b.id];
  switch (m.cle) {
    case "usage":
      return repondreUsage(e, b, choix);
    case "candidats": {
      const c = m.candidats?.[Number(choix.slice(1))];
      if (!c || choix === "attendre") return;
      installer(e, b, c, h);
      dire(e, { objet: "cles", titre: `${b.nom} : c'est loué`, detail: `${c.nom}, ${eur(b.loyer_mensuel!)} par mois`, bienId: b.id, poids: 1 });
      return;
    }
    case "depart": {
      if (choix === "garder") return;
      f.demande = choix === "avant" ? nombre("avant") : nombre("juste");
      if (choix === "rafraichir" || choix === "energie") ouvrirChantier(e, b, choix);
      return;
    }
    case "impaye": {
      const l = f.locataire;
      if (!l) return;
      if (choix === "garant" && h.chance(0.75)) {
        encaisser(e, b, l.du);
        l.impaye = 0;
      } else if (choix === "echeancier" && h.chance(0.62)) {
        l.impaye = Math.min(l.impaye, 1);
      } else if (choix === "justice") {
        payer(e, b, "gestion", nombre("frais"), "Commissaire de justice");
        l.procedure = e.mois;
        l.envie = Math.max(0, l.envie - 40);
        if (h.chance(0.4)) l.impaye = Math.min(l.impaye, 1);
        e.temps.enPlus += 4;
      } else if (choix === "accord") {
        abandonner(e, b);
        partir(e, b, f, h, `${l.nom} a rendu les clés contre l'effacement de sa dette`);
      }
      return;
    }
    case "offre":
      if (choix === "oui") {
        f.cession = { prix: nombre("offre"), acte: e.mois + 3 };
        f.vente = null;
      } else if (choix === "retirer") f.vente = null;
      return;
    case "maison":
      if (choix === "sejours") repondreUsage(e, b, "sejours");
      return;
    case "frere":
      if (choix === "sursis") {
        f.marques.sursis = e.mois;
        ressentir(e, "Votre frère s'impatiente", -7);
      } else f.cession = { prix: Math.round(valeurBien(e, b) / f.part / 1000) * 1000, acte: e.mois + 3 };
      return;
  }
}

function repondreBanque(e: Partie, m: Message, choix: string) {
  const n = (cle: string) => Number(m.donnees?.[cle] ?? 0);
  if (choix === "pret") {
    bouger(e, "autre", n("montant"));
    e.dettes.push({ libelle: "Regroupement", mensualite: n("mensualite"), reste: 48, credit: true });
  } else if (choix === "famille") {
    bouger(e, "autre", n("aide"));
    e.vecus.famille = e.mois;
    ressentir(e, "Avoir dû demander", -8);
  } else if (choix === "vendre") {
    const b = e.biens.find((x) => x.id === m.donnees?.bien);
    if (b) e.fiches[b.id].cession = { prix: Math.round(prixMarche(e, b) * 0.92), acte: e.mois + 2 };
  } else if (choix === "plan") etaler(e);
  else {
    liquider(e, e.biens);
    e.dettes = e.dettes.filter((d) => !d.credit);
    bouger(e, "autre", Math.max(0, -e.compte));
    e.vecus.surendettement = e.mois;
    e.vecus.effacement = e.mois;
    ressentir(e, "Repartir de zéro", -10);
    dire(e, { objet: "banque", titre: "Les dettes sont effacées", detail: "Cinq ans sans prêt ni découvert", poids: 3 });
  }
}

/** Lance des travaux : payés maintenant, finis plus tard. */
export function ouvrirChantier(e: Partie, b: Bien, cle: keyof typeof CHANTIERS) {
  const f = e.fiches[b.id];
  const c = CHANTIERS[cle];
  const cout = coutChantier(cle, f.traits, mondeDe(e), e.moi.bricoleur);
  payer(e, b, c.nature, cout, c.libelle);
  if (cle === "meubler") {
    f.marques.meuble = e.mois;
    b.valeur_mobilier = cout;
    return;
  }
  f.chantier = { cle, fin: e.mois + c.mois };
}
