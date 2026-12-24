import type { ClasseDpe } from "@/lib/types";
import { DELAI_PRET } from "./achat";
import { jourDe, type ObjetJeu, type Partie } from "./etat";
import { INTERDITS } from "./logement";
import { DEBUT } from "./monde";
import { DELAI_RACHAT } from "./personnages";

/*
  Ce que l'on sait déjà des mois à venir : signatures, fins de chantier, impôts,
  échéances du travail. Rien d'incertain n'y figure.
*/

export interface Echeance {
  cle: string;
  mois: number;
  objet: ObjetJeu;
  titre: string;
  bienId?: string;
}

const rang = (iso: string) => {
  const [a, m] = iso.split("-").map(Number);
  const [a0, m0] = DEBUT.split("-").map(Number);
  return (a - a0) * 12 + m - m0;
};

export function aVenir(e: Partie): Echeance[] {
  const l: Echeance[] = [];
  const ajouter = (x: Echeance) => {
    if (x.mois > e.mois && x.mois <= e.fin) l.push(x);
  };
  const { achat, moi } = e;
  if (achat) {
    if (achat.acte != null)
      ajouter({ cle: "acte", mois: achat.acte, objet: "cles", titre: "Signature chez le notaire" });
    else
      ajouter({ cle: "pret", mois: achat.accord + DELAI_PRET, objet: "banque", titre: "Le compromis tombe sans prêt" });
  }
  const loue = (id: string) => e.fiches[id].usage !== "habite";
  for (const b of e.biens) {
    const f = e.fiches[b.id];
    const nom = b.nom ?? "";
    if (f.chantier)
      ajouter({ cle: `chantier-${b.id}`, mois: f.chantier.fin, objet: "outils", titre: `${nom} : fin du chantier`, bienId: b.id });
    if (f.cession)
      ajouter({ cle: `cession-${b.id}`, mois: f.cession.acte, objet: "panneau", titre: `${nom} : signature de la vente`, bienId: b.id });
    if (f.marques.conge != null)
      ajouter({ cle: `conge-${b.id}`, mois: f.marques.conge, objet: "cles", titre: `${nom} : fin du bail`, bienId: b.id });
    if (f.marques.famille != null && f.part < 1 && !achat?.rachat)
      ajouter({
        cle: "frere",
        mois: DELAI_RACHAT + (f.marques.sursis != null ? 8 : 0),
        objet: "courrier",
        titre: "Votre frère veut une réponse",
        bienId: b.id,
      });
    const interdit = INTERDITS.find((i) => i.classe === (f.traits.dpe as ClasseDpe | null));
    if (interdit && loue(b.id) && jourDe(e) < interdit.depuis)
      ajouter({
        cle: `dpe-${b.id}`,
        mois: rang(interdit.depuis),
        objet: "note",
        titre: `${nom}, classé ${interdit.classe} : plus de nouveau bail`,
        bienId: b.id,
      });
  }
  if (moi.travail.jusqua != null) {
    const { contrat } = moi.travail;
    ajouter({
      cle: "contrat",
      mois: moi.travail.jusqua,
      objet: "releve",
      titre: contrat === "essai" ? "Fin de la période d'essai" : contrat === "arret" ? "Reprise du travail" : "Fin de vos droits au chômage",
    });
  }
  if (moi.formation != null)
    ajouter({ cle: "formation", mois: moi.formation, objet: "releve", titre: "Fin de la formation" });
  const retraite = (moi.retraite - moi.age) * 12;
  if (moi.travail.contrat !== "retraite")
    ajouter({ cle: "retraite", mois: retraite, objet: "releve", titre: "La retraite" });
  for (const [i, d] of e.dettes.entries())
    ajouter({ cle: `dette-${i}`, mois: e.mois + d.reste, objet: "recu", titre: d.credit ? `Dernière mensualité, ${d.libelle.toLowerCase()}` : `${d.libelle} : c'est fini` });

  const civil = Number(jourDe(e).slice(5, 7));
  const prochain = (m: number) => e.mois + ((m - civil + 12) % 12 || 12);
  if (e.biens.length)
    ajouter({ cle: "fonciere", mois: prochain(10), objet: "courrier", titre: "Taxe foncière" });
  if (e.biens.some((b) => loue(b.id) && b.actuellement_loue)) {
    ajouter({ cle: "declaration", mois: prochain(5), objet: "courrier", titre: "Déclaration de revenus" });
    if (e.impots.some((i) => i.paye == null))
      ajouter({ cle: "impot", mois: prochain(9), objet: "recu", titre: "Impôt sur les loyers" });
  }
  ajouter({ cle: "fin", mois: e.fin, objet: "valise", titre: "Le moment de regarder en arrière" });
  return l.sort((a, b) => a.mois - b.mois);
}
