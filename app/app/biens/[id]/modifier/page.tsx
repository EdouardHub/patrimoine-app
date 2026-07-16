import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { WizardParking } from "@/components/biens/wizard-parking";

export const metadata: Metadata = {
  title: "Modifier le bien — Mes biens",
};

export default async function PageModifierBien({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: bien }, { data: profil }] = await Promise.all([
    supabase.from("biens").select("*").eq("id", id).maybeSingle(),
    supabase.from("profils").select("*").maybeSingle(),
  ]);

  if (!bien) notFound();

  return (
    <WizardParking bien={bien as Bien} profil={profil as Profil | null} />
  );
}
