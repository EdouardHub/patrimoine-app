import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Profil } from "@/lib/types";
import { WizardParking } from "@/components/biens/wizard-parking";

export const metadata: Metadata = {
  title: "Ajouter un parking — Mes biens",
};

export default async function PageNouveauBien() {
  const supabase = await createClient();
  // Pré-remplit l'étape "Votre foyer" si le profil existe déjà.
  const { data: profil } = await supabase
    .from("profils")
    .select("*")
    .maybeSingle();

  return <WizardParking profil={profil as Profil | null} />;
}
