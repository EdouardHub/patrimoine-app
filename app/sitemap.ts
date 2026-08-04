import type { MetadataRoute } from "next";
import { CATEGORIES, GUIDES, cheminGuide } from "@/lib/guides/contenu";
import { urlAbsolue } from "@/lib/site";

/*
  Sitemap des pages publiques (convention App Router : app/sitemap.ts → /sitemap.xml).

  Règle : les pages de guides et de catégories ne sont jamais écrites à la main,
  elles sont dérivées du registre lib/guides/contenu.tsx. Un guide ajouté au
  registre entre donc dans le sitemap sans intervention, sans risque de dérive.

  Volontairement absents :
  - /app et tout l'espace connecté /app/* : contenu privé derrière authentification
    (également interdit dans app/robots.ts) ;
  - /connexion et /inscription : aucune valeur d'indexation ;
  - /premium : page d'offre en phase fake-door, pas une page de contenu.

  Les URLs doivent être absolues : Next ne leur applique pas metadataBase, le
  sitemap est généré hors du rendu des pages. D'où urlAbsolue() (lib/site.ts).
*/

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/**
 * Convertit le champ `majLe` du registre ("8 juillet 2026") en date.
 * Renvoie undefined si le format n'est pas reconnu : mieux vaut un sitemap sans
 * <lastmod> qu'un <lastmod> faux, que les moteurs finissent par ignorer.
 */
function dateDeMaj(majLe: string): Date | undefined {
  const parties = majLe
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?:er)?\s+(.+)\s+(\d{4})$/);
  if (!parties) return undefined;

  const jour = Number(parties[1]);
  const mois = MOIS.indexOf(parties[2]);
  const annee = Number(parties[3]);
  if (mois === -1) return undefined;

  return new Date(Date.UTC(annee, mois, jour));
}

export default function sitemap(): MetadataRoute.Sitemap {
  // Pages fixes : pas de date de mise à jour fiable côté code, on n'en invente pas.
  const pagesFixes: MetadataRoute.Sitemap = [
    { url: urlAbsolue("/"), changeFrequency: "monthly", priority: 1 },
    { url: urlAbsolue("/simulateur"), changeFrequency: "monthly", priority: 0.9 },
    { url: urlAbsolue("/guides"), changeFrequency: "monthly", priority: 0.8 },
    {
      url: urlAbsolue("/mentions-legales"),
      changeFrequency: "yearly",
      priority: 0.1,
    },
    {
      url: urlAbsolue("/confidentialite"),
      changeFrequency: "yearly",
      priority: 0.1,
    },
  ];

  const pagesCategories: MetadataRoute.Sitemap = CATEGORIES.map((categorie) => ({
    url: urlAbsolue(`/guides/${categorie.slug}`),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const pagesGuides: MetadataRoute.Sitemap = GUIDES.map((guide) => ({
    url: urlAbsolue(cheminGuide(guide)),
    lastModified: dateDeMaj(guide.majLe),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...pagesFixes, ...pagesCategories, ...pagesGuides];
}
