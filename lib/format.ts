/** Formatage et parsing des nombres à la française. */

/** L'espace fine des milliers disparaît dans les titres larges : espace insécable. */
export function espacer(texte: string): string {
  return texte.replace(/\u202f/g, "\u00a0");
}

/**
 * Typographie des textes du moteur, à l'affichage : un montant ne se coupe pas
 * en fin de ligne (« 15 000 € », « 30 % », « 3 ans »), ni une ponctuation double.
 */
export function insecables(texte: string): string {
  return espacer(texte)
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0")
    .replace(/(\d) (?=€|%|m²|(?:ans?|mois|jours)\b)/g, "$1\u00a0")
    .replace(/« /g, "«\u00a0")
    .replace(/ »/g, "\u00a0»")
    .replace(/(\S) (?=[:;?!](?:\s|$))/g, "$1\u00a0");
}

export function formatEuros(
  valeur: number,
  options: { decimales?: number; signe?: boolean } = {}
): string {
  const { decimales = 0, signe = false } = options;
  const texte = espacer(
    new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    }).format(Number(valeur.toFixed(decimales)) || 0) // jamais « −0 € »
  );
  // Le vrai signe moins : même chasse que les chiffres.
  return signe && valeur > 0 ? `+${texte}` : texte.replace("-", "\u2212");
}

export function formatPourcent(valeur: number, decimales = 1): string {
  return `${valeur.toLocaleString("fr-FR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })} %`;
}

/** « 12 avril 2019 ». UTC : une date sans heure ne doit pas glisser d'un jour. */
export function formatDate(iso: string): string {
  return new Date(iso)
    .toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(/^1(?=\s)/, "1er");
}

/** « 12/04/2019 », pour les tableaux. */
export function formatDateCourte(iso: string): string {
  return iso.slice(0, 10).split("-").reverse().join("/");
}

/** « 12 avr. », quand l'année va de soi. */
export function formatJour(iso: string): string {
  return new Date(iso)
    .toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replace(/^1(?=\s)/, "1er");
}

/** « novembre 2026 » */
export function formatMois(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** « nov. 2026 » */
export function formatMoisCourt(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Parse une saisie de montant à la française ("12 500,50" -> 12500.5).
 * Retourne null si vide, NaN si invalide (à distinguer pour la validation).
 */
export function parseMontant(saisie: string): number | null {
  const nettoye = saisie.replace(/[\s €]/g, "").replace(",", ".");
  if (nettoye === "") return null;
  const nombre = Number(nettoye);
  return Number.isFinite(nombre) ? nombre : NaN;
}
