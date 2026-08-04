import type { MetadataRoute } from "next";
import { urlAbsolue } from "@/lib/site";

/*
  robots.txt (convention App Router : app/robots.ts → /robots.txt).

  Seul l'espace connecté est fermé : données personnelles derrière
  authentification, aucun intérêt pour un moteur. Tout le reste (landing,
  simulateur, guides, pages légales) est indexable — c'est la règle par
  défaut d'un robots.txt : ce qui n'est pas interdit est autorisé.

  Deux pièges de syntaxe, évités ici (RFC 9309 § 2.2.2 et 2.2.3) :

  1. Un motif de Disallow est un PRÉFIXE, jamais un chemin exact. « /app »
     seul interdirait aussi /apple-icon.png (référencé dans le <head> de
     toutes les pages) et tout /appartement*, or « appartement » est une des
     4 catégories de guides, donc du trafic d'acquisition. D'où « /app$ » :
     le « $ » ancre la fin du motif et ne bloque que /app exactement.
     « /app/ » couvre la racine de l'espace connecté et ses sous-pages.
  2. Pas de « Allow: / » global : redondant avec la règle par défaut, et sur
     les parseurs « premier match gagne » il annule le Disallow qui suit,
     rouvrant l'espace connecté aux crawlers.

  Le comportement attendu est encodé dans lib/__tests__/robots.test.ts.
*/
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: ["/app$", "/app/"],
    },
    sitemap: urlAbsolue("/sitemap.xml"),
  };
}
