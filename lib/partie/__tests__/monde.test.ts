import { describe, expect, it } from "vitest";
import { tirage } from "../hasard";
import { CLES_VILLE, tension, trajet, VILLES } from "../lieux";
import { annoncesAu, repondreOffre } from "../marche";
import { mondeAu, TAUX_DEPART, tauxLivret, tauxPour } from "../monde";

describe("le hasard", () => {
  it("rend toujours la même chose pour la même clé", () => {
    const suite = (g: number) => Array.from({ length: 5 }, () => tirage(g, 12, "alea").f());
    expect(suite(4)).toEqual(suite(4));
    expect(suite(4)).not.toEqual(suite(5));
  });

  it("respecte les poids", () => {
    let a = 0;
    for (let i = 0; i < 2000; i++) if (tirage(i, "p").selon({ a: 3, b: 1 }) === "a") a++;
    expect(a / 2000).toBeGreaterThan(0.71);
    expect(a / 2000).toBeLessThan(0.79);
  });
});

describe("le monde", () => {
  it("part des taux et des prix de décembre 2026", () => {
    const m = mondeAu(7, 0);
    expect(m.taux).toBe(TAUX_DEPART);
    expect(tauxPour(m, 15)).toBe(3.55);
    expect(tauxPour(m, 25)).toBe(3.9);
    expect(CLES_VILLE.every((c) => m.prix[c] === 1)).toBe(true);
  });

  it("rémunère l'épargne comme le livret A : 1,7 % au départ, jamais moins de 0,5 %", () => {
    expect(tauxLivret(mondeAu(7, 0))).toBe(1.7);
    expect(tauxLivret({ irl: 3, taux: 5 })).toBe(3.1);
    expect(tauxLivret({ irl: 0, taux: 1.5 })).toBe(0.5);
  });

  it("ne dépend pas de l'ordre dans lequel on le regarde", () => {
    const loin = mondeAu(31, 180);
    mondeAu(32, 60);
    expect(mondeAu(31, 180)).toEqual(loin);
  });

  it("reste dans des bornes vraisemblables pendant trente ans", () => {
    for (let g = 0; g < 40; g++) {
      const m = mondeAu(g, 360);
      expect(m.taux).toBeGreaterThanOrEqual(1.3);
      expect(m.taux).toBeLessThanOrEqual(7);
      for (const c of CLES_VILLE) {
        expect(m.prix[c]).toBeGreaterThan(0.6);
        expect(m.prix[c]).toBeLessThan(5);
      }
    }
  });
});

describe("les villes et les annonces", () => {
  it("rangent les prix du plus discret au plus demandé", () => {
    for (const c of CLES_VILLE) {
      const { sections } = VILLES[c].prix;
      expect([...sections].sort((a, b) => a - b)).toEqual(sections);
      expect(tension(VILLES[c])).toBeGreaterThan(0);
    }
    expect(trajet("brest", "brest")).toBe(0);
    expect(trajet("brest", "marseille")).toBeGreaterThan(trajet("brest", "rennes"));
  });

  it("proposent chaque mois de quoi chercher, sans doublon", () => {
    for (const c of CLES_VILLE)
      for (const mois of [0, 5, 60]) {
        const l = annoncesAu(3, c, mois);
        expect(l.length).toBeGreaterThan(2);
        expect(new Set(l.map((a) => a.id)).size).toBe(l.length);
        expect(l.every((a) => a.prix > 0 && a.mois <= mois)).toBe(true);
      }
  });

  it("le vendeur accepte son prix, refuse la moitié, et un défaut constaté fait baisser", () => {
    const monde = mondeAu(3, 0);
    let baisse = 0;
    for (const c of CLES_VILLE)
      for (const a of annoncesAu(3, c, 0)) {
        expect(repondreOffre(a, a.prix, monde, false).accord).toBe("oui");
        expect(repondreOffre(a, a.prix * 0.5, monde, true).accord).toBe("non");
        if (!a.defaut) continue;
        const seuil = (connu: boolean) => {
          let p = 0.8;
          while (repondreOffre(a, a.prix * p, monde, connu).accord !== "oui") p += 0.005;
          return p;
        };
        expect(seuil(true)).toBeLessThanOrEqual(seuil(false));
        if (seuil(true) < seuil(false)) baisse++;
      }
    expect(baisse).toBeGreaterThan(0);
  });
});
