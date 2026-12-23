import { describe, expect, it } from "vitest";
import { SAISIE_VIDE, simuler } from "../simulation";
import { MILLESIMES } from "../moteur/millesimes";

const M = MILLESIMES[2026];
const T2 = {
  ...SAISIE_VIDE,
  famille: "appartement" as const,
  prix: "148 000",
  frais: "11 200",
  loyer: "690",
  vacance: "0",
  taxe_fonciere: "980",
  copropriete: "720",
  assurance: "140",
};

describe("simulation d'achat", () => {
  it("attend le prix et le loyer", () => {
    expect(simuler({ ...T2, prix: "" }, M)).toBeNull();
    expect(simuler({ ...T2, loyer: "0" }, M)).toBeNull();
  });

  it("comptant, nu : impôt au micro et au réel", () => {
    const r = simuler(T2, M)!;
    expect(r.loyers).toBe(8_280);
    expect(r.charges).toBe(1_840);
    // 8 280 × 70 % = 5 796 : 1 739 + 997
    expect(r.impotMicro).toBe(2_736);
    // 8 280 − 1 840 − 20 = 6 420 : 1 926 + 1 104
    expect(r.impotReel).toBe(3_030);
  });

  it("la vacance retire des loyers, pas du rendement brut affiché", () => {
    const r = simuler({ ...T2, vacance: "2" }, M)!;
    expect(r.loyers).toBeCloseTo(6_900);
    expect(r.rendementBrut).toBeCloseTo((8_280 / 159_200) * 100);
  });

  it("à crédit : douze échéances, intérêts dégressifs", () => {
    const r = simuler(
      { ...T2, credit: true, credit_montant: "120 000", credit_taux: "3,4", credit_duree: "20" },
      M
    )!;
    expect(r.pretIncomplet).toBe(false);
    // Mensualité 689,80 € : douze font intérêts + capital.
    expect(r.interets + r.capital).toBeCloseTo(12 * 689.8, 0);
    expect(r.interets).toBeLessThan(120_000 * 0.034);
  });

  it("un prêt incomplet est signalé, pas estimé", () => {
    const r = simuler({ ...T2, credit: true, credit_montant: "120 000" }, M)!;
    expect(r.pretIncomplet).toBe(true);
    expect(r.interets).toBe(0);
  });

  it("meublé : prélèvements sociaux à 18,6 %", () => {
    const r = simuler({ ...T2, famille: "meuble" }, M)!;
    expect(r.foncier).toBeNull();
    // 8 280 × 50 % × 48,6 %
    expect(r.impotMicro).toBeCloseTo(2_012.04, 1);
  });
});
