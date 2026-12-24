import { describe, expect, it } from "vitest";
import { confiance, EFFORT_MAX, etudier, type Demande } from "../banque";
import type { Partie } from "../etat";
import type { Traits } from "../logement";
import { commencer } from "../personnages";

const T2: Traits = {
  ville: "brest", sorte: "t2", surface: 42, situation: 2, epoque: "annees-80",
  etage: 2, dpe: "D", etat: 2, atout: null, copro: { sante: 70, charges: 14, ascenseur: false },
};
const demande = (o: Partial<Demande> = {}): Demande => ({
  prix: 85_000, frais: 7_600, travaux: 0, apport: 8_000, annees: 25,
  usage: "habiter", loyer: 0, traits: T2, valeur: 90_000, dpeApres: "D", ...o,
});
const avec = (e: Partie, o: Partial<Partie>): Partie => ({ ...e, ...o });

describe("la banque", () => {
  const ines = commencer("ines", { graine: 1 });

  it("suit un dossier solide et dit sa note", () => {
    const r = etudier(ines, demande(), "habituelle");
    expect(r.motifs).toEqual([]);
    expect(r.accord).toBe(true);
    expect(r.note).toBeGreaterThan(54);
    expect(r.financement.montant).toBe(84_600);
  });

  it("refuse au-delà de 35 % d'effort, et le dit", () => {
    const r = etudier(ines, demande({ prix: 230_000, frais: 18_000, apport: 18_000, annees: 20 }), "en-ligne");
    expect(r.effort).toBeGreaterThan(EFFORT_MAX);
    expect(r.motifs.join()).toMatch(/Taux d'effort de \d+ %/);
  });

  it("ne prête ni en essai, ni sans bilans, ni après un découvert", () => {
    const essai = avec(ines, {
      moi: { ...ines.moi, travail: { ...ines.moi.travail, contrat: "essai" } },
    });
    expect(etudier(essai, demande(), "habituelle").motifs.join()).toMatch(/essai/);
    const karim = commencer("karim", { graine: 1 });
    expect(etudier(karim, demande(), "habituelle").motifs[0]).toMatch(/3 bilans/);
    const rouge = avec(ines, { mois: 5, decouverts: [4] });
    expect(etudier(rouge, demande(), "habituelle").motifs.join()).toMatch(/découvert/);
  });

  it("n'accepte pas de louer un logement interdit à la location", () => {
    const g = { ...T2, dpe: "G" as const };
    const motifs = etudier(ines, demande({ usage: "louer", loyer: 500, traits: g, dpeApres: "G" }), "habituelle").motifs;
    expect(motifs.join()).toMatch(/interdit à la location/);
    const travaux = etudier(ines, demande({ usage: "louer", loyer: 500, traits: g, dpeApres: "D" }), "habituelle").motifs;
    expect(travaux.join()).not.toMatch(/interdit/);
  });

  it("note la situation avant tout projet : l'épargne et le compte comptent", () => {
    const base = confiance(ines).note;
    expect(confiance(avec(ines, { compte: 30_000 })).note).toBeGreaterThan(base);
    expect(confiance(avec(ines, { mois: 6, decouverts: [4, 5] })).note).toBeLessThan(base);
    const marc = commencer("marc", { graine: 1 });
    expect(confiance(marc).note).toBeLessThan(base);
  });
});
