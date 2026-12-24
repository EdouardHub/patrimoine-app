import { describe, expect, it } from "vitest";
import {
  aCompleter,
  casesFoncier,
  casesMeuble,
  immeubles,
  tableau2033B,
  travauxDeclares,
} from "../declaration";
import { fiscalAnnee, PROFIL_VIDE } from "../moteur/fiscal";
import { MILLESIMES } from "../moteur/millesimes";
import { parChantier } from "../suivi";
import type { Bien, Complement, Profil, Suivi } from "../types";
import { bien, depense, evenement, loyer, suivi } from "./fabriques";

const JOUR = "2026-12-31";
const REEL = { regime_foncier: "reel", regime_meuble: "reel" } as const;

function dossier(
  b: Partial<Bien>[],
  s: Partial<Suivi>,
  p: Partial<Profil> = REEL,
  complements: Complement[] = []
) {
  const biens = b.map((x, i) => bien({ id: `b${i + 1}`, ...x }));
  const donnees = suivi(s);
  const f = fiscalAnnee({
    biens,
    suivi: donnees,
    complements,
    profil: { ...PROFIL_VIDE, user_id: "u", tmi: 0.3, ...p },
    annee: 2026,
    jour: JOUR,
    m: MILLESIMES[2026],
  });
  return { biens, suivi: donnees, f, complements };
}
const douze = Array.from({ length: 12 }, (_, i) =>
  loyer(`2026-${String(i + 1).padStart(2, "0")}-01`, { loyer: 690, charges: 60, recu: 750 })
);
const achat = (id: string, montant: number, o: Parameters<typeof depense>[0] = {}) =>
  depense({ id, nature: "travaux", montant, date: `2026-03-${id.padStart(2, "0")}`, ...o });

describe("achats regroupés", () => {
  it("réunit un chantier par bien, garde le reste, le plus récent d'abord", () => {
    const g = parChantier([
      achat("1", 40.2, { chantier: "Salle de bain" }),
      achat("5", 210, { chantier: "Salle de bain" }),
      achat("3", 90),
      achat("4", 10, { chantier: "Salle de bain", bien_id: "b2" }),
    ]);
    expect(g.map((x) => [x.chantier, x.bienId, x.depenses.length, x.total])).toEqual([
      ["Salle de bain", "b1", 2, 250.2],
      ["Salle de bain", "b2", 1, 10],
      [null, "b1", 1, 90],
    ]);
    expect(g[0]).toMatchObject({ du: "2026-03-01", au: "2026-03-05" });
  });

  it("rubrique 400 : un chantier, une entreprise, les petits achats réunis", () => {
    const l = travauxDeclares(
      [
        achat("1", 812.4, { chantier: "Salle de bain", fournisseur: "Leroy, Toulouse" }),
        achat("9", 120.3, { chantier: "Salle de bain", fournisseur: "Point P, Muret" }),
        achat("2", 300, { libelle: "Robinet", fournisseur: "Pujol, Toulouse" }),
        achat("8", 118, { libelle: "Joint", fournisseur: "Pujol, Toulouse" }),
        achat("4", 1_460, { libelle: "Chauffe-eau" }),
        achat("5", 12.5, { libelle: "Ampoules" }),
        achat("6", 30.6, { libelle: "Serrure" }),
      ],
      2_854
    );
    expect(l).toEqual([
      { nature: "Chauffe-eau", entreprise: null, date: "2026-03-04", montant: 1_460, nb: 1 },
      {
        nature: "Salle de bain",
        entreprise: "Point P, Muret ; Leroy, Toulouse",
        date: "2026-03-09",
        montant: 933,
        nb: 2,
      },
      {
        nature: "Joint, Robinet",
        entreprise: "Pujol, Toulouse",
        date: "2026-03-08",
        montant: 418,
        nb: 2,
      },
      {
        nature: "Petit entretien : Serrure, Ampoules",
        entreprise: null,
        date: "2026-03-06",
        montant: 43,
        nb: 2,
      },
    ]);
  });

  it("retrouve la ligne 224 à l'euro près, quel que soit l'arrondi", () => {
    const montants = (total: number, ...m: number[]) =>
      travauxDeclares(m.map((v, i) => achat(String(i + 1), v)), total).map((x) => x.montant);
    // Une facture ronde garde son montant.
    expect(montants(2_466, 1_460, 901.25, 104.4)).toEqual([1_460, 901, 105]);
    expect(montants(901, 200.4, 300.4, 400.45)).toEqual([401, 300, 200]);
    expect(montants(601, 200.6, 400.6)).toEqual([401, 200]);
  });
});

describe("2044 d'un immeuble", () => {
  const T2: Partial<Bien> = {
    type: "appartement",
    nom: "T2",
    adresse: "8 rue de la République",
    code_postal: "31300",
    ville: "Toulouse",
    date_achat: "2019-04-12",
    bail_debut: "2026-04-01",
    bail_locataire: "M. Benali",
    credit: true,
    credit_montant: 120_000,
    credit_taux: 1.6,
    credit_duree_mois: 240,
    credit_date_debut: "2019-05-05",
    credit_assurance_annuelle: 240,
    credit_preteur: "Banque postale, Toulouse",
    credit_signe_le: "2019-03-20",
  };
  const annee: Partial<Suivi> = {
    loyers: douze,
    depenses: [
      depense({ montant: 1_012, ordures_menageres: 142 }),
      achat("1", 80.4, { chantier: "Cuisine", fournisseur: "Ikea" }),
      achat("2", 420.2, { chantier: "Cuisine", fournisseur: "Ikea" }),
    ],
    evenements: [
      evenement({ debut: "2023-01-01", fin: "2026-03-15", personne: "Mme Garnier" }),
      evenement({ debut: "2020-01-01", fin: "2022-12-31", personne: "M. Ancien" }),
    ],
  };

  it("suit l'ordre de l'imprimé et s'additionne", () => {
    const d = dossier([T2], annee);
    const [i] = immeubles(d.f.foncier!, d.biens, d.suivi, [], 2026);
    const de = (code: string) => i.lignes.find((l) => l.code === code)!;
    expect(i.lignes.map((l) => l.code)).toEqual([
      "211", "222", "224", "227", "240", "250", "261",
    ]);
    expect(de("211")).toMatchObject({ montant: 8_280 });
    expect(de("227")).toMatchObject({ montant: 870 });
    expect(de("227").detail).toMatch(/1\s012\s€ payés, moins 142\s€ d'ordures ménagères/);
    expect(de("240").montant).toBe(20 + 501 + 870);
    expect(de("261").montant).toBe(de("211").montant - de("240").montant - de("250").montant);
    expect(i.travaux.reduce((s, t) => s + t.montant, 0)).toBe(de("224").montant);
    expect(i.pret).toEqual({
      preteur: "Banque postale, Toulouse",
      signeLe: "2019-03-20",
      interets: de("250").montant,
    });
  });

  it("nomme les locataires de l'année, pas les anciens", () => {
    const d = dossier([T2], annee);
    const [i] = immeubles(d.f.foncier!, d.biens, d.suivi, [], 2026);
    expect(i.locataires).toEqual(["Mme Garnier", "M. Benali"]);
  });

  it("ne réclame rien quand tout y est", () => {
    const d = dossier([T2], annee);
    expect(aCompleter(d.f, { foncier: "reel" }, d.biens, d.suivi, [], JOUR)).toEqual([]);
  });

  it("dit ce qui manque, et sur place quand un montant suffit", () => {
    const d = dossier([{ ...T2, adresse: null, code_postal: null, ville: null, credit_preteur: null }], {
      ...annee,
      depenses: [
        depense({ montant: 1_012 }),
        achat("1", 300),
        depense({ id: "c25", date: "2025-04-01", nature: "copropriete", montant: 1_400 }),
      ],
      loyers: [...douze, loyer("2025-12-01", { loyer: 675, charges: 60, recu: 735 })],
    });
    const m = aCompleter(d.f, { foncier: "reel" }, d.biens, d.suivi, [], JOUR);
    expect(m.map((x) => x.saisie?.quoi ?? x.texte)).toEqual([
      "ordures",
      "regularisation",
      "travaux sans entreprise ni magasin, demandés à la rubrique 400",
      "à porter sur la fiche : adresse et prêteur",
    ]);
    expect(m[1].saisie).toMatchObject({ propose: 60 });
  });

  it("au micro, ne parle que des loyers", () => {
    const d = dossier([T2], { depenses: [depense({ montant: 1_012 })] }, { regime_foncier: "micro" });
    const m = aCompleter(d.f, { foncier: "micro" }, d.biens, d.suivi, [], JOUR);
    expect(m.map((x) => x.texte)).toEqual([
      "aucun loyer pointé, le calcul reprend celui de la fiche",
    ]);
  });
});

describe("cases de la déclaration", () => {
  it("foncier : 4BE au micro, 4BA au réel, 4BB et 4BC en déficit", () => {
    const codes = (depenses: Suivi["depenses"], regime: "micro" | "reel") =>
      casesFoncier(dossier([{}], { loyers: douze, depenses }).f.foncier!, regime).map(
        (c) => [c.code, c.montant]
      );
    expect(codes([], "micro")).toEqual([["4BE", 8_280]]);
    expect(codes([], "reel")).toEqual([["4BA", 8_260]]);
    expect(codes([achat("1", 30_260)], "reel")).toEqual([
      ["4BB", 11_300],
      ["4BC", 10_700],
    ]);
  });

  it("meublé au micro : provisions comprises, une case par catégorie", () => {
    const m = { type: "appartement", location_meublee: true } as const;
    const d = dossier(
      [m, { ...m, type_location_meublee: "tourisme_non_classe" }],
      { loyers: [...douze, loyer("2026-07-01", { bien_id: "b2", loyer: 900, recu: 900 })] }
    );
    expect(casesMeuble(d.f.meuble!, "micro").map((c) => [c.code, c.montant])).toEqual([
      ["5NH", 900],
      ["5NI", 9_000],
    ]);
  });

  it("meublé au réel : le tableau 2033-B retombe sur le résultat fiscal", () => {
    const d = dossier(
      [
        {
          type: "appartement",
          location_meublee: true,
          amortissement_annuel: 12_000,
          credit: true,
          credit_montant: 80_000,
          credit_taux: 2.1,
          credit_duree_mois: 240,
          credit_date_debut: "2022-07-05",
          credit_assurance_annuelle: 190,
        },
      ],
      {
        loyers: douze,
        depenses: [
          depense({ montant: 640 }),
          depense({ id: "c", nature: "copropriete", montant: 1_100 }),
          depense({ id: "f", nature: "cfe", montant: 210 }),
        ],
      }
    );
    const t = tableau2033B(d.f.meuble!);
    const de = (code: string) => t.find((l) => l.code === code)?.montant ?? 0;
    expect(de("218")).toBe(9_000);
    expect(de("242")).toBe(1_100 + 190);
    expect(de("244")).toBe(850);
    expect(de("270")).toBe(de("218") - de("264"));
    expect(de("310")).toBe(de("270") - de("294"));
    expect(de("310")).toBeLessThan(0);
    expect(de("310") + de("318")).toBe(d.f.meuble!.resultat);
    expect(de("352")).toBe(0);
    expect(casesMeuble(d.f.meuble!, "reel")).toMatchObject([{ code: "5NA", montant: 0 }]);
  });
});
