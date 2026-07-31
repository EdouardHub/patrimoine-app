import { describe, it, expect } from "vitest";
import {
  ABATTEMENT_MICRO,
  PLAFOND_MICRO,
  PLAFOND_DEFICIT_GLOBAL,
  PLAFOND_DEFICIT_ENERGIE,
  TAUX_PS,
  SEUIL_FRANCHISE_TVA,
  SEUIL_FRANCHISE_TVA_MAJORE,
  DUREE_ENGAGEMENT_REEL_ANS,
  deficitEnergieEligible,
  comparerRegimes,
} from "../comparateur";
import { bienParDefaut, profilParDefaut } from "./factories";

/*
  Ces tests encodent la grille d'audit fiscal
  (.claude/skills/optimisation-fiscale/references/audit-patrimoine-app.md).
  Toute divergence entre une valeur ci-dessous et le code est soit un bug du
  code, soit une évolution légale à répercuter dans la grille ET le code.
*/

describe("comparateur — valeurs de référence (grille d'audit, valeurs 2026)", () => {
  it("abattement micro-foncier = 30 %, seuil foyer = 15 000 € (point 1)", () => {
    expect(ABATTEMENT_MICRO).toBe(0.3);
    expect(PLAFOND_MICRO).toBe(15_000);
  });

  it("plafond déficit foncier = 10 700 €, majoré 21 400 € en rénovation énergétique (point 3)", () => {
    expect(PLAFOND_DEFICIT_GLOBAL).toBe(10_700);
    expect(PLAFOND_DEFICIT_ENERGIE).toBe(21_400);
  });

  it("prélèvements sociaux = 17,2 %", () => {
    expect(TAUX_PS).toBe(0.172);
  });

  it("franchise TVA = 37 500 € / 41 250 € (point 14)", () => {
    expect(SEUIL_FRANCHISE_TVA).toBe(37_500);
    expect(SEUIL_FRANCHISE_TVA_MAJORE).toBe(41_250);
  });

  it("engagement réel foncier = 3 ans (point 4)", () => {
    expect(DUREE_ENGAGEMENT_REEL_ANS).toBe(3);
  });
});

describe("deficitEnergieEligible — plafond majoré réservé aux passoires rénovées", () => {
  it("appartement E/F/G avec travaux énergétiques => éligible", () => {
    for (const classe_dpe of ["E", "F", "G"] as const) {
      expect(
        deficitEnergieEligible(
          bienParDefaut({
            type: "appartement",
            classe_dpe,
            travaux_renovation_energetique: 5_000,
          })
        )
      ).toBe(true);
    }
  });

  it("appartement bien classé (D) => non éligible", () => {
    expect(
      deficitEnergieEligible(
        bienParDefaut({
          type: "appartement",
          classe_dpe: "D",
          travaux_renovation_energetique: 5_000,
        })
      )
    ).toBe(false);
  });

  it("parking => jamais éligible (le dispositif ne vise que le logement)", () => {
    expect(
      deficitEnergieEligible(
        bienParDefaut({ type: "parking", travaux_renovation_energetique: 5_000 })
      )
    ).toBe(false);
  });
});

describe("comparerRegimes — mécanique du micro et du déficit foncier", () => {
  it("assiette micro = loyers × 70 % (abattement 30 %)", () => {
    const bien = bienParDefaut({ type: "parking", loyer_mensuel: 100 });
    const r = comparerRegimes({
      bien,
      profil: profilParDefaut({ tmi: 0.3 }),
      biensParking: [bien],
    });
    expect(r.applicable).toBe(true);
    expect(r.micro.assiette).toBe(840); // 1200 × 0,7
  });

  it("déficit foncier : imputation sur le revenu global plafonnée à 10 700 €, reste reportable", () => {
    const bien = bienParDefaut({
      type: "appartement",
      classe_dpe: "D", // pas de plafond majoré
      loyer_mensuel: 1_000, // 12 000 €/an
      travaux_annuels: 30_000, // charge non financière massive
    });
    const r = comparerRegimes({
      bien,
      profil: profilParDefaut({ tmi: 0.3 }),
      biensParking: [bien],
    });
    expect(r.deficit).not.toBeNull();
    // déficit hors financières = 30 020 − 12 000 = 18 020 => 10 700 imputés, 7 320 reportés
    expect(r.deficit!.imputableRevenuGlobal).toBe(10_700);
    expect(r.deficit!.reportable).toBe(7_320);
    expect(r.plafondDeficit).toBe(PLAFOND_DEFICIT_GLOBAL);
  });

  it("déficit foncier majoré : plafond 21 400 € si rénovation énergétique éligible", () => {
    const bien = bienParDefaut({
      type: "appartement",
      classe_dpe: "F", // passoire
      loyer_mensuel: 1_000, // 12 000 €/an
      travaux_annuels: 30_000,
      travaux_renovation_energetique: 5_000,
    });
    const r = comparerRegimes({
      bien,
      profil: profilParDefaut({ tmi: 0.3 }),
      biensParking: [bien],
    });
    expect(r.plafondDeficit).toBe(PLAFOND_DEFICIT_ENERGIE);
    expect(r.deficit!.imputableRevenuGlobal).toBe(21_400);
  });
});

describe("comparateur — dettes fiscales connues (backlog)", () => {
  // Bug repéré le 11/07/2026 (grille d'audit point 18) : la CSG déductible 6,8 %
  // s'applique au micro comme au réel, mais le comparateur ne la chiffre que
  // côté réel => comparaison biaisée pro-réel. Voir backlog id=fix-csg-deductible-micro.
  it.todo(
    "chiffre la CSG déductible 6,8 % des deux côtés (micro et réel) ou d'aucun en le disant"
  );
});
