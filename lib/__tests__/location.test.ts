import { describe, expect, it } from "vitest";
import { bienVierge } from "../bien";
import {
  bailPropose,
  controles,
  ficheDuBail,
  irlPublie,
  lireBail,
  locatairesDe,
  manquants,
  termeDe,
  texteAnnonce,
  type Bail,
  type Contexte,
} from "../location/bail";
import { enLettres, eurosEnLettres } from "../location/lettres";
import {
  bilan,
  piecesAttendues,
  TRAITS_VIERGES,
  typeLocation,
  validite,
  type NomDocument,
} from "../location/pieces";
import { rappels } from "../agenda";
import { formatDate } from "../format";
import { Lecteur } from "../saisie";
import type { Bien, Evenement, NaturePiece, Piece, TraitsLogement } from "../types";
import { suivi } from "./fabriques";

const JOUR = "2026-12-24";

const appartement = (o: Partial<Bien> = {}) =>
  bienVierge({
    id: "a",
    type: "appartement",
    actuellement_loue: false,
    loyer_mensuel: 700,
    charges_recuperables_mensuelles: 60,
    surface_m2: 44,
    classe_dpe: "D",
    ...o,
  });

const piece = (nature: NaturePiece, etablie_le: string | null, o: Partial<Piece> = {}): Piece => ({
  id: `${nature}-${etablie_le}`,
  bien_id: "a",
  nature,
  libelle: null,
  etablie_le,
  sans_limite: false,
  chemin: null,
  fichier: null,
  created_at: `${etablie_le ?? JOUR}T10:00:00Z`,
  ...o,
});

const sejour = (debut: string, fin: string): Evenement => ({
  id: `s-${debut}`,
  bien_id: "a",
  type: "sejour",
  debut,
  fin,
  personne: "M. Ancien",
  libelle: null,
  montant: null,
  fait: false,
  repete_mois: null,
  depense_id: null,
});

function etats(
  bien: Bien,
  traits: Partial<TraitsLogement> = {},
  pieces: Piece[] = [],
  evenements: Evenement[] = []
) {
  const l = piecesAttendues({
    bien,
    traits: { ...TRAITS_VIERGES, ...traits },
    pieces,
    evenements,
    jour: JOUR,
  });
  return Object.fromEntries(l.map((p) => [p.nature, p.etat]));
}

describe("montants en lettres", () => {
  it("suit l'accord de cent, vingt et mille", () => {
    const attendu: [number, string][] = [
      [0, "zéro"],
      [21, "vingt et un"],
      [71, "soixante et onze"],
      [77, "soixante-dix-sept"],
      [80, "quatre-vingts"],
      [81, "quatre-vingt-un"],
      [91, "quatre-vingt-onze"],
      [100, "cent"],
      [101, "cent un"],
      [200, "deux cents"],
      [201, "deux cent un"],
      [280, "deux cent quatre-vingts"],
      [1000, "mille"],
      [1999, "mille neuf cent quatre-vingt-dix-neuf"],
      [80_000, "quatre-vingt mille"],
      [200_000, "deux cent mille"],
      [2_000_000, "deux millions"],
    ];
    for (const [n, mots] of attendu) expect(enLettres(n)).toBe(mots);
  });

  it("dit les euros et les centimes", () => {
    expect(eurosEnLettres(1)).toBe("un euro");
    expect(eurosEnLettres(750.5)).toBe("sept cent cinquante euros et cinquante centimes");
    expect(eurosEnLettres(0.01)).toBe("zéro euro et un centime");
    expect(eurosEnLettres(1_000_000)).toBe("un million d'euros");
    expect(eurosEnLettres(27_360)).toBe("vingt-sept mille trois cent soixante euros");
  });
});

describe("pièces exigées", () => {
  it("dépend du type de location", () => {
    const vide = etats(appartement());
    expect(vide).toMatchObject({ bail: "manque", notice: "manque", etat_des_lieux: "manque" });
    expect(vide.inventaire).toBeUndefined();
    expect(vide.immatriculation).toBeUndefined();

    const meuble = etats(appartement({ location_meublee: true, type_location_meublee: "longue_duree" }));
    expect(meuble).toMatchObject({ inventaire: "manque", immatriculation: "manque" });

    const tourisme = etats(
      appartement({ location_meublee: true, type_location_meublee: "tourisme_non_classe" })
    );
    expect(tourisme).toMatchObject({ enregistrement: "manque", bail: "facultative" });
    expect(tourisme.notice).toBeUndefined();
    expect(tourisme.caution).toBeUndefined();

    const box = etats(bienVierge({ id: "a", type: "box" }));
    expect(Object.keys(box).sort()).toEqual(
      ["assurance", "assurance_locataire", "bail", "etat_des_lieux", "risques", "titre"].sort()
    );
  });

  it("tire de l'âge du bâtiment les diagnostics à faire", () => {
    expect(etats(appartement())).toMatchObject({ plomb: "a_preciser", electricite: "a_preciser", gaz: "a_preciser" });
    expect(etats(appartement(), { annee_construction: 1930, gaz: true })).toMatchObject({
      plomb: "manque",
      amiante: "manque",
      electricite: "manque",
      gaz: "manque",
    });
    expect(
      etats(appartement(), { annee_construction: 1930, annee_electricite: 2020, gaz: false })
    ).toMatchObject({ plomb: "manque", electricite: "sans_objet", gaz: "sans_objet" });
    expect(etats(appartement(), { annee_construction: 2015, gaz: true })).toMatchObject({
      plomb: "sans_objet",
      amiante: "sans_objet",
      electricite: "sans_objet",
      gaz: "sans_objet",
    });
  });

  it("juge la validité à la signature", () => {
    const t = { annee_construction: 1930, zone_risques: true };
    const p = (n: NaturePiece, d: string, o = {}) => etats(appartement(), t, [piece(n, d, o)])[n];
    expect(p("risques", "2026-07-01")).toBe("en_regle");
    expect(p("risques", "2026-06-01")).toBe("perimee");
    expect(p("plomb", "2019-01-01")).toBe("perimee");
    expect(p("plomb", "2019-01-01", { sans_limite: true })).toBe("en_regle");
    expect(p("dpe", "2020-05-01")).toBe("perimee");
    expect(p("dpe", "2022-05-01")).toBe("en_regle");
    expect(etats(appartement(), t, [piece("risques", null)]).risques).toBe("a_dater");

    // Loué depuis 2024 : le diagnostic valait à la signature, il n'est pas à refaire.
    const loue = appartement({ actuellement_loue: true, bail_debut: "2024-03-01" });
    expect(etats(loue, t, [piece("risques", "2024-01-10")]).risques).toBe("en_regle");
    expect(etats(loue, t, [piece("risques", "2023-01-10")]).risques).toBe("perimee");
  });

  it("prend la date du DPE sur la fiche, et la pièce la plus récente", () => {
    expect(etats(appartement({ dpe_date: "2023-02-01" })).dpe).toBe("en_regle");
    expect(
      etats(appartement({ dpe_date: "2017-02-01" }), {}, [
        piece("dpe", "2017-02-01"),
        piece("dpe", "2025-02-01"),
      ]).dpe
    ).toBe("en_regle");
  });

  it("ne compte pas au nouveau locataire les actes du précédent", () => {
    const vacant = appartement();
    const ancien = [piece("bail", "2021-02-01"), piece("assurance_locataire", "2023-10-01")];
    expect(etats(vacant, {}, ancien, [sejour("2021-02-01", "2024-02-15")])).toMatchObject({
      bail: "manque",
      assurance_locataire: "manque",
    });
    const reloue = appartement({ actuellement_loue: true, bail_debut: "2024-03-01" });
    const l = piecesAttendues({
      bien: reloue,
      traits: TRAITS_VIERGES,
      pieces: [...ancien, piece("bail", "2024-02-20")],
      evenements: [sejour("2021-02-01", "2024-02-15")],
      jour: JOUR,
    }).find((p) => p.nature === "bail")!;
    expect(l.etat).toBe("en_regle");
    expect(l.siennes).toHaveLength(1);
    expect(l.anciennes).toHaveLength(1);
  });

  it("ne donne pas pour courante une date de validité passée", () => {
    const risques = (jour: string, loue: boolean) =>
      piecesAttendues({
        bien: appartement({ actuellement_loue: loue, bail_debut: loue ? "2024-02-01" : null }),
        traits: { ...TRAITS_VIERGES, zone_risques: true },
        pieces: [piece("risques", "2024-01-15")],
        evenements: [],
        jour,
      }).find((p) => p.nature === "risques")!;
    expect(validite(risques(JOUR, true), JOUR)).toBe("valable à la signature");
    expect(validite(risques("2024-03-01", true), "2024-03-01")).toMatch(/^jusqu'au 15 juillet 2024$/);
    expect(risques(JOUR, false).etat).toBe("perimee");
    expect(validite(risques(JOUR, false), JOUR)).toMatch(/2024/);
  });

  it("connaît un dossier complet", () => {
    const box = bienVierge({ id: "a", type: "box", actuellement_loue: true, bail_debut: "2026-01-01" });
    const l = piecesAttendues({
      bien: box,
      traits: { ...TRAITS_VIERGES, zone_risques: false },
      pieces: [
        piece("bail", "2025-12-20"),
        piece("assurance_locataire", "2026-01-01"),
        piece("titre", null),
      ],
      evenements: [],
      jour: JOUR,
    });
    expect(bilan(l)).toBeNull();
  });

  it("sépare ce qui manque de ce qui dépend du bien", () => {
    const l = (traits: Partial<TraitsLogement>) =>
      piecesAttendues({
        bien: appartement(),
        traits: { ...TRAITS_VIERGES, ...traits },
        pieces: [],
        evenements: [],
        jour: JOUR,
      });
    // Plomb, électricité, gaz, amiante, risques, bruit, permis de louer.
    expect(bilan(l({}))).toMatch(/, 7 à préciser$/);
    expect(
      bilan(l({ annee_construction: 2015, gaz: false, zone_risques: false, zone_bruit: false, permis_louer: "non" }))
    ).toMatch(/^\d+ pièces à réunir$/);
  });
});

const contexte = (bien: Bien, bail: Bail, document: NomDocument = "bail"): Contexte => ({
  bien,
  type: typeLocation(bien),
  document,
  bail,
});

describe("contrôles", () => {
  it("signale ce que la loi refuse", () => {
    const c = (b: Partial<Bien>, d: Bail, doc?: NomDocument) =>
      controles(contexte(appartement(b), d, doc), JOUR).join(" ");
    expect(c({ classe_dpe: "G" }, {})).toMatch(/DPE G/);
    expect(c({ classe_dpe: "G", code_postal: "97400" }, {})).toBe("");
    expect(c({ classe_dpe: "F" }, { debut: "2027-06-01" })).toBe("");
    expect(c({ classe_dpe: "F" }, { debut: "2028-01-01" })).toMatch(/2028/);
    expect(c({ classe_dpe: "G", code_postal: "97400" }, { debut: "2028-01-01" })).toMatch(/DPE G/);
    expect(c({ classe_dpe: "F" }, { loyer: 720, dernier_loyer: 700 })).toMatch(/précédent locataire/);
    expect(c({ classe_dpe: "F", code_postal: "97400" }, { loyer: 720, dernier_loyer: 700 })).toMatch(/DPE F/);
    expect(c({}, { loyer: 720, dernier_loyer: 700 })).toBe("");
    expect(c({}, { loyer: 720, dernier_loyer: 700, zone_tendue: "oui" })).toMatch(/Zone tendue/);
    expect(c({}, { loyer: 700, dernier_loyer: 700, zone_tendue: "oui" })).toBe("");
    expect(c({}, { loyer: 700, depot: 700 })).toBe("");
    expect(c({}, { loyer: 700, depot: 1400 })).toMatch(/Dépôt/);
    expect(c({ location_meublee: true }, { loyer: 700, depot: 1400 })).toBe("");
    expect(c({ zone_encadrement: true }, { loyer: 700, loyer_majore: 15 })).toMatch(/plafond, 660/);
    expect(c({ zone_encadrement: true }, { loyer: 700, loyer_majore: 15, complement_loyer: 40 })).toBe("");
    expect(c({}, { duree_mois: 6 })).toMatch(/12 mois/);
    expect(c({ location_meublee: true }, { duree_mois: 9 })).toMatch(/12 mois/);
    expect(c({ location_meublee: true }, { duree_mois: 9, etudiant: true })).toBe("");
    expect(c({ assurance_gli_annuelle: 200 }, {}, "caution")).toMatch(/loyers impayés/);
    expect(c({ assurance_gli_annuelle: 200 }, { etudiant: true }, "caution")).toBe("");
    expect(c({}, { bailleur_qualite: "morale" }, "caution")).toMatch(/société/);
    expect(c({}, { bailleur_qualite: "sci_familiale" }, "caution")).toBe("");
  });

  it("nomme les champs requis encore vides, selon le cas", () => {
    const cles = (b: Partial<Bien>, d: Bail, doc?: NomDocument) =>
      manquants(contexte(appartement(b), d, doc)).map((x) => x.cle);
    expect(cles({}, {})).toContain("identifiant_fiscal");
    expect(cles({}, { duree_mois: 24 })).toContain("motif_duree");
    expect(cles({}, { duree_mois: 36 })).not.toContain("motif_duree");
    expect(cles({ zone_encadrement: true }, {})).toContain("loyer_majore");
    expect(cles({}, {})).not.toContain("loyer_majore");
    expect(cles({}, {})).toContain("zone_tendue");
    expect(cles({ zone_encadrement: true }, {})).not.toContain("zone_tendue");
    expect(cles({}, { locataires: "Ana\nBo" }, "caution")).toContain("caution_pour");
    expect(cles({}, { locataires: "Ana" }, "caution")).not.toContain("caution_pour");
  });
});

describe("contenu du bail", () => {
  const proposer = (bien: Bien, o: Partial<Parameters<typeof bailPropose>[0]> = {}) =>
    bailPropose({
      bien,
      enregistre: {},
      autres: [],
      loyers: [],
      depenses: [],
      evenements: [],
      jour: JOUR,
      ...o,
    });

  it("reprend la fiche d'un bien loué", () => {
    const d = proposer(
      appartement({
        actuellement_loue: true,
        bail_locataire: "M. Benali",
        bail_debut: "2024-03-01",
        bail_fin: "2027-02-28",
        bail_depot: 690,
      })
    );
    expect(d).toMatchObject({ locataires: "M. Benali", duree_mois: 36, depot: 690, loyer: 700 });
    expect(termeDe(d)).toBe("2027-02-28");
  });

  it("prépare le bail suivant d'un bien encore occupé", () => {
    const b = appartement({
      actuellement_loue: true,
      bail_locataire: "Ana, Bo",
      bail_debut: "2024-03-01",
      bail_depot: 690,
    });
    const d = proposer(b, { enregistre: { locataires: null, chauffage: "Individuel" } });
    expect(d).toMatchObject({ locataires: null, debut: null, depot: null, dernier_loyer: 700, chauffage: "Individuel" });
    // Le bail signé et reporté est celui du locataire en place.
    expect(proposer(b, { enregistre: { locataires: "Ana\nBo" } })).toMatchObject({ debut: "2024-03-01", dernier_loyer: null });
  });

  it("propose à un bien vacant le dernier loyer et les travaux faits depuis", () => {
    const loyer = (mois: string, montant: number) => ({
      id: mois, bien_id: "a", mois, loyer: montant, charges: 60, recu: montant + 60, recu_le: mois,
    });
    const depense = (date: string, libelle: string) => ({
      id: date, bien_id: "a", date, nature: "travaux" as const, montant: 460, libelle,
      chantier: null, fournisseur: null, ordures_menageres: null,
    });
    const d = proposer(appartement(), {
      loyers: [loyer("2026-08-01", 680), loyer("2026-09-01", 690)],
      depenses: [depense("2026-05-01", "Avant"), depense("2026-10-02", "Peinture")],
      evenements: [sejour("2022-01-01", "2026-09-30")],
    });
    expect(d.locataires).toBeNull();
    expect(d.dernier_loyer).toBe(690);
    expect(d.travaux).toMatch(/^Peinture : 460/);
    expect(d.duree_mois).toBe(36);
  });

  it("passe de la part de l'indivisaire au loyer entier, et retour", () => {
    const b = appartement({ mode_detention: "indivision", quote_part: 50, loyer_mensuel: 350 });
    const d = proposer(b);
    expect(d.loyer).toBe(700);
    expect(ficheDuBail(b, { ...d, debut: "2027-01-01", locataires: "Ana\nBo" })).toMatchObject({
      loyer_mensuel: 350,
      bail_locataire: "Ana, Bo",
      bail_debut: "2027-01-01",
      bail_fin: "2029-12-31",
      actuellement_loue: true,
    });
  });

  it("propose le dernier IRL paru à la date du bail", () => {
    expect(["2026-12-24", "2026-10-17", "2026-10-16", "2027-01-05", "2027-01-20"].map(irlPublie)).toEqual([
      "T3 2026", "T3 2026", "T2 2026", "T3 2026", "T4 2026",
    ]);
  });

  it("reprend le propriétaire saisi pour un autre bien", () => {
    const d = proposer(appartement(), { autres: [{}, { bailleur: "SCI Garonne", bailleur_qualite: "morale" }] });
    expect(d.bailleur).toBe("SCI Garonne");
    expect(d.duree_mois).toBe(72);
  });

  it("ne vide pas un champ que le formulaire ne montre pas", () => {
    const f = new FormData();
    f.set("bailleur", "Mme Roux");
    f.set("loyer", "712,50");
    const c = contexte(appartement(), { loyer_majore: 15, motif_duree: "Retour", caution: "Léa" });
    const d = lireBail(new Lecteur(f), c);
    expect(d).toMatchObject({ bailleur: "Mme Roux", loyer: 712.5, loyer_majore: 15, caution: "Léa" });
    expect(d.locataires).toBeNull();
    expect(locatairesDe({ locataires: " Ana \n\nBo\r\n" })).toEqual(["Ana", "Bo"]);
  });

  it("met dans l'annonce les mentions exigées", () => {
    const t = texteAnnonce(
      appartement({ classe_dpe: "F", ville: "Toulouse" }),
      { loyer: 700, charges: 60, depot: 700, classe_climat: "C", energie: "entre 900 et 1 200 €", energie_annee: "2023" },
      "vide",
      true
    ).replace(/\s/g, " ");
    expect(t).toMatch(/760 € par mois charges comprises/);
    expect(t).toMatch(/Classe énergie : F\. Classe climat : C/);
    expect(t).toMatch(/consommation énergétique excessive/);
    expect(t).toMatch(/entre 900 et 1 200 € \(prix de l'énergie de 2023\)/);
    expect(t).toMatch(/Géorisques/);
  });
});

describe("rappel de l'attestation d'assurance", () => {
  const b = appartement({ actuellement_loue: true, bail_debut: "2025-01-10", bail_locataire: "Mme F." });
  const lus = (d: string) =>
    rappels([b], suivi({ pieces: [piece("assurance_locataire", d)] }), JOUR).filter((r) =>
      /assurance/.test(r.texte)
    );
  it("revient chaque année, pour le locataire actuel seulement", () => {
    expect(lus("2026-01-10")).toHaveLength(1);
    expect(lus("2026-01-10")[0].urgence).toBe("a_venir");
    expect(lus("2025-01-10")[0].urgence).toBe("a_faire");
    expect(lus("2026-06-10")).toHaveLength(0);
    expect(lus("2023-01-10")).toHaveLength(0);
  });
});

describe("dates en toutes lettres", () => {
  it("écrit le premier du mois comme on le dit", () => {
    expect(formatDate("2024-03-01")).toMatch(/^1er mars 2024$/);
    expect(formatDate("2024-03-11")).toMatch(/^11 mars 2024$/);
  });
});
