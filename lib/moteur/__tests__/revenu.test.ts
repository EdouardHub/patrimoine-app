import { describe, expect, it } from "vitest";
import { impotRevenu, partsDe } from "../revenu";

/* Exemples chiffrés par service-public.gouv.fr (F34328), barème 2026. */
describe("impôt sur le revenu", () => {
  it("applique le barème à une part", () => {
    // 36 000 € de revenu imposable, donc 40 000 € de salaires.
    expect(impotRevenu({ adultes: 1, enfants: 0, salaires: 40_000 })).toEqual({
      montant: 3904,
      tranche: 0.3,
    });
  });

  it("retranche la décote des petits impôts, seul ou en couple", () => {
    // Impôt brut de 1 400 € : décote de 263,50 €.
    const seul = 11_600 + 1400 / 0.11;
    expect(impotRevenu({ adultes: 1, enfants: 0, salaires: 0, autres: seul }).montant).toBe(1137);
    // Impôt brut de 2 800 € à deux : décote de 216 €.
    const couple = 2 * 11_600 + 2800 / 0.11;
    expect(impotRevenu({ adultes: 2, enfants: 0, salaires: 0, autres: couple }).montant).toBe(2584);
  });

  it("compte les parts, et plafonne ce que les enfants font gagner", () => {
    expect(partsDe(2, 3)).toBe(4);
    expect(partsDe(1, 1)).toBe(2);
    const sans = impotRevenu({ adultes: 2, enfants: 0, salaires: 150_000 }).montant;
    const avec = impotRevenu({ adultes: 2, enfants: 2, salaires: 150_000 }).montant;
    expect(sans - avec).toBe(2 * 1807);
  });

  it("ne rend jamais un impôt négatif", () => {
    expect(impotRevenu({ adultes: 1, enfants: 0, salaires: 12_000, autres: -10_700 })).toEqual({
      montant: 0,
      tranche: 0,
    });
  });
});
