import { describe, it, expect } from "vitest";
import robots from "../../app/robots";
import { URL_SITE } from "../site";

/*
  Ce que ce test verrouille : le robots.txt servi ne doit fermer QUE l'espace
  connecté. Un motif de Disallow est un préfixe (RFC 9309 § 2.2.2), donc un
  « /app » naïf bloquerait aussi /apple-icon.png et tout /appartement* —
  « appartement » étant une des 4 catégories de guides, c'est-à-dire du trafic
  d'acquisition. Régression silencieuse et coûteuse : on l'encode.

  Le fichier vit sous lib/ parce que la config vitest ne collecte les tests que
  sous lib/. app/robots.ts n'importe de Next qu'un type, effacé à la
  compilation : il tourne donc en environnement node, sans rendu React.
*/

const config = robots();
const regles = Array.isArray(config.rules) ? config.rules[0] : config.rules;

function enTableau(valeur: string | string[] | undefined): string[] {
  if (!valeur) return [];
  return Array.isArray(valeur) ? valeur : [valeur];
}

const INTERDITS = enTableau(regles.disallow);
const AUTORISES = enTableau(regles.allow);

/**
 * Traduit un motif de robots.txt en expression régulière (RFC 9309 § 2.2.3) :
 * « * » vaut n'importe quelle suite de caractères, « $ » ancre la fin du motif,
 * et à défaut le motif s'applique comme un simple préfixe.
 */
function motifEnRegex(motif: string): RegExp {
  const ancre = motif.endsWith("$");
  const corps = ancre ? motif.slice(0, -1) : motif;
  const echappe = corps
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${echappe}${ancre ? "$" : ""}`);
}

/** Longueur servant à l'arbitrage « le motif le plus spécifique gagne ». */
function specificite(motif: string): number {
  return motif.endsWith("$") ? motif.length - 1 : motif.length;
}

/**
 * Verdict d'un crawler conforme RFC 9309 § 2.2.2 : le motif le plus spécifique
 * l'emporte, Allow gagne à égalité, et ce qui n'est pas interdit est autorisé.
 */
function estAutorise(chemin: string): boolean {
  const plusSpecifique = (motifs: string[]) =>
    motifs
      .filter((motif) => motifEnRegex(motif).test(chemin))
      .reduce((max, motif) => Math.max(max, specificite(motif)), -1);

  return plusSpecifique(AUTORISES) >= plusSpecifique(INTERDITS);
}

describe("robots.txt — espace connecté fermé", () => {
  it("interdit /app, /app/ et les sous-pages de l'espace connecté", () => {
    expect(estAutorise("/app")).toBe(false);
    expect(estAutorise("/app/")).toBe(false);
    expect(estAutorise("/app/biens")).toBe(false);
    expect(estAutorise("/app/biens/12/declaration")).toBe(false);
    expect(estAutorise("/app/fiscal")).toBe(false);
  });
});

describe("robots.txt — le public reste indexable", () => {
  it("n'attrape pas les chemins qui commencent par « app » sans en être", () => {
    // Référencé dans le <head> de toutes les pages (app/apple-icon.png).
    expect(estAutorise("/apple-icon.png")).toBe(true);
    // « appartement » est une des 4 catégories de guides.
    expect(estAutorise("/guides/appartement")).toBe(true);
    expect(
      estAutorise("/guides/appartement/fiscalite-appartement-nu-2026")
    ).toBe(true);
    expect(estAutorise("/appartement")).toBe(true);
  });

  it("laisse passer la landing, le simulateur, les guides et le sitemap", () => {
    expect(estAutorise("/")).toBe(true);
    expect(estAutorise("/simulateur")).toBe(true);
    expect(estAutorise("/guides")).toBe(true);
    expect(estAutorise("/guides/parking/fiscalite-parking-2026")).toBe(true);
    expect(estAutorise("/mentions-legales")).toBe(true);
    expect(estAutorise("/sitemap.xml")).toBe(true);
  });

  it("n'écrit aucun « Allow: / » global, qui annulerait le Disallow sur les parseurs « premier match gagne »", () => {
    expect(AUTORISES).toEqual([]);
  });
});

describe("robots.txt — déclaration du sitemap", () => {
  it("référence l'URL absolue du sitemap, sur le domaine de metadataBase", () => {
    expect(config.sitemap).toBe(`${URL_SITE}/sitemap.xml`);
  });

  it("s'applique à tous les robots", () => {
    expect(regles.userAgent).toBe("*");
  });
});
