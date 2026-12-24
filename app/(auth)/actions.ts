"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface EtatAuth {
  erreur: string | null;
  /** Message neutre (pas une erreur), ex. confirmation e-mail requise. */
  info?: string | null;
}

const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Seule page hors de l'application où la connexion ramène. */
const DEPUIS_LE_JEU = "/jeu/depuis-ma-situation";

export async function seConnecter(
  _precedent: EtatAuth,
  formData: FormData
): Promise<EtatAuth> {
  const email = String(formData.get("email") ?? "").trim();
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const suivant = String(formData.get("suivant") ?? "");

  if (!email || !motDePasse) {
    return { erreur: "Renseignez votre e-mail et votre mot de passe." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: motDePasse,
  });

  if (error) {
    if (error.code === "invalid_credentials") {
      return { erreur: "E-mail ou mot de passe incorrect." };
    }
    return {
      erreur: "Connexion impossible pour le moment. Réessayez dans un instant.",
    };
  }

  revalidatePath("/", "layout");
  redirect(suivant.startsWith("/app") || suivant === DEPUIS_LE_JEU ? suivant : "/app");
}

export async function sInscrire(
  _precedent: EtatAuth,
  formData: FormData
): Promise<EtatAuth> {
  const email = String(formData.get("email") ?? "").trim();
  const motDePasse = String(formData.get("mot_de_passe") ?? "");

  if (!EMAIL_VALIDE.test(email)) {
    return { erreur: "Cette adresse e-mail ne semble pas valide." };
  }
  if (motDePasse.length < 8) {
    return { erreur: "Le mot de passe doit contenir au moins 8 caractères." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: motDePasse,
  });

  if (error) {
    if (error.code === "user_already_exists") {
      return {
        erreur: "Un compte existe déjà avec cet e-mail. Connectez-vous.",
      };
    }
    if (error.code === "weak_password") {
      return { erreur: "Ce mot de passe est trop simple. Allongez-le." };
    }
    return {
      erreur:
        "Création du compte impossible pour le moment. Réessayez dans un instant.",
    };
  }

  // Confirmation e-mail activée côté Supabase : signUp ne crée pas de
  // session. Rediriger vers /app éjecterait vers /connexion — on explique.
  if (!data.session) {
    return {
      erreur: null,
      info: `Compte créé. Vérifiez votre boîte ${email} et cliquez sur le lien de confirmation, puis connectez-vous.`,
    };
  }

  revalidatePath("/", "layout");
  redirect("/app");
}

export async function seDeconnecter() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/connexion");
}
