import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { consoliderFoncier, ANNEE_BAREME } from "@/lib/moteur/foyer";
import { estPremium } from "@/lib/premium";
import { RecapFoncier } from "@/components/declaration/recap-foncier";
import { ApercuDeclarationVerrouille } from "@/components/declaration/apercu-verrouille";
import { BoutonImprimer } from "@/components/declaration/bouton-imprimer";

export const metadata: Metadata = {
  title: "Récap foncier du foyer — Mes biens",
};

export default async function PageRecapFoncier() {
  const supabase = await createClient();
  const [{ data: biensData }, { data: profilData }] = await Promise.all([
    supabase.from("biens").select("*"),
    supabase.from("profils").select("*").maybeSingle(),
  ]);

  const biens = (biensData ?? []) as Bien[];
  const profil = (profilData ?? null) as Profil | null;

  // Récap prêt pour la déclaration = livrable de l'offre Optimisation
  // personnalisée : aperçu verrouillé pour les non-premium.
  if (!estPremium(profil)) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <Link
            href="/app/fiscal"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour au fiscal
          </Link>
        </div>
        <ApercuDeclarationVerrouille
          titre="Récap foncier du foyer, prêt pour la déclaration"
          lignes={[
            "Le résultat foncier consolidé de votre foyer (tous vos biens nus réunis).",
            "L'option micro (case 4BE) ET réel (2044 + report 4BA/4BB/4BC), pour comparer.",
            "Le déficit foncier imputable sur le revenu global et la part reportable, chiffrés.",
            "Le document imprimable en PDF, à garder au moment de déclarer.",
          ]}
        />
      </div>
    );
  }

  const c = consoliderFoncier({ biens, profil });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-6 flex items-center justify-between gap-4">
        <Link
          href="/app/fiscal"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour au fiscal
        </Link>
        <BoutonImprimer />
      </div>

      <RecapFoncier annee={ANNEE_BAREME} c={c} />
    </div>
  );
}
