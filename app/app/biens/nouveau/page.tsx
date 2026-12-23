import type { Metadata } from "next";
import { EnTete } from "@/components/app/en-tete";
import { aujourdhui } from "@/lib/dates";
import { FormulaireBien } from "@/components/biens/formulaire-bien";

export const metadata: Metadata = { title: "Ajouter un bien — Mes biens" };

export default function PageNouveauBien() {
  return (
    <div>
      <EnTete
        retour={{ href: "/app", libelle: "Patrimoine" }}
        titre="Ajouter un bien"
        detail="Seul le nom est obligatoire."
      />
      <FormulaireBien jour={aujourdhui()} />
    </div>
  );
}
