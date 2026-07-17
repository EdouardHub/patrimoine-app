import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  SquareParking,
  Warehouse,
  Building2,
  Sofa,
  BookOpen,
} from "lucide-react";
import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";
import { CATEGORIES, guidesDeCategorie } from "@/lib/guides/contenu";

export const metadata: Metadata = {
  title:
    "Guides : fiscalité et location de parkings, garages et box (2026) — Mes biens",
  description:
    "Guides pratiques et sourcés, rangés par type de bien : fiscalité 2026, micro-foncier ou réel, déclaration des loyers, plus-value à la revente, bail et charges.",
};

const ICONES: Record<string, React.ReactNode> = {
  parking: <SquareParking className="h-5 w-5" />,
  "garage-box": <Warehouse className="h-5 w-5" />,
  appartement: <Building2 className="h-5 w-5" />,
  meuble: <Sofa className="h-5 w-5" />,
};

export default function PageGuides() {
  return (
    <>
      <ScrollNavbar />
      <main className="flex-1 pt-16">
        <section className="mx-auto max-w-5xl px-4 pt-14 pb-20 sm:px-6">
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Les guides, type de bien par type de bien
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Des règles vérifiées et sourcées (BOFiP, impots.gouv.fr,
            service-public.fr), expliquées clairement et rangées par type de
            bien. Mis à jour à chaque loi de finances.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {CATEGORIES.map((categorie) => {
              const guides = guidesDeCategorie(categorie.slug);
              return (
                <Link
                  key={categorie.slug}
                  href={`/guides/${categorie.slug}`}
                  className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-colors hover:border-white/20"
                >
                  <span className="inline-flex w-fit rounded-lg bg-white/5 p-2.5 text-zinc-400">
                    {ICONES[categorie.slug] ?? <BookOpen className="h-5 w-5" />}
                  </span>
                  <h2 className="mt-4 text-xl font-semibold group-hover:text-white">
                    {categorie.nom}
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {categorie.description}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                    {guides.length} guide{guides.length > 1 ? "s" : ""}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>

          <p className="mt-10 text-xs text-muted-foreground">
            Contenus informatifs fondés sur les règles fiscales 2026, ne
            constituant pas un conseil fiscal ou juridique personnalisé.
          </p>
        </section>
        <Footer />
      </main>
    </>
  );
}
