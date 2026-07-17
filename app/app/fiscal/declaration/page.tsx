import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { consoliderFoncier, ANNEE_BAREME } from "@/lib/moteur/foyer";
import { RecapFoncier } from "@/components/declaration/recap-foncier";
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
