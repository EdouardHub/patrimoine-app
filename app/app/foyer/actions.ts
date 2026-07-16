"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  VALEURS_SITUATION_FAMILIALE,
  VALEURS_STATUT_ENFANT,
  VALEURS_RP_STATUT,
  VALEURS_AMBITION,
  VALEURS_TEMPS_DISPONIBLE,
  VALEURS_TOLERANCE_ENGAGEMENT,
  type SituationFamiliale,
  type StatutEnfant,
  type RpStatut,
  type Ambition,
  type TempsDisponible,
  type ToleranceEngagement,
  type EnfantProfil,
} from "@/lib/types";

/*
  Enregistrement du profil foyer enrichi (0009). C'est l'éditeur canonique du
  profil : il écrit TOUTES les colonnes, y compris les trois de l'étape
  « Votre foyer » du wizard (tmi, revenus fonciers, patrimoine), que le wizard
  continue d'écrire de son côté (upsert partiel, sans conflit de colonnes).
  Validation en liste blanche, sans zod — même style que biens/actions.ts.
*/

export interface PayloadProfilFoyer {
  situation_familiale: string | null;
  annee_naissance: number | null;
  annee_naissance_conjoint: number | null;
  enfants: { annee_naissance: number | null; statut: string; etudiant: boolean }[];
  revenu_imposable_foyer: number | null;
  rp_statut: string | null;
  rp_piece_libre: boolean;
  rp_zone_idf: boolean | null;
  rp_piece_surface_m2: number | null;
  projet_vendre: boolean;
  projet_acheter: boolean;
  projet_demenager: boolean;
  projet_transmettre: boolean;
  projet_retraite: boolean;
  ambition: string | null;
  temps_disponible: string | null;
  tolerance_engagement: string | null;
  tmi: number | null;
  revenus_fonciers_foyer: number | null;
  patrimoine_immo_total: number | null;
}

type Resultat = { ok: true } | { ok: false; erreur: string };

function montant(v: unknown, max = 100_000_000): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > max) {
    return null;
  }
  return v;
}

/** Miroir des CHECK de 0009 : bornes d'années 1900-2026. */
function annee(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isInteger(v)) return null;
  if (v < 1900 || v > 2026) return null;
  return v;
}

function dansListe<T extends string>(
  v: unknown,
  valeurs: readonly T[]
): T | null {
  return typeof v === "string" && (valeurs as readonly string[]).includes(v)
    ? (v as T)
    : null;
}

const TMI_VALIDES = [0, 0.11, 0.3, 0.41, 0.45];

export async function enregistrerProfilFoyer(
  payload: PayloadProfilFoyer
): Promise<Resultat> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, erreur: "Session expirée. Reconnectez-vous." };
  }

  // enfants : jamais le JSON client brut — reconstruit champ par champ,
  // statut en liste blanche, 10 lignes maximum.
  const enfants: EnfantProfil[] = [];
  if (Array.isArray(payload.enfants)) {
    for (const item of payload.enfants.slice(0, 10)) {
      if (item == null || typeof item !== "object") continue;
      const statut = dansListe<StatutEnfant>(item.statut, VALEURS_STATUT_ENFANT);
      if (statut == null) continue;
      enfants.push({
        annee_naissance: annee(item.annee_naissance),
        statut,
        etudiant: item.etudiant === true,
      });
    }
  }

  const surface = montant(payload.rp_piece_surface_m2, 200);

  const ligne = {
    user_id: user.id,
    situation_familiale: dansListe<SituationFamiliale>(
      payload.situation_familiale,
      VALEURS_SITUATION_FAMILIALE
    ),
    annee_naissance: annee(payload.annee_naissance),
    annee_naissance_conjoint: annee(payload.annee_naissance_conjoint),
    enfants,
    revenu_imposable_foyer: montant(payload.revenu_imposable_foyer),
    rp_statut: dansListe<RpStatut>(payload.rp_statut, VALEURS_RP_STATUT),
    rp_piece_libre: payload.rp_piece_libre === true,
    rp_zone_idf:
      typeof payload.rp_zone_idf === "boolean" ? payload.rp_zone_idf : null,
    rp_piece_surface_m2: surface != null && surface > 0 ? surface : null,
    projet_vendre: payload.projet_vendre === true,
    projet_acheter: payload.projet_acheter === true,
    projet_demenager: payload.projet_demenager === true,
    projet_transmettre: payload.projet_transmettre === true,
    projet_retraite: payload.projet_retraite === true,
    ambition: dansListe<Ambition>(payload.ambition, VALEURS_AMBITION),
    temps_disponible: dansListe<TempsDisponible>(
      payload.temps_disponible,
      VALEURS_TEMPS_DISPONIBLE
    ),
    tolerance_engagement: dansListe<ToleranceEngagement>(
      payload.tolerance_engagement,
      VALEURS_TOLERANCE_ENGAGEMENT
    ),
    tmi:
      payload.tmi != null && TMI_VALIDES.includes(payload.tmi)
        ? payload.tmi
        : null,
    revenus_fonciers_foyer: montant(payload.revenus_fonciers_foyer),
    patrimoine_immo_total: montant(payload.patrimoine_immo_total),
  };

  const { error } = await supabase
    .from("profils")
    .upsert(ligne, { onConflict: "user_id" });

  if (error) {
    return {
      ok: false,
      erreur:
        "Enregistrement impossible pour le moment. Réessayez dans un instant.",
    };
  }

  revalidatePath("/app", "layout");
  return { ok: true };
}
