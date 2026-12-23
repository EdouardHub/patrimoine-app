/* Dates du suivi : des chaînes « AAAA-MM-JJ », comparables telles quelles, sans fuseau. */

/** La date du jour en France, quel que soit le fuseau du serveur. */
export function aujourdhui(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function anneeDe(iso: string): number {
  return Number(iso.slice(0, 4));
}

export function moisDe(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

const deux = (n: number) => String(n).padStart(2, "0");

function dernierJour(annee: number, mois: number): number {
  return new Date(Date.UTC(annee, mois, 0)).getUTCDate();
}

/** Décale de n mois ; le 31 devient le dernier jour du mois d'arrivée. */
export function ajouterMois(iso: string, n: number): string {
  const [a, m, j] = iso.split("-").map(Number);
  const rang = a * 12 + (m - 1) + n;
  const annee = Math.floor(rang / 12);
  const mois = (rang % 12) + 1;
  return `${annee}-${deux(mois)}-${deux(Math.min(j, dernierJour(annee, mois)))}`;
}

/** Nombre d'années révolues entre deux dates. */
export function anneesRevolues(debut: string, fin: string): number {
  const ecart = anneeDe(fin) - anneeDe(debut);
  return Math.max(0, fin.slice(5) < debut.slice(5) ? ecart - 1 : ecart);
}

/** Les douze premiers du mois d'une année. */
export function moisDeLAnnee(annee: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${annee}-${deux(i + 1)}-01`);
}

/** Décale de n jours. */
export function ajouterJours(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Nombre de jours d'une date à l'autre, négatif si la seconde précède. */
export function ecartJours(de: string, a: string): number {
  return Math.round(
    (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000
  );
}

/** 0 pour lundi, 6 pour dimanche. */
export function rangSemaine(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function dateValide(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [a, m, j] = v.split("-").map(Number);
  return a >= 1900 && a <= 2200 && m >= 1 && m <= 12 && j >= 1 && j <= dernierJour(a, m);
}
