import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Retour } from "@/components/app/en-tete";
import { MAQUETTE_GUIDE } from "@/components/etabli/maquettes";
import { Feuille } from "@/components/etabli/matieres";
import { PagePublique } from "@/components/etabli/page-publique";
import { Socle } from "@/components/etabli/socle";
import { LienVerre } from "@/components/etabli/verre";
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

  const maquette = MAQUETTE_GUIDE[guide.categorie];

  return (
    <PagePublique>
      <Retour
        href={`/guides/${guide.categorie}`}
        libelle={`Guides ${cat?.nom ?? ""}`}
      />

      <header className="flex items-end justify-between gap-x-12">
        <div className="min-w-0">
          <h1 className="titre entre max-w-[24ch] text-[clamp(1.8rem,3.7vw,3.1rem)]">
            {guide.titre}
          </h1>
          <p
            className="entre mt-4 text-muted-foreground"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            Mis à jour le {guide.majLe}, règles fiscales 2026.
          </p>
        </div>
        <div
          className={
            maquette.h > maquette.l
              ? "w-32 flex-none max-md:hidden"
              : "w-48 flex-none max-md:hidden"
          }
        >
          <Socle maquette={maquette} reserve priorite tailles="200px" />
        </div>
      </header>

      <div className="mt-9 grid gap-x-12 gap-y-6 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        {/* Sommaire */}
        <nav
          aria-label="Sommaire"
          className="lg:sticky lg:top-28 lg:self-start"
        >
          <h2 className="font-bold">Au sommaire</h2>
          <ol className="mt-2 border-l-[1.5px] border-border">
            {guide.sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="-ml-[1.5px] flex min-h-11 items-center border-l-[3px] border-transparent py-1.5 pl-4 leading-snug text-muted-foreground transition-colors hover:border-cutter hover:text-foreground"
                >
                  {section.titre}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0">
          <Feuille as="article" className="redaction !max-w-none sm:px-12 sm:py-11">
            <div className="max-w-[44rem]">
              {guide.sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-28 [&:first-child>h2]:mt-0"
                >
                  <h2>{section.titre}</h2>
                  {section.contenu}
                </section>
              ))}
              <p className="source mt-12 border-t border-border pt-5">
                Contenu informatif fondé sur les règles fiscales 2026, ne
                constituant pas un conseil fiscal ou juridique personnalisé.
                Sources citées dans le texte : BOFiP, impots.gouv.fr,
                service-public.fr.
              </p>
            </div>
          </Feuille>

          {/* Vers le simulateur */}
          <section className="a-decouper mt-9 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 p-6 sm:p-9">
            <div className="max-w-[32rem]">
              <h2 className="titre text-[clamp(1.4rem,2.4vw,2rem)]">
                Appliquez ces règles à votre cas
              </h2>
              <p className="mt-2.5 text-muted-foreground">
                Rentabilité nette après impôts et comparaison des deux régimes,
                sur vos chiffres. Sans inscription.
              </p>
            </div>
            <LienVerre href="/simulateur" icone={<ArrowRight />}>
              Ouvrir le simulateur
            </LienVerre>
          </section>

          {/* Autres guides */}
          <section className="mt-10">
            <h2 className="text-xl font-bold">À lire ensuite</h2>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {autresGuides.map((g) => (
                <li key={`${g.categorie}-${g.slug}`}>
                  <Link
                    href={cheminGuide(g)}
                    className="group flex min-h-14 items-center justify-between gap-4 py-3 text-lg font-semibold underline-offset-4 hover:underline"
                  >
                    {g.titreCourt}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-5 flex-none transition-transform group-hover:translate-x-1"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </PagePublique>
  );
}
