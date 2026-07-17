import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { construireDeclaration } from "@/lib/moteur/declaration";
import { ANNEE_FISCALE } from "@/lib/moteur/comparateur";
import { libelleBien, libelleType } from "@/lib/moteur/famille";
import { DocumentDeclaration } from "@/components/declaration/document-declaration";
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

  const declaration = construireDeclaration({ bien, profil, biens });

  const titre = bien.nom ?? `${libelleType(bien.type)} sans nom`;
  const sousTitre = [libelleBien(bien), bien.ville].filter(Boolean).join(" · ");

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
