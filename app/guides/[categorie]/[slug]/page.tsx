import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Calculator } from "lucide-react";
import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";
import {
  GUIDES,
  guideParSlug,
  categorieParSlug,
  cheminGuide,
} from "@/lib/guides/contenu";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ categorie: g.categorie, slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorie: string; slug: string }>;
}): Promise<Metadata> {
  const { categorie, slug } = await params;
  const guide = guideParSlug(categorie, slug);
  if (!guide) return {};
  return {
    title: `${guide.titre} — Mes biens`,
    description: guide.description,
  };
}

export default async function PageGuide({
  params,
}: {
  params: Promise<{ categorie: string; slug: string }>;
}) {
  const { categorie, slug } = await params;
  const guide = guideParSlug(categorie, slug);
  if (!guide) notFound();
  const cat = categorieParSlug(guide.categorie);

  // À lire ensuite : d'abord la même catégorie, puis le reste
  const autresGuides = [
    ...GUIDES.filter(
      (g) => g.categorie === guide.categorie && g.slug !== guide.slug
    ),
    ...GUIDES.filter((g) => g.categorie !== guide.categorie),
  ].slice(0, 3);

  return (
    <>
      <ScrollNavbar />
      <main className="flex-1 pt-16">
        <article className="mx-auto max-w-3xl px-4 pt-14 pb-16 sm:px-6">
          <Link
            href={`/guides/${guide.categorie}`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Guides {cat?.nom ?? ""}
          </Link>

          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {guide.titre}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Mis à jour le {guide.majLe} · règles fiscales 2026
          </p>

          {/* Sommaire */}
          <nav
            aria-label="Sommaire"
            className="mt-8 rounded-xl border border-border bg-card p-5"
          >
            <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
              Au sommaire
            </h2>
            <ol className="mt-3 space-y-1.5">
              {guide.sections.map((section, i) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {i + 1}. {section.titre}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* Sections */}
          {guide.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="mt-10 scroll-mt-24"
            >
              <h2 className="text-xl font-semibold tracking-tight">
                {section.titre}
              </h2>
              {section.contenu}
            </section>
          ))}

          {/* CTA simulateur */}
          <div className="mt-12 rounded-2xl border border-secondary/20 bg-secondary/5 p-6">
            <h2 className="text-base font-semibold">
              Appliquez ces règles à votre cas
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Le simulateur calcule la rentabilité d&apos;un parking,
              d&apos;un garage ou d&apos;un box, nette après impôts, avec le
              régime fiscal le plus avantageux pour votre situation. Gratuit,
              sans inscription.
            </p>
            <Link
              href="/simulateur"
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
            >
              <Calculator className="h-4 w-4" />
              Ouvrir le simulateur
            </Link>
          </div>

          {/* Autres guides */}
          <div className="mt-12">
            <h2 className="text-sm font-semibold">À lire ensuite</h2>
            <ul className="mt-3 space-y-2">
              {autresGuides.map((g) => (
                <li key={`${g.categorie}-${g.slug}`}>
                  <Link
                    href={cheminGuide(g)}
                    className="group flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3 text-sm transition-colors hover:border-white/20"
                  >
                    {g.titreCourt}
                    <ArrowRight className="h-3.5 w-3.5 text-zinc-500 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-10 text-xs text-muted-foreground">
            Contenu informatif fondé sur les règles fiscales 2026, ne
            constituant pas un conseil fiscal ou juridique personnalisé.
            Sources citées dans le texte : BOFiP, impots.gouv.fr,
            service-public.fr.
          </p>
        </article>
        <Footer />
      </main>
    </>
  );
}
