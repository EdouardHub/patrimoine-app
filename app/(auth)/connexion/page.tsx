import type { Metadata } from "next";
import { FormulaireAuth } from "@/components/auth/formulaire-auth";

export const metadata: Metadata = {
  title: "Connexion — Mes biens",
};

export default async function PageConnexion({
  searchParams,
}: {
  searchParams: Promise<{ suivant?: string }>;
}) {
  const { suivant } = await searchParams;
  return <FormulaireAuth mode="connexion" suivant={suivant} />;
}
