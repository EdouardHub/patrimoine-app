/** Un montant en toutes lettres, comme l'attendent un bail ou un acte de caution. */

const UNITES = [
  "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
  "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept",
  "dix-huit", "dix-neuf",
];
const DIZAINES = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];

function sousCent(n: number, final: boolean): string {
  if (n < 20) return UNITES[n];
  if (n < 70 || n === 71) {
    if (n === 71) return "soixante et onze";
    const u = n % 10;
    const d = DIZAINES[Math.floor(n / 10)];
    return u === 0 ? d : u === 1 ? `${d} et un` : `${d}-${UNITES[u]}`;
  }
  if (n < 80) return `soixante-${UNITES[n - 60]}`;
  if (n === 80) return final ? "quatre-vingts" : "quatre-vingt";
  return `quatre-vingt-${UNITES[n - 80]}`;
}

/** « final » : rien ne suit, « cent » et « quatre-vingt » prennent leur s. */
function sousMille(n: number, final: boolean): string {
  const c = Math.floor(n / 100);
  const r = n % 100;
  const cent = c === 0 ? "" : c === 1 ? "cent" : `${UNITES[c]} cent${r === 0 && final ? "s" : ""}`;
  return [cent, r || !c ? sousCent(r, final) : ""].filter(Boolean).join(" ");
}

/** Entier de 0 à 999 999 999. */
export function enLettres(n: number): string {
  if (n < 1000) return sousMille(n, true);
  const millions = Math.floor(n / 1_000_000);
  const milliers = Math.floor((n % 1_000_000) / 1000);
  const reste = n % 1000;
  return [
    millions && `${sousMille(millions, true)} million${millions > 1 ? "s" : ""}`,
    // Devant « mille », qui est un nombre, « cent » et « vingt » restent invariables.
    milliers && (milliers === 1 ? "mille" : `${sousMille(milliers, false)} mille`),
    reste && sousMille(reste, true),
  ]
    .filter(Boolean)
    .join(" ");
}

export function eurosEnLettres(montant: number): string {
  const total = Math.round(montant * 100);
  const euros = Math.floor(total / 100);
  const centimes = total % 100;
  // « un million d'euros », mais « un million cent euros ».
  const de = euros >= 1_000_000 && euros % 1_000_000 === 0 ? " d'" : " ";
  return [
    `${enLettres(euros)}${de}euro${euros > 1 ? "s" : ""}`,
    centimes && `${enLettres(centimes)} centime${centimes > 1 ? "s" : ""}`,
  ]
    .filter(Boolean)
    .join(" et ");
}
