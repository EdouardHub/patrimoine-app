import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { construireDeclaration } from "@/lib/moteur/declaration";
import { ANNEE_FISCALE } from "@/lib/moteur/comparateur";
import { libelleBien, libelleType } from "@/lib/moteur/famille";
import { estPremium } from "@/lib/premium";
import { DocumentDeclaration } from "@/components/declaration/document-declaration";
import { ApercuDeclarationVerrouille } from "@/components/declaration/apercu-verrouille";
import { BoutonImprimer } from "@/components/declaration/bouton-imprimer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("biens")
    .select("nom, type")
    .eq("id", id)
    .maybeSingle();
  const nom =
    data?.nom ?? (data ? libelleType(data.type as Bien["type"]) : "un bien");
  return { title: `Aide à la déclaration — ${nom} — Mes biens` };
}

export default async function PageDeclarationBien({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: tousLesBiens }, { data: profilData }] =
    await Promise.all([
      supabase.from("biens").select("*").eq("id", id).maybeSingle(),
      supabase.from("biens").select("*"),
      supabase.from("profils").select("*").maybeSingle(),
    ]);

  if (!data) notFound();
  const bien = data as Bien;
  const biens = (tousLesBiens ?? []) as Bien[];
  const profil = (profilData ?? null) as Profil | null;

  const titre = bien.nom ?? `${libelleType(bien.type)} sans nom`;
  const sousTitre = [libelleBien(bien), bien.ville].filter(Boolean).join(" · ");

  // Aide à la déclaration = livrable de l'offre Optimisation personnalisée :
  // aperçu verrouillé pour les non-premium (aucun montant calculé n'est révélé).
  if (!estPremium(profil)) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <Link
            href={`/app/biens/${bien.id}`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à la fiche
          </Link>
        </div>
        <ApercuDeclarationVerrouille
          titre={`Aide à la déclaration — ${titre}`}
          sousTitre={sousTitre || undefined}
          lignes={[
            "Le régime déclaratif de ce bien (micro ou réel) et le formulaire concerné (2044, 2042-C-PRO…).",
            "Chaque case officielle à remplir, avec le montant exact à y reporter.",
            "Le report du déficit foncier (4BC imputable / 4BB reportable) le cas échéant.",
            "Les points de vigilance : plafond dépassé, régime forcé, engagement de 3 ans.",
            "Le document imprimable en PDF, prêt à recopier au moment de déclarer.",
          ]}
        />
      </div>
    );
  }

  const declaration = construireDeclaration({ bien, profil, biens });

  return (
    <div className="mx-auto max-w-3xl">
      {/* Barre d'actions, masquée à l'impression */}
      <div className="no-print mb-6 flex items-center justify-between gap-4">
        <Link
          href={`/app/biens/${bien.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à la fiche
        </Link>
        <BoutonImprimer />
      </div>

      <DocumentDeclaration
        titre={titre}
        sousTitre={sousTitre || undefined}
        annee={ANNEE_FISCALE}
        declaration={declaration}
      />
    </div>
  );
}
