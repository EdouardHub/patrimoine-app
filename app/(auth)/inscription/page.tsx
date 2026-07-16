import type { Metadata } from "next";
import { FormulaireAuth } from "@/components/auth/formulaire-auth";

export const metadata: Metadata = {
  title: "Créer un compte — Mes biens",
};

export default function PageInscription() {
  return <FormulaireAuth mode="inscription" />;
}
