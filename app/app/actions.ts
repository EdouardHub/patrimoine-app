"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  chevauchement,
  estTache,
  LIBELLE_EVENEMENT,
  NATURE_DE,
  RYTHME,
} from "@/lib/calendrier";
import { ajouterMois, aujourdhui, dateValide, moisDe } from "@/lib/dates";
import { formatDateCourte } from "@/lib/format";
import { Lecteur, type Resultat } from "@/lib/saisie";
import {
  LIGNES_COMPLEMENT,
  NATURES_CHANTIER,
  NATURES_DEPENSE,
  ORIGINES_VALEUR,
  TYPES_EVENEMENT,
  type Bien,
  type Depense,
  type Evenement,
  type Profil,
} from "@/lib/types";

/*
  Écritures du suivi. L'appartenance d'un bien est vérifiée par la base : RLS
  sur chaque table, et clé étrangère (bien, propriétaire).
*/

const SESSION = "Session expirée. Reconnectez-vous.";
const ECHEC = "L'enregistrement n'a pas abouti. Réessayez.";
const LOYER_MAX = 1_000_000;

async function session() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function terminer(erreur: { message: string } | null): Resultat {
  if (erreur) {
    console.error(erreur.message);
    return { ok: false, erreur: ECHEC };
  }
  revalidatePath("/app", "layout");
  return { ok: true };
}

/* ── Loyers ───────────────────────────────────────────────────────────────── */

const positif = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= LOYER_MAX;

export async function pointerLoyer(entree: {
  bienId: string;
  mois: string;
  loyer: number;
  charges: number;
  recu: number;
  recuLe: string | null;
}): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { mois, loyer, charges, recu, recuLe } = entree;
  if (
    !dateValide(mois) ||
    mois !== moisDe(mois) ||
    ![loyer, charges, recu].every(positif) ||
    (recuLe != null && !dateValide(recuLe))
  ) {
    return { ok: false, erreur: "Montant ou date invalide." };
  }
  const { error } = await supabase.from("loyers").upsert(
    {
      user_id: user.id,
      bien_id: String(entree.bienId),
      mois,
      loyer,
      charges,
      recu,
      recu_le: recu > 0 ? recuLe : null,
    },
    { onConflict: "bien_id,mois" }
  );
  return terminer(error);
}

export async function effacerLoyer(
  bienId: string,
  mois: string
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { error } = await supabase
    .from("loyers")
    .delete()
    .eq("bien_id", String(bienId))
    .eq("mois", String(mois));
  return terminer(error);
}

/** Pointe « reçu en entier » plusieurs mois, au loyer de la fiche. Un mois déjà pointé n'est pas touché. */
export async function pointerRecus(
  lignes: { bienId: string; mois: string }[]
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const jour = aujourdhui();
  const valides = lignes
    .slice(0, 500)
    .filter((l) => dateValide(l.mois) && l.mois === moisDe(l.mois) && l.mois <= jour);
  const { data, error } = await supabase
    .from("biens")
    .select("id, loyer_mensuel, charges_recuperables_mensuelles");
  if (error) return terminer(error);
  const biens = new Map(
    (
      data as Pick<
        Bien,
        "id" | "loyer_mensuel" | "charges_recuperables_mensuelles"
      >[]
    ).map((b) => [b.id, b])
  );
  const rangees = valides.flatMap(({ bienId, mois }) => {
    const b = biens.get(bienId);
    if (!b?.loyer_mensuel) return [];
    const charges = b.charges_recuperables_mensuelles ?? 0;
    return {
      user_id: user.id,
      bien_id: b.id,
      mois,
      loyer: b.loyer_mensuel,
      charges,
      recu: b.loyer_mensuel + charges,
    };
  });
  if (!rangees.length) return { ok: false, erreur: "Aucun mois à pointer." };
  const ecriture = await supabase
    .from("loyers")
    .upsert(rangees, { onConflict: "bien_id,mois", ignoreDuplicates: true });
  return terminer(ecriture.error);
}

/* ── Dépenses ─────────────────────────────────────────────────────────────── */

const seGroupe = (nature: unknown) =>
  (NATURES_CHANTIER as readonly unknown[]).includes(nature);

/** « salle de bain » rejoint « Salle de bain » : un chantier, une orthographe. */
async function nomDuChantier(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bienId: string,
  nom: string
): Promise<string> {
  const { data } = await supabase
    .from("depenses")
    .select("chantier")
    .eq("bien_id", bienId)
    .not("chantier", "is", null);
  const cle = (s: string) => s.toLocaleLowerCase("fr").replace(/\s+/g, " ");
  return (
    (data as Pick<Depense, "chantier">[] | null)?.find(
      (d) => d.chantier && cle(d.chantier) === cle(nom)
    )?.chantier ?? nom
  );
}

export async function enregistrerDepense(
  donnees: FormData
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const nature = l.choix("nature", NATURES_DEPENSE);
  const ligne = {
    bien_id: l.texte("bien_id"),
    date: l.date("date"),
    nature,
    montant: l.montant("montant"),
    libelle: l.texte("libelle"),
    fournisseur: l.texte("fournisseur"),
    chantier: seGroupe(nature) ? l.texte("chantier", 80) : null,
    ordures_menageres:
      nature === "taxe_fonciere" ? l.montant("ordures_menageres") : null,
  };
  if ((ligne.ordures_menageres ?? 0) > (ligne.montant ?? Infinity)) {
    l.erreurs.ordures_menageres = "Plus que la taxe elle-même.";
  }
  l.exiger("bien_id", ligne.bien_id, "Choisissez un bien.");
  l.exiger("date", ligne.date, "Date requise.");
  l.exiger("nature", ligne.nature, "Choisissez une nature.");
  l.exiger("montant", ligne.montant || null, "Montant requis.");
  if (!l.valide) return l.refus();
  if (ligne.chantier) {
    ligne.chantier = await nomDuChantier(supabase, ligne.bien_id!, ligne.chantier);
  }

  const id = l.texte("id");
  const { error } = id
    ? await supabase.from("depenses").update(ligne).eq("id", id)
    : await supabase.from("depenses").insert({ ...ligne, user_id: user.id });
  return terminer(error);
}

export async function supprimerDepense(id: string): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { error } = await supabase
    .from("depenses")
    .delete()
    .eq("id", String(id));
  return terminer(error);
}

/** Réunit des achats d'un même bien sous un chantier ; sans nom, les sépare. */
export async function grouperDepenses(
  ids: string[],
  chantier: string | null
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const choisis = ids.slice(0, 500).map(String);
  let nom = chantier == null ? null : String(chantier).trim().slice(0, 80);
  if (nom === "") return { ok: false, erreur: "Donnez un nom au chantier." };
  if (!choisis.length) return { ok: false, erreur: "Choisissez des achats." };
  if (nom) {
    const { data, error } = await supabase
      .from("depenses")
      .select("bien_id, nature")
      .in("id", choisis);
    if (error) return terminer(error);
    const lues = data as Pick<Depense, "bien_id" | "nature">[];
    if (new Set(lues.map((d) => d.bien_id)).size !== 1) {
      return { ok: false, erreur: "Un chantier ne concerne qu'un seul bien." };
    }
    if (!lues.every((d) => seGroupe(d.nature))) {
      return { ok: false, erreur: "Seuls des travaux ou des achats se groupent." };
    }
    nom = await nomDuChantier(supabase, lues[0].bien_id, nom);
  }
  const { error } = await supabase
    .from("depenses")
    .update({ chantier: nom })
    .in("id", choisis);
  return terminer(error);
}

/** La part d'ordures ménagères d'une taxe foncière, depuis l'écran fiscal. */
export async function enregistrerOrdures(donnees: FormData): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const id = l.texte("depense_id");
  const montant = l.montant("montant");
  l.exiger("montant", montant, "Montant requis, 0 s'il n'y en a pas.");
  if (!id || !l.valide) return l.refus();
  const { data, error } = await supabase
    .from("depenses")
    .select("montant")
    .eq("id", id)
    .single();
  if (error) return terminer(error);
  if (montant! > Number(data.montant)) {
    l.erreurs.montant = "Plus que la taxe elle-même.";
    return l.refus();
  }
  const r = await supabase
    .from("depenses")
    .update({ ordures_menageres: montant })
    .eq("id", id);
  return terminer(r.error);
}

/* ── Déclaration ──────────────────────────────────────────────────────────── */

/** Les lignes de la 2044 saisies à la main. N'écrit que les champs présents ; un champ vidé efface la ligne. */
export async function enregistrerComplements(
  donnees: FormData
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const bien_id = l.texte("bien_id");
  const annee = l.montant("annee", 2100);
  if (!bien_id || !annee || !Number.isInteger(annee) || annee < 1990) {
    return { ok: false, erreur: ECHEC };
  }
  const presentes = LIGNES_COMPLEMENT.filter((n) => donnees.has(`ligne_${n}`));
  const lues = presentes.map((ligne) => ({
    ligne,
    montant: l.montant(`ligne_${ligne}`),
  }));
  if (l.coche("requis")) {
    lues.forEach((x) =>
      l.exiger(`ligne_${x.ligne}`, x.montant, "Montant requis, 0 s'il n'y en a pas.")
    );
  }
  if (!l.valide) return l.refus();
  const vides = lues.filter((x) => x.montant == null).map((x) => x.ligne);
  const pleines = lues
    .filter((x) => x.montant != null)
    .map((x) => ({ ...x, bien_id, annee, user_id: user.id }));
  if (vides.length) {
    const { error } = await supabase
      .from("complements_fiscaux")
      .delete()
      .eq("bien_id", bien_id)
      .eq("annee", annee)
      .in("ligne", vides);
    if (error) return terminer(error);
  }
  if (pleines.length) {
    const { error } = await supabase
      .from("complements_fiscaux")
      .upsert(pleines, { onConflict: "bien_id,annee,ligne" });
    return terminer(error);
  }
  return terminer(null);
}

/* ── Valeurs ──────────────────────────────────────────────────────────────── */

export async function enregistrerValeur(donnees: FormData): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const ligne = {
    bien_id: l.texte("bien_id"),
    date: l.date("date"),
    montant: l.montant("montant"),
    origine: l.choix("origine", ORIGINES_VALEUR) ?? "personnelle",
  };
  l.exiger("date", ligne.date, "Date requise.");
  l.exiger("montant", ligne.montant || null, "Montant requis.");
  if (ligne.date && ligne.date > aujourdhui()) {
    l.erreurs.date = "Une estimation ne peut pas être future.";
  }
  if (!l.valide) return l.refus();
  const { error } = await supabase
    .from("valeurs")
    .upsert({ ...ligne, user_id: user.id }, { onConflict: "bien_id,date" });
  return terminer(error);
}

export async function supprimerValeur(id: string): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { error } = await supabase.from("valeurs").delete().eq("id", String(id));
  return terminer(error);
}

/* ── Paramètres fiscaux du foyer ──────────────────────────────────────────── */

const TMI = ["0", "0.11", "0.3", "0.41", "0.45"] as const;
const REGIMES = ["micro", "reel", "aucun"] as const;

/** N'écrit que les champs présents : une seule question posée ne vide pas les autres réponses. */
export async function enregistrerFiscal(donnees: FormData): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const profil: Partial<Profil> = {};
  if (donnees.has("tmi")) {
    const tmi = l.choix("tmi", TMI);
    profil.tmi = tmi == null ? null : Number(tmi);
  }
  if (donnees.has("revenus_fonciers_foyer")) {
    profil.revenus_fonciers_foyer = l.montant("revenus_fonciers_foyer");
  }
  for (const cle of ["regime_foncier", "regime_meuble"] as const) {
    const annee = (champ: `${typeof cle}_depuis` | `${typeof cle}_garde`) => {
      const v = l.montant(champ, 2100);
      if (v != null && (v < 1990 || !Number.isInteger(v))) {
        l.erreurs[champ] = "Année sur quatre chiffres.";
      }
      return v;
    };
    if (donnees.has(cle)) {
      const choix = l.choix(cle, REGIMES);
      profil[cle] = choix;
      profil[`${cle}_depuis`] =
        choix && choix !== "aucun" ? annee(`${cle}_depuis`) : null;
    }
    if (donnees.has(`${cle}_garde`)) {
      profil[`${cle}_garde`] = annee(`${cle}_garde`);
    }
  }
  if (!l.valide) return l.refus();
  const { error } = await supabase
    .from("profils")
    .upsert({ ...profil, user_id: user.id }, { onConflict: "user_id" });
  return terminer(error);
}

/* ── Calendrier ───────────────────────────────────────────────────────────── */

export async function enregistrerEvenement(
  donnees: FormData
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const id = l.texte("id");
  const type = l.choix("type", TYPES_EVENEMENT);
  const sejour = type === "sejour";
  const rythme = l.montant("repete_mois", 12);
  const montant = l.montant("montant");
  const ligne = {
    bien_id: l.texte("bien_id"),
    type,
    debut: l.date("debut"),
    fin: sejour ? l.date("fin") : null,
    personne: l.texte("personne", 120),
    libelle: l.texte("libelle"),
    montant: sejour ? montant : null,
    repete_mois: type && estTache(type) && rythme && RYTHME[rythme] ? rythme : null,
  };
  l.exiger("bien_id", ligne.bien_id, "Choisissez un bien.");
  l.exiger("type", type, "Choisissez un type.");
  l.exiger("debut", ligne.debut, "Date requise.");
  if (sejour) {
    l.exiger("fin", ligne.fin, "Date de départ requise.");
    if (ligne.debut && ligne.fin && ligne.fin <= ligne.debut) {
      l.erreurs.fin = "Le départ suit l'arrivée d'au moins une nuit.";
    }
  }
  const nature =
    type && type in NATURE_DE ? NATURE_DE[type as keyof typeof NATURE_DE] : null;
  if (nature && montant && ligne.debut && ligne.debut > aujourdhui()) {
    l.erreurs.montant = "À saisir une fois payé.";
  }
  if (!l.valide || !type || !ligne.bien_id || !ligne.debut) return l.refus();

  const lecture = await supabase
    .from("evenements")
    .select("*")
    .eq("bien_id", ligne.bien_id);
  if (lecture.error) return terminer(lecture.error);
  const existants = lecture.data as Evenement[];
  if (sejour) {
    const autre = chevauchement(existants, ligne.debut, ligne.fin!, id);
    if (autre) {
      l.erreurs.debut = `Déjà occupé du ${formatDateCourte(autre.debut)} au ${formatDateCourte(autre.fin!)}.`;
      return l.refus();
    }
  }

  // Le montant payé va au journal des dépenses : une seule saisie, un seul chiffre.
  const avant = existants.find((e) => e.id === id);
  let depenseId = avant?.depense_id ?? null;
  let creee: string | null = null;
  if (nature && montant) {
    const depense = {
      bien_id: ligne.bien_id,
      date: ligne.debut,
      montant,
      libelle: ligne.libelle ?? LIBELLE_EVENEMENT[type],
      fournisseur: ligne.personne,
    };
    if (depenseId) {
      const { error } = await supabase
        .from("depenses")
        // La nature choisie au journal reste, sauf si l'événement change de type.
        .update(avant?.type === type ? depense : { ...depense, nature })
        .eq("id", depenseId);
      if (error) return terminer(error);
    } else {
      const { data, error } = await supabase
        .from("depenses")
        .insert({ ...depense, nature, user_id: user.id })
        .select("id")
        .single();
      if (error) return terminer(error);
      depenseId = creee = data.id as string;
    }
  } else if (depenseId) {
    const { error } = await supabase
      .from("depenses")
      .delete()
      .eq("id", depenseId);
    if (error) return terminer(error);
    depenseId = null;
  }

  const complete = {
    ...ligne,
    depense_id: depenseId,
    // Payé, donc fait.
    ...(creee && estTache(type) ? { fait: true } : {}),
  };
  const { error } = id
    ? await supabase.from("evenements").update(complete).eq("id", id)
    : await supabase
        .from("evenements")
        .insert({ ...complete, user_id: user.id });
  if (error) {
    if (creee) await supabase.from("depenses").delete().eq("id", creee);
    return terminer(error);
  }

  if (sejour && !id && l.coche("menage_au_depart")) {
    const r = await supabase.from("evenements").insert({
      bien_id: ligne.bien_id,
      user_id: user.id,
      type: "menage",
      debut: ligne.fin!,
      personne: l.texte("menage_par", 120),
    });
    if (r.error) return terminer(r.error);
  }
  return terminer(null);
}

/** Coche ou décoche. Une tâche qui se répète, une fois faite, pose la suivante. */
export async function cocherEvenement(
  id: string,
  fait: boolean
): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { data, error } = await supabase
    .from("evenements")
    .update({ fait: fait === true })
    .eq("id", String(id))
    .select("*")
    .single();
  if (error) return terminer(error);
  const e = data as Evenement;
  if (fait === true && e.repete_mois) {
    const suite = await supabase.from("evenements").insert({
      user_id: user.id,
      bien_id: e.bien_id,
      type: e.type,
      debut: ajouterMois(e.debut, e.repete_mois),
      personne: e.personne,
      libelle: e.libelle,
      repete_mois: e.repete_mois,
    });
    if (suite.error) return terminer(suite.error);
    // La répétition passe à la suivante : recocher celle-ci n'en crée pas d'autre.
    const r = await supabase
      .from("evenements")
      .update({ repete_mois: null })
      .eq("id", e.id);
    return terminer(r.error);
  }
  return terminer(null);
}

/** Supprime l'événement et la dépense qu'il avait créée. */
export async function supprimerEvenement(id: string): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { data, error } = await supabase
    .from("evenements")
    .delete()
    .eq("id", String(id))
    .select("depense_id");
  if (error) return terminer(error);
  const depense = data[0]?.depense_id as string | null | undefined;
  if (!depense) return terminer(null);
  const r = await supabase.from("depenses").delete().eq("id", depense);
  return terminer(r.error);
}
