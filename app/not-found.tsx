import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { BarrePublique } from "@/components/etabli/barre-publique";
import { Lot } from "@/components/etabli/socle";
import { LienVerre } from "@/components/etabli/verre";

export const metadata: Metadata = { title: "Page introuvable — Mes biens" };

export default function PageIntrouvable() {
  return (
    <>
      <BarrePublique />
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 pt-32 pb-20 sm:px-8 lg:grid-cols-2">
        <div>
          <h1 className="titre text-[clamp(2.4rem,5vw,4.4rem)]">
            Ce lot est vide.
          </h1>
          <p className="mt-5 max-w-[30rem] text-lg text-muted-foreground">
            La page demandée n&apos;existe pas, ou plus. Le bien a peut-être
            été supprimé.
          </p>
          <div className="mt-8">
            <LienVerre href="/" icone={<ArrowRight />}>
              Revenir à l&apos;accueil
            </LienVerre>
          </div>
        </div>
        <div className="relative aspect-[1/0.577] w-full max-w-[34rem]">
          <Lot vide />
        </div>
      </main>
    </>
  );
}
