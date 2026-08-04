import { describe, it, expect } from "vitest";
import {
  TAUX_IR_PV,
  TAUX_PS_PV,
  SEUIL_EXONERATION_CESSION,
  FORFAIT_FRAIS_ACQUISITION,
  FORFAIT_TRAVAUX,
  SEUIL_SURTAXE,
  abattementIR,
  abattementPS,
  surtaxePlusValue,
  calculerPlusValue,
  type EntreePlusValue,
} from "../plusvalue";

/*
  Tests encodant la grille d'audit (points 9 à 13) : abattements pour durée de
  détention, forfaits, exonération 15 000 €, réintégration des amortissements
  LMNP, surtaxe. Sources CGI art. 150 U et suivants, art. 1609 nonies G.
*/

const baseOnereux = (o: Partial<EntreePlusValue> = {}): EntreePlusValue => ({
  prixCession: 100_000,
  prixAcquisition: 50_000,
  fraisAcquisitionReels: null,
  acquisitionTitreOnereux: true,
  anneesDetention: 10,
  appliquerForfaitTravaux: false,
  ...o,
});

describe("plus-value — valeurs de référence (grille d'audit)", () => {
  it("taux IR 19 % / PS 17,2 %, forfaits 7,5 % et 15 %, seuils 15 000 € et 50 000 € (points 9, 10, 11, 13)", () => {
    expect(TAUX_IR_PV).toBe(0.19);
    expect(TAUX_PS_PV).toBe(0.172);
    expect(FORFAIT_FRAIS_ACQUISITION).toBe(0.075);
    expect(FORFAIT_TRAVAUX).toBe(0.15);
    expect(SEUIL_EXONERATION_CESSION).toBe(15_000);
    expect(SEUIL_SURTAXE).toBe(50_000);
  });
});

describe("abattements pour durée de détention (point 9)", () => {
  it("IR : nul avant 6 ans, exonération totale à 22 ans", () => {
    expect(abattementIR(5)).toBe(0);
    expect(abattementIR(22)).toBe(1);
    expect(abattementIR(30)).toBe(1);
    expect(abattementIR(10)).toBeCloseTo(0.3, 5); // (10−5) × 6 %
  });

  it("PS : nul avant 6 ans, 28 % à 22 ans, exonération totale à 30 ans", () => {
    expect(abattementPS(5)).toBe(0);
    expect(abattementPS(22)).toBe(0.28);
    expect(abattementPS(30)).toBe(1);
    expect(abattementPS(10)).toBeCloseTo(0.0825, 5); // (10−5) × 1,65 %
  });
});

describe("surtaxe sur plus-value élevée (point 13, art. 1609 nonies G)", () => {
  it("nulle jusqu'à 50 000 € de base imposable, progressive au-delà", () => {
    expect(surtaxePlusValue(50_000)).toBe(0);
    expect(surtaxePlusValue(100_000)).toBe(2_000); // 2 % × 100 000
  });
});

describe("calculerPlusValue — cas d'ensemble", () => {
  it("exonération si prix de cession ≤ 15 000 € (point 11)", () => {
    const r = calculerPlusValue(
      baseOnereux({ prixCession: 15_000, prixAcquisition: 8_000, anneesDetention: 3 })
    );
    expect(r.exonere15k).toBe(true);
    expect(r.impotTotal).toBe(0);
    expect(r.netVendeur).toBe(15_000);
  });

  it("prix de revient = acquisition + forfait 7,5 % + forfait travaux 15 % (points 10)", () => {
    const r = calculerPlusValue(baseOnereux({ appliquerForfaitTravaux: true }));
    expect(r.fraisRetenus).toBe(3_750); // 50 000 × 7,5 %
    expect(r.forfaitTravauxRetenu).toBe(7_500); // 50 000 × 15 %
    expect(r.prixRevient).toBe(61_250);
    expect(r.plusValueBrute).toBe(38_750);
    expect(r.baseIR).toBe(27_125); // 38 750 × (1 − 30 %)
  });

  it("réintégration des amortissements LMNP : minore le prix de revient, gonfle la PV (point 12)", () => {
    const sans = calculerPlusValue(baseOnereux({ appliquerForfaitTravaux: true }));
    const avec = calculerPlusValue(
      baseOnereux({ appliquerForfaitTravaux: true, amortissementsReintegres: 10_000 })
    );
    expect(avec.prixRevient).toBe(51_250); // 61 250 − 10 000
    expect(avec.plusValueBrute).toBe(48_750);
    expect(avec.plusValueBrute).toBeGreaterThan(sans.plusValueBrute);
  });

  it("déclenche la surtaxe quand la base IR dépasse 50 000 €", () => {
    const r = calculerPlusValue(
      baseOnereux({ prixCession: 300_000, prixAcquisition: 100_000, anneesDetention: 6 })
    );
    expect(r.baseIR).toBe(180_950); // 192 500 × (1 − 6 %)
    expect(r.surtaxePossible).toBe(true);
    expect(r.surtaxe).toBe(7_238); // 4 % × 180 950
  });
});
