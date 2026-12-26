/*
  Un seul point de vérité pour l'URL publique du site.

  Utilisée par : metadataBase (app/layout.tsx, qui rend absolues les images de
  partage), app/sitemap.ts et app/robots.ts. Le jour où le domaine définitif
  remplace l'URL Vercel, une seule ligne change ici.
*/
export const URL_SITE = "https://patrimoine-app-opal.vercel.app";

/** Où joindre l'éditeur : les pages légales y renvoient. */
export const URL_CONTACT = "https://github.com/EdouardHub";

/** Chemin interne ("/guides") → URL absolue, telle qu'attendue dans un sitemap. */
export function urlAbsolue(chemin: string): string {
  return new URL(chemin, URL_SITE).toString();
}
