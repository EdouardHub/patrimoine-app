import type { Metadata } from "next";
import { MAQUETTES, type MaquetteId } from "@/components/etabli/maquettes";
import { PagePublique } from "@/components/etabli/page-publique";
import { SimulateurAchat } from "@/components/simulateur/simulateur-achat";

export const metadata: Metadata = {
  title: "Simulateur d'achat locatif 2026 : parking, garage, box, appartement",
  description:
    "Première année d'un achat locatif : loyers, vacance, charges, intérêts, impôt au micro et au réel, capital remboursé et trésorerie. Sans compte, rien n'est envoyé.",
};

export default async function PageSimulateur({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { type } = await searchParams;
  const depart: MaquetteId =
    typeof type === "string" && Object.hasOwn(MAQUETTES, type)
      ? (type as MaquetteId)
      : "parking";

  return (
    <PagePublique>
      <h1 className="titre max-w-[22ch] text-[clamp(1.9rem,3.6vw,3rem)]">
        Simuler un achat
      </h1>
      <p className="mt-4 max-w-[44rem] text-lg text-muted-foreground">
        La première année pleine, au micro et au réel. Le calcul se fait dans
        votre navigateur, rien n&apos;est envoyé.
      </p>
      <div className="mt-8">
        <SimulateurAchat key={depart} depart={depart} />
      </div>
    </PagePublique>
  );
}
