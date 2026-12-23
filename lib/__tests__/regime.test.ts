import { describe, expect, it } from "vitest";
import { fiscalAnnee, PROFIL_VIDE } from "../moteur/fiscal";
import { MILLESIMES } from "../moteur/millesimes";
import { avisRegimes } from "../moteur/regime";
import type { Bien, Loyer, Profil, Suivi } from "../types";
import { bien, depense, loyer, suivi } from "./fabriques";

const JOUR = "2026-12-23";

function avis(
  b: Partial<Bien>[],
  p: Partial<Profil>,
  o: { jour?: string; annee?: number; suivi?: Partial<Suivi> } = {}
) {
  const { jour = JOUR, annee = 2026 } = o;
  const biens = b.map((x, i) => bien({ id: `b${i + 1}`, ...x }));
  const profil: Profil = { ...PROFIL_VIDE, user_id: "u", tmi: 0.3, ...p };
  const m = MILLESIMES[annee];
  const fin = `${annee}-12-31`;
  const f = fiscalAnnee({
    biens,
    suivi: suivi(o.suivi),
    profil,
    annee,
    jour: fin < jour ? fin : jour,
    m,
  });
  return { f, avis: avisRegimes({ f, profil, biens, jour, m }) };
}

/** Loyers nus de 8 280 € : l'abattement vaut 2 484 €. */
const CHARGE = { loyer_mensuel: 690, taxe_fonciere: 1_100, charges_copro_annuelles: 3_000 };
const LEGER = { loyer_mensuel: 690, taxe_fonciere: 900 };
const MEUBLE = {
  type: "appartement" as const,
  location_meublee: true,
  loyer_mensuel: 800,
  prix_achat: 150_000,
  taxe_fonciere: 1_100,
  charges_copro_annuelles: 1_400,
};

describe("location nue", () => {
  it("demande le régime quand il n'a jamais été renseigné", () => {
    expect(avis([LEGER], {}).avis.foncier).toEqual({ cas: "inconnu" });
  });

  it("ne dit rien d'un choix qui tient", () => {
    expect(avis([LEGER], { regime_foncier: "micro" }).avis.foncier).toEqual({ cas: "tient" });
    expect(
      avis([CHARGE], { regime_foncier: "reel", regime_foncier_depuis: 2021 }).avis.foncier
    ).toEqual({ cas: "tient" });
  });

  it("prévient quand le micro coûte, tous les ans et pas seulement cette année", () => {
    const { f, avis: a } = avis([CHARGE], { regime_foncier: "micro" });
    expect(a.foncier).toMatchObject({
      cas: "a_revoir",
      vers: "reel",
      ecart: f.foncier!.ecart,
      effet: 2026,
    });
    if (a.foncier?.cas !== "a_revoir") throw new Error();
    expect(a.foncier.surTroisAns).toBe(3 * f.foncier!.ecart!);
  });

  it("gros travaux isolés : trois ans d'engagement effacent le gain d'une année", () => {
    const o = {
      suivi: {
        depenses: [
          depense({ montant: 200 }),
          depense({ id: "t", nature: "travaux", montant: 2_700 }),
        ],
      },
    };
    const { f, avis: a } = avis([LEGER], { regime_foncier: "micro" }, o);
    expect(f.foncier!.ecart).toBeGreaterThan(100);
    expect(a.foncier).toEqual({ cas: "tient" });
  });

  it("réel devenu trop cher : attend la fin de l'engagement", () => {
    const p = { regime_foncier: "reel" as const };
    expect(avis([LEGER], { ...p, regime_foncier_depuis: 2025 }).avis.foncier).toEqual({
      cas: "engage",
      jusqua: 2027,
    });
    expect(avis([LEGER], { ...p, regime_foncier_depuis: 2023 }).avis.foncier).toMatchObject({
      cas: "a_revoir",
      vers: "micro",
    });
  });

  it("micro au-dessus de 15 000 € : fermé, quel que soit le choix", () => {
    const gros = { ...LEGER, loyer_mensuel: 1_400 };
    expect(avis([gros], { regime_foncier: "micro" }).avis.foncier).toMatchObject({ cas: "impose" });
    const { f, avis: a } = avis([gros], {});
    expect(a.foncier).toEqual({ cas: "tient" });
    expect(f.declare.foncier).toBe("reel");
  });

  it("sans charges connues, ne juge pas un réel et le dit", () => {
    expect(
      avis([{ loyer_mensuel: 690 }], { regime_foncier: "reel" }).avis.foncier
    ).toEqual({ cas: "tient", manque: "charges" });
  });

  it("taxe foncière oubliée dans l'année : attend avant de juger un réel", () => {
    const o = { suivi: { depenses: [depense({ nature: "assurance", montant: 120 })] } };
    const p = { regime_foncier: "reel" as const };
    expect(avis([LEGER], p, o).avis.foncier).toEqual({ cas: "tient", manque: "charges" });
  });

  it("sans tranche, ne juge rien", () => {
    expect(avis([CHARGE], { regime_foncier: "micro", tmi: null }).avis.foncier).toEqual({
      cas: "tient",
      manque: "tranche",
    });
  });

  it("se tait hors saison, et pour un régime gardé en connaissance de cause", () => {
    const p = { regime_foncier: "micro" as const };
    expect(avis([CHARGE], p, { jour: "2026-07-01" }).avis.foncier?.cas).toBe("tient");
    expect(avis([CHARGE], p, { jour: "2027-07-01" }).avis.foncier?.cas).toBe("tient");
    expect(avis([CHARGE], p, { jour: "2027-05-01" }).avis.foncier?.cas).toBe("a_revoir");
    expect(avis([CHARGE], { ...p, regime_foncier_garde: 2026 }).avis.foncier?.cas).toBe("tient");
    expect(avis([CHARGE], { ...p, regime_foncier_garde: 2025 }).avis.foncier?.cas).toBe("a_revoir");
  });

  it("première déclaration : conseille l'un ou l'autre", () => {
    const p = { regime_foncier: "aucun" as const };
    expect(avis([CHARGE], p).avis.foncier).toMatchObject({ cas: "a_choisir", conseil: "reel" });
    expect(avis([LEGER], p).avis.foncier).toMatchObject({ cas: "a_choisir", conseil: "micro" });
  });
});

describe("location meublée", () => {
  it("un changement vise les revenus de l'année suivante", () => {
    expect(avis([MEUBLE], { regime_meuble: "micro" }).avis.meuble).toMatchObject({
      cas: "a_revoir",
      vers: "reel",
      effet: 2027,
      surTroisAns: null,
    });
  });

  it("sous 400 € d'écart, la liasse ne se paie pas : rien à dire", () => {
    const { f, avis: a } = avis([{ ...MEUBLE, charges_copro_annuelles: 0 }], {
      regime_meuble: "micro",
    });
    expect(f.meuble!.ecart).toBeGreaterThan(100);
    expect(a.meuble).toEqual({ cas: "tient" });
  });

  it("sauf la première année d'activité", () => {
    expect(
      avis([{ ...MEUBLE, date_achat: "2026-02-01" }], { regime_meuble: "micro" }).avis.meuble
    ).toMatchObject({ cas: "a_revoir", effet: 2026 });
  });

  it("changement décidé pour 2027 : 2026 reste au micro et l'avis s'éteint", () => {
    const p = { regime_meuble: "reel" as const, regime_meuble_depuis: 2027 };
    const { f, avis: a } = avis([MEUBLE], p);
    expect(f.declare.meuble).toBe("micro");
    expect(a.meuble).toEqual({ cas: "tient" });
  });

  it("retour au micro : les années d'avant restent au réel", () => {
    const p = { regime_foncier: "micro" as const, regime_foncier_depuis: 2026 };
    expect(avis([LEGER], p, { annee: 2025 }).f.declare.foncier).toBe("reel");
    expect(avis([LEGER], p).f.declare.foncier).toBe("micro");
  });

  it("le micro-BIC ne se ferme qu'après deux années au-dessus du plafond", () => {
    const tourisme = {
      ...MEUBLE,
      type_location_meublee: "tourisme_non_classe" as const,
      date_achat: "2023-01-01",
    };
    const an = (a: number, montant: number): Loyer =>
      loyer(`${a}-07-01`, { loyer: montant, recu: montant });
    const p = { regime_meuble: "micro" as const };
    const une = avis([tourisme], p, {
      suivi: { loyers: [an(2025, 16_000), an(2026, 17_000)] },
    });
    expect(une.f.meuble!.microFerme).toBeNull();
    expect(une.f.meuble!.plafondDepasse).toBe(15_000);
    const deux = avis([tourisme], p, {
      suivi: { loyers: [an(2024, 15_500), an(2025, 16_000), an(2026, 9_000)] },
    });
    expect(deux.avis.meuble).toMatchObject({ cas: "impose" });
    expect(deux.f.meuble!.plafondDepasse).toBeNull();
  });
});
