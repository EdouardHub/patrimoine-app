import { describe, expect, it } from "vitest";
import { rappels } from "../agenda";
import {
  avecSejours,
  chevauchement,
  echeancesFiche,
  entreesDe,
  finValiditeDpe,
  menagesAPrevoir,
  moisDeSejours,
  occupationsDe,
  semainesDuMois,
  traits,
} from "../calendrier";
import { ajouterJours, ecartJours, rangSemaine } from "../dates";
import { casesLoyers } from "../suivi";
import { bien, depense, evenement, loyer, suivi, valeur } from "./fabriques";

const JOUR = "2026-12-23";
const TOURISME = bien({
  type: "appartement",
  location_meublee: true,
  type_location_meublee: "tourisme_non_classe",
  loyer_mensuel: 600,
});
const sejour = (debut: string, fin: string, o = {}) =>
  evenement({ id: `s-${debut}`, debut, fin, ...o });

describe("dates", () => {
  it("décale et mesure sans se prendre au changement d'heure", () => {
    expect(ajouterJours("2026-03-28", 2)).toBe("2026-03-30");
    expect(ecartJours("2026-10-24", "2026-10-26")).toBe(2);
    expect(ajouterJours("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("semaine du lundi au dimanche", () => {
    expect(rangSemaine("2026-12-21")).toBe(0);
    expect(rangSemaine("2026-12-27")).toBe(6);
    const s = semainesDuMois("2026-12-01");
    expect(s[0][0]).toBe("2026-11-30");
    expect(s.at(-1)!.at(-1)).toBe("2027-01-03");
    expect(semainesDuMois("2027-02-01")).toHaveLength(4);
  });
});

describe("séjours", () => {
  it("un départ et une arrivée le même jour ne se chevauchent pas", () => {
    const l = [sejour("2026-12-10", "2026-12-14")];
    expect(chevauchement(l, "2026-12-14", "2026-12-16")).toBeUndefined();
    expect(chevauchement(l, "2026-12-07", "2026-12-10")).toBeUndefined();
    expect(chevauchement(l, "2026-12-13", "2026-12-16")).toBe(l[0]);
    expect(chevauchement(l, "2026-12-01", "2026-12-31")).toBe(l[0]);
    expect(chevauchement(l, "2026-12-11", "2026-12-12", l[0].id)).toBeUndefined();
  });

  it("nuits du mois, à cheval sur deux mois ; recettes au mois d'arrivée", () => {
    const l = [
      sejour("2026-11-28", "2026-12-03", { montant: 300 }),
      sejour("2026-12-30", "2027-01-02", { montant: 200 }),
    ];
    expect(moisDeSejours(TOURISME, l, "2026-12-01")).toEqual({
      nuits: 4,
      sur: 31,
      recettes: 200,
    });
    expect(moisDeSejours(TOURISME, l, "2026-11-01").nuits).toBe(3);
  });

  it("font le loyer du mois, sauf s'il est déjà pointé ; l'avenir ne compte pas", () => {
    const e = [
      sejour("2026-10-05", "2026-10-07", { montant: 120.1 }),
      sejour("2026-10-15", "2026-10-17", { montant: 130.2 }),
      sejour("2026-11-05", "2026-11-07", { montant: 90 }),
      sejour("2026-12-28", "2026-12-30", { montant: 500 }),
      sejour("2026-12-01", "2026-12-03"),
    ];
    const l = avecSejours([loyer("2026-11-01", { recu: 400, loyer: 400 })], e, JOUR);
    expect(l).toHaveLength(2);
    expect(l[1]).toMatchObject({ mois: "2026-10-01", recu: 250.3, calcule: true });
  });

  it("un mois sans séjour est vide, pas en attente de pointage", () => {
    const etats = casesLoyers(TOURISME, [], 2026, JOUR).map((c) => c.etat);
    expect(etats).not.toContain("a_pointer");
  });

  it("traits : demi-journées au changement, coupés aux bords", () => {
    const semaine = semainesDuMois("2026-12-01")[2]; // 14 au 20
    const [a, b] = traits(
      occupationsDe(TOURISME, [
        sejour("2026-12-10", "2026-12-16"),
        sejour("2026-12-16", "2026-12-23"),
      ]),
      semaine
    );
    expect(a).toMatchObject({ de: 0, a: 2.46, arrivee: false, depart: true });
    expect(b).toMatchObject({ de: 2.54, a: 7, arrivee: true, depart: false });
  });
});

describe("ménages", () => {
  const menage = (debut: string) => evenement({ type: "menage", debut });
  const l = [
    menage("2026-12-01"),
    sejour("2026-12-20", "2026-12-24"),
    sejour("2026-12-24", "2026-12-28"),
    sejour("2027-01-10", "2027-01-12"),
  ];
  it("signale les départs découverts, avec l'arrivée suivante", () => {
    expect(menagesAPrevoir(TOURISME, l, JOUR)).toEqual([
      { depart: "2026-12-24", arrivee: "2026-12-24" },
      { depart: "2026-12-28", arrivee: "2027-01-10" },
      { depart: "2027-01-12", arrivee: null },
    ]);
    expect(
      menagesAPrevoir(TOURISME, [...l, menage("2026-12-24"), menage("2027-01-09")], JOUR)
    ).toEqual([{ depart: "2027-01-12", arrivee: null }]);
  });
  it("se tait si les ménages ne sont pas suivis, ou hors courte durée", () => {
    expect(menagesAPrevoir(TOURISME, l.slice(1), JOUR)).toEqual([]);
    expect(menagesAPrevoir(bien(), l, JOUR)).toEqual([]);
  });
  it("une seule ligne à suivre, et pas de rappel pour un ménage prévu", () => {
    const r = rappels(
      [TOURISME],
      suivi({
        evenements: [...l, menage("2026-12-26")],
        depenses: [depense()],
        valeurs: [valeur("2026-06-01", 90_000)],
      }),
      JOUR
    ).map((x) => x.texte);
    expect(r).toEqual(["3 départs à venir sans ménage noté"]);
  });
});

describe("ce que la fiche sait dater", () => {
  it("validité du DPE selon sa date", () => {
    expect(finValiditeDpe("2016-05-01")).toBe("2022-12-31");
    expect(finValiditeDpe("2019-05-01")).toBe("2024-12-31");
    expect(finValiditeDpe("2021-07-01")).toBe("2031-07-01");
  });
  it("bail : congé, terme et révision, dans la période demandée", () => {
    const b = bien({
      type: "appartement",
      bail_debut: "2024-03-01",
      bail_fin: "2027-02-28",
      bail_irl: "T4 2025",
      classe_dpe: "D",
    });
    const l = echeancesFiche(b, "2026-08-01", "2027-07-31");
    expect(l.map((x) => [x.date, x.titre])).toEqual([
      ["2027-03-01", "Révision du loyer possible"],
      ["2026-08-28", "Dernier jour pour un congé"],
      ["2027-02-28", "Terme du bail"],
    ]);
    // Loyer gelé en F et G.
    const g = echeancesFiche({ ...b, classe_dpe: "G" }, "2026-08-01", "2027-07-31");
    expect(g.map((x) => x.titre)).not.toContain("Révision du loyer possible");
  });
  it("le bail en cours occupe jusqu'à nouvel ordre", () => {
    const o = occupationsDe(bien({ bail_debut: "2024-03-01", bail_locataire: "Mme A" }), []);
    expect(o).toMatchObject([{ debut: "2024-03-01", fin: null, nom: "Mme A" }]);
    expect(occupationsDe(bien({ actuellement_loue: false }), [])).toEqual([]);
  });
});

describe("entrées", () => {
  it("une dépense liée à un événement n'apparaît qu'une fois, avec son montant", () => {
    const l = entreesDe(
      bien(),
      {
        evenements: [
          evenement({ type: "entretien", debut: "2026-12-05", libelle: "Serrure", depense_id: "x" }),
        ],
        depenses: [
          depense({ id: "x", date: "2026-12-05", montant: 80, nature: "travaux" }),
          depense({ id: "y", date: "2026-12-02", montant: 150 }),
        ],
      },
      "2026-12-01",
      "2026-12-31"
    );
    expect(l.map((e) => [e.titre, e.montant])).toEqual([
      ["Taxe foncière", 150],
      ["Serrure", 80],
    ]);
  });
  it("tâche en retard ou proche : à suivre ; faite ou lointaine : non", () => {
    const t = (debut: string, o = {}) =>
      evenement({ id: debut, type: "echeance", debut, libelle: debut, ...o });
    const r = rappels(
      [bien()],
      suivi({
        depenses: [depense()],
        valeurs: [valeur("2026-06-01", 21_000)],
        loyers: Array.from({ length: 12 }, (_, i) =>
          loyer(`2026-${String(i + 1).padStart(2, "0")}-01`)
        ),
        evenements: [
          t("2026-12-10"),
          t("2027-01-05"),
          t("2027-03-01"),
          t("2026-12-20", { fait: true }),
        ],
      }),
      JOUR
    ).map((x) => x.texte);
    expect(r).toEqual(["2026-12-10 : à confirmer", "2027-01-05"]);
  });
});
