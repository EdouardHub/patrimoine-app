import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MAQUETTE_GUIDE } from "@/components/etabli/maquettes";
import { PagePublique } from "@/components/etabli/page-publique";
import { Socle } from "@/components/etabli/socle";
import { CATEGORIES, guidesDeCategorie } from "@/lib/guides/contenu";

export const metadata: Metadata = {
  title:
    "Guides : fiscalité et location de parkings, garages et box (2026) — Mes biens",
  description:
    "Guides pratiques et sourcés, rangés par type de bien : fiscalité 2026, micro-foncier ou réel, déclaration des loyers, plus-value à la revente, bail et charges.",
};

export default function PageGuides() {
  return (
    <PagePublique>
      <h1 className="titre entre max-w-[17ch] text-[clamp(2.1rem,4.6vw,4rem)]">
        Les guides, type de bien par type de bien
      </h1>
      <p
        className="entre mt-5 max-w-[44rem] text-lg text-muted-foreground"
        style={{ "--i": 1 } as React.CSSProperties}
      >
        Des règles vérifiées et sourcées (BOFiP, impots.gouv.fr,
        service-public.fr), expliquées clairement. Mis à jour à chaque loi de
        finances.
      </p>

      <ul className="mt-6 grid gap-x-12 sm:grid-cols-2">
        {CATEGORIES.map((c, i) => {
          const n = guidesDeCategorie(c.slug).length;
          const maquette = MAQUETTE_GUIDE[c.slug];
          return (
            <li
              key={c.slug}
              className="group relative grid grid-cols-[8.5rem_minmax(0,1fr)] items-end gap-x-6 border-b border-border py-8 sm:grid-cols-[11rem_minmax(0,1fr)]"
            >
              <div
                className={
                  maquette.h > maquette.l ? "mx-auto w-[78%]" : undefined
                }
              >
                <Socle
                  maquette={maquette}
                  reserve
                  rang={i}
                  priorite
                  tailles="180px"
                  classeMaquette="transition-transform duration-300 ease-(--ease-pose) group-hover:-translate-y-[7%]"
                />
              </div>
              <div className="min-w-0 self-center">
                <h2 className="titre text-[clamp(1.25rem,2.1vw,1.7rem)]">
                  <Link
                    href={`/guides/${c.slug}`}
                    className="underline-offset-[0.2em] group-hover:underline after:absolute after:inset-0"
                  >
                    {c.nom}
                  </Link>
                </h2>
                <p className="mt-2.5 leading-relaxed text-muted-foreground">
                  {c.description}
                </p>
                <p className="mt-3 inline-flex items-center gap-2 font-semibold">
                  {n} guide{n > 1 ? "s" : ""}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4.5 transition-transform group-hover:translate-x-1"
                  />
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="legende mt-10 max-w-[70ch] text-muted-foreground">
        Contenus informatifs fondés sur les règles fiscales 2026, ne
        constituant pas un conseil fiscal ou juridique personnalisé.
      </p>
    </PagePublique>
  );
}
