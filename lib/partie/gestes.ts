import { ajouterMois } from "@/lib/dates";
import { formatEuros } from "@/lib/format";
import {
  aSortir,
  DELAI_ACTE,
  demenager,
  emmenager,
  fraisAchat,
  partRestante,
  perdreDedit,
  remettre,
  repondreUsage,
} from "./achat";
import type { Demande } from "./banque";
import { penalites, prixMarche, seReloger } from "./cession";
import {
  bouger,
  copier,
  dire,
  emprunter,
  jourDe,
  mondeDe,
  pretMemorise,
  ressentir,
  restantDu,
  type Achat,
  type Financement,
  type Partie,
  type Train,
  type Travail,
  type Usage,
} from "./etat";
import { tirage } from "./hasard";
import { trajet, VILLES } from "./lieux";
import { bornesLoyer, peutLouer } from "./location";
import {
  apresChantier,
  CHANTIERS,
  coutChantier,
  estLogement,
  loyerMarche,
  plafondLoyer,
  valeurDe,
  type CleChantier,
  type Traits,
} from "./logement";
import { coutDefaut, repondreOffre, type Annonce, type CleDefaut } from "./marche";
import { ouvrirChantier } from "./mois";

/*
  Ce que le joueur décide de lui-même. Chaque geste rend une nouvelle partie, ou
  la même s'il n'est pas permis ; la raison d'un refus se demande à part.
*/

const eur = (v: number) => formatEuros(v);
const agir = (avant: Partie, faire: (e: Partie) => void): Partie => {
  if (avant.terminee) return avant;
  const e = copier(avant);
  faire(e);
  return e;
};
const bien = (e: Partie, id: string) => e.biens.find((b) => b.id === id)!;

/* ── Chercher, visiter, offrir ────────────────────────────────────────────── */

export const COUT_ARTISAN = 150;

export function coutVisite(e: Partie, a: Annonce, artisan: boolean) {
  const route = trajet(e.moi.ville, a.traits.ville);
  const monde = mondeDe(e);
  return {
    heures: route + 2,
    cout: Math.round(
      ((route ? 40 + route * 11 : 0) + (artisan ? COUT_ARTISAN : 0)) * monde.vie
    ),
  };
}

export function visiter(avant: Partie, a: Annonce, artisan: boolean): Partie {
  const vue = avant.vues[a.id];
  if (vue?.visite && (vue.artisan || !artisan)) return avant;
  return agir(avant, (e) => {
    const { heures, cout } = coutVisite(e, a, artisan);
    bouger(e, "autre", -cout);
    e.temps.enPlus += heures;
    e.vues[a.id] = {
      ...vue,
      visite: true,
      artisan,
      trouve:
        vue?.trouve ||
        (a.defaut != null &&
          (artisan || tirage(e.graine, a.id, "visite").chance(0.72))),
    };
  });
}

/** Pourquoi on ne peut pas faire d'offre, ou null. */
export function empecheOffre(e: Partie, a: Annonce): string | null {
  if (e.achat) return "Un achat est déjà en cours";
  if (e.vues[a.id]?.refus === e.mois) return "Le vendeur a dit non ce mois-ci";
  return null;
}

export type Issue = "oui" | "contre" | "non";

export function offrir(
  avant: Partie,
  a: Annonce,
  offre: number,
  usage: Achat["usage"],
  chantier: CleChantier | null
): { partie: Partie; issue: Issue; prix: number } {
  if (empecheOffre(avant, a)) return { partie: avant, issue: "non", prix: offre };
  const vue = avant.vues[a.id];
  // Une contre-proposition tient jusqu'à la fin du mois.
  const contre = vue?.contre?.mois === avant.mois ? vue.contre.prix : null;
  const r =
    contre != null && offre >= contre
      ? ({ accord: "oui", prix: offre } as const)
      : contre != null
        ? ({ accord: "non" } as const)
        : repondreOffre(a, offre, mondeDe(avant), vue?.trouve ?? false);
  const partie = agir(avant, (e) => {
    const base = vue ?? { visite: false };
    if (r.accord === "contre") {
      e.vues[a.id] = { ...base, contre: { prix: r.prix, mois: e.mois } };
    } else if (r.accord === "non") {
      e.vues[a.id] = { ...base, refus: e.mois, contre: undefined };
    } else {
      e.vues[a.id] = { ...base, contre: undefined };
      e.prises.push(a.id);
      e.achat = {
        annonce: a,
        prix: r.prix,
        accord: e.mois,
        usage,
        chantier,
        financement: null,
        comptant: false,
        acte: null,
        rachat: null,
      };
      dire(e, {
        objet: "panneau",
        titre: `Offre acceptée ${VILLES[a.traits.ville].a}`,
        detail: `${eur(r.prix)}. Reste à trouver le prêt`,
        poids: 1,
      });
    }
  });
  return { partie, issue: r.accord, prix: r.accord === "non" ? offre : r.prix };
}

/** Racheter la part d'un proche : pas de vendeur à convaincre, une banque à trouver. */
export function racheterPart(avant: Partie, id: string, usage: Achat["usage"]): Partie {
  if (avant.achat) return avant;
  const b = bien(avant, id);
  const f = avant.fiches[id];
  if (f.part >= 1) return avant;
  return agir(avant, (e) => {
    e.achat = {
      annonce: {
        id: `part-${id}`,
        mois: e.mois,
        traits: f.traits,
        adresse: b.adresse ?? b.nom ?? "",
        prix: partRestante(e, b),
        vendeur: "tranquille",
        defaut: null,
        occupe: null,
        plancher: 1,
      },
      prix: partRestante(e, b),
      accord: e.mois,
      usage,
      chantier: null,
      financement: null,
      comptant: false,
      acte: null,
      rachat: id,
    };
  });
}

/* ── Financer ─────────────────────────────────────────────────────────────── */

/** Loyer qu'on peut attendre d'un logement qu'on n'a pas encore. */
export function loyerAttendu(e: Partie, t: Traits, meuble = false): number {
  const monde = mondeDe(e);
  const marche = loyerMarche(t, monde, meuble);
  return Math.round(Math.min(marche, plafondLoyer(t, monde, meuble) ?? Infinity));
}

/** Le dossier que la banque recevra pour l'achat en cours. */
export function demandeDe(e: Partie, o: { apport: number; annees: number }): Demande {
  const a = e.achat!;
  const monde = mondeDe(e);
  const { traits } = a.annonce;
  const apres = (a.chantier && apresChantier(a.chantier, traits)) || traits;
  const part = a.rachat ? 1 - e.fiches[a.rachat].part : 1;
  return {
    prix: a.prix,
    frais: fraisAchat(e),
    travaux: a.chantier ? coutChantier(a.chantier, traits, monde, e.moi.bricoleur) : 0,
    apport: o.apport,
    annees: o.annees,
    usage: a.usage,
    loyer:
      a.usage === "habiter"
        ? 0
        : (a.annonce.occupe?.loyer ?? loyerAttendu(e, apres)),
    traits,
    valeur: valeurDe(traits, monde) * part * (a.annonce.occupe ? 0.9 : 1),
    dpeApres: apres.dpe,
  };
}

export function signerPret(avant: Partie, f: Financement): Partie {
  if (!avant.achat || avant.achat.financement || avant.achat.comptant) return avant;
  return agir(avant, (e) => {
    const a = e.achat!;
    e.achat = { ...a, financement: f, acte: e.mois + DELAI_ACTE };
    dire(e, {
      objet: "banque",
      titre: "Prêt accordé",
      detail: `${eur(f.montant)} sur ${f.annees} ans, ${eur(f.mensualite)} par mois`,
      poids: 1,
    });
  });
}

export function payerComptant(avant: Partie): Partie {
  if (!avant.achat || avant.achat.financement || aSortir(avant) > avant.compte) return avant;
  return agir(avant, (e) => {
    e.achat = { ...e.achat!, comptant: true, acte: e.mois + DELAI_ACTE - 1 };
  });
}

export function renoncer(avant: Partie): Partie {
  if (!avant.achat) return avant;
  return agir(avant, (e) => {
    const a = e.achat!;
    e.achat = null;
    if (a.rachat) return;
    const engage = a.financement != null || a.comptant;
    const perdu = engage ? perdreDedit(e, a.prix) : 0;
    dire(e, {
      objet: "courrier",
      titre: "Vous renoncez à l'achat",
      detail: perdu ? `Le dépôt est perdu : ${eur(perdu)}` : "Sans prêt, le compromis tombe",
      poids: 1,
    });
  });
}

/* ── Louer ────────────────────────────────────────────────────────────────── */

export function empecheUsage(e: Partie, id: string, usage: Usage): string | null {
  const b = bien(e, id);
  const f = e.fiches[id];
  if (f.locataire) return "Un bail est en cours";
  if (f.chantier) return "Un chantier est en cours";
  if (f.cession) return "Le bien est vendu, l'acte se prépare";
  if (usage === "vide") return null;
  if (usage === "habite") {
    if (!estLogement(f.traits.sorte)) return "On n'y vit pas";
    if (f.part < 1) return "La maison n'est pas encore entièrement à vous";
    if (f.defauts.includes("electricite") || f.defauts.includes("merule"))
      return "Des travaux sont à faire avant d'y vivre";
    return null;
  }
  const bloque = peutLouer(e, b);
  if (bloque) return bloque;
  if (!estLogement(f.traits.sorte)) return usage === "nu" ? null : "Sans objet";
  if (usage === "sejours") {
    const { sejours } = VILLES[f.traits.ville];
    if (sejours === "interdits") return "La ville ne l'autorise pas";
    if (sejours === "limites" && (f.traits.dpe === "F" || f.traits.dpe === "G"))
      return `Classé ${f.traits.dpe} : la ville le refuse`;
  }
  if (usage !== "nu" && f.marques.meuble == null) {
    const cout = coutChantier("meubler", f.traits, mondeDe(e));
    if (e.compte < cout) return `Il faudrait ${eur(cout)} de meubles`;
  }
  return null;
}

export function choisirUsage(avant: Partie, id: string, usage: Usage): Partie {
  if (empecheUsage(avant, id, usage) || avant.fiches[id].usage === usage) return avant;
  return agir(avant, (e) => {
    const b = bien(e, id);
    const f = e.fiches[id];
    if (f.usage === "habite") {
      demenager(e, b, Math.min(70, f.traits.surface));
      bouger(e, "toit", -Math.round(1100 * mondeDe(e).vie));
    }
    if (f.usage === "sejours") {
      b.actuellement_loue = false;
      f.vacantDepuis = e.mois;
    }
    f.demande = null;
    if (usage === "habite") {
      emmenager(e, b);
      return;
    }
    f.usage = "vide";
    if (usage !== "vide") {
      if (!estLogement(f.traits.sorte)) {
        f.usage = "nu";
        f.demande = bornesLoyer(e, b, false).marche;
      } else repondreUsage(e, b, usage);
    }
    e.courrier = e.courrier.filter((m) => !(m.cle === "usage" && m.bienId === id));
  });
}

export function fixerLoyer(avant: Partie, id: string, loyer: number): Partie {
  const f = avant.fiches[id];
  if (f.locataire || f.usage === "sejours" || f.usage === "habite") return avant;
  return agir(avant, (e) => {
    const { max } = bornesLoyer(e, bien(e, id), f.usage === "meuble");
    e.fiches[id].demande = Math.max(1, Math.min(max, Math.round(loyer)));
  });
}

export function regler(
  avant: Partie,
  id: string,
  quoi: Partial<Pick<Partie["fiches"][string], "agence" | "gli" | "revise">>
): Partie {
  return agir(avant, (e) => {
    Object.assign(e.fiches[id], quoi);
  });
}

/** Mois où un congé donné aujourd'hui prendrait effet : la fin du bail, avec six mois de préavis. */
export function finDeBail(e: Partie, id: string): number | null {
  const b = bien(e, id);
  const f = e.fiches[id];
  if (!f.locataire) return null;
  const preavis = b.location_meublee ? 3 : 6;
  if (!b.bail_fin) return e.mois + 1; // stationnement : un mois
  const duree = b.location_meublee ? 12 : 36;
  let mois = 0;
  while (ajouterMois(jourDe(e), mois) <= b.bail_fin) mois++;
  while (mois < preavis) mois += duree;
  return e.mois + mois;
}

export function donnerConge(avant: Partie, id: string): Partie {
  const quand = finDeBail(avant, id);
  if (quand == null || avant.fiches[id].marques.conge != null) return avant;
  return agir(avant, (e) => {
    e.fiches[id].marques.conge = quand;
    e.fiches[id].locataire!.envie = 0;
  });
}

/* ── Travaux ──────────────────────────────────────────────────────────────── */

export function empecheChantier(e: Partie, id: string, cle: CleChantier): string | null {
  const f = e.fiches[id];
  if (f.chantier) return "Un chantier est déjà en cours";
  if (f.cession) return "Le bien est vendu, l'acte se prépare";
  if (!apresChantier(cle, f.traits)) return "Rien à y gagner";
  if (cle === "meubler" && f.marques.meuble != null) return "Déjà meublé";
  if (f.locataire && cle !== "energie") return "Quand le logement sera libre";
  const cout = coutChantier(cle, f.traits, mondeDe(e), e.moi.bricoleur);
  if (e.compte < cout) return "Votre épargne n'y suffit pas";
  return null;
}

export function lancerChantier(avant: Partie, id: string, cle: CleChantier): Partie {
  if (empecheChantier(avant, id, cle)) return avant;
  return agir(avant, (e) => {
    ouvrirChantier(e, bien(e, id), cle);
    const l = e.fiches[id].locataire;
    if (l) l.envie = Math.max(0, l.envie - 10);
    dire(e, {
      objet: "outils",
      titre: CHANTIERS[cle].libelle,
      detail: bien(e, id).nom ?? undefined,
      bienId: id,
      poids: 1,
    });
  });
}

export function reglerDefaut(avant: Partie, id: string, d: CleDefaut): Partie {
  const f = avant.fiches[id];
  const cout = coutDefaut(d, f.traits, mondeDe(avant));
  if (cout == null || cout > avant.compte || f.chantier || !f.defauts.includes(d))
    return avant;
  return agir(avant, (e) => remettre(e, bien(e, id), d));
}

/* ── Vendre ───────────────────────────────────────────────────────────────── */

export function mettreEnVente(avant: Partie, id: string, prix: number): Partie {
  if (avant.fiches[id].cession || avant.fiches[id].marques.famille != null && avant.fiches[id].part < 1)
    return avant;
  return agir(avant, (e) => {
    const f = e.fiches[id];
    f.vente = { prix: Math.round(prix / 500) * 500, depuis: f.vente?.depuis ?? e.mois };
  });
}
export function retirerVente(avant: Partie, id: string): Partie {
  if (!avant.fiches[id].vente) return avant;
  return agir(avant, (e) => {
    e.fiches[id].vente = null;
  });
}
export { prixMarche };

/* ── Rembourser ───────────────────────────────────────────────────────────── */

export function rembourser(avant: Partie, id: string, montant: number): Partie {
  const b0 = bien(avant, id);
  const du = restantDu(b0, jourDe(avant));
  const somme = Math.min(Math.round(montant), Math.round(du));
  const frais = penalites(b0, somme);
  if (somme < 500 || somme + frais > avant.compte) return avant;
  return agir(avant, (e) => {
    const b = bien(e, id);
    bouger(e, "pret", -(somme + frais), id);
    if (du - somme < 1) {
      b.credit = false;
      b.credit_montant = null;
      b.credit_mensualite = null;
      dire(e, { objet: "recu", titre: `${b.nom} : prêt remboursé`, bienId: id, poids: 2 });
      return;
    }
    const jour = jourDe(e);
    const reste = pretMemorise(b)!.echeances.filter((x) => x.date > jour).length;
    emprunter(
      b,
      {
        montant: du - somme,
        taux: b.credit_taux ?? 0,
        annees: reste / 12,
        assurance: ((b.credit_assurance_annuelle ?? 0) * (du - somme)) / du,
      },
      ajouterMois(jour, 1)
    );
  });
}

/* ── Sa vie ───────────────────────────────────────────────────────────────── */

const noter = (e: Partie, cle: string, valeur: string) => {
  e.decisions[`${e.mois}|geste:${cle}`] = valeur;
};

export function changerTrain(avant: Partie, train: Train): Partie {
  if (avant.moi.train === train) return avant;
  return agir(avant, (e) => {
    e.moi.train = train;
    noter(e, "train", train);
  });
}

const ACTIFS: Travail["contrat"][] = ["cdi", "titulaire", "independant"];

export function empecheTemps(e: Partie): string | null {
  if (!ACTIFS.includes(e.moi.travail.contrat)) return "Pas dans votre situation";
  const d = e.vecus["geste:temps"];
  if (d != null && e.mois - d < 6) return "Un changement tous les six mois au plus";
  return null;
}
export function changerTemps(avant: Partie, temps: Travail["temps"]): Partie {
  if (empecheTemps(avant) || avant.moi.travail.temps === temps) return avant;
  return agir(avant, (e) => {
    e.moi.travail.temps = temps;
    e.vecus["geste:temps"] = e.mois;
    noter(e, "temps", String(temps));
    dire(e, {
      objet: "releve",
      titre:
        temps === 1
          ? "De retour à temps plein"
          : `Vous travaillez ${temps === 0.8 ? "quatre" : "trois"} jours par semaine`,
      poids: 2,
    });
  });
}

export function empecheAugmentation(e: Partie): string | null {
  const t = e.moi.travail;
  if (t.contrat === "titulaire") return "Votre salaire suit une grille";
  if (t.contrat !== "cdi") return "Pas dans votre situation";
  if (t.depuis < 10) return "Un peu tôt";
  if (e.mois - e.moi.demande < 12) return "Une fois par an";
  return null;
}
export function demanderAugmentation(avant: Partie): Partie {
  if (empecheAugmentation(avant)) return avant;
  return agir(avant, (e) => {
    const h = tirage(e.graine, e.mois, "augmentation");
    e.moi.demande = e.mois;
    noter(e, "augmentation", "1");
    const p = 0.42 + Math.min(0.2, e.moi.travail.depuis / 400) - (mondeDe(e).emploi - 1) * 0.2;
    if (h.chance(p)) {
      const plus = Math.round((e.moi.travail.salaire * h.entre(0.025, 0.06)) / 5) * 5;
      e.moi.travail.salaire += plus;
      dire(e, { objet: "releve", titre: "Augmentation accordée", detail: `+ ${eur(plus)} par mois`, poids: 1 });
    } else {
      ressentir(e, "Une augmentation refusée", -4);
      dire(e, { objet: "releve", titre: "Augmentation refusée", detail: "À revoir l'an prochain", poids: 1 });
    }
  });
}

export const COUT_FORMATION = 1900;
export const DUREE_FORMATION = 18;
export function empecheFormation(e: Partie): string | null {
  if (!ACTIFS.includes(e.moi.travail.contrat)) return "Pas dans votre situation";
  if (e.moi.formation != null) return "En cours";
  const d = e.vecus["geste:formation"];
  if (d != null && e.mois - d < 96) return "La dernière est encore fraîche";
  if (e.compte < COUT_FORMATION * mondeDe(e).vie) return "Votre épargne n'y suffit pas";
  return null;
}
export function seFormer(avant: Partie): Partie {
  if (empecheFormation(avant)) return avant;
  return agir(avant, (e) => {
    bouger(e, "autre", -Math.round(COUT_FORMATION * mondeDe(e).vie));
    e.moi.formation = e.mois + DUREE_FORMATION;
    e.vecus["geste:formation"] = e.mois;
    noter(e, "formation", "1");
    dire(e, { objet: "note", titre: "Des cours du soir", detail: "Dix-huit mois", poids: 1 });
  });
}

/** Changer de location : plus grand, ou plus petit. */
export function loyerPour(e: Partie, surface: number): number {
  const essai = { ...e };
  seReloger(essai, e.moi.ville, surface);
  return essai.toit.mode === "locataire" ? essai.toit.loyer : 0;
}
export const coutDemenager = (e: Partie) => Math.round(1100 * mondeDe(e).vie);
export function changerDeLocation(avant: Partie, surface: number): Partie {
  if (avant.toit.mode !== "locataire" || avant.compte < coutDemenager(avant)) return avant;
  return agir(avant, (e) => {
    seReloger(e, e.moi.ville, surface);
    bouger(e, "toit", -coutDemenager(e));
    dire(e, { objet: "valise", titre: "Un autre logement", detail: `${surface} m²`, poids: 1 });
  });
}

/** Rejoue un geste de vie enregistré dans une autre partie. */
export function refaire(e: Partie, cle: string, valeur: string): Partie {
  switch (cle) {
    case "train":
      return changerTrain(e, valeur as Train);
    case "temps":
      return changerTemps(e, Number(valeur) as Travail["temps"]);
    case "augmentation":
      return demanderAugmentation(e);
    case "formation":
      return seFormer(e);
    default:
      return e;
  }
}

