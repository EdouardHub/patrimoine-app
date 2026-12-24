import { describe, expect, it } from "vitest";
import {
  fiscalAnnee,
  foncierDuFoyer,
  ligneFiscale,
  meubleDuFoyer,
  type LigneFiscale,
  PROFIL_VIDE,
} from "../moteur/fiscal";
import { MILLESIMES } from "../moteur/millesimes";
import { bien, depense, loyer, suivi } from "./fabriques";

const JOUR = "2026-12-31";
const M = MILLESIMES[2026];
const PROFIL = { user_id: "u", tmi: 0.3, revenus_fonciers_foyer: null };

const annuel = (loyers: number) =>
  Array.from({ length: 12 }, (_, i) =>
    loyer(`2026-${String(i + 1).padStart(2, "0")}-01`, {
      loyer: loyers / 12,
      recu: loyers / 12,
    })
  );

const ligne = (o: Partial<LigneFiscale>): LigneFiscale => {
  const l = {
    bienId: "x",
    nom: "x",
    loyers: 0,
    provisions: 0,
    autresRecettes: 0,
    charges: [],
    totalCharges: 0,
    interets: 0,
    assurancePret: 0,
    amortissement: 0,
    amortissementEstime: false,
    resultat: 0,
    sousType: null,
    travauxOrdinaires: 0,
    taxeManquante: false,
    coproManquante: false,
    coproBrute: false,
    orduresInconnues: [],
    regularisation: null,
    energieEligible: 0,
    reelImpose: false,
    repris: [],
    ...o,
  };
  const recettes = l.loyers + (l.sousType ? l.provisions : l.autresRecettes);
  return { ...l, recettes, resultat: recettes - l.totalCharges - l.interets };
};

describe("valeurs du millésime 2026", () => {
  it("prélèvements sociaux : 17,2 % en nu, 18,6 % en meublé", () => {
    expect(M.psFoncier).toBe(0.172);
    expect(M.psBic).toBe(0.186);
  });
  it("seuils : 15 000 € en nu et tourisme non classé, 83 600 € en meublé (77 700 € en 2025)", () => {
    expect(M.microFoncier.plafond).toBe(15_000);
    expect(M.microBic.plafond).toBe(83_600);
    expect(M.microBicNonClasse.plafond).toBe(15_000);
    expect(MILLESIMES[2025].microBic.plafond).toBe(77_700);
  });
});

describe("d'un bien à sa ligne", () => {
  const b = bien({
    loyer_mensuel: 690,
    taxe_fonciere: 980,
    charges_copro_annuelles: 720,
  });

  it("prend ce qui est enregistré, pas la fiche", () => {
    const l = ligneFiscale(
      b,
      suivi({
        loyers: annuel(8_280).slice(0, 10),
        depenses: [depense({ montant: 1_012 })],
      }),
      2026,
      JOUR,
      M
    );
    expect(l.loyers).toBe(6_900);
    expect(l.totalCharges).toBe(1_032); // taxe foncière + 20 € de forfait
    expect(l.repris).toEqual([]);
  });

  it("reprend la fiche à défaut, et le dit", () => {
    const l = ligneFiscale(b, suivi(), 2026, JOUR, M);
    expect(l.loyers).toBe(8_280);
    expect(l.totalCharges).toBe(1_720);
    expect(l.repris).toEqual(["loyers", "charges"]);
  });

  it("écarte du déductible la nature « autre »", () => {
    const l = ligneFiscale(
      b,
      suivi({ depenses: [depense({ nature: "autre", montant: 5_000 })] }),
      2026,
      JOUR,
      M
    );
    expect(l.totalCharges).toBe(20);
  });
});

describe("lignes de la 2044", () => {
  const nu = bien({ loyer_mensuel: 690, charges_recuperables_mensuelles: 60 });
  const copro = (annee: number, montant: number) =>
    depense({ id: `c${annee}`, date: `${annee}-04-01`, nature: "copropriete", montant });
  const loyers = [2025, 2026].flatMap((a) =>
    Array.from({ length: 12 }, (_, i) =>
      loyer(`${a}-${String(i + 1).padStart(2, "0")}-01`, { loyer: 690, charges: 60, recu: 750 })
    )
  );
  const charge = (l: LigneFiscale, code: string) =>
    l.charges.find((c) => c.ligne === code)?.montant;

  it("retire les ordures ménagères de la taxe foncière, et signale qu'elles manquent", () => {
    const l = (o: number | null) =>
      ligneFiscale(
        nu,
        suivi({ depenses: [depense({ montant: 1_012, ordures_menageres: o })] }),
        2026,
        JOUR,
        M
      );
    expect(charge(l(142), "227")).toBe(870);
    expect(l(142).orduresInconnues).toEqual([]);
    expect(l(0).orduresInconnues).toEqual([]);
    expect(charge(l(null), "227")).toBe(1_012);
    expect(l(null).orduresInconnues).toEqual([{ depenseId: "d", montant: 1_012 }]);
  });

  it("229 : tous les appels de fonds ; 230 : seulement si l'année d'avant était au réel", () => {
    const s = suivi({ loyers, depenses: [copro(2025, 1_400), copro(2026, 1_460)] });
    const premiere = ligneFiscale(nu, s, 2026, JOUR, M);
    expect(charge(premiere, "229")).toBe(1_460);
    expect(premiere.regularisation).toBeNull();

    const suite = ligneFiscale(nu, s, 2026, JOUR, M, { reelAvant: true });
    expect(suite.regularisation).toEqual({ montant: 720, estimee: true });
    expect(suite.totalCharges).toBe(20 + 1_460 - 720);

    const saisie = ligneFiscale(nu, s, 2026, JOUR, M, {
      reelAvant: true,
      complements: [{ bien_id: "b1", annee: 2026, ligne: "230", montant: 400 }],
    });
    expect(saisie.regularisation).toEqual({ montant: 400, estimee: false });
    expect(saisie.resultat).toBe(8_280 - 20 - 1_460 + 400);
  });

  it("224 bis pour un logement E, F ou G, 224 sinon", () => {
    const l = (classe_dpe: "F" | "C") =>
      ligneFiscale(
        { ...nu, type: "appartement", classe_dpe },
        suivi({ depenses: [depense({ nature: "travaux_energie", montant: 6_000 })] }),
        2026,
        JOUR,
        M
      );
    expect(charge(l("F"), "224 bis")).toBe(6_000);
    expect(l("F").energieEligible).toBe(6_000);
    expect(charge(l("C"), "224")).toBe(6_000);
    expect(l("C").energieEligible).toBe(0);
  });

  it("subvention en recette, indemnité d'éviction et frais d'emprunt en charge", () => {
    const l = ligneFiscale(nu, suivi({ loyers }), 2026, JOUR, M, {
      complements: [
        { bien_id: "b1", annee: 2026, ligne: "213", montant: 500 },
        { bien_id: "b1", annee: 2026, ligne: "226", montant: 300 },
        { bien_id: "b1", annee: 2026, ligne: "250", montant: 900 },
        { bien_id: "b1", annee: 2025, ligne: "213", montant: 9_999 },
        { bien_id: "autre", annee: 2026, ligne: "213", montant: 9_999 },
      ],
    });
    expect(l).toMatchObject({ autresRecettes: 500, recettes: 8_780, interets: 900 });
    expect(l.resultat).toBe(8_780 - 320 - 900);
  });

  it("un loyer se déclare l'année où il est encaissé", () => {
    const s = suivi({
      loyers: [
        loyer("2025-12-01", { recu_le: "2026-01-04" }),
        loyer("2026-01-01"),
        loyer("2026-12-01", { recu_le: "2027-01-03" }),
      ],
    });
    expect(ligneFiscale(nu, s, 2026, JOUR, M).loyers).toBe(200);
  });
});

describe("revenus fonciers du foyer", () => {
  it("compense un bien par l'autre avant de comparer les régimes", () => {
    const f = foncierDuFoyer(
      [
        ligne({ loyers: 8_000, totalCharges: 9_000 }),
        ligne({ loyers: 4_000, totalCharges: 500 }),
      ],
      PROFIL,
      M
    );
    expect(f.resultat).toBe(2_500);
    expect(f.reel.total).toBe(1_180); // 2 500 × 47,2 %
    expect(f.micro.total).toBe(3_965); // 8 400 × 30 % = 2 520, × 17,2 % = 1 444,8 → 1 445
    expect(f.ecart).toBe(2_785);
  });

  it("impute les intérêts sur les loyers, le reste sur le revenu global sous 10 700 €", () => {
    // Loyers 9 000, intérêts 2 000, travaux 20 000 : déficit 13 000, 10 700 + 2 300.
    const f = foncierDuFoyer(
      [ligne({ loyers: 9_000, interets: 2_000, totalCharges: 20_000 })],
      PROFIL,
      M
    );
    expect(f.deficit).toEqual({
      imputable: 10_700,
      reportable: 2_300,
      plafond: 10_700,
      ir: 3_210,
    });
    expect(f.reel).toMatchObject({ ps: 0, total: -3_210 });
  });

  it("garde le déficit d'intérêts sur les revenus fonciers", () => {
    const f = foncierDuFoyer(
      [ligne({ loyers: 3_000, interets: 5_000, totalCharges: 1_000 })],
      PROFIL,
      M
    );
    expect(f.deficit).toMatchObject({ imputable: 1_000, reportable: 2_000 });
  });

  it("n'applique le plafond du déficit qu'une fois pour le foyer", () => {
    const travaux = ligne({ loyers: 5_000, totalCharges: 16_000 });
    const f = foncierDuFoyer([travaux, travaux], PROFIL, M);
    expect(f.deficit!.imputable).toBe(10_700);
    expect(f.deficit!.reportable).toBe(11_300);
  });

  it("relève le plafond du montant des travaux énergétiques, pas d'un coup à 21 400 €", () => {
    const f = (energie: number) =>
      foncierDuFoyer(
        [
          ligne({
            loyers: 5_000,
            totalCharges: 40_000,
            energieEligible: energie,
          }),
        ],
        PROFIL,
        M
      ).deficit!.imputable;
    expect(f(0)).toBe(10_700);
    expect(f(4_000)).toBe(14_700);
    expect(f(30_000)).toBe(21_400);
  });

  it("ferme le micro au-delà de 15 000 € de loyers du foyer, biens non suivis compris", () => {
    const l = [ligne({ loyers: 9_000 })];
    expect(foncierDuFoyer(l, PROFIL, M).microFerme).toBeNull();
    const f = foncierDuFoyer(
      l,
      { ...PROFIL, revenus_fonciers_foyer: 16_000 },
      M
    );
    expect(f.microFerme).toMatch(/15/);
    expect(f.ecart).toBeNull();
  });

  it("ferme le micro sous Loc'Avantages et bailleur privé", () => {
    for (const dispositif_fiscal of ["loc_avantages", "bailleur_prive"] as const) {
      const l = ligneFiscale(
        bien({ type: "appartement", dispositif_fiscal }),
        suivi(),
        2026,
        JOUR,
        M
      );
      expect(foncierDuFoyer([l], PROFIL, M).microFerme).toMatch(/convention/);
    }
  });

  it("plafonne l'amortissement du bailleur privé à 8 000 €, ancien compris, sans créer de déficit", () => {
    const l = ligneFiscale(
      bien({
        type: "appartement",
        prix_achat: 400_000,
        loyer_mensuel: 1_000,
        dispositif_fiscal: "bailleur_prive",
        bp_niveau_loyer: "intermediaire",
        bp_etat_logement: "ancien_rehabilite",
      }),
      suivi(),
      2026,
      JOUR,
      M
    );
    expect(l.amortissement).toBe(8_000);
    expect(foncierDuFoyer([l], PROFIL, M).resultat).toBe(3_980);
    expect(
      foncierDuFoyer([{ ...l, loyers: 5_000, recettes: 5_000 }], PROFIL, M).resultat
    ).toBe(0);
  });

  it("donne les assiettes sans l'impôt quand la tranche est inconnue", () => {
    const f = foncierDuFoyer(
      [ligne({ loyers: 10_000, totalCharges: 2_000 })],
      { tmi: null, revenus_fonciers_foyer: null },
      M
    );
    expect(f.micro).toEqual({ assiette: 7_000, ir: null, ps: 1_204, total: null });
    expect(f.ecart).toBeNull();
  });
});

describe("location meublée", () => {
  it("micro : provisions comprises, abattement de 50 %, 18,6 % de prélèvements", () => {
    const f = meubleDuFoyer(
      [ligne({ loyers: 6_720, provisions: 480, sousType: "longue_duree" })],
      PROFIL,
      M
    );
    expect(f.recettes).toBe(7_200);
    expect(f.micro.assiette).toBe(3_600);
    expect(f.micro.total).toBe(1_750); // 1 080 + 669,6 → 670
  });

  it("micro : 305 € d'abattement au moins, et une règle par catégorie", () => {
    const f = meubleDuFoyer(
      [
        ligne({ loyers: 500, sousType: "longue_duree" }),
        ligne({ loyers: 10_000, sousType: "tourisme_non_classe" }),
      ],
      PROFIL,
      M
    );
    expect(f.micro.assiette).toBe(195 + 7_000);
  });

  it("80 400 € de recettes restent au micro en 2026, plus en 2025", () => {
    const l = [ligne({ loyers: 80_400, sousType: "longue_duree" })];
    expect(meubleDuFoyer(l, PROFIL, M).microFerme).toBeNull();
    expect(meubleDuFoyer(l, PROFIL, MILLESIMES[2025]).microFerme).not.toBeNull();
    expect(
      meubleDuFoyer(
        [ligne({ loyers: 15_500, sousType: "tourisme_non_classe" })],
        PROFIL,
        M
      ).microFerme
    ).not.toBeNull();
  });

  it("réel : l'amortissement ramène à zéro au plus, le surplus se reporte", () => {
    const f = meubleDuFoyer(
      [
        ligne({
          loyers: 6_720,
          totalCharges: 1_310,
          interets: 1_600,
          amortissement: 5_000,
          sousType: "longue_duree",
        }),
      ],
      PROFIL,
      M
    );
    expect(f.amortissementUtilise).toBe(3_810);
    expect(f.amortissementReporte).toBe(1_190);
    expect(f.reel.total).toBe(0);
    expect(f.deficitReportable).toBe(0);
  });

  it("réel : provisions en recettes, appels de fonds en charges, CFE déductible", () => {
    const b = bien({
      type: "appartement",
      location_meublee: true,
      amortissement_annuel: 0,
      charges_copro_annuelles: 560,
    });
    const loyers = [loyer("2026-01-01", { loyer: 560, charges: 45, recu: 605 })];
    const l = ligneFiscale(
      b,
      suivi({
        loyers,
        depenses: [
          depense({ montant: 640, ordures_menageres: 90 }),
          depense({ id: "c", nature: "copropriete", montant: 1_100 }),
          depense({ id: "f", nature: "cfe", montant: 210 }),
        ],
      }),
      2026,
      JOUR,
      M
    );
    expect(l.recettes).toBe(605);
    expect(l.totalCharges).toBe(640 + 1_100 + 210);
    // Sans dépense, la fiche porte la part non récupérable : les provisions s'y ajoutent.
    expect(ligneFiscale(b, suivi({ loyers }), 2026, JOUR, M).resultat).toBe(560 - 560);
  });

  it("réel : la dotation de la liasse prime sur l'estimation", () => {
    const b = bien({
      type: "appartement",
      location_meublee: true,
      prix_achat: 96_000,
      frais_notaire: 7_600,
      valeur_mobilier: 9_000,
    });
    const estime = ligneFiscale(b, suivi(), 2026, JOUR, M);
    expect(estime.amortissementEstime).toBe(true);
    expect(estime.amortissement).toBeCloseTo((103_600 * 0.85) / 30 + 9_000 / 7, 1);
    const saisi = ligneFiscale(
      { ...b, amortissement_annuel: 3_100 },
      suivi(),
      2026,
      JOUR,
      M
    );
    expect(saisi).toMatchObject({
      amortissement: 3_100,
      amortissementEstime: false,
    });
  });
});

describe("le foyer entier", () => {
  it("sépare nu et meublé, écarte sociétés, services et biens pas encore achetés", () => {
    const r = fiscalAnnee({
      biens: [
        bien({ id: "nu" }),
        bien({ id: "meuble", type: "appartement", location_meublee: true }),
        bien({ id: "sci", nom: "SCI", mode_detention: "societe" }),
        bien({ id: "lavage", nom: "Lavage", services_fournis: true }),
        bien({ id: "futur", date_achat: "2027-02-01" }),
      ],
      suivi: suivi(),
      profil: { ...PROFIL_VIDE, user_id: "u", regime_meuble: "reel" },
      annee: 2026,
      jour: JOUR,
      m: M,
    });
    expect(r.foncier!.lignes.map((l) => l.bienId)).toEqual(["nu"]);
    expect(r.meuble!.lignes.map((l) => l.bienId)).toEqual(["meuble"]);
    expect(r.exclus.map((e) => e.nom)).toEqual(["SCI", "Lavage"]);
    expect(r.declare).toEqual({ foncier: "micro", meuble: "reel" });
  });
});
