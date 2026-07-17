"use server";

import { createClient } from "@/lib/supabase/server";
import { FEATURES_PREMIUM, type FeaturePremium } from "@/lib/premium";

/*
  Mesure d'intention « fake-door » : on ne vend rien encore, on capte qui veut
  débloquer l'optimisation personnalisée et à quel prix. Écrit une ligne par
  (utilisateur, feature) dans interets_premium (RLS : ses propres lignes).
  Deux temps :
   - au clic « Débloquer » : feature seule → garantit une ligne SANS écraser un
     prix déjà donné (ignoreDuplicates) ;
   - à la réponse prix : feature + prixMax → met à jour le prix de la ligne.
  Même style de validation (liste blanche, sans zod) que app/app/foyer/actions.ts.
*/

type Resultat = { ok: true } | { ok: false; erreur: string };

function prixIndicatif(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isInteger(v)) return null;
  if (v < 0 || v > 100_000) return null;
  return v;
}

export async function enregistrerInteretPremium(input: {
  feature: FeaturePremium;
  prixMax?: number | null;
}): Promise<Resultat> {
  if (!(FEATURES_PREMIUM as readonly string[]).includes(input.feature)) {
    return { ok: false, erreur: "Action inconnue." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, erreur: "Connectez-vous pour débloquer l'accès." };
  }

  // 1) Garantir une ligne d'intention, sans écraser un prix déjà renseigné.
  const { error: erreurInsert } = await supabase
    .from("interets_premium")
    .upsert(
      { user_id: user.id, feature: input.feature },
      { onConflict: "user_id,feature", ignoreDuplicates: true }
    );
  if (erreurInsert) {
    return { ok: false, erreur: "Enregistrement impossible pour le moment." };
  }

  // 2) Prix indicatif éventuel → met à jour la ligne existante.
  const prix = prixIndicatif(input.prixMax);
  if (prix != null) {
    const { error: erreurPrix } = await supabase
      .from("interets_premium")
      .update({ prix_max_indicatif: prix })
      .eq("user_id", user.id)
      .eq("feature", input.feature);
    if (erreurPrix) {
      return { ok: false, erreur: "Prix non enregistré." };
    }
  }

  return { ok: true };
}
