import { describe, expect, it } from "vitest";
import { bienVierge } from "@/lib/bien";
import { aVenir } from "../avenir";
import { etatBien } from "../dire";
import { encoreLa, partirDe, traitsReels, villeDuBien, type DossierReel, type Reponses } from "../depuis";
import { echeanceDuMois, jourDe, restantDu, valeurBien } from "../etat";
import { batimentJeu, lotirJeu, PLACES, planPour, surLaCarte } from "../plateau";
import { commencer } from "../personnages";
import { CLES_VILLE, VILLES } from "../lieux";
import { vivre } from "./robot";

const REPONSES: Reponses = {
  prenom: "Alex",
  age: 41,
  ville: "ailleurs",
  metier: "Géomètre",
  contrat: "cdi",
  salaire: 2700,
  depuis: 80,
  conjoint: null,
  enfants: [6],
  epargne: 22_000,
  toit: { mode: "locataire", loyer: 780, surface: 61 },
  projet: "libre",
  annees: 10,
};
const T2 = bienVierge({
  id: "a1",
  user_id: "quelqu-un",
  type: "appartement",
  nom: "Deux-pièces des Halles",
  ville: "Brest",
  code_postal: "29200",
  surface_m2: 43,
  classe_dpe: "C",
  prix_achat: 96_000,
  date_achat: "2021-03-10",
  actuellement_loue: true,
  loyer_mensuel: 590,
  charges_recuperables_mensuelles: 45,
  bail_locataire: "Nom Réel",
  bail_debut: "2024-09-01",
  bail_fin: "2027-08-31",
  en_copropriete: true,
  charges_copro_annuelles: 820,
  credit: true,
  credit_montant: 90_000,
  credit_taux: 1.4,
  credit_duree_mois: 240,
  credit_date_debut: "2021-04-10",
});
const BOX = bienVierge({ id: "a2", type: "box", nom: null, ville: "Quimper", prix_achat: 11_000, actuellement_loue: false });
const DOSSIER: DossierReel = {
  biens: [T2, BOX],
  valeurs: [{ bien_id: "a1", date: "2026-10-01", montant: 118_000 }],
  profil: null,
};

describe("partir de sa situation", () => {
  const e = partirDe(REPONSES, DOSSIER, 9);

  it("laisse de côté un bien vendu, dont la fiche reste au dossier", () => {
    expect(encoreLa(T2)).toBe(true);
    expect(encoreLa({ ...T2, vendu_le: null } as typeof T2)).toBe(true);
    expect(encoreLa({ ...T2, vendu_le: "2026-06-30" } as typeof T2)).toBe(false);
  });

  it("reprend la valeur, le loyer et le prêt du dossier", () => {
    const b = e.biens[0];
    expect(valeurBien(e, b)).toBeCloseTo(118_000, -1);
    expect(b.loyer_mensuel).toBe(590);
    expect(echeanceDuMois({ ...b }, "2027-02-01")).toBeGreaterThan(400);
    expect(restantDu(b, jourDe(e))).toBeLessThan(90_000);
    expect(e.fiches.a1.usage).toBe("nu");
    expect(e.fiches.a2.usage).toBe("vide");
  });

  it("laisse dehors le nom du locataire et le compte", () => {
    const texte = JSON.stringify(e);
    expect(texte).not.toContain("Nom Réel");
    expect(texte).not.toContain("quelqu-un");
  });

  it("reconnaît une ville du jeu, et range les autres « ailleurs »", () => {
    expect(villeDuBien(T2)).toBe("brest");
    expect(villeDuBien(BOX)).toBe("ailleurs");
    expect(villeDuBien({ ville: "SAINT ETIENNE", code_postal: null })).toBe("saint-etienne");
    expect(villeDuBien({ ville: "Marseille 5e", code_postal: null })).toBe("marseille");
    expect(villeDuBien({ ville: null, code_postal: null })).toBe("ailleurs");
  });

  it("borne une valeur aberrante", () => {
    expect(traitsReels(T2, 90_000_000).calage!.prix).toBe(4);
    expect(traitsReels(T2, null).calage!.prix).toBe(1);
  });

  it("tient jusqu'au bout, avec un logement à soi", () => {
    const chezSoi = partirDe(
      { ...REPONSES, toit: { mode: "chez-soi", maison: true, surface: 96, valeur: 240_000, du: 110_000, reste: 12 } },
      DOSSIER,
      4
    );
    expect(chezSoi.toit.mode).toBe("chez-soi");
    const maison = chezSoi.biens[0];
    expect(valeurBien(chezSoi, maison)).toBeCloseTo(240_000, -1);
    expect(restantDu(maison, jourDe(chezSoi))).toBe(110_000);
    const fin = vivre(chezSoi, 200, { usage: "nu", candidats: "c0" });
    expect(fin.terminee).toBe(true);
    expect(Number.isFinite(fin.compte)).toBe(true);
  });
});

describe("le plateau", () => {
  it("donne à chaque ville son bâtiment, et au reste le sien", () => {
    expect(batimentJeu({ ville: "paris", sorte: "t2", epoque: "ancien" })).toBe("haussmann");
    expect(batimentJeu({ ville: "paris", sorte: "t2", epoque: "recent" })).toBe("residence");
    expect(batimentJeu({ ville: "paris", sorte: "t2", epoque: "annees-80" })).toBe("immeuble");
    expect(batimentJeu({ ville: "brest", sorte: "t2", epoque: "apres-guerre" })).toBe("perret");
    expect(batimentJeu({ ville: "paris", sorte: "box", epoque: "ancien" })).toBe("box");
    expect(batimentJeu({ ville: "brest", sorte: "maison", epoque: "ancien" })).toBe("pavillon");
  });

  it("met chez soi devant, et ne déplace personne quand on achète", () => {
    const chez = { cle: "chez", batiment: "haussmann", chez: true } as const;
    const ou = (n: number) =>
      lotirJeu(
        [chez, ...Array.from({ length: n }, (_, i) => ({ cle: `b${i}`, batiment: "canut" as const, chez: false }))],
        planPour(6)
      ).map((l) => l.occupant?.cle ?? "");
    expect(ou(2)).toEqual(["b0", "b1", "", "", "", "chez"]);
    // Le troisième va à droite : ni derrière chez soi, ni devant le premier.
    expect(ou(3)).toEqual(["b0", "b1", "", "", "b2", "chez"]);
    for (let n = 1; n < 4; n++)
      ou(n).forEach((cle, i) => {
        if (cle) expect(ou(n + 1)[i]).toBe(cle);
      });
    expect(ou(4).filter((c) => !c)).toHaveLength(1);
  });

  it("ne cache pas un garage derrière un immeuble", () => {
    const lots = lotirJeu(
      [
        { batiment: "haussmann", chez: true },
        { batiment: "box" },
        { batiment: "canut" },
        { batiment: "canut" },
        { batiment: "canut" },
      ],
      planPour(6)
    );
    const box = lots.find((l) => l.occupant?.batiment === "box")!;
    const devant = lots.find((l) => Math.abs(l.x - box.x - 8.4) < 1 && Math.abs(l.z - box.z - 8.4) < 1);
    expect(devant?.occupant ?? null).toBeNull();
  });

  it("garde chaque ville sur la carte", () => {
    for (const c of CLES_VILLE) {
      const [lon, lat] = VILLES[c].ou;
      expect(Math.hypot(PLACES[c][0] - lon, PLACES[c][1] - lat)).toBeLessThan(0.5);
      const p = surLaCarte(PLACES[c]);
      for (const v of [p.left, p.top]) {
        expect(parseFloat(v)).toBeGreaterThan(5);
        expect(parseFloat(v)).toBeLessThan(95);
      }
    }
  });
});

describe("les mots et l'agenda", () => {
  it("dit l'état d'un bien et ce qu'on sait de la suite", () => {
    const e = partirDe(REPONSES, DOSSIER, 9);
    expect(etatBien(e, e.biens[0]).mot).toMatch(/^Loué 590/);
    expect(etatBien(e, e.biens[1])).toMatchObject({ mot: "Vide", allume: false });
    const l = aVenir(e);
    expect(l.map((x) => x.mois)).toEqual([...l.map((x) => x.mois)].sort((a, b) => a - b));
    expect(l.find((x) => x.cle === "fonciere")!.mois).toBe(9); // octobre
    expect(l.at(-1)!.cle).toBe("fin");
  });

  it("rappelle à Hélène le délai de son frère", () => {
    expect(aVenir(commencer("helene", { graine: 1 })).find((x) => x.cle === "frere")!.mois).toBe(24);
  });
});
