import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Profil } from "@/lib/types";
import { FormulaireFoyer } from "@/components/foyer/formulaire-foyer";

export const metadata: Metadata = {
  title: "Mon foyer — Mes biens",
};

export default async function PageFoyer() {
  const supabase = await createClient();
  const { data: profil } = await supabase
    .from("profils")
    .select("*")
    .maybeSingle();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Mon foyer</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Le profil de votre foyer sert à évaluer les stratégies
          patrimoniales adaptées à votre situation : famille, âge, projets,
          façon de gérer. Rien n&apos;est obligatoire.
        </p>
      </div>
      <FormulaireFoyer profil={profil as Profil | null} />
    </div>
  );
}
