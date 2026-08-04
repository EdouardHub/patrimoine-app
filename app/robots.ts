import type { MetadataRoute } from "next";
import { urlAbsolue } from "@/lib/site";

/*
  robots.txt (convention App Router : app/robots.ts → /robots.txt).

  Tout le public est indexable (landing, simulateur, guides, pages légales).
  Seul l'espace connecté est fermé : "/app" couvre le tableau de bord lui-même,
  "/app/" ses sous-pages (biens, foyer, fiscal, déclaration) — données
  personnelles derrière authentification, aucun intérêt pour un moteur.
*/
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/app", "/app/"],
    },
    sitemap: urlAbsolue("/sitemap.xml"),
  };
}
