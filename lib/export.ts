import type { Bien, Suivi } from "./types";
import { anneeDe } from "./dates";
import { formatDateCourte } from "./format";
import { LIBELLE_NATURE, loyerHorsCharges, pretDe } from "./suivi";

/*
  Le journal d'une année en CSV : une ligne par mouvement, recettes positives,
  dépenses négatives. Point-virgule, virgule décimale et marque d'ordre : ce
  qu'attend un tableur réglé en français.
*/

/** Un texte qui commence comme une formule serait exécuté par le tableur. */
function texte(v: string): string {
  const sur = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
}

const nombre = (v: number) => (Math.round(v * 100) / 100).toFixed(2).replace(".", ",");

export function journalCsv(
  biens: Bien[],
  suivi: Suivi,
  annee: number,
  jour: string
): string {
  const noms = new Map(biens.map((b) => [b.id, b.nom ?? "Sans nom"]));
  const lignes: {
    date: string;
    bien: string;
    poste: string;
    libelle: string;
    montant: number;
    chantier?: string | null;
    fournisseur?: string | null;
  }[] = [];

  for (const l of suivi.loyers) {
    // Comme à la déclaration : l'année où l'argent arrive.
    const date = l.recu_le ?? l.mois;
    if (anneeDe(date) !== annee || l.recu === 0) continue;
    const bien = noms.get(l.bien_id) ?? "";
    const loyer = loyerHorsCharges(l);
    const libelle = `Loyer de ${l.mois.slice(5, 7)}/${l.mois.slice(0, 4)}`;
    lignes.push({ date, bien, poste: "Loyer hors charges", libelle, montant: loyer });
    if (l.recu > loyer) {
      lignes.push({
        date,
        bien,
        poste: "Provisions pour charges",
        libelle,
        montant: l.recu - loyer,
      });
    }
  }
  for (const d of suivi.depenses) {
    if (anneeDe(d.date) !== annee) continue;
    lignes.push({
      date: d.date,
      bien: noms.get(d.bien_id) ?? "",
      poste: LIBELLE_NATURE[d.nature],
      libelle: d.libelle ?? "",
      montant: -d.montant,
      chantier: d.chantier,
      fournisseur: d.fournisseur,
    });
  }
  for (const b of biens) {
    const assurance = (b.credit_assurance_annuelle ?? 0) / 12;
    for (const e of pretDe(b)?.echeances ?? []) {
      if (anneeDe(e.date) !== annee || e.date > jour) continue;
      const commun = { date: e.date, bien: noms.get(b.id)!, libelle: "Échéance calculée" };
      lignes.push({ ...commun, poste: "Intérêts d'emprunt", montant: -e.interets });
      lignes.push({ ...commun, poste: "Capital remboursé", montant: -e.capital });
      if (assurance > 0) {
        lignes.push({ ...commun, poste: "Assurance emprunteur", montant: -assurance });
      }
    }
  }

  lignes.sort((a, b) => a.date.localeCompare(b.date) || a.bien.localeCompare(b.bien, "fr"));
  return (
    "\ufeff" +
    [
      "Date;Bien;Poste;Libellé;Chantier;Entreprise;Montant",
      ...lignes.map((l) =>
        [
          formatDateCourte(l.date),
          texte(l.bien),
          texte(l.poste),
          texte(l.libelle),
          texte(l.chantier ?? ""),
          texte(l.fournisseur ?? ""),
          nombre(l.montant),
        ].join(";")
      ),
    ].join("\r\n") +
    "\r\n"
  );
}
