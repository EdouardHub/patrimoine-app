import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";
import {
  CATEGORIES,
  categorieParSlug,
  guidesDeCategorie,
  cheminGuide,
} from "@/lib/guides/contenu";

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ categorie: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorie: string }>;
}): Promise<Metadata> {
  const { categorie } = await params;
  const cat = categorieParSlug(categorie);
  if (!cat) return {};
  return {
    title: `Guides ${cat.nom.toLowerCase()} : fiscalité et location (2026) — Mes biens`,
    description: cat.description,
  };
}

export default async function PageCategorieGuides({
  params,
}: {
  params: Promise<{ categorie: string }>;
}) {
  const { categorie } = await params;
  const cat = categorieParSlug(categorie);
  if (!cat) notFound();
  const guides = guidesDeCategorie(cat.slug);

  return (
    <>
      <ScrollNavbar />
      <main className="flex-1 pt-16">
        <section className="mx-auto max-w-5xl px-4 pt-14 pb-20 sm:px-6">
          <Link
            href="/guides"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Tous les guides
          </Link>
          <h1 className="mt-5 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Guides {cat.nom}
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            {cat.description}
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {guides.map((guide) => (
              <Link
                key={guide.slug}
                href={cheminGuide(guide)}
                className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-colors hover:border-white/20"
              >
                <span className="inline-flex w-fit rounded-lg bg-white/5 p-2 text-zinc-400">
                  <BookOpen className="h-4 w-4" />
                </span>
                <h2 className="mt-4 text-base font-semibold group-hover:text-white">
                  {guide.titre}
                </h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {guide.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                  Lire le guide
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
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
