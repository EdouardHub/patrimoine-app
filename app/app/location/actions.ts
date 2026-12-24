"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { Lecteur, type Resultat } from "@/lib/saisie";
import { aujourdhui } from "@/lib/dates";
import { departDe } from "@/lib/depart";
import {
  DU_LOCATAIRE,
  ficheDuBail,
  lireBail,
  manquants,
  type Bail,
  type Contexte,
} from "@/lib/location/bail";
import { typeLocation, type NomDocument } from "@/lib/location/pieces";
import { NATURES_PIECE, type Bien } from "@/lib/types";

const DOCUMENTS = [
  "annonce",
  "bail",
  "etat-des-lieux",
  "inventaire",
  "caution",
] as const satisfies readonly NomDocument[];

const ECHEC = "L'enregistrement n'a pas abouti. Réessayez.";
const SESSION = "Session expirée. Reconnectez-vous.";

async function session() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

type Client = Awaited<ReturnType<typeof createClient>>;

/** Le bien demandé, s'il est à l'utilisateur : la RLS ne montre que les siens. */
async function bienDe(supabase: Client, id: string | null): Promise<Bien | null> {
  if (!id) return null;
  const { data } = await supabase.from("biens").select("*").eq("id", id).maybeSingle();
  return data as Bien | null;
}

/* ── Le logement ──────────────────────────────────────────────────────────── */

export async function enregistrerTraits(donnees: FormData): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const cette = Number(aujourdhui().slice(0, 4));
  const annee = (nom: string, min: number) => {
    const v = l.montant(nom, cette + 5);
    if (v != null && (!Number.isInteger(v) || v < min)) l.erreurs[nom] = "Année invalide.";
    return v;
  };
  const ouiNon = (nom: string) => {
    const v = l.choix(nom, ["oui", "non"]);
    return v && v === "oui";
  };
  const gaz = ouiNon("gaz");
  const ligne = {
    annee_construction: annee("annee_construction", 1000),
    annee_electricite: annee("annee_electricite", 1900),
    gaz,
    annee_gaz: gaz ? annee("annee_gaz", 1900) : null,
    zone_risques: ouiNon("zone_risques"),
    zone_bruit: ouiNon("zone_bruit"),
    permis_louer: l.choix("permis_louer", ["non", "autorisation", "declaration"]),
  };
  if (!l.valide) return l.refus();
  const bien = await bienDe(supabase, l.texte("bien_id"));
  if (!bien) return { ok: false, erreur: ECHEC };
  const { error } = await supabase
    .from("dossiers_location")
    .upsert({ ...ligne, bien_id: bien.id, user_id: user.id }, { onConflict: "bien_id" });
  return terminer(error);
}

/* ── Les pièces ───────────────────────────────────────────────────────────── */

/** Enregistre une pièce. Son fichier, s'il y en a un, est déjà dans le stockage. */
export async function enregistrerPiece(donnees: FormData): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const l = new Lecteur(donnees);
  const nature = l.choix("nature", NATURES_PIECE);
  const chemin = l.texte("chemin", 300);
  const ligne = {
    nature,
    libelle: nature === "autre" ? l.texte("libelle") : null,
    etablie_le: l.date("etablie_le"),
    sans_limite: nature === "plomb" && l.coche("sans_limite"),
    chemin,
    fichier: chemin ? (l.texte("fichier") ?? "Fichier") : null,
  };
  if (ligne.etablie_le && ligne.etablie_le > aujourdhui()) {
    l.erreurs.etablie_le = "Date à venir.";
  }
  if (nature === "autre") l.exiger("libelle", ligne.libelle, "Nommez ce document.");
  if (!l.valide) return l.refus();
  const bien = await bienDe(supabase, l.texte("bien_id"));
  if (!bien || !nature) return { ok: false, erreur: ECHEC };
  if (chemin && !chemin.startsWith(`${user.id}/${bien.id}/`)) {
    return { ok: false, erreur: ECHEC };
  }
  const { error } = await supabase
    .from("pieces")
    .insert({ ...ligne, bien_id: bien.id, user_id: user.id });
  // La date du DPE est aussi sur la fiche, qui s'en sert ailleurs.
  if (!error && nature === "dpe" && ligne.etablie_le && ligne.etablie_le > (bien.dpe_date ?? "")) {
    const { error: e } = await supabase
      .from("biens")
      .update({ dpe_date: ligne.etablie_le })
      .eq("id", bien.id);
    if (e) console.error(e.message);
  }
  return terminer(error);
}

export async function supprimerPiece(id: string): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const { data, error } = await supabase
    .from("pieces")
    .delete()
    .eq("id", String(id))
    .select("chemin");
  if (error || !data?.length) {
    console.error(error?.message);
    return { ok: false, erreur: "La suppression n'a pas abouti. Réessayez." };
  }
  const chemin = data[0].chemin as string | null;
  if (chemin) {
    const { error: e } = await supabase.storage.from("pieces").remove([chemin]);
    if (e) console.error(e.message);
  }
  return terminer(null);
}

/* ── Les documents ────────────────────────────────────────────────────────── */

async function garderBail(donnees: FormData): Promise<
  | { ok: false; refus: Resultat<never> }
  | { ok: true; supabase: Client; userId: string; bien: Bien; contexte: Contexte }
> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, refus: { ok: false, erreur: SESSION } };
  const l = new Lecteur(donnees);
  const document = l.choix("document", DOCUMENTS);
  const bien = await bienDe(supabase, l.texte("bien_id"));
  if (!bien || !document) return { ok: false, refus: { ok: false, erreur: ECHEC } };
  const { data: dossier, error: lecture } = await supabase
    .from("dossiers_location")
    .select("bail")
    .eq("bien_id", bien.id)
    .maybeSingle();
  // Une lecture manquée ferait passer pour vide ce que l'écriture remplacerait.
  if (lecture) {
    console.error(lecture.message);
    return { ok: false, refus: { ok: false, erreur: ECHEC } };
  }
  const contexte: Contexte = {
    bien,
    type: typeLocation(bien),
    document,
    bail: (dossier?.bail as Bail | undefined) ?? {},
  };
  contexte.bail = lireBail(l, contexte);
  if (!l.valide) return { ok: false, refus: l.refus() };
  const { error } = await supabase
    .from("dossiers_location")
    .upsert(
      { bail: contexte.bail, bien_id: bien.id, user_id: user.id },
      { onConflict: "bien_id" }
    );
  if (error) {
    console.error(error.message);
    return { ok: false, refus: { ok: false, erreur: ECHEC } };
  }
  return { ok: true, supabase, userId: user.id, bien, contexte };
}

export async function enregistrerBail(donnees: FormData): Promise<Resultat> {
  const r = await garderBail(donnees);
  if (!r.ok) return r.refus;
  revalidatePath("/app/location", "layout");
  return { ok: true };
}

/** Le bail est signé : la fiche du bien prend le locataire, le loyer et les dates. */
export async function reporterBail(donnees: FormData): Promise<Resultat> {
  const r = await garderBail(donnees);
  if (!r.ok) return r.refus;
  const { supabase, userId, bien, contexte } = r;
  if (contexte.document !== "bail" || contexte.type === "tourisme") {
    return { ok: false, erreur: ECHEC };
  }
  const vides = manquants(contexte).filter((x) =>
    ["locataires", "debut", "duree_mois", "loyer"].includes(x.cle)
  );
  if (vides.length) {
    return {
      ok: false,
      erreur: "Il manque de quoi remplir la fiche du bien.",
      champs: Object.fromEntries(vides.map((x) => [x.cle, "À renseigner."])),
    };
  }
  const fiche = ficheDuBail(bien, contexte.bail);
  const { error } = await supabase.from("biens").update(fiche).eq("id", bien.id);
  if (error) return terminer(error);
  const depart = departDe(bien, fiche, aujourdhui());
  if (depart) {
    const { error: e } = await supabase
      .from("evenements")
      .insert(depart.map((x) => ({ ...x, bien_id: bien.id, user_id: userId })));
    if (e) console.error(e.message);
  }
  return terminer(null);
}

/** Nouveau locataire : ce qui décrit le bien reste, ce qui tenait au précédent s'efface. */
export async function nouveauBail(bienId: string): Promise<Resultat> {
  const { supabase, user } = await session();
  if (!user) return { ok: false, erreur: SESSION };
  const bien = await bienDe(supabase, String(bienId));
  if (!bien) return { ok: false, erreur: ECHEC };
  const { data, error } = await supabase
    .from("dossiers_location")
    .select("bail")
    .eq("bien_id", bien.id)
    .maybeSingle();
  if (error) return terminer(error);
  const bail: Bail = { ...(data?.bail as Bail | undefined) };
  for (const cle of DU_LOCATAIRE) delete bail[cle];
  // Écrit vide : sans quoi la fiche reproposerait le locataire en place.
  bail.locataires = null;
  const { error: e } = await supabase
    .from("dossiers_location")
    .upsert({ bail, bien_id: bien.id, user_id: user.id }, { onConflict: "bien_id" });
  return terminer(e);
}

function terminer(error: { message: string } | null): Resultat {
  if (error) {
    console.error(error.message);
    return { ok: false, erreur: ECHEC };
  }
  revalidatePath("/app", "layout");
  return { ok: true };
}
