/** Formatage et parsing des nombres à la française. */

export function formatEuros(
  valeur: number,
  options: { decimales?: number; signe?: boolean } = {}
): string {
  const { decimales = 0, signe = false } = options;
  const texte = new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valeur);
  return signe && valeur > 0 ? `+${texte}` : texte;
}

export function formatPourcent(valeur: number, decimales = 1): string {
  return `${valeur.toLocaleString("fr-FR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })} %`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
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
