"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  RegimeFiscal,
  ModeAcquisition,
  ModeDetention,
  TypeBien,
  UsageBien,
  ClasseDpe,
  DispositifFiscal,
  TypeLocationMeublee,
  BpNiveauLoyer,
  BpEtatLogement,
} from "@/lib/types";
import {
  VALEURS_BP_NIVEAU_LOYER,
  VALEURS_BP_ETAT_LOGEMENT,
} from "@/lib/types";

/*
  Payload envoyé par le wizard : nombres déjà parsés côté client (null = non
  renseigné). On re-valide tout ici, un Server Action est appelable par
  n'importe quelle requête POST.
*/
export interface PayloadBien {
  id?: string; // présent = modification
  bien: {
    type: TypeBien;
    usage_principal: UsageBien;
    nom: string;
    adresse: string | null;
    ville: string | null;
    code_postal: string | null;
    en_copropriete: boolean;
    mode_acquisition: ModeAcquisition;
    mode_detention: ModeDetention;
    quote_part: number | null;
    actuellement_loue: boolean;

    surface_m2: number | null;
    classe_dpe: ClasseDpe | null;
    zone_encadrement: boolean;
    dispositif_fiscal: DispositifFiscal;
    bp_niveau_loyer: BpNiveauLoyer | null;
    bp_etat_logement: BpEtatLogement | null;
    location_meublee: boolean;
    assurance_gli_annuelle: number | null;
    travaux_renovation_energetique: number | null;
    type_location_meublee: TypeLocationMeublee | null;
    valeur_mobilier: number | null;
    part_terrain_pct: number | null;

    prix_achat: number | null;
    date_achat: string | null;
    frais_notaire: number | null;
    frais_agence: number | null;

    credit: boolean;
    credit_montant: number | null;
    credit_taux: number | null;
    credit_duree_mois: number | null;
    credit_mensualite: number | null;
    credit_interets_annuels: number | null;
    credit_assurance_annuelle: number | null;

    loyer_mensuel: number | null;
    charges_recuperables_mensuelles: number | null;
    regime_actuel: RegimeFiscal;
    regime_reel_depuis: string | null;
    loue_avec_logement: boolean;
    services_fournis: boolean;
    location_courte_duree: boolean;

    taxe_fonciere: number | null;
    charges_copro_annuelles: number | null;
    assurance_pno_annuelle: number | null;
    travaux_annuels: number | null;
    frais_gestion_annuels: number | null;
  };
  profil: {
    tmi: number | null;
    revenus_fonciers_foyer: number | null;
    patrimoine_immo_total: number | null;
  };
}

type ResultatEnregistrement =
  | { ok: true; id: string }
  | { ok: false; erreur: string };

function montant(v: unknown, max = 100_000_000): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > max) {
    return null;
  }
  return v;
}

function texte(v: unknown, maxLongueur = 200): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t.slice(0, maxLongueur);
}

function dateIso(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return v;
}

const TMI_VALIDES = [0, 0.11, 0.3, 0.41, 0.45];

export async function enregistrerBien(
  payload: PayloadBien
): Promise<ResultatEnregistrement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, erreur: "Session expirée. Reconnectez-vous." };
  }

  const b = payload.bien;
  const nom = texte(b.nom);
  if (!nom) {
    return { ok: false, erreur: "Donnez un nom à ce bien." };
  }

  const credit = b.credit === true;
  const regime: RegimeFiscal = b.regime_actuel === "reel" ? "reel" : "micro";
  const typeBien: TypeBien =
    b.type === "garage" || b.type === "box" || b.type === "appartement"
      ? b.type
      : "parking";
  const estAppart = typeBien === "appartement";
  const estMeuble = estAppart && b.location_meublee === true;
  const MEUBLE_VALIDES: TypeLocationMeublee[] = [
    "longue_duree",
    "tourisme_classe",
    "tourisme_non_classe",
  ];
  const typeMeuble: TypeLocationMeublee | null =
    estMeuble &&
    b.type_location_meublee != null &&
    MEUBLE_VALIDES.includes(b.type_location_meublee)
      ? b.type_location_meublee
      : estMeuble
        ? "longue_duree"
        : null;
  // L'usage (TVA stationnement/stockage) ne concerne que garage/box.
  const usage: UsageBien =
    (typeBien === "garage" || typeBien === "box") &&
    (b.usage_principal === "stockage" || b.usage_principal === "mixte")
      ? b.usage_principal
      : "stationnement";
  const DPE_VALIDES: ClasseDpe[] = ["A", "B", "C", "D", "E", "F", "G"];
  const classeDpe: ClasseDpe | null =
    estAppart && b.classe_dpe != null && DPE_VALIDES.includes(b.classe_dpe)
      ? b.classe_dpe
      : null;
  const DISPO_VALIDES: DispositifFiscal[] = [
    "aucun",
    "pinel",
    "denormandie",
    "loc_avantages",
    "bailleur_prive",
  ];
  const dispositif: DispositifFiscal =
    estAppart && DISPO_VALIDES.includes(b.dispositif_fiscal)
      ? b.dispositif_fiscal
      : "aucun";
  // Champs compagnons du statut du bailleur privé : sans objet hors du statut.
  const estBailleurPrive = dispositif === "bailleur_prive";
  const bpNiveau: BpNiveauLoyer | null =
    estBailleurPrive &&
    b.bp_niveau_loyer != null &&
    VALEURS_BP_NIVEAU_LOYER.includes(b.bp_niveau_loyer)
      ? b.bp_niveau_loyer
      : null;
  const bpEtat: BpEtatLogement | null =
    estBailleurPrive &&
    b.bp_etat_logement != null &&
    VALEURS_BP_ETAT_LOGEMENT.includes(b.bp_etat_logement)
      ? b.bp_etat_logement
      : null;
  const modeAcquisition: ModeAcquisition =
    b.mode_acquisition === "succession" || b.mode_acquisition === "donation"
      ? b.mode_acquisition
      : "achat";
  const modeDetention: ModeDetention =
    b.mode_detention === "indivision" || b.mode_detention === "societe"
      ? b.mode_detention
      : "direct";
  const quotePartSaisie = montant(b.quote_part, 100);
  const quotePart =
    modeDetention === "indivision" &&
    quotePartSaisie != null &&
    quotePartSaisie > 0
      ? quotePartSaisie
      : 100;

  // Liste blanche explicite : seules ces colonnes sont écrites.
  const ligne = {
    type: typeBien,
    usage_principal: usage,
    nom,
    adresse: texte(b.adresse),
    ville: texte(b.ville, 100),
    code_postal: texte(b.code_postal, 10),
    en_copropriete: b.en_copropriete === true,
    mode_acquisition: modeAcquisition,
    mode_detention: modeDetention,
    quote_part: quotePart,
    actuellement_loue: b.actuellement_loue !== false,

    surface_m2: estAppart ? montant(b.surface_m2, 10_000) : null,
    classe_dpe: classeDpe,
    zone_encadrement: estAppart && b.zone_encadrement === true,
    dispositif_fiscal: dispositif,
    bp_niveau_loyer: bpNiveau,
    bp_etat_logement: bpEtat,
    location_meublee: estAppart && b.location_meublee === true,
    assurance_gli_annuelle: estAppart
      ? montant(b.assurance_gli_annuelle)
      : null,
    // Le déficit majoré (21 400 €) ne vise que la location nue d'habitation.
    travaux_renovation_energetique:
      estAppart && !estMeuble
        ? montant(b.travaux_renovation_energetique)
        : null,
    // Champs meublé (LMNP, BIC).
    type_location_meublee: typeMeuble,
    valeur_mobilier: estMeuble ? montant(b.valeur_mobilier) : null,
    part_terrain_pct: estMeuble ? montant(b.part_terrain_pct, 100) : null,

    prix_achat: montant(b.prix_achat),
    date_achat: dateIso(b.date_achat),
    frais_notaire: montant(b.frais_notaire),
    // Les frais d'agence n'existent qu'à l'achat.
    frais_agence:
      modeAcquisition === "achat" ? montant(b.frais_agence) : null,

    credit,
    credit_montant: credit ? montant(b.credit_montant) : null,
    credit_taux: credit ? montant(b.credit_taux, 30) : null,
    credit_duree_mois: credit
      ? (() => {
          const m = montant(b.credit_duree_mois, 600);
          return m == null ? null : Math.round(m);
        })()
      : null,
    credit_mensualite: credit ? montant(b.credit_mensualite) : null,
    credit_interets_annuels: credit ? montant(b.credit_interets_annuels) : null,
    credit_assurance_annuelle: credit
      ? montant(b.credit_assurance_annuelle)
      : null,

    loyer_mensuel: montant(b.loyer_mensuel),
    charges_recuperables_mensuelles: montant(b.charges_recuperables_mensuelles),
    regime_actuel: regime,
    regime_reel_depuis: regime === "reel" ? dateIso(b.regime_reel_depuis) : null,
    loue_avec_logement: b.loue_avec_logement === true,
    services_fournis: b.services_fournis === true,
    location_courte_duree: b.location_courte_duree === true,

    taxe_fonciere: montant(b.taxe_fonciere),
    charges_copro_annuelles: montant(b.charges_copro_annuelles),
    assurance_pno_annuelle: montant(b.assurance_pno_annuelle),
    travaux_annuels: montant(b.travaux_annuels),
    frais_gestion_annuels: montant(b.frais_gestion_annuels),
  };

  let bienId: string;

  if (payload.id) {
    // RLS garantit qu'on ne peut modifier que ses propres biens.
    const { data, error } = await supabase
      .from("biens")
      .update(ligne)
      .eq("id", payload.id)
      .select("id")
      .single();
    if (error || !data) {
      return { ok: false, erreur: "Impossible d'enregistrer les modifications." };
    }
    bienId = data.id;
  } else {
    const { data, error } = await supabase
      .from("biens")
      .insert({ ...ligne, user_id: user.id })
      .select("id")
      .single();
    if (error || !data) {
      return { ok: false, erreur: "Impossible d'enregistrer ce bien." };
    }
    bienId = data.id;
  }

  const tmi =
    typeof payload.profil.tmi === "number" &&
    TMI_VALIDES.includes(payload.profil.tmi)
      ? payload.profil.tmi
      : null;

  const { error: erreurProfil } = await supabase.from("profils").upsert(
    {
      user_id: user.id,
      tmi,
      revenus_fonciers_foyer: montant(payload.profil.revenus_fonciers_foyer),
      patrimoine_immo_total: montant(payload.profil.patrimoine_immo_total),
    },
    { onConflict: "user_id" }
  );
  if (erreurProfil) {
    // Le bien est enregistré, le profil non : on le signale sans bloquer.
    revalidatePath("/app", "layout");
    return {
      ok: false,
      erreur:
        "Le bien est enregistré, mais les informations du foyer n'ont pas pu l'être. Réessayez depuis la modification du bien.",
    };
  }

  revalidatePath("/app", "layout");
  return { ok: true, id: bienId };
}

const TYPES_SIMULATION = ["achat", "revente", "regime"] as const;
export type TypeSimulation = (typeof TYPES_SIMULATION)[number];

/** Sauvegarde une simulation (revente, régime) rattachée à un bien. */
export async function enregistrerSimulation(entree: {
  bienId: string;
  type: TypeSimulation;
  params: Record<string, unknown>;
  resultat: Record<string, unknown>;
}): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !TYPES_SIMULATION.includes(entree.type)) return { ok: false };

  const { error } = await supabase.from("simulations").insert({
    user_id: user.id,
    bien_id: entree.bienId,
    type: entree.type,
    params: entree.params,
    resultat: entree.resultat,
  });
  if (error) return { ok: false };

  revalidatePath(`/app/biens/${entree.bienId}/simulations`);
  return { ok: true };
}

export async function supprimerBien(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  // RLS : la suppression ne touche que les biens du propriétaire.
  await supabase.from("biens").delete().eq("id", id);

  revalidatePath("/app", "layout");
  redirect("/app/biens?toast=bien-supprime");
}
