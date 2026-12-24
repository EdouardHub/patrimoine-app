import type { Bien, Profil, Suivi } from "./types";
import { ajouterJours, ajouterMois, anneeDe, anneesRevolues } from "./dates";
import {
  estTache,
  finValiditeDpe,
  LIBELLE_EVENEMENT,
  menagesAPrevoir,
  preavisBailleur,
} from "./calendrier";
import { capitalRestantDu, casesLoyers, finDuPret, resteDu } from "./suivi";
import { formatDate, formatEuros, formatMois } from "./format";
import { estCourteDuree } from "./moteur/famille";
import { fiscalAnnee } from "./moteur/fiscal";
import { DERNIER_MILLESIME } from "./moteur/millesimes";
import { avisRegimes } from "./moteur/regime";

/*
  Ce qui demande une action ou approche : des faits datés tirés du suivi, rien
  de général. Un bien complet et à jour ne produit aucune ligne.
*/

export interface Rappel {
  /** null : sans date propre (donnée manquante, loyers à pointer). */
  date: string | null;
  urgence: "retard" | "a_faire" | "a_venir";
  bienId: string | null;
  nom: string | null;
  texte: string;
  href: string;
}

const enumerer = (l: string[]) =>
  l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : (l[0] ?? "");

/** « octobre et novembre », avec l'année si elle n'est pas la courante. */
function nommerMois(mois: string[], annee: number): string {
  if (mois.length > 4) return `${mois.length} mois`;
  return enumerer(
    mois.map((m) =>
      anneeDe(m) === annee ? formatMois(m).replace(` ${annee}`, "") : formatMois(m)
    )
  );
}

export function rappels(
  biens: Bien[],
  suivi: Suivi,
  jour: string,
  /** Absent : les rappels du foyer ne sont pas demandés (fiche d'un bien, exemple). */
  profil?: Profil | null
): Rappel[] {
  const annee = anneeDe(jour);
  const sortie: Rappel[] = [];
  // Ce qui se saisit d'un même geste pour tout le parc tient en une ligne.
  const aPointer: { b: Bien; mois: string[] }[] = [];
  const sansTaxe: Bien[] = [];

  for (const b of biens) {
    const nom = b.nom ?? "Sans nom";
    const fiche = `/app/biens/${b.id}`;
    const ajouter = (r: Omit<Rappel, "bienId" | "nom">) =>
      sortie.push({ ...r, bienId: b.id, nom });

    /* Loyers */
    const siens = suivi.loyers.filter((l) => l.bien_id === b.id);
    const dus = siens.filter((l) => resteDu(l) > 0);
    if (dus.length) {
      const du = dus.reduce((s, l) => s + resteDu(l), 0);
      ajouter({
        date: dus.map((l) => l.mois).sort()[0],
        urgence: "retard",
        texte: `${formatEuros(du)} de loyer non reçus : ${nommerMois(
          dus.map((l) => l.mois).sort(),
          annee
        )}`,
        href: `/app/loyers?annee=${anneeDe(dus[0].mois)}`,
      });
    }
    // Le mois en cours n'est réclamé qu'à partir du 10.
    const mois = [annee - 1, annee]
      .flatMap((a) => casesLoyers(b, suivi.loyers, a, jour))
      .filter(
        (c) =>
          c.etat === "a_pointer" &&
          (c.mois.slice(0, 7) < jour.slice(0, 7) || Number(jour.slice(8)) >= 10)
      )
      .map((c) => c.mois);
    if (mois.length) aPointer.push({ b, mois });

    /* Bail */
    if (b.actuellement_loue && b.bail_fin && !estCourteDuree(b)) {
      const preavis = preavisBailleur(b);
      const conge = ajouterMois(b.bail_fin, -preavis);
      if (ajouterMois(jour, preavis + 4) >= b.bail_fin) {
        ajouter({
          date: conge > jour ? conge : b.bail_fin,
          urgence: b.bail_fin < jour ? "a_faire" : "a_venir",
          texte:
            b.bail_fin < jour
              ? `Bail arrivé à terme le ${formatDate(b.bail_fin)} : reconduit ou à mettre à jour`
              : preavis && conge > jour
                ? `Terme du bail le ${formatDate(b.bail_fin)}. Un congé doit être reçu avant le ${formatDate(conge)}`
                : `Terme du bail le ${formatDate(b.bail_fin)}${preavis ? ", délai de congé dépassé" : ""}`,
          href: `${fiche}/modifier#location`,
        });
      }
    }
    const gele = b.classe_dpe === "F" || b.classe_dpe === "G";
    if (b.actuellement_loue && b.bail_debut && b.bail_irl && !gele) {
      const anniversaire = ajouterMois(
        b.bail_debut,
        12 * (anneesRevolues(b.bail_debut, jour) + 1)
      );
      if (anniversaire <= ajouterMois(jour, 2)) {
        ajouter({
          date: anniversaire,
          urgence: "a_venir",
          texte: `Révision du loyer possible (IRL ${b.bail_irl})`,
          href: `${fiche}/modifier#location`,
        });
      }
    }

    /* Calendrier */
    const mois_ = (d: string) => `${fiche}?mois=${d.slice(0, 7)}#calendrier`;
    const sansMenage = menagesAPrevoir(b, suivi.evenements, jour);
    if (sansMenage.length) {
      const [{ depart, arrivee }] = sansMenage;
      ajouter({
        date: depart,
        urgence: "a_faire",
        texte:
          sansMenage.length > 1
            ? `${sansMenage.length} départs à venir sans ménage noté`
            : arrivee === depart
              ? "Départ et arrivée le même jour, sans ménage noté"
              : arrivee
                ? `Aucun ménage noté avant l'arrivée du ${formatDate(arrivee)}`
                : "Aucun ménage noté après ce départ",
        href: mois_(depart),
      });
    }
    for (const e of suivi.evenements) {
      if (e.bien_id !== b.id || !estTache(e.type) || e.fait) continue;
      // Les ménages prévus se lisent au calendrier : seuls ceux qui manquent sortent.
      if (e.type === "menage" && estCourteDuree(b)) continue;
      if (e.debut > ajouterJours(jour, 21)) continue;
      const titre = e.libelle ?? LIBELLE_EVENEMENT[e.type];
      ajouter({
        date: e.debut,
        urgence: e.debut < jour ? "a_faire" : "a_venir",
        texte: `${titre}${e.personne ? `, ${e.personne}` : ""}${e.debut < jour ? " : à confirmer" : ""}`,
        href: mois_(e.debut),
      });
    }

    /* DPE périmé : il ne gêne qu'au prochain bail. */
    if (b.type === "appartement" && b.dpe_date && !estCourteDuree(b)) {
      const fin = finValiditeDpe(b.dpe_date);
      const bientot = ajouterMois(jour, 8);
      if (
        fin <= bientot &&
        (!b.actuellement_loue || (b.bail_fin != null && b.bail_fin <= bientot))
      ) {
        ajouter({
          date: fin,
          urgence: fin < jour ? "a_faire" : "a_venir",
          texte: `DPE ${fin < jour ? "périmé" : "valable jusqu'à cette date"} : à refaire avant un nouveau bail`,
          href: `${fiche}/modifier#bien`,
        });
      }
    }

    /* Assurance du locataire : l'attestation se redemande chaque année. */
    if (b.actuellement_loue && !estCourteDuree(b)) {
      const attestation = suivi.pieces
        .filter(
          (p) =>
            p.bien_id === b.id && p.nature === "assurance_locataire" && p.etablie_le
        )
        .map((p) => p.etablie_le!)
        .sort()
        .at(-1);
      const fin = attestation && ajouterMois(attestation, 12);
      // Celle d'un locataire parti ne dit rien de l'actuel.
      const actuelle =
        !b.bail_debut || (attestation ?? "") >= ajouterMois(b.bail_debut, -3);
      if (fin && actuelle && fin <= ajouterMois(jour, 1)) {
        ajouter({
          date: fin,
          urgence: fin < jour ? "a_faire" : "a_venir",
          texte: "Attestation d'assurance du locataire à redemander",
          href: `/app/location/${b.id}`,
        });
      }
    }

    /* Prêt */
    if (b.credit) {
      const fin = finDuPret(b);
      if (capitalRestantDu(b, jour) == null) {
        ajouter({
          date: null,
          urgence: "a_faire",
          texte:
            "Prêt incomplet : capital restant dû et trésorerie non calculés",
          href: `${fiche}/modifier#pret`,
        });
      } else if (fin && fin > jour && fin <= ajouterMois(jour, 12)) {
        ajouter({
          date: fin,
          urgence: "a_venir",
          texte: "Dernière échéance du prêt",
          href: fiche,
        });
      }
    }

    /* Taxe foncière : l'avis tombe fin août, l'échéance mi-octobre. */
    const suivieCetteAnnee = suivi.depenses.some(
      (d) => anneeDe(d.date) === annee
    );
    if (
      jour.slice(5) >= "10-20" &&
      suivieCetteAnnee &&
      (!b.date_achat || anneeDe(b.date_achat) < annee) &&
      !suivi.depenses.some(
        (d) =>
          d.bien_id === b.id &&
          d.nature === "taxe_fonciere" &&
          anneeDe(d.date) === annee
      )
    ) {
      sansTaxe.push(b);
    }

    /* Valeur */
    const derniere = suivi.valeurs
      .filter((v) => v.bien_id === b.id)
      .map((v) => v.date)
      .sort()
      .at(-1);
    if (derniere && derniere < ajouterMois(jour, -18)) {
      ajouter({
        date: null,
        urgence: "a_faire",
        texte: `Dernière estimation : ${formatDate(derniere)}`,
        href: `${fiche}#valeur`,
      });
    }

    /* DPE */
    if (b.type === "appartement" && b.classe_dpe === "G") {
      ajouter({
        date: null,
        urgence: "a_faire",
        texte: "DPE G : ni nouveau bail, ni renouvellement, loyer gelé",
        href: fiche,
      });
    }
    if (b.type === "appartement" && b.classe_dpe === "F") {
      ajouter({
        date: "2028-01-01",
        urgence: "a_venir",
        texte: "DPE F : location interdite, loyer déjà gelé",
        href: fiche,
      });
    }
  }

  if (aPointer.length) {
    const mois = aPointer.flatMap((p) => p.mois).sort();
    const seul = aPointer.length === 1 ? aPointer[0].b : null;
    sortie.push({
      date: null,
      urgence: "a_faire",
      bienId: seul?.id ?? null,
      nom: seul ? (seul.nom ?? "Sans nom") : null,
      texte: `${seul ? "Loyer" : `${mois.length} loyers`} à pointer : ${nommerMois([...new Set(mois)], annee)}`,
      href: `/app/loyers?annee=${anneeDe(mois[0])}`,
    });
  }
  if (sansTaxe.length) {
    const seul = sansTaxe.length === 1 ? sansTaxe[0] : null;
    sortie.push({
      date: null,
      urgence: "a_faire",
      bienId: seul?.id ?? null,
      nom: seul ? (seul.nom ?? "Sans nom") : null,
      texte: seul
        ? `Taxe foncière ${annee} pas encore enregistrée`
        : `Taxe foncière ${annee} pas encore enregistrée : ${enumerer(sansTaxe.map((b) => b.nom ?? "Sans nom"))}`,
      href: `/app/depenses?annee=${annee}${seul ? `&bien=${seul.id}` : ""}`,
    });
  }

  /* Sans estimation : une seule ligne pour tous. */
  const sans = biens.filter(
    (b) => !suivi.valeurs.some((v) => v.bien_id === b.id)
  );
  if (sans.length) {
    sortie.push({
      date: null,
      urgence: "a_faire",
      bienId: sans.length === 1 ? sans[0].id : null,
      nom: sans.length === 1 ? (sans[0].nom ?? "Sans nom") : null,
      texte:
        sans.length === 1
          ? "Aucune estimation : compté au prix d'achat"
          : `${sans.length} biens sans estimation, comptés au prix d'achat`,
      href: `/app/biens/${sans[0].id}#valeur`,
    });
  }

  /* Régime du foyer : seulement s'il manque ou s'il coûte. */
  if (profil !== undefined) sortie.push(...rappelsFiscaux(biens, suivi, jour, profil));

  const rang = { retard: 0, a_faire: 1, a_venir: 2 };
  return sortie.sort(
    (a, b) =>
      rang[a.urgence] - rang[b.urgence] ||
      (a.date ?? "").localeCompare(b.date ?? "")
  );
}

function rappelsFiscaux(
  biens: Bien[],
  suivi: Suivi,
  jour: string,
  profil: Profil | null
): Rappel[] {
  const m = DERNIER_MILLESIME;
  const fin = `${m.annee}-12-31`;
  const f = fiscalAnnee({
    biens,
    suivi,
    profil,
    annee: m.annee,
    jour: fin < jour ? fin : jour,
    m,
  });
  const avis = avisRegimes({ f, profil, biens, jour, m });
  const commun = { date: null, bienId: null, nom: null, href: "/app/fiscal" };
  const l: Rappel[] = [];
  if (avis.foncier?.cas === "inconnu" || avis.meuble?.cas === "inconnu") {
    l.push({ ...commun, urgence: "a_faire", texte: "Régime fiscal à renseigner" });
  } else if ((avis.foncier || avis.meuble) && profil?.tmi == null) {
    l.push({
      ...commun,
      urgence: "a_faire",
      texte: "Tranche marginale à renseigner pour calculer l'impôt",
    });
  }
  for (const [a, quoi] of [
    [avis.foncier, "location nue"],
    [avis.meuble, "location meublée"],
  ] as const) {
    if (a?.cas === "impose") {
      l.push({
        ...commun,
        urgence: "a_faire",
        texte: `Micro fermé en ${quoi} : passage au réel obligatoire`,
      });
    }
    if (a?.cas === "a_revoir") {
      l.push({
        ...commun,
        urgence: "a_faire",
        texte: `Régime à revoir en ${quoi} : ${formatEuros(a.ecart)} de trop sur ${m.annee}`,
      });
    }
    if (a?.cas === "a_choisir" && a.conseil) {
      l.push({
        ...commun,
        urgence: "a_faire",
        texte: `Régime à choisir en ${quoi}, avant la première déclaration`,
      });
    }
  }
  return l;
}
