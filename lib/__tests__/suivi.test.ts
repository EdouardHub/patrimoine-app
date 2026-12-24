import { describe, expect, it } from "vitest";
import { ajouterMois, anneesRevolues, dateValide } from "../dates";
import {
  bilanAnnee,
  capitalRestantDu,
  casesLoyers,
  creditAnnee,
  finDuPret,
  loyerHorsCharges,
  mensualiteTheorique,
  pretDe,
  rendementNet,
  situationAu,
  situationParc,
  tresorerieDe,
  valeurAu,
} from "../suivi";
import { bien, depense, loyer, suivi, valeur } from "./fabriques";

const JOUR = "2026-12-23";

describe("dates", () => {
  it("décale les mois sans déborder en fin de mois ni en changement d'année", () => {
    expect(ajouterMois("2026-01-31", 1)).toBe("2026-02-28");
    expect(ajouterMois("2026-12-15", 1)).toBe("2027-01-15");
    expect(ajouterMois("2026-01-15", -1)).toBe("2025-12-15");
    expect(ajouterMois("2024-02-29", 12)).toBe("2025-02-28");
  });
  it("compte les années révolues à la date anniversaire", () => {
    expect(anneesRevolues("2019-04-12", "2026-04-11")).toBe(6);
    expect(anneesRevolues("2019-04-12", "2026-04-12")).toBe(7);
  });
  it("refuse une date impossible", () => {
    expect(dateValide("2026-02-30")).toBe(false);
    expect(dateValide("2028-02-29")).toBe(true);
    expect(dateValide("23/12/2026")).toBe(false);
  });
});

describe("prêt", () => {
  const pret = bien({
    credit: true,
    credit_montant: 120_000,
    credit_taux: 1.6,
    credit_duree_mois: 240,
    credit_date_debut: "2019-05-05",
    credit_assurance_annuelle: 240,
  });

  it("solde exactement le prêt à la dernière échéance", () => {
    const p = pretDe(pret)!;
    expect(p.echeances).toHaveLength(240);
    expect(p.echeances.at(-1)!.restant).toBeCloseTo(0, 2);
    expect(finDuPret(pret)).toBe("2039-04-05");
    expect(p.debutSuppose).toBe(false);
  });

  it("donne le capital restant dû de la formule fermée", () => {
    // 92 échéances du 05/05/2019 au 05/12/2026 comprises.
    const i = 1.6 / 1200;
    const M = mensualiteTheorique(120_000, 1.6, 240);
    const attendu =
      120_000 * (1 + i) ** 92 - (M * ((1 + i) ** 92 - 1)) / i;
    expect(capitalRestantDu(pret, JOUR)).toBeCloseTo(attendu, 1);
  });

  it("répartit l'année en intérêts et capital, au jour près", () => {
    const c = creditAnnee(pret, 2026, JOUR)!;
    const M = mensualiteTheorique(120_000, 1.6, 240);
    expect(c.mensualites).toBe(12);
    expect(c.interets + c.capital).toBeCloseTo(M * 12, 1);
    expect(c.assurance).toBe(240);
    expect(creditAnnee(pret, 2026, "2026-06-30")!.mensualites).toBe(6);
  });

  it("se recale sur le capital relevé à la banque", () => {
    const recale = bien({
      ...pret,
      credit_crd: 60_000,
      credit_crd_date: "2026-06-30",
    });
    expect(capitalRestantDu(recale, "2026-06-30")).toBe(60_000);
    expect(capitalRestantDu(recale, "2026-07-04")).toBe(60_000);
    expect(capitalRestantDu(recale, "2026-07-05")!).toBeLessThan(60_000);
    // Avant le relevé, l'échéancier d'origine reste valable.
    expect(capitalRestantDu(recale, "2026-05-31")).toBe(
      capitalRestantDu(pret, "2026-05-31")
    );
  });

  it("ne devine rien quand le prêt est incomplet ou incohérent", () => {
    expect(capitalRestantDu(bien({ credit: true }), JOUR)).toBeNull();
    expect(
      pretDe(bien({ ...pret, credit_mensualite: 100 })) // sous les intérêts
    ).toBeNull();
    expect(creditAnnee(bien({ credit: true }), 2026, JOUR)).toBeNull();
    expect(capitalRestantDu(bien(), JOUR)).toBe(0);
  });

  it("signale une première échéance supposée d'après l'achat", () => {
    const p = pretDe(
      bien({ ...pret, credit_date_debut: null, date_achat: "2019-04-12" })
    )!;
    expect(p.debutSuppose).toBe(true);
    expect(p.echeances[0].date).toBe("2019-05-12");
  });
});

describe("valeur", () => {
  it("retient la dernière estimation connue à la date, sinon le prix d'achat", () => {
    const b = bien();
    const v = [valeur("2024-06-01", 26_000), valeur("2026-03-01", 28_000)];
    expect(valeurAu(b, v, "2025-12-31")!.montant).toBe(26_000);
    expect(valeurAu(b, v, JOUR)!.montant).toBe(28_000);
    expect(valeurAu(b, v, "2022-12-31")).toMatchObject({
      montant: 20_000,
      origine: "achat",
    });
    expect(valeurAu(b, v, "2019-12-31")).toBeNull();
  });

  it("dit ce qui manque au total du parc", () => {
    const a = bien({ id: "a" });
    const b = bien({ id: "b", prix_achat: null, credit: true });
    const s = situationParc([a, b], [], JOUR);
    expect(s).toMatchObject({
      valeur: 20_000,
      sansValeur: 1,
      auPrixAchat: 1,
      detteInconnue: 1,
    });
  });
});

describe("loyers", () => {
  const b = bien({ created_at: "2026-09-10T08:00:00Z" });

  it("ne réclame que les mois écoulés depuis le début du suivi", () => {
    const etats = casesLoyers(b, [loyer("2026-10-01")], 2026, "2026-11-20").map(
      (c) => c.etat
    );
    expect(etats.slice(0, 8)).toEqual(Array(8).fill("vide"));
    expect(etats.slice(8)).toEqual(["a_pointer", "recu", "a_pointer", "a_venir"]);
  });

  it("distingue reçu, partiel, impayé et vacant", () => {
    const l = [
      loyer("2026-01-01", { loyer: 690, charges: 60, recu: 750 }),
      loyer("2026-02-01", { loyer: 690, charges: 60, recu: 400 }),
      loyer("2026-03-01", { loyer: 690, charges: 60, recu: 0 }),
      loyer("2026-04-01", { loyer: 0, charges: 0, recu: 0 }),
    ];
    expect(casesLoyers(b, l, 2026, JOUR).slice(0, 4).map((c) => c.etat)).toEqual(
      ["recu", "partiel", "impaye", "vacant"]
    );
  });

  it("n'attend pas de loyer d'un bien vacant", () => {
    const vacant = bien({ actuellement_loue: false });
    expect(
      casesLoyers(vacant, [], 2026, JOUR).every((c) => c.etat === "vide")
    ).toBe(true);
  });

  it("impute un paiement partiel sur le loyer avant les charges", () => {
    const l = (recu: number) =>
      loyerHorsCharges(loyer("2026-01-01", { loyer: 690, charges: 60, recu }));
    expect(l(400)).toBe(400);
    expect(l(720)).toBe(690);
    expect(l(750)).toBe(690);
    expect(l(1_500)).toBe(1_440); // rattrapage d'un arriéré
  });
});

describe("bilan d'une année", () => {
  const b = bien({ prix_achat: 14_500, frais_notaire: 1_900 });

  it("solde = loyers hors charges, moins dépenses et échéances", () => {
    const s = suivi({
      loyers: [
        loyer("2026-01-01", { loyer: 95, recu: 95 }),
        loyer("2026-02-01", { loyer: 95, recu: 50 }),
        loyer("2025-12-01", { loyer: 95, recu: 95 }),
      ],
      depenses: [
        depense({ montant: 160 }),
        depense({ id: "d2", nature: "copropriete", montant: 40.5 }),
        depense({ id: "d3", date: "2025-10-15", montant: 155 }),
      ],
    });
    const r = bilanAnnee(b, s, 2026, JOUR);
    expect(r.loyers).toBe(145);
    expect(r.resteDu).toBe(45);
    expect(r.totalDepenses).toBe(200.5);
    expect(r.depenses.copropriete).toBe(40.5);
    // À l'euro : 145 − 201 − 0, tel que la ligne s'affiche.
    expect(tresorerieDe([r])).toEqual({ encaisse: 145, depenses: 201, prets: 0, solde: -56 });
  });

  it("n'affiche pas de solde quand rien n'est suivi ou que le prêt est incomplet", () => {
    expect(tresorerieDe([bilanAnnee(b, suivi(), 2026, JOUR)])).toBeNull();
    const incomplet = bilanAnnee(
      bien({ credit: true }),
      suivi({ loyers: [loyer("2026-01-01")] }),
      2026,
      JOUR
    );
    expect(tresorerieDe([incomplet])).toMatchObject({ prets: null, solde: null });
  });

  it("ne donne un rendement que sur douze mois pointés", () => {
    const mois = Array.from({ length: 12 }, (_, i) =>
      loyer(`2025-${String(i + 1).padStart(2, "0")}-01`, { loyer: 95, recu: 95 })
    );
    const plein = bilanAnnee(b, suivi({ loyers: mois }), 2025, JOUR);
    expect(rendementNet(b, plein)).toBeCloseTo((1_140 / 16_400) * 100, 5);
    const partiel = bilanAnnee(b, suivi({ loyers: mois.slice(1) }), 2025, JOUR);
    expect(rendementNet(b, partiel)).toBeNull();
  });
});

describe("tableaux à l'euro", () => {
  it("les colonnes du parc s'additionnent telles qu'affichées", () => {
    const biens = [11_811.4, 78_469.4, 65_038.4].map((crd, i) =>
      bien({
        id: `b${i}`,
        prix_achat: 100_000,
        credit: true,
        credit_taux: 2,
        credit_mensualite: 500,
        credit_crd: crd,
        credit_crd_date: JOUR,
      })
    );
    const lignes = biens.map((b) => situationAu(b, [], JOUR));
    const parc = situationParc(biens, [], JOUR);
    expect(parc.dette).toBe(lignes.reduce((s, l) => s + l.dette!, 0));
    expect(parc.net).toBe(lignes.reduce((s, l) => s + l.net!, 0));
    expect(parc.net).toBe(parc.valeur - parc.dette);
  });
});
