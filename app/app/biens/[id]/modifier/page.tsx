import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lireDossier } from "@/lib/donnees";
import { EnTete } from "@/components/app/en-tete";
import { BoutonSupprimer } from "@/components/biens/bouton-supprimer";
import { aujourdhui } from "@/lib/dates";
import { FormulaireBien } from "@/components/biens/formulaire-bien";

export const metadata: Metadata = { title: "Modifier un bien — Mes biens" };

export default async function PageModifierBien({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { biens }] = await Promise.all([params, lireDossier()]);
  const bien = biens.find((b) => b.id === id);
  if (!bien) notFound();
  const nom = bien.nom ?? "Sans nom";
  return (
    <div>
      <EnTete
        retour={{ href: `/app/biens/${bien.id}`, libelle: nom }}
        titre={`Modifier ${nom}`}
        actions={<BoutonSupprimer bienId={bien.id} nom={nom} />}
      />
      <FormulaireBien key={bien.updated_at} bien={bien} jour={aujourdhui()} />
    </div>
  );
}
