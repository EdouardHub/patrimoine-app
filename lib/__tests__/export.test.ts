import { describe, expect, it } from "vitest";
import { journalCsv } from "../export";
import { bien, depense, loyer, suivi } from "./fabriques";

const JOUR = "2026-12-31";
const lire = (csv: string) => csv.replace("\ufeff", "").trim().split("\r\n").slice(1);

describe("journal de l'année en CSV", () => {
  it("sépare loyer et provisions, met les dépenses en négatif, trie par date", () => {
    const l = lire(
      journalCsv(
        [bien({ nom: "T2" })],
        suivi({
          loyers: [
            loyer("2026-03-01", { loyer: 690, charges: 60, recu: 750, recu_le: "2026-03-04" }),
            loyer("2025-12-01"),
          ],
          depenses: [depense({ date: "2026-02-10", nature: "travaux", montant: 84.5, libelle: "Serrure", chantier: "Porte", fournisseur: "Pujol" })],
        }),
        2026,
        JOUR
      )
    );
    expect(l).toEqual([
      "10/02/2026;T2;Travaux et entretien;Serrure;Porte;Pujol;-84,50",
      "04/03/2026;T2;Loyer hors charges;Loyer de 03/2026;;;690,00",
      "04/03/2026;T2;Provisions pour charges;Loyer de 03/2026;;;60,00",
    ]);
  });

  it("un mois impayé n'est pas un mouvement", () => {
    expect(
      lire(journalCsv([bien()], suivi({ loyers: [loyer("2026-03-01", { recu: 0 })] }), 2026, JOUR))
    ).toEqual([]);
  });

  it("neutralise une formule et protège les séparateurs", () => {
    const [l] = lire(
      journalCsv(
        [bien({ nom: '=HYPERLINK("x")' })],
        suivi({ depenses: [depense({ libelle: 'Porte ; "bois"' })] }),
        2026,
        JOUR
      )
    );
    expect(l).toContain(`"'=HYPERLINK(""x"")"`);
    expect(l).toContain('"Porte ; ""bois"""');
  });

  it("les échéances du prêt s'arrêtent au jour donné", () => {
    const b = bien({
      credit: true,
      credit_montant: 12_000,
      credit_taux: 3,
      credit_duree_mois: 120,
      credit_date_debut: "2026-01-05",
    });
    const l = lire(journalCsv([b], suivi(), 2026, "2026-02-20"));
    expect(l).toHaveLength(4);
    expect(l[0]).toBe("05/01/2026;Test;Intérêts d'emprunt;Échéance calculée;;;-30,00");
  });
});
