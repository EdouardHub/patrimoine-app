import { describe, expect, it } from "vitest";
import { rappels } from "../agenda";
import { bien, depense, loyer, suivi, valeur } from "./fabriques";

const JOUR = "2026-12-23";
const textes = (r: ReturnType<typeof rappels>) => r.map((x) => x.texte);
const aJour = {
  valeurs: [valeur("2026-03-01", 21_000)],
  depenses: [depense()],
};

describe("à suivre", () => {
  it("n'affiche rien pour un bien complet et à jour", () => {
    const b = bien({ created_at: "2026-12-01T00:00:00Z" });
    expect(rappels([b], suivi({ ...aJour, loyers: [loyer("2026-12-01")] }), JOUR)).toEqual([]);
  });

  it("met les impayés en tête, puis les mois à pointer", () => {
    const b = bien({ created_at: "2026-10-05T00:00:00Z" });
    const r = rappels(
      [b],
      suivi({ ...aJour, loyers: [loyer("2026-10-01", { recu: 40 })] }),
      JOUR
    );
    expect(r[0].urgence).toBe("retard");
    expect(r[0].texte).toMatch(/^60.*octobre$/);
    expect(r[1].texte).toBe("Loyer à pointer : novembre et décembre");
  });

  it("réunit en une ligne ce qui se saisit pour plusieurs biens", () => {
    const deux = [
      bien({ nom: "A", created_at: "2026-11-01T00:00:00Z" }),
      bien({ id: "b2", nom: "B", created_at: "2026-12-01T00:00:00Z" }),
      bien({ id: "b3", nom: "C", actuellement_loue: false }),
    ];
    const r = rappels(
      deux,
      suivi({
        valeurs: deux.map((b) => valeur("2026-03-01", 21_000, b.id)),
        depenses: [depense()],
      }),
      JOUR
    );
    expect(textes(r)).toEqual([
      "3 loyers à pointer : novembre et décembre",
      "Taxe foncière 2026 pas encore enregistrée : B et C",
    ]);
  });

  it("ne réclame le mois en cours qu'à partir du 10", () => {
    const b = bien({ created_at: "2026-12-01T00:00:00Z" });
    expect(rappels([b], suivi(aJour), "2026-12-09")).toEqual([]);
    expect(rappels([b], suivi(aJour), "2026-12-10")).toHaveLength(1);
  });

  it("donne la date limite du congé : six mois en nu, trois en meublé", () => {
    const b = bien({
      type: "appartement",
      bail_debut: "2024-08-01",
      bail_fin: "2027-07-31",
      created_at: "2026-12-01T00:00:00Z",
    });
    const s = suivi({ ...aJour, loyers: [loyer("2026-12-01")] });
    expect(textes(rappels([b], s, JOUR))[0]).toMatch(
      /31 juillet 2027.*31 janvier 2027/
    );
    expect(rappels([{ ...b, location_meublee: true }], s, JOUR)).toEqual([]);
  });

  it("ne propose pas de révision sur un loyer gelé", () => {
    const b = bien({
      type: "appartement",
      classe_dpe: "D",
      bail_debut: "2024-01-15",
      bail_irl: "T4 2023",
      created_at: "2026-12-01T00:00:00Z",
    });
    const s = suivi({ ...aJour, loyers: [loyer("2026-12-01")] });
    expect(textes(rappels([b], s, JOUR))).toEqual([
      "Révision du loyer possible (IRL T4 2023)",
    ]);
    expect(
      textes(rappels([{ ...b, classe_dpe: "F" }], s, JOUR)).some((t) =>
        t.startsWith("Révision")
      )
    ).toBe(false);
  });
});
