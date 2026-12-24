import { describe, expect, it } from "vitest";
import { marquants, sansAcheter } from "../bilan";
import { patrimoine, type Fait, type Partie } from "../etat";
import { choisirUsage, donnerConge, empecheUsage, finDeBail, racheterPart, visiter } from "../gestes";
import { chanceLouer, bornesLoyer } from "../location";
import { enPierres } from "../mesures";
import { louable, type Traits } from "../logement";
import { annoncesAu } from "../marche";
import { avancer, repondre } from "../mois";
import { mondeAu, tauxLivret } from "../monde";
import { creerBien } from "../etat";
import { nomCourt } from "../dire";
import { commencer, PERSONNAGES } from "../personnages";
import { repondreATout, vivre } from "./robot";

const T2: Traits = {
  ville: "rennes", sorte: "t2", surface: 40, situation: 2, epoque: "annees-80",
  etage: 1, dpe: "D", etat: 2, atout: null, copro: { sante: 80, charges: 14, ascenseur: false },
};
/** Une partie où l'on possède déjà un deux-pièces. */
function avecUnBien(traits: Partial<Traits> = {}, graine = 11): [Partie, string] {
  const e = commencer("helene", { graine });
  const b = creerBien(e, {
    traits: { ...T2, ...traits }, adresse: "4 rue de Vern", ville: "Rennes",
    codePostal: "35000", prix: 150_000, frais: 12_000,
  });
  return [e, b.id];
}

describe("un mois", () => {
  it("ne modifie jamais la partie qu'on lui donne", () => {
    const e = commencer("camille", { graine: 5 });
    const avant = JSON.stringify(e);
    const apres = avancer(e);
    expect(JSON.stringify(e)).toBe(avant);
    expect(apres.mois).toBe(1);
  });

  it("s'arrête tant qu'une décision est attendue", () => {
    let e = avancer(commencer("helene", { graine: 2 }));
    expect(e.courrier[0].cle).toBe("maison");
    expect(avancer(e)).toBe(e);
    expect(repondre(e, e.courrier[0].id, "n'existe pas")).toBe(e);
    e = repondre(e, e.courrier[0].id, "attendre");
    expect(avancer(e).mois).toBe(2);
  });
});

describe("une étiquette", () => {
  it("n'abrège la voie que si le nom est long", () => {
    expect(nomCourt("Rue de Bellac")).toBe("Rue de Bellac");
    expect(nomCourt("Avenue de Naugeat")).toBe("Av. de Naugeat");
    expect(nomCourt("95 rue Aristide-Briand")).toBe("95 r. Aristide-Briand");
    expect(nomCourt("Rue de la Ruelle-Haute")).toBe("R. de la Ruelle-Haute");
  });
});

describe("le mur", () => {
  it("compte les pierres payées et celles de la banque", () => {
    expect(enPierres(232_000, 104_000)).toEqual({ unite: 5000, payees: 25, dues: 21 });
    expect(enPierres(90_000, 120_000)).toMatchObject({ payees: 0 });
    expect(enPierres(0, 0)).toBeNull();
    for (const v of [900, 14_000, 555_000, 6_000_000]) {
      const p = enPierres(v, 0)!;
      expect(p.payees).toBeGreaterThan(0);
      expect(p.payees).toBeLessThanOrEqual(54);
    }
  });
});

describe("l'épargne", () => {
  it("rapporte une fois l'an, au taux de chaque mois, sauf de quoi passer le mois", () => {
    const depart = commencer("helene", { graine: 4 });
    let avant = depart;
    const verses: number[] = [];
    vivre(depart, 13, { maison: "attendre" }, (e, a) => {
      avant = a;
      const v = e.flux.filter((f) => f.genre === "epargne").reduce((s, f) => s + f.montant, 0);
      if (v) verses.push(e.mois);
      if (e.mois === 12) {
        const attendu = avant.releves.reduce(
          (s, r) => s + (Math.max(0, r.compte - 1500) * tauxLivret(mondeAu(4, r.mois))) / 1200,
          0
        );
        expect(v).toBe(Math.round(attendu));
        expect(v).toBeGreaterThan(0);
      }
    });
    expect(verses).toEqual([12]);
  });
});

describe("des vies entières", () => {
  it("vont au bout, et chaque euro du compte a une raison", () => {
    for (const p of PERSONNAGES)
      for (const graine of [3, 8]) {
        const fin = vivre(
          commencer(p.cle, { graine }),
          400,
          { usage: "nu", depart: "marche", candidats: "c0", rencontre: "oui", maison: "sejours" },
          (e, avant) => {
            const flux = e.flux.reduce((s, f) => s + f.montant, 0);
            expect(Math.abs(e.compte - avant.compte - flux)).toBeLessThan(1);
            for (const m of e.courrier) {
              expect(m.choix.some((c) => !c.ferme)).toBe(true);
              expect(m.choix.map((c) => c.effet).join()).not.toMatch(/\b0\s€ au lieu de 0\s€/);
            }
          }
        );
        expect(fin.terminee).toBe(true);
        expect(Number.isFinite(patrimoine(fin))).toBe(true);
        expect(JSON.stringify(fin)).not.toMatch(/NaN|Infinity/);
      }
  });

  it("se répètent à l'identique, même enregistrées puis relues", () => {
    const depart = commencer("mateo", { graine: 21 });
    const a = vivre(depart, 90);
    const relue = JSON.parse(JSON.stringify(vivre(depart, 40))) as Partie;
    expect(vivre(relue, 50)).toEqual(JSON.parse(JSON.stringify(a)));
  });

  it("rejouées sans achat, donnent la même vie à qui n'a rien acheté", () => {
    const depart = commencer("ines", { graine: 14, annees: 12 });
    const e = vivre(depart, 400, { rencontre: "oui", promotion: "oui" });
    const autre = sansAcheter(depart, e.decisions);
    expect(Math.round(autre.compte)).toBe(Math.round(e.compte));
    expect(autre.moi.conjoint?.prenom).toBe(e.moi.conjoint?.prenom);
  });
});

describe("les tournants", () => {
  const vie = Array.from({ length: 40 }, (_, i) => ({
    mois: i * 9, objet: ([4, 30].includes(i) ? "enfant" : i === 17 ? "bureau" : "cles") as Fait["objet"], titre: `n° ${i}`, poids: 3 as const,
  }));
  it("en gardent un de chaque sorte, le premier et le dernier, dans l'ordre", () => {
    const l = marquants(vie, 12);
    expect(l).toHaveLength(12);
    expect(l[0]).toBe(vie[0]);
    expect(l.at(-1)).toBe(vie[39]);
    expect(l).toContain(vie[4]);
    expect(l).toContain(vie[17]);
    expect(l.map((f) => f.mois)).toEqual(l.map((f) => f.mois).toSorted((x, y) => x - y));
    // Réparties : aucune décennie n'est vide.
    for (let d = 0; d < 3; d++) expect(l.some((f) => f.mois >= d * 120 && f.mois < (d + 1) * 120)).toBe(true);
  });
  it("restent entiers quand la vie est courte", () => {
    expect(marquants(vie.slice(0, 12), 12)).toHaveLength(12);
  });
});

describe("dans le rouge", () => {
  /** Un loyer que personne ne pourrait payer. */
  const intenable = () => {
    const e = commencer("ines", { graine: 6 });
    if (e.toit.mode === "locataire") e.toit.loyer = 2600;
    return e;
  };

  it("un plan dure cinq ans, puis on repart de zéro : la banque ne rappelle pas sans fin", () => {
    const appels: number[] = [];
    const plans: number[] = [];
    const fin = vivre(intenable(), 200, { convocation: "plan" }, (e) => {
      if (e.courrier.some((m) => m.cle === "convocation")) appels.push(e.mois);
      if (e.vecus.surendettement === e.mois - 1) plans.push(e.mois);
    });
    expect(appels.length).toBeLessThan(8);
    appels.slice(1).forEach((m, i) => expect(m - appels[i]).toBeGreaterThanOrEqual(3));
    expect(plans.length).toBeLessThanOrEqual(2);
    expect(fin.vecus.effacement).toBeDefined();
    expect(fin.compte).toBeGreaterThanOrEqual(0);
  });

  it("le dossier fait vendre ce qui est loué, pas son toit", () => {
    const [e, loue] = avecUnBien();
    const chez = creerBien(e, {
      traits: T2, adresse: "9 rue de l'Alma", ville: "Rennes", codePostal: "35000", prix: 140_000, frais: 11_000,
    }).id;
    e.fiches[chez].usage = "habite";
    e.toit = { mode: "chez-soi", bienId: chez };
    e.compte = -9000;
    e.courrier = [{
      id: "x", mois: 0, cle: "convocation", objet: "banque", titre: "", texte: "",
      choix: [{ cle: "plan", libelle: "" }],
    }];
    const apres = repondre(e, "x", "plan");
    expect(apres.biens.map((b) => b.id)).toContain(chez);
    expect(apres.biens.map((b) => b.id)).not.toContain(loue);
    expect(apres.compte).toBeGreaterThanOrEqual(0);
    expect(apres.moi.train).toBe("serre");
  });
});

describe("déclarer", () => {
  it("ignore un logement vide que personne ne propose", () => {
    const [e, id] = avecUnBien();
    e.biens = e.biens.filter((b) => b.id === id);
    const vide = vivre(e, 13, { usage: "vide", maison: "attendre" });
    expect(vide.impots).toHaveLength(0);
    const propose = vivre(choisirUsage(e, id, "nu"), 13, { candidats: "c0" });
    expect(propose.impots[0].foncier).not.toBeNull();
  });
});

describe("louer", () => {
  it("suit le calendrier des passoires", () => {
    expect(louable("G", "2027-01-01")).toBe(false);
    expect(louable("F", "2027-12-01")).toBe(true);
    expect(louable("F", "2028-01-01")).toBe(false);
    expect(louable("E", "2034-01-01")).toBe(false);
    const [e, id] = avecUnBien({ dpe: "G" });
    expect(empecheUsage(e, id, "nu")).toMatch(/Classé G/);
    expect(choisirUsage(e, id, "nu")).toBe(e);
  });

  it("plafonne au loyer précédent en zone tendue", () => {
    const [e, id] = avecUnBien();
    const b = e.biens.find((x) => x.id === id)!;
    const libre = bornesLoyer(e, b, false);
    expect(libre.raison).toBeNull();
    e.fiches[id].dernierLoyer = libre.marche - 60;
    const tenu = bornesLoyer(e, b, false);
    expect(tenu.max).toBe(libre.marche - 60);
    expect(tenu.raison).toMatch(/Zone tendue/);
  });

  it("met plus longtemps à trouver au-dessus du marché", () => {
    const [e, id] = avecUnBien();
    const b = e.biens.find((x) => x.id === id)!;
    const { marche } = bornesLoyer(e, b, false);
    expect(chanceLouer(e, b, marche * 1.15, false)).toBeLessThan(
      chanceLouer(e, b, marche, false) * 0.5
    );
  });

  it("ne reprend un logement loué qu'à la fin du bail, préavis compris", () => {
    const [depart, id] = avecUnBien();
    let e = choisirUsage(depart, id, "nu");
    for (let i = 0; i < 30 && !e.fiches[id].locataire; i++) {
      e = avancer(repondreATout(e, { candidats: "c0" }));
    }
    e = repondreATout(e, { candidats: "c0" });
    expect(e.fiches[id].locataire).not.toBeNull();
    expect(empecheUsage(e, id, "habite")).toMatch(/bail/);
    const quand = finDeBail(e, id)!;
    expect(quand - e.mois).toBeGreaterThanOrEqual(6);
    expect(quand - e.mois).toBeLessThanOrEqual(42);
    e = donnerConge(e, id);
    e = vivre(e, quand - e.mois, { depart: "garder" });
    e = repondreATout(e, { depart: "garder" });
    expect(e.fiches[id].locataire).toBeNull();
  });

  it("ne décrit un candidat que par ce que la loi permet de demander", () => {
    const [depart, id] = avecUnBien();
    let e = choisirUsage(depart, id, "nu");
    while (!e.courrier.some((m) => m.cle === "candidats")) e = avancer(repondreATout(e));
    const m = e.courrier.find((x) => x.cle === "candidats")!;
    for (const c of m.candidats!) {
      expect(Object.keys(c).sort()).toEqual(["garantie", "nom", "projet", "revenu", "situation"]);
    }
  });
});

describe("acheter", () => {
  it("compte la visite en heures et en euros, une seule fois", () => {
    const e = commencer("ines", { graine: 9 });
    const a = annoncesAu(9, "brest", 0)[0];
    const v = visiter(e, a, true);
    expect(v.compte).toBeLessThan(e.compte);
    expect(v.temps.enPlus).toBeGreaterThan(0);
    expect(v.vues[a.id].trouve).toBe(a.defaut != null);
    expect(visiter(v, a, false)).toBe(v);
  });

  it("laisse trois mois pour trouver un prêt", () => {
    const e = avancer(commencer("helene", { graine: 2 }));
    const r = repondreATout(e, { maison: "attendre" });
    const maison = r.biens[0].id;
    const achat = racheterPart(r, maison, "louer");
    expect(achat.achat?.rachat).toBe(maison);
    expect(vivre(achat, 3).achat).toBeNull();
  });
});
