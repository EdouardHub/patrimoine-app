import { describe, expect, it } from "vitest";
import { nuitsDuMois, type Entree, type Occupation } from "../calendrier";
import {
  batimentDe,
  distance,
  etatLe,
  lotir,
  mouvementsDe,
  planPour,
  presentLe,
  projeter,
  type Batiment,
} from "../quartier";
import type { Evenement } from "../types";

const occ = (debut: string | null, fin: string | null, nom: string | null = null) =>
  ({ cle: `${debut}-${fin}`, debut, fin, nom }) as Occupation;

const entree = (e: Partial<Entree>): Entree => ({
  cle: "x",
  bienId: "b",
  genre: "menage",
  date: "2026-12-24",
  fin: null,
  titre: "Ménage",
  detail: null,
  montant: null,
  fait: null,
  href: null,
  evenement: null,
  ...e,
});

describe("miniature d'un bien", () => {
  const bien = (type: string, meuble = false, sorte: string | null = null) =>
    batimentDe({
      type,
      location_meublee: meuble,
      type_location_meublee: sorte,
    } as Parameters<typeof batimentDe>[0]);

  it("suit le type, puis le mode de location", () => {
    expect(bien("parking")).toBe("parking");
    expect(bien("box")).toBe("box");
    expect(bien("appartement")).toBe("immeuble");
    expect(bien("appartement", true, "longue_duree")).toBe("residence");
    expect(bien("appartement", true, "tourisme_non_classe")).toBe("maisonnette");
  });
});

describe("plan du quartier", () => {
  it("prend le plus petit plateau qui suffit", () => {
    expect([1, 2, 3, 5, 7, 9, 10, 12].map((n) => planPour(n).cle)).toEqual([
      "1x1", "2x1", "2x2", "3x2", "4x2", "3x3", "4x3", "4x3",
    ]);
  });

  it("met les hautes constructions au fond et les terrains libres devant", () => {
    const biens = (["box", "immeuble", "parking", "immeuble", "garage"] as Batiment[]).map(
      (batiment, i) => ({ batiment, i })
    );
    const lots = lotir(biens, planPour(biens.length));
    expect(lots.map((l) => l.occupant?.i ?? null)).toEqual([1, 3, 4, 2, 0, null]);
    const profondeurs = lots.map((l) => projeter(l.x, l.z).y);
    expect([...profondeurs].sort((a, b) => a - b)).toEqual(profondeurs);
  });
});

describe("état d'un bien un jour donné", () => {
  const sejours = [
    occ("2026-12-21", "2026-12-27", "Famille Moreau"),
    occ("2026-12-27", "2027-01-02", "Mme Okafor"),
  ];

  it("libère le lit le jour du départ, au profit de l'arrivée", () => {
    expect(presentLe(sejours, "2026-12-26")?.nom).toBe("Famille Moreau");
    expect(presentLe(sejours, "2026-12-27")?.nom).toBe("Mme Okafor");
    expect(presentLe(sejours, "2027-01-02")).toBeNull();
  });

  it("n'allume pas un bail qui n'a pas commencé", () => {
    expect(etatLe([occ("2027-02-01", null, "M. Benali")], false, "2026-12-24")).toBe("Vacant");
    expect(etatLe([occ("2027-02-01", null, "M. Benali")], false, "2027-02-01")).toBe("M. Benali");
    expect(etatLe([occ(null, null)], false, "2026-12-24")).toBe("Loué");
  });

  it("dit jusqu'à quand, pour un séjour", () => {
    expect(etatLe(sejours, true, "2026-12-24")).toBe("Famille Moreau, jusqu'au 27 déc.");
    expect(etatLe(sejours, true, "2027-01-05")).toBe("Libre");
  });

  it("compte les nuits d'un mois, séjours à cheval compris", () => {
    expect(nuitsDuMois(sejours, "2026-12-01")).toEqual({ nuits: 11, sur: 31 });
    expect(nuitsDuMois(sejours, "2027-01-01")).toEqual({ nuits: 1, sur: 31 });
    expect(nuitsDuMois([occ("2026-11-10", null)], "2027-02-01").nuits).toBe(28);
  });
});

describe("mouvements", () => {
  const sejour = (cle: string, date: string, fin: string, personne: string | null) =>
    entree({
      cle,
      date,
      fin,
      genre: "sejour",
      titre: personne ?? "Séjour",
      montant: 498,
      evenement: { personne } as Evenement,
    });

  it("dédouble un séjour, et range le jour : départ, ménage, arrivée", () => {
    const m = mouvementsDe(
      [
        sejour("a", "2026-12-21", "2026-12-27", "Famille Moreau"),
        sejour("b", "2026-12-27", "2027-01-02", null),
        entree({ cle: "c", date: "2026-12-27", fait: false }),
      ],
      new Set(["b"])
    );
    expect(m.filter((x) => x.date === "2026-12-27").map((x) => x.titre)).toEqual([
      "Départ, Famille Moreau",
      "Ménage",
      "Arrivée",
    ]);
    expect(m[0].detail).toMatch(/^6 nuits, 498/);
  });

  it("parle d'entrée et de sortie hors courte durée", () => {
    const m = mouvementsDe([sejour("a", "2021-02-01", "2024-02-15", "Mme Garnier")], new Set());
    expect(m.map((x) => x.titre)).toEqual(["Entrée, Mme Garnier", "Sortie, Mme Garnier"]);
  });
});

it("situe un jour par rapport à aujourd'hui", () => {
  const dit = (d: string) => distance("2026-12-24", d);
  expect(["2026-12-24", "2026-12-25", "2026-12-23", "2026-12-30", "2026-12-20"].map(dit)).toEqual([
    "Aujourd'hui", "Demain", "Hier", "Dans 6 jours", "Il y a 4 jours",
  ]);
});
