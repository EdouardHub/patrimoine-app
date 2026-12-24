import type { Bien } from "@/lib/types";
import { ajouterMois } from "@/lib/dates";
import { formatEuros } from "@/lib/format";
import {
  bouger,
  creerBien,
  demander,
  dire,
  emprunter,
  jourDe,
  mondeDe,
  payer,
  ressentir,
  valeurBien,
  type Choix,
  type Partie,
} from "./etat";
import { tirage } from "./hasard";
import { bornesLoyer, candidat, chanceLouer, delaiLouer, peutLouer, proposer } from "./location";
import { VILLES } from "./lieux";
import {
  CHANTIERS,
  coutChantier,
  estLogement,
  fraisNotaire,
  provisionsDe,
  sejoursMarche,
} from "./logement";
import { coutDefaut, DEFAUTS } from "./marche";
import { fraisCourtier } from "./banque";
import { seReloger } from "./cession";

/*
  D'un accord à la remise des clés, puis la première question : qu'en faire ?
*/

const eur = (v: number) => formatEuros(v);
/** Mois entre l'accord et la signature, une fois le prêt trouvé. */
export const DELAI_ACTE = 3;
/** Mois laissés pour trouver un prêt. */
export const DELAI_PRET = 3;

/** Droit de partage et notaire, pour racheter la part d'un proche. */
export const fraisPartage = (prix: number) => Math.round(prix * 0.036);
export const fraisAchat = (e: Partie) =>
  !e.achat
    ? 0
    : e.achat.rachat
      ? fraisPartage(e.achat.prix)
      : fraisNotaire(e.achat.prix);

/** Part du prix perdue si l'on renonce une fois le prêt accordé. */
export const DEDIT = 0.05;

/** Ce que l'achat en cours prendra sur l'épargne le jour de la signature. */
export function aSortir(e: Partie): number {
  const a = e.achat;
  if (!a) return 0;
  const travaux = a.chantier
    ? coutChantier(a.chantier, a.annonce.traits, mondeDe(e), e.moi.bricoleur)
    : 0;
  const f = a.financement;
  return (
    a.prix +
    fraisAchat(e) +
    travaux +
    (f?.courtier ? fraisCourtier(f.montant) : 0) -
    (f?.montant ?? 0)
  );
}

export function perdreDedit(e: Partie, prix: number): number {
  const v = Math.round(Math.max(0, Math.min(e.compte, prix * DEDIT)));
  bouger(e, "achat", -v);
  return v;
}

export function acheter(e: Partie) {
  const a = e.achat;
  if (!a) return;
  if (!a.financement && !a.comptant) {
    if (e.mois - a.accord >= DELAI_PRET) {
      e.achat = null;
      dire(e, {
        objet: "courrier",
        titre: "Le compromis est caduc",
        detail: "Trois mois sans prêt : le vendeur reprend sa liberté",
        poids: 2,
      });
    }
    return;
  }
  if (a.acte == null || e.mois < a.acte) return;
  const { contrat } = e.moi.travail;
  if (a.financement && !e.moi.conjoint && (contrat === "chomage" || contrat === "essai")) {
    e.achat = null;
    dire(e, {
      objet: "banque",
      titre: "La banque retire son accord",
      detail: "Votre situation a changé avant la signature",
      poids: 3,
    });
    return;
  }
  // L'apport promis n'est plus là : le notaire ne signe pas.
  if (aSortir(e) > e.compte + 1) {
    e.achat = null;
    const perdu = perdreDedit(e, a.prix);
    ressentir(e, "Une signature manquée", -10);
    dire(e, {
      objet: "courrier",
      titre: "La signature n'a pas lieu",
      detail: `L'apport n'était plus sur le compte${perdu ? `. Le dépôt est perdu : ${eur(perdu)}` : ""}`,
      poids: 3,
    });
    return;
  }
  const frais = fraisAchat(e);
  const f = a.financement;
  if (f?.courtier) bouger(e, "achat", -fraisCourtier(f.montant));
  const jour = jourDe(e);
  const travaux = a.chantier
    ? coutChantier(a.chantier, a.annonce.traits, mondeDe(e), e.moi.bricoleur)
    : 0;
  const premiere = ajouterMois(jour, 1);
  e.achat = null;

  if (a.rachat) {
    const b = e.biens.find((x) => x.id === a.rachat);
    if (!b) return;
    const fiche = e.fiches[b.id];
    fiche.part = 1;
    b.prix_achat = (b.prix_achat ?? 0) + a.prix;
    b.frais_notaire = (b.frais_notaire ?? 0) + frais;
    if (f) emprunter(b, f, premiere);
    bouger(e, "achat", (f?.montant ?? 0) - a.prix - frais, b.id);
    dire(e, { objet: "cles", titre: `${b.nom} est à vous`, detail: `Part rachetée ${eur(a.prix)}`, bienId: b.id, poids: 3 });
    if (a.usage === "habiter") emmenager(e, b);
    if (a.chantier) lancer(e, b, a.chantier, travaux);
    else if (a.usage === "louer" && fiche.usage === "vide") demanderUsage(e, b);
    return;
  }

  const { traits, adresse, defaut, occupe } = a.annonce;
  const v = VILLES[traits.ville];
  const b = creerBien(e, {
    traits: { ...traits, copro: traits.copro && { ...traits.copro } },
    adresse,
    ville: v.nom,
    codePostal: v.codePostal,
    prix: a.prix,
    frais,
  });
  const fiche = e.fiches[b.id];
  fiche.marques.achat = e.mois;
  if (f) emprunter(b, f, premiere);
  bouger(e, "achat", (f?.montant ?? 0) - a.prix - frais, b.id);
  const connu = e.vues[a.annonce.id]?.trouve;
  if (defaut) {
    if (!connu) fiche.cache = defaut;
    else if (defaut === "surface") fiche.traits.surface = Math.round(fiche.traits.surface * 0.93);
    else fiche.defauts.push(defaut);
  }
  dire(e, {
    objet: "cles",
    titre: `${b.nom}, ${v.nom}`,
    detail: `${eur(a.prix)}${f ? `, prêt de ${eur(f.montant)} sur ${f.annees} ans` : ", comptant"}`,
    bienId: b.id,
    poids: 3,
  });
  if (occupe && a.usage === "louer") {
    // Vendu avec son locataire : le bail continue.
    const charges = provisionsDe(traits, mondeDe(e));
    const deja = candidat(tirage(e.graine, "occupant", a.annonce.id), b, occupe.loyer + charges);
    fiche.usage = "nu";
    fiche.demande = occupe.loyer;
    fiche.vacantDepuis = null;
    fiche.dernierLoyer = occupe.loyer;
    fiche.locataire = {
      ...deja,
      projet: "long",
      entree: e.mois - 30,
      soin: 0.7,
      envie: 68,
      du: 0,
      impaye: 0,
      procedure: null,
      couvert: deja.garantie === "visale",
    };
    Object.assign(b, {
      actuellement_loue: true,
      loyer_mensuel: occupe.loyer,
      charges_recuperables_mensuelles: charges,
      bail_locataire: deja.nom,
      bail_debut: ajouterMois(jour, -30),
      bail_fin: ajouterMois(jour, 6),
      bail_depot: occupe.loyer,
    });
    return;
  }
  if (a.usage === "habiter") emmenager(e, b);
  if (a.chantier) lancer(e, b, a.chantier, travaux);
  else if (a.usage === "louer") demanderUsage(e, b);
}

function lancer(e: Partie, b: Bien, cle: keyof typeof CHANTIERS, cout: number) {
  const c = CHANTIERS[cle];
  payer(e, b, c.nature, cout, c.libelle);
  if (cle === "meubler") {
    b.valeur_mobilier = cout;
    e.fiches[b.id].marques.meuble = e.mois;
  } else e.fiches[b.id].chantier = { cle, fin: e.mois + c.mois };
}

export function emmenager(e: Partie, b: Bien) {
  const ancien = e.toit;
  if (ancien.mode === "chez-soi" && ancien.bienId !== b.id) {
    const f = e.fiches[ancien.bienId];
    if (f) {
      f.usage = "vide";
      f.vacantDepuis = e.mois;
    }
  }
  const f = e.fiches[b.id];
  f.usage = "habite";
  f.demande = null;
  f.vacantDepuis = null;
  b.actuellement_loue = false;
  e.toit = { mode: "chez-soi", bienId: b.id };
  e.moi.ville = f.traits.ville;
  bouger(e, "toit", -Math.round(800 * mondeDe(e).vie));
  dire(e, { objet: "valise", titre: "Vous êtes chez vous", detail: b.nom ?? undefined, bienId: b.id, poids: 3 });
}

/** Quitter un logement à soi pour en louer un autre. */
export function demenager(e: Partie, b: Bien, surface: number) {
  const f = e.fiches[b.id];
  f.usage = "vide";
  f.vacantDepuis = e.mois;
  seReloger(e, f.traits.ville, surface);
}

/** Un bien vide, clés en main : nu, meublé, séjours, ou rien. */
export function demanderUsage(e: Partie, b: Bien) {
  const f = e.fiches[b.id];
  if (e.courrier.some((m) => m.cle === "usage" && m.bienId === b.id)) return;
  const monde = mondeDe(e);
  const v = VILLES[f.traits.ville];
  if (!estLogement(f.traits.sorte)) {
    const { marche } = bornesLoyer(e, b, false);
    proposer(e, b, "nu", marche);
    return;
  }
  const bloque = peutLouer(e, b);
  const choix: Choix[] = [];
  if (bloque) {
    const d = f.defauts.find((x) => x === "electricite" || x === "merule");
    if (d) {
      const cout = coutDefaut(d, f.traits, monde)!;
      choix.push({
        cle: `regler-${d}`,
        libelle: d === "merule" ? "Traiter la mérule" : "Refaire l'électricité",
        effet: `${eur(cout)}, un mois`,
        ...(e.compte < cout && { ferme: "Votre épargne n'y suffit pas" }),
      });
    } else {
      const cout = coutChantier("energie", f.traits, monde, e.moi.bricoleur);
      choix.push({
        cle: "energie",
        libelle: "Isoler, changer le chauffage",
        effet: `${eur(cout)}, deux mois`,
        ...(e.compte < cout && { ferme: "Votre épargne n'y suffit pas" }),
      });
    }
  } else {
    const nu = bornesLoyer(e, b, false);
    const meuble = bornesLoyer(e, b, true);
    const a = Math.min(nu.max, nu.marche);
    const c = Math.min(meuble.max, meuble.marche);
    const meubler = f.marques.meuble != null ? 0 : coutChantier("meubler", f.traits, monde);
    choix.push(
      { cle: "nu", libelle: "Louer nu", effet: `${eur(a)} par mois, ${delaiLouer(chanceLouer(e, b, a, false))} pour trouver` },
      {
        cle: "meuble",
        libelle: "Louer meublé",
        effet: `${eur(c)} par mois${meubler ? `, ${eur(meubler)} de meubles` : ""}, des départs plus fréquents`,
        ...(e.compte < meubler && { ferme: "Votre épargne n'y suffit pas" }),
      }
    );
    if (v.sejours !== "interdits") {
      choix.push({
        cle: "sejours",
        libelle: "Louer à la semaine",
        effet: `Environ ${eur(Math.round((sejoursMarche(f.traits, monde) * f.part) / 10) * 10)} par mois en moyenne, onze heures de votre temps`,
        ...(v.sejours === "limites" && (f.traits.dpe === "F" || f.traits.dpe === "G")
          ? { ferme: `Classé ${f.traits.dpe} : la ville le refuse` }
          : e.compte < meubler && { ferme: "Votre épargne n'y suffit pas" }),
      });
    }
  }
  choix.push({ cle: "vide", libelle: "Ne rien faire pour l'instant" });
  demander(e, {
    cle: "usage",
    objet: "cles",
    titre: `${b.nom}, qu'en faire ?`,
    texte: bloque ? `${bloque}.` : `${v.nom}, ${f.traits.surface} m². Il est à vous et il est vide.`,
    bienId: b.id,
    choix,
  });
}

export function repondreUsage(e: Partie, b: Bien, choix: string) {
  const f = e.fiches[b.id];
  const monde = mondeDe(e);
  if (choix === "vide") return;
  if (choix.startsWith("regler-")) {
    const d = choix.slice(7) as keyof typeof DEFAUTS;
    remettre(e, b, d);
    return;
  }
  if (choix === "energie") {
    lancer(e, b, "energie", coutChantier("energie", f.traits, monde, e.moi.bricoleur));
    return;
  }
  if (choix !== "nu" && f.marques.meuble == null) {
    lancer(e, b, "meubler", coutChantier("meubler", f.traits, monde));
  }
  if (choix === "sejours") {
    f.usage = "sejours";
    f.demande = null;
    f.vacantDepuis = null;
    Object.assign(b, {
      location_meublee: true,
      type_location_meublee: "tourisme_non_classe",
      actuellement_loue: true,
      loyer_mensuel: null,
    });
    dire(e, { objet: "valise", titre: `${b.nom} : premiers voyageurs`, bienId: b.id, poids: 1 });
    return;
  }
  const meuble = choix === "meuble";
  const { marche, max } = bornesLoyer(e, b, meuble);
  proposer(e, b, meuble ? "meuble" : "nu", Math.min(marche, max));
}

/** Régler un défaut connu : un mois de chantier. */
export function remettre(e: Partie, b: Bien, d: keyof typeof DEFAUTS) {
  const f = e.fiches[b.id];
  const cout = coutDefaut(d, f.traits, mondeDe(e));
  if (cout == null) return;
  payer(e, b, "travaux", cout, DEFAUTS[d].libelle);
  f.defauts = f.defauts.filter((x) => x !== d);
  if (!f.locataire) f.chantier = { cle: "remise", fin: e.mois + 1 };
}

/** Ce que vaut la part encore à racheter. */
export const partRestante = (e: Partie, b: Bien) =>
  Math.round((valeurBien(e, b) / e.fiches[b.id].part) * (1 - e.fiches[b.id].part) / 500) * 500;
