import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Retour } from "@/components/app/en-tete";
import { MAQUETTE_GUIDE } from "@/components/etabli/maquettes";
import { Feuille } from "@/components/etabli/matieres";
import { PagePublique } from "@/components/etabli/page-publique";
import { Socle } from "@/components/etabli/socle";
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
    title: `Guides ${cat.nom.toLowerCase()} : fiscalité et location (2026) — Mes biens`,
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

  const maquette = MAQUETTE_GUIDE[cat.slug];

  return (
    <PagePublique>
      <Retour href="/guides" libelle="Tous les guides" />

      <div className="grid items-end gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h1 className="titre entre text-[clamp(1.9rem,3.8vw,3.1rem)]">
            {cat.nom}
          </h1>
          <p
            className="entre mt-4 max-w-[34rem] text-lg text-muted-foreground"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            {cat.description}
          </p>
          <div
            className={
              maquette.h > maquette.l
                ? "mt-4 max-w-[11rem] lg:mx-auto lg:max-w-[17rem]"
                : "mt-6 max-w-[14rem] lg:max-w-[23rem]"
            }
          >
            <Socle
              maquette={maquette}
              reserve
              rang={1}
              priorite
              tailles="(min-width: 1024px) 380px, 220px"
            />
          </div>
        </div>

        <Feuille className="sm:px-9 sm:py-5">
          <ul className="divide-y divide-border">
            {guides.map((guide) => (
              <li key={guide.slug} className="group relative py-6">
                <h2 className="text-xl leading-snug font-bold">
                  <Link
                    href={cheminGuide(guide)}
                    className="underline-offset-4 group-hover:underline after:absolute after:inset-0"
                  >
                    {guide.titre}
                  </Link>
                </h2>
                <p className="mt-2 flex items-end justify-between gap-6 leading-relaxed text-muted-foreground">
                  <span className="max-w-[58ch]">{guide.description}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="mb-1 size-5 flex-none text-foreground transition-transform group-hover:translate-x-1"
                  />
                </p>
              </li>
            ))}
          </ul>
        </Feuille>
      </div>

      <p className="legende mt-10 max-w-[70ch] text-muted-foreground">
        Contenus informatifs fondés sur les règles fiscales 2026, ne
        constituant pas un conseil fiscal ou juridique personnalisé.
      </p>
    </PagePublique>
  );
}
