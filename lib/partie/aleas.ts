import type { Bien } from "@/lib/types";
import { formatEuros } from "@/lib/format";
import { mensualiteTheorique } from "@/lib/suivi";
import { ajouterMois } from "@/lib/dates";
import { aCharge, coutToit, revenuDe, revenus } from "./budget";
import { penalites, prixMarche, seReloger } from "./cession";
import {
  ageDe,
  creerBien,
  demander,
  dire,
  bouger,
  emprunter,
  jourDe,
  mondeDe,
  payer,
  pretMemorise,
  ressentir,
  restantDu,
  type Message,
  type Partie,
} from "./etat";
import { tirage, type Tirage } from "./hasard";
import { CLES_VILLE, VILLES, type CleVilleReelle } from "./lieux";
import { estLogement, fraisNotaire, valeurDe, type Etat, type Traits } from "./logement";
import { coutDefaut } from "./marche";
import { surfaceToit, surfaceVoulue } from "./mesures";
import { tauxPour } from "./monde";
import { bornesLoyer, liberer } from "./location";

/*
  Ce qui arrive sans qu'on l'ait cherché. Chaque aléa dit quand il peut arriver,
  ce qu'il demande et ce que chaque réponse change. Les fréquences et les
  montants sont des réglages du jeu.
*/

type Question = Omit<Message, "id" | "mois" | "cle">;

interface Alea {
  /** Mois minimum entre deux fois. */
  repos: number;
  /** Une fois par bien, ou une fois pour la personne. */
  de: "bien" | "vie";
  /** Probabilité ce mois-ci. */
  chance: (e: Partie, b: Bien) => number;
  /** Rien de renvoyé : l'aléa a déjà fait son effet. */
  ouvrir: (e: Partie, h: Tirage, b: Bien) => Question | void;
  repondre?: (e: Partie, choix: string, m: Message, h: Tirage, b: Bien) => void;
}

const eur = (v: number) => formatEuros(v);
const cent = (v: number, pas = 10) => Math.round(v / pas) * pas;
const vie = (e: Partie) => mondeDe(e).vie;
const nb = (m: Message, cle: string) => Number(m.donnees?.[cle] ?? 0);
const loc = (e: Partie, b: Bien) => e.fiches[b.id].locataire;
const plaire = (e: Partie, b: Bien, v: number) => {
  const l = loc(e, b);
  if (l) l.envie = Math.max(0, Math.min(100, l.envie + v));
};
const logementLoue = (e: Partie, b: Bien) => {
  const f = e.fiches[b.id];
  return estLogement(f.traits.sorte) && (f.locataire != null || f.usage === "sejours");
};
const enCopro = (e: Partie, b: Bien) => {
  const { traits } = e.fiches[b.id];
  return traits.copro != null && estLogement(traits.sorte);
};
const chezQui = (e: Partie, b: Bien) =>
  loc(e, b)?.nom ??
  (e.fiches[b.id].usage === "habite" ? "vous" : "vos voyageurs");
const appel = (e: Partie, b: Bien) =>
  loc(e, b)
    ? `${loc(e, b)!.nom} vous a appelé ce matin`
    : e.fiches[b.id].usage === "habite"
      ? "C'est chez vous"
      : "Les voyageurs ont appelé cette nuit";
const salarie = (e: Partie) =>
  ["cdi", "titulaire"].includes(e.moi.travail.contrat);

export const ALEAS = {
  /* ── Dans les murs ──────────────────────────────────────────────────────── */

  "chauffe-eau": {
    repos: 14,
    de: "bien",
    chance: (e, b) => {
      const f = e.fiches[b.id];
      if (!estLogement(f.traits.sorte) || f.usage === "vide") return 0;
      const repare = f.marques.chauffeEau;
      if (repare != null && e.mois - repare < 24) return 0.05;
      return f.traits.etat === 3 ? 0.002 : 0.006;
    },
    ouvrir: (e, h, b) => {
      const f = e.fiches[b.id];
      const deja = f.marques.chauffeEau != null;
      const neuf = cent(h.entre(780, 1050) * vie(e));
      const repare = cent(h.entre(190, 290) * vie(e));
      return {
        objet: "outils",
        titre: "Plus d'eau chaude",
        texte: deja
          ? `Le chauffe-eau réparé a lâché pour de bon. De nouveau l'eau froide chez ${chezQui(e, b)}.`
          : `Le chauffe-eau a quinze ans et une fuite. ${appel(e, b)}.`,
        bienId: b.id,
        donnees: { neuf, repare },
        choix: [
          { cle: "neuf", libelle: "Le remplacer", effet: eur(neuf) },
          ...(deja
            ? []
            : [
                {
                  cle: "repare",
                  libelle: "Le faire réparer",
                  effet: `${eur(repare)}, une chance sur deux qu'il tienne`,
                },
              ]),
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      const f = e.fiches[b.id];
      if (choix === "neuf") {
        payer(e, b, "travaux", nb(m, "neuf"), "Chauffe-eau");
        delete f.marques.chauffeEau;
        plaire(e, b, 6);
      } else {
        payer(e, b, "travaux", nb(m, "repare"), "Réparation du chauffe-eau");
        f.marques.chauffeEau = e.mois;
      }
    },
  },

  fuite: {
    repos: 20,
    de: "bien",
    chance: (e, b) => (logementLoue(e, b) ? 0.0058 : 0),
    ouvrir: (e, h, b) => {
      const devis = cent(h.entre(420, 860) * vie(e));
      const pieces = cent(devis * 0.18);
      return {
        objet: "outils",
        titre: "Une fuite",
        texte: `Le voisin du dessous a une auréole au plafond. Elle vient de chez ${chezQui(e, b)}.`,
        bienId: b.id,
        donnees: { devis, pieces },
        choix: [
          { cle: "plombier", libelle: "Envoyer un plombier demain", effet: eur(devis) },
          {
            cle: "assurance",
            libelle: "Passer par l'assurance",
            effet: `${eur(180)} de franchise, trois heures de courrier, un mois d'attente`,
          },
          ...(e.moi.bricoleur
            ? [{ cle: "soi", libelle: "Y aller vous-même", effet: `${eur(pieces)} et un samedi` }]
            : []),
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      if (choix === "plombier") {
        payer(e, b, "travaux", nb(m, "devis"), "Plomberie");
        plaire(e, b, 8);
      } else if (choix === "soi") {
        payer(e, b, "travaux", nb(m, "pieces"), "Plomberie, fournitures");
        e.temps.enPlus += 7;
        plaire(e, b, 6);
      } else {
        payer(e, b, "travaux", 180, "Franchise, dégât des eaux");
        e.temps.enPlus += 3;
        plaire(e, b, -6);
      }
    },
  },

  demande: {
    repos: 16,
    de: "bien",
    chance: (e, b) => {
      const l = loc(e, b);
      return l && !l.impaye && e.mois - l.entree > 5 && estLogement(e.fiches[b.id].traits.sorte)
        ? 0.011
        : 0;
    },
    ouvrir: (e, h, b) => {
      const l = loc(e, b)!;
      const quoi = h.parmi([
        { mot: "une hotte et un plan de travail neufs", prix: 640 },
        { mot: "des volets qui ferment", prix: 890 },
        { mot: "une douche à la place de la baignoire", prix: 2300 },
        { mot: "un double vitrage dans la chambre", prix: 1150 },
        { mot: "la fibre jusque dans le salon", prix: 190 },
      ]);
      const cout = cent(quoi.prix * h.entre(0.9, 1.15) * vie(e));
      return {
        objet: "note",
        titre: "Une demande",
        texte: `${l.nom} aimerait ${quoi.mot}. La demande est polie, et la réponse attendue.`,
        bienId: b.id,
        donnees: { cout },
        choix: [
          { cle: "oui", libelle: "D'accord", effet: `${eur(cout)}, et un locataire qui reste` },
          { cle: "non", libelle: "Pas cette année" },
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      if (choix === "oui") {
        payer(e, b, "travaux", nb(m, "cout"), "Amélioration demandée");
        plaire(e, b, 20);
      } else plaire(e, b, -13);
    },
  },

  voisinage: {
    repos: 22,
    de: "bien",
    chance: (e, b) => {
      const f = e.fiches[b.id];
      if (!enCopro(e, b)) return 0;
      if (f.usage === "sejours") return 0.02;
      return f.locataire ? 0.0035 : 0;
    },
    ouvrir: (e, _h, b) => {
      const sejours = e.fiches[b.id].usage === "sejours";
      return {
        objet: "courrier",
        titre: "Lettre du syndic",
        texte: sejours
          ? "Valises dans l'escalier à deux heures du matin, digicode affiché sur la porte. Les voisins ont écrit au syndic, qui vous écrit."
          : `La musique de ${chezQui(e, b)} traverse les murs. Le syndic vous demande d'agir.`,
        bienId: b.id,
        choix: [
          { cle: "parler", libelle: "Aller sur place en parler", effet: "Trois heures" },
          { cle: "lettre", libelle: "Envoyer une lettre recommandée" },
          { cle: "rien", libelle: "Laisser passer" },
        ],
      };
    },
    repondre: (e, choix, _m, h, b) => {
      if (choix === "parler") {
        e.temps.enPlus += 3;
        plaire(e, b, h.chance(0.7) ? 3 : -6);
      } else if (choix === "lettre") plaire(e, b, -12);
      else ressentir(e, "Des voisins fâchés", -6);
    },
  },

  /* ── La copropriété ─────────────────────────────────────────────────────── */

  ravalement: {
    repos: 110,
    de: "bien",
    chance: (e, b) => {
      const f = e.fiches[b.id];
      if (!enCopro(e, b) || f.traits.epoque === "recent") return 0;
      return f.traits.copro!.sante < 70 ? 0.006 : 0.0028;
    },
    ouvrir: (e, h, b) => {
      const { traits } = e.fiches[b.id];
      const cout = cent(traits.surface * h.entre(42, 92) * vie(e), 100);
      return {
        objet: "courrier",
        titre: "Assemblée générale : le ravalement",
        texte: `Le crépi s'en va par plaques. Le devis est à l'ordre du jour, votre part serait de ${eur(cout)}.`,
        bienId: b.id,
        donnees: { cout },
        choix: [
          { cle: "pour", libelle: "Voter pour", effet: "La façade refaite se verra dans le prix" },
          { cle: "contre", libelle: "Voter contre", effet: "Une chance sur deux d'y échapper, pour l'instant" },
        ],
      };
    },
    repondre: (e, choix, m, h, b) => {
      const { copro } = e.fiches[b.id].traits;
      if (h.chance(choix === "pour" ? 0.86 : 0.5)) {
        payer(e, b, "travaux", nb(m, "cout"), "Ravalement, votre part");
        copro!.sante = Math.min(98, copro!.sante + 20);
        dire(e, {
          objet: "echafaudage",
          titre: "Ravalement voté",
          detail: eur(nb(m, "cout")),
          bienId: b.id,
          poids: 1,
        });
      } else {
        copro!.sante = Math.max(5, copro!.sante - 9);
        delete e.vecus[`ravalement|${b.id}`];
        dire(e, {
          objet: "courrier",
          titre: "Ravalement repoussé",
          detail: "La façade attendra, elle reviendra à l'ordre du jour",
          bienId: b.id,
          poids: 1,
        });
      }
    },
  },

  toiture: {
    repos: 140,
    de: "bien",
    chance: (e, b) => {
      const f = e.fiches[b.id];
      if (!estLogement(f.traits.sorte)) return 0;
      if (f.defauts.includes("toiture")) return 0.11;
      if (f.traits.epoque === "recent") return 0;
      return (f.traits.copro?.sante ?? 60) < 45 ? 0.004 : 0.0013;
    },
    ouvrir: (e, _h, b) => {
      const f = e.fiches[b.id];
      const prevu = f.defauts.includes("toiture");
      const cout = coutDefaut("toiture", f.traits, mondeDe(e))!;
      const mois = 24;
      const part = Math.round((cout * 1.05) / mois);
      return {
        objet: "echafaudage",
        titre: prevu ? "La toiture, comme prévu" : "La toiture fuit",
        texte: prevu
          ? `L'assemblée a voté les travaux annoncés. Votre part : ${eur(cout)}.`
          : `L'eau passe au dernier étage, on ne peut plus attendre. ${f.traits.copro ? "Votre part" : "Le devis"} : ${eur(cout)}.`,
        bienId: b.id,
        donnees: { cout, part, mois },
        choix: [
          { cle: "comptant", libelle: "Régler d'un coup", effet: eur(cout) },
          { cle: "etale", libelle: "Étaler sur deux ans", effet: `${eur(part)} par mois` },
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      const f = e.fiches[b.id];
      f.defauts = f.defauts.filter((d) => d !== "toiture");
      if (f.traits.copro) f.traits.copro.sante = Math.min(98, f.traits.copro.sante + 12);
      payer(e, b, "travaux", nb(m, "cout"), "Toiture");
      if (choix === "etale") {
        bouger(e, "autre", nb(m, "cout"));
        e.dettes.push({
          libelle: "Toiture, prêt travaux",
          mensualite: nb(m, "part"),
          reste: nb(m, "mois"),
          credit: true,
        });
      }
    },
  },

  ascenseur: {
    repos: 160,
    de: "bien",
    chance: (e, b) => (e.fiches[b.id].traits.copro?.ascenseur ? 0.0024 : 0),
    ouvrir: (e, h, b) => {
      const cout = cent(h.entre(1300, 3200) * vie(e), 50);
      payer(e, b, "travaux", cout, "Ascenseur, mise aux normes");
      dire(e, {
        objet: "courrier",
        titre: "L'ascenseur est à remplacer",
        detail: `${eur(cout)} d'appel de fonds`,
        bienId: b.id,
        poids: 1,
      });
    },
  },

  syndic: {
    repos: 60,
    de: "bien",
    chance: (e, b) => {
      const c = e.fiches[b.id].traits.copro;
      return enCopro(e, b) && c!.sante < 42 ? 0.018 : 0;
    },
    ouvrir: (_e, _h, b) => ({
      objet: "courrier",
      titre: "Des charges que d'autres ne paient pas",
      texte:
        "Trois copropriétaires ont cessé de régler leurs appels de fonds. Le chauffagiste menace d'arrêter la chaudière, et le conseil syndical cherche des volontaires.",
      bienId: b.id,
      choix: [
        {
          cle: "conseil",
          libelle: "Entrer au conseil syndical",
          effet: "Trois heures par mois pendant un an, et un immeuble qui se redresse",
        },
        { cle: "payer", libelle: "Payer ce qu'on demande", effet: "18 % de charges en plus" },
      ],
    }),
    repondre: (e, choix, _m, _h, b) => {
      const c = e.fiches[b.id].traits.copro!;
      if (choix === "conseil") {
        c.sante = Math.min(90, c.sante + 26);
        e.dettes.push({
          libelle: "Conseil syndical",
          mensualite: 0,
          reste: 12,
          credit: false,
          heures: 3,
        });
      } else {
        c.charges = Math.round(c.charges * 1.18 * 10) / 10;
        c.sante = Math.max(5, c.sante - 4);
      }
    },
  },

  peril: {
    repos: 400,
    de: "bien",
    chance: (e, b) => {
      const c = e.fiches[b.id].traits.copro;
      return enCopro(e, b) && c!.sante < 24 ? 0.009 : 0;
    },
    ouvrir: (e, h, b) => {
      const f = e.fiches[b.id];
      const cout = cent(f.traits.surface * h.entre(120, 210) * vie(e), 100);
      const mois = h.entier(5, 9);
      if (f.locataire) liberer(e, b);
      f.demande = null;
      f.usage = f.usage === "habite" ? "habite" : "vide";
      f.chantier = { cle: "remise", fin: e.mois + mois };
      f.traits.copro!.sante = 55;
      payer(e, b, "travaux", cout, "Mise en sécurité de l'immeuble");
      ressentir(e, "L'immeuble évacué", -16);
      dire(e, {
        objet: "echafaudage",
        titre: "Arrêté de mise en sécurité",
        detail: `Immeuble évacué ${mois} mois, ${eur(cout)} de travaux`,
        bienId: b.id,
        poids: 3,
      });
    },
  },

  /* ── Le travail ─────────────────────────────────────────────────────────── */

  promotion: {
    repos: 60,
    de: "vie",
    chance: (e) =>
      salarie(e) && e.moi.travail.depuis > 20 && e.moi.travail.temps === 1 ? 0.0075 : 0,
    ouvrir: (e, h) => {
      const hausse = cent(e.moi.travail.salaire * h.entre(0.08, 0.14));
      return {
        objet: "releve",
        titre: "On vous propose un poste",
        texte: `Encadrer l'équipe : ${eur(hausse)} de plus par mois, et des soirées qui débordent.`,
        donnees: { hausse },
        choix: [
          { cle: "oui", libelle: "Accepter", effet: `+ ${eur(hausse)} par mois, neuf heures de moins pour vous` },
          { cle: "non", libelle: "Rester où vous êtes" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") return;
      e.moi.travail.salaire += nb(m, "hausse");
      e.moi.heures -= 9;
      dire(e, { objet: "releve", titre: "Vous encadrez l'équipe", detail: `+ ${eur(nb(m, "hausse"))} par mois`, poids: 2 });
    },
  },

  ailleurs: {
    repos: 48,
    de: "vie",
    chance: (e) => (e.moi.travail.contrat === "cdi" && e.moi.travail.depuis > 18 ? 0.006 : 0),
    ouvrir: (e, h) => {
      const salaire = cent(e.moi.travail.salaire * h.entre(1.08, 1.17));
      return {
        objet: "releve",
        titre: "Un autre employeur vous appelle",
        texte: `Le même métier, ${eur(salaire)} net au lieu de ${eur(e.moi.travail.salaire)}. Avec quatre mois d'essai, pendant lesquels aucune banque ne prête.`,
        donnees: { salaire },
        choix: [
          { cle: "oui", libelle: "Changer d'employeur", effet: "L'ancienneté repart de zéro" },
          { cle: "non", libelle: "Rester" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") return;
      Object.assign(e.moi.travail, {
        contrat: "essai",
        salaire: nb(m, "salaire"),
        depuis: 0,
        jusqua: e.mois + 4,
      });
      dire(e, { objet: "releve", titre: "Un nouvel employeur", detail: `${eur(nb(m, "salaire"))} par mois`, poids: 2 });
    },
  },

  licenciement: {
    repos: 40,
    de: "vie",
    chance: (e) => (e.moi.travail.contrat === "cdi" ? 0.0021 * mondeDe(e).emploi : 0),
    ouvrir: (e) => {
      const t = e.moi.travail;
      const prime = cent((t.salaire * Math.min(120, t.depuis)) / 12 / 4 + t.salaire * 0.6);
      Object.assign(t, { contrat: "chomage", temps: 1, jusqua: e.mois + 18 });
      bouger(e, "salaire", prime);
      ressentir(e, "Le licenciement", -8);
      dire(e, {
        objet: "courrier",
        titre: "Votre poste est supprimé",
        detail: `${eur(prime)} d'indemnités, dix-huit mois de droits`,
        poids: 3,
      });
    },
  },

  embauche: {
    repos: 2,
    de: "vie",
    chance: (e) => {
      const t = e.moi.travail;
      return t.contrat === "chomage" ? 0.17 / Math.sqrt(mondeDe(e).emploi) : 0;
    },
    ouvrir: (e, h) => {
      const t = e.moi.travail;
      const salaire = cent(t.salaire * h.entre(0.86, 1.05));
      return {
        objet: "releve",
        titre: "Une embauche",
        texte: `Un poste, ${eur(salaire)} net par mois. ${salaire < t.salaire ? "C'est moins qu'avant." : "C'est autant qu'avant."}`,
        donnees: { salaire },
        choix: [
          { cle: "oui", libelle: "Accepter", effet: "Trois mois d'essai" },
          { cle: "non", libelle: "Attendre mieux" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") return;
      Object.assign(e.moi.travail, {
        contrat: "essai",
        salaire: nb(m, "salaire"),
        depuis: 0,
        jusqua: e.mois + 3,
      });
      dire(e, { objet: "releve", titre: "De nouveau un emploi", detail: `${eur(nb(m, "salaire"))} par mois`, poids: 2 });
    },
  },

  clients: {
    repos: 14,
    de: "vie",
    chance: (e) =>
      e.moi.travail.contrat === "independant" && !e.moi.elan ? 0.045 : 0,
    ouvrir: (e, h) => {
      const mauvais = h.chance(mondeDe(e).phase === "repli" ? 0.75 : 0.5);
      const mois = h.entier(4, 9);
      const facteur = mauvais ? h.entre(0.45, 0.75) : h.entre(1.18, 1.42);
      e.moi.elan = { facteur, fin: e.mois + mois };
      dire(e, {
        objet: "releve",
        titre: mauvais ? "Un gros client s'en va" : "Un gros contrat",
        detail: `${mauvais ? "−" : "+"} ${Math.round(Math.abs(facteur - 1) * 100)} % de revenus pendant ${mois} mois`,
        poids: 1,
      });
    },
  },

  mutation: {
    repos: 90,
    de: "vie",
    chance: (e) => (salarie(e) && e.moi.travail.depuis > 30 ? 0.0032 : 0),
    ouvrir: (e, h) => {
      const villes = CLES_VILLE.filter((c) => c !== e.moi.ville);
      const ville = h.parmi(villes);
      const v = VILLES[ville];
      const hausse = cent(e.moi.travail.salaire * h.entre(0.09, 0.17));
      return {
        objet: "valise",
        titre: `Un poste ${v.a}`,
        texte: `${eur(hausse)} de plus par mois, à condition de s'y installer dans les trois mois.${
          e.toit.mode === "chez-soi" ? " Votre logement, lui, resterait ici : à louer ou à vendre." : ""
        }`,
        donnees: { hausse, ville },
        choix: [
          { cle: "oui", libelle: "Partir", effet: `+ ${eur(hausse)}, un déménagement, un nouveau loyer` },
          { cle: "non", libelle: "Rester" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") return;
      const ville = String(m.donnees!.ville) as CleVilleReelle;
      if (e.toit.mode === "chez-soi") {
        const f = e.fiches[e.toit.bienId];
        f.usage = "vide";
        f.vacantDepuis = e.mois;
      }
      e.moi.ville = ville;
      e.moi.travail.salaire += nb(m, "hausse");
      seReloger(e, ville, Math.max(30, Math.round(surfaceVoulue(e))));
      bouger(e, "toit", -Math.round(1500 * vie(e)));
      if (e.moi.conjoint && e.moi.conjoint.contrat !== "titulaire") {
        Object.assign(e.moi.conjoint, { contrat: "chomage", jusqua: e.mois + 18 });
      }
      ressentir(e, "Le déménagement", -6);
      dire(e, { objet: "valise", titre: `Vous vivez ${VILLES[ville].a}`, poids: 3 });
    },
  },

  arret: {
    repos: 30,
    de: "vie",
    chance: (e) =>
      e.tranquillite < 27 && ["cdi", "titulaire", "independant"].includes(e.moi.travail.contrat)
        ? 0.14
        : 0,
    ouvrir: (e, h) => {
      const t = e.moi.travail;
      const mois = h.entier(2, 4);
      Object.assign(t, { retour: t.contrat, contrat: "arret", jusqua: e.mois + mois });
      ressentir(e, "Le repos forcé", 9);
      dire(e, {
        objet: "courrier",
        titre: `Arrêt de travail, ${mois} mois`,
        detail: "Votre médecin n'a pas eu besoin d'insister",
        poids: 3,
      });
    },
  },

  /* ── La vie ─────────────────────────────────────────────────────────────── */

  rencontre: {
    repos: 40,
    de: "vie",
    chance: (e) => (!e.moi.conjoint && ageDe(e) < 58 ? 0.0085 : 0),
    ouvrir: (e, h) => {
      const prenom = h.parmi(["Alex", "Sacha", "Camille", "Charlie", "Dominique", "Claude", "Andrea", "Noa"].filter((p) => p !== e.moi.prenom));
      const salaire = cent(h.entre(1750, 2750) * vie(e));
      return {
        objet: "cles",
        titre: "Vivre à deux",
        texte: `Vous et ${prenom} passez déjà cinq soirs sur sept ensemble. ${prenom} gagne ${eur(salaire)} par mois et propose de prendre un logement commun.`,
        donnees: { prenom, salaire, metier: h.parmi(["Bibliothécaire", "Libraire", "Graphiste", "Kinésithérapeute", "Géomètre", "Fleuriste"]) },
        choix: [
          { cle: "oui", libelle: "S'installer ensemble", effet: "Deux revenus, un logement plus grand" },
          { cle: "non", libelle: "Garder chacun son toit" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") {
        ressentir(e, "Une conversation difficile", -5);
        return;
      }
      e.moi.conjoint = {
        prenom: String(m.donnees!.prenom),
        metier: String(m.donnees!.metier),
        contrat: "cdi",
        salaire: nb(m, "salaire"),
        depuis: 30,
        temps: 1,
        jusqua: null,
      };
      if (e.toit.mode === "locataire" && surfaceToit(e) < 45) {
        seReloger(e, e.moi.ville, 52);
        bouger(e, "toit", -Math.round(900 * vie(e)));
      }
      ressentir(e, "Une vie à deux", 11);
      dire(e, { objet: "cles", titre: `Vous vivez avec ${m.donnees!.prenom}`, poids: 3 });
    },
  },

  enfant: {
    repos: 34,
    de: "vie",
    chance: (e) => {
      const age = ageDe(e);
      return e.moi.conjoint && age < 43 && e.moi.enfants.length < 3 && !e.moi.enfants.some((n) => n > e.mois)
        ? 0.011
        : 0;
    },
    ouvrir: (e) => ({
      objet: "note",
      titre: e.moi.enfants.length ? "Un enfant de plus ?" : "Un enfant ?",
      texte: `${e.moi.conjoint!.prenom} en parle depuis l'été. Il faudrait ${Math.round(surfaceVoulue(e) + 15)} m², vous en avez ${Math.round(surfaceToit(e))}.`,
      choix: [
        { cle: "oui", libelle: "Oui", effet: "Vingt heures de moins par mois au début, une chambre de plus" },
        { cle: "non", libelle: "Pas maintenant" },
      ],
    }),
    repondre: (e, choix) => {
      if (choix !== "oui") return;
      e.moi.enfants.push(e.mois + 8);
      ressentir(e, "Un enfant à venir", 10);
    },
  },

  "a-l-etroit": {
    repos: 30,
    de: "vie",
    chance: (e) =>
      e.toit.mode === "locataire" && surfaceToit(e) < surfaceVoulue(e) * 0.84 ? 0.16 : 0,
    ouvrir: (e) => {
      const avant = { ...e.toit };
      const surface = Math.round(surfaceVoulue(e) + 6);
      const actuel = e.toit.mode === "locataire" ? e.toit.loyer : 0;
      seReloger(e, e.moi.ville, surface);
      const loyer = e.toit.mode === "locataire" ? e.toit.loyer : 0;
      e.toit = avant;
      const frais = cent(1100 * vie(e));
      return {
        objet: "valise",
        titre: "À l'étroit",
        texte: `${Math.round(surfaceToit(e))} m², des vélos dans l'entrée et un lit dans le salon. Un ${surface} m² se loue ${eur(loyer)}, contre ${eur(actuel)} aujourd'hui.`,
        donnees: { surface, frais },
        choix: [
          { cle: "oui", libelle: "Déménager", effet: `${eur(loyer - actuel)} de plus par mois` },
          { cle: "non", libelle: "Se serrer encore" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") return;
      seReloger(e, e.moi.ville, nb(m, "surface"));
      bouger(e, "toit", -nb(m, "frais"));
      dire(e, { objet: "valise", titre: "Un logement plus grand", poids: 1 });
    },
  },

  separation: {
    repos: 120,
    de: "vie",
    chance: (e) => (e.moi.conjoint && e.tranquillite < 36 ? 0.022 : e.moi.conjoint ? 0.0006 : 0),
    ouvrir: (e) => {
      const { prenom } = e.moi.conjoint!;
      const part = Math.max(0, Math.round(e.compte * 0.4));
      e.moi.conjoint = null;
      bouger(e, "autre", -part);
      ressentir(e, "La séparation", -20);
      dire(e, {
        objet: "valise",
        titre: `${prenom} s'en va`,
        detail: `Les biens sont à votre nom. L'épargne commune se partage : ${eur(part)}`,
        poids: 3,
      });
    },
  },

  parent: {
    repos: 400,
    de: "vie",
    chance: (e) => (ageDe(e) >= 40 ? 0.0045 : 0),
    ouvrir: (e) => {
      const aide = cent(420 * vie(e));
      const moitie = cent(aide / 2);
      return {
        objet: "visite",
        titre: "Votre mère ne peut plus vivre seule",
        texte: "Une chute dans l'escalier, rien de cassé, mais le médecin a été clair. Il faut organiser les trois prochaines années.",
        donnees: { aide, moitie },
        choix: [
          { cle: "aide", libelle: "Payer une aide à domicile", effet: `${eur(aide)} par mois` },
          { cle: "soi", libelle: "Vous en occuper", effet: "Seize heures par mois" },
          { cle: "partage", libelle: "Partager avec la famille", effet: `${eur(moitie)} et huit heures par mois` },
        ],
      };
    },
    repondre: (e, choix, m) => {
      const [mensualite, heures] =
        choix === "aide" ? [nb(m, "aide"), 2] : choix === "soi" ? [40, 16] : [nb(m, "moitie"), 8];
      e.dettes.push({ libelle: "Votre mère", mensualite, reste: 36, credit: false, heures });
      dire(e, { objet: "visite", titre: "Vous veillez sur votre mère", poids: 2 });
    },
  },

  heritage: {
    repos: 400,
    de: "vie",
    chance: (e) => (ageDe(e) > 33 ? 0.0021 : 0),
    ouvrir: (e, h) => {
      const net = cent(h.entre(8_000, 38_000) * vie(e), 500);
      bouger(e, "autre", net);
      dire(e, {
        objet: "tirelire",
        titre: "Un legs",
        detail: `Une grand-tante vous laisse ${eur(net)}, droits payés`,
        poids: 3,
      });
    },
  },

  voiture: {
    repos: 20,
    de: "vie",
    chance: (e) => {
      if (e.moi.ville === "paris" || e.vecus["sans-voiture"] != null) return 0;
      return e.vecus["voiture-reparee"] != null && e.mois - e.vecus["voiture-reparee"] < 30 ? 0.05 : 0.0095;
    },
    ouvrir: (e, h) => {
      const deja = e.vecus["voiture-reparee"] != null;
      const reparer = cent(h.entre(520, 980) * vie(e));
      const occasion = cent(h.entre(4600, 6400) * vie(e), 100);
      return {
        objet: "outils",
        titre: "La voiture ne démarre plus",
        texte: deja
          ? "Encore elle. Cette fois, le garagiste a refermé le capot sans rien dire."
          : "Embrayage et courroie. Le garagiste vous laisse la nuit pour réfléchir.",
        donnees: { reparer, occasion },
        choix: [
          { cle: "reparer", libelle: "La réparer", effet: `${eur(reparer)}, elle tiendra ce qu'elle tiendra` },
          { cle: "occasion", libelle: "Acheter une occasion", effet: eur(occasion) },
          { cle: "sans", libelle: "Vivre sans", effet: "Cinq heures de transports en plus par mois" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix === "reparer") {
        bouger(e, "autre", -nb(m, "reparer"));
        e.vecus["voiture-reparee"] = e.mois;
      } else if (choix === "occasion") {
        bouger(e, "autre", -nb(m, "occasion"));
        delete e.vecus["voiture-reparee"];
      } else {
        e.vecus["sans-voiture"] = e.mois;
        e.moi.heures -= 5;
      }
    },
  },

  voyage: {
    repos: 20,
    de: "vie",
    chance: (e) => (e.compte > 6000 ? 0.022 : 0),
    ouvrir: (e, h) => {
      const cout = cent(h.entre(1300, 2100) * (1 + aCharge(e).length * 0.3 + (e.moi.conjoint ? 0.6 : 0)) * vie(e), 50);
      const ou = h.parmi(["Le Portugal en train de nuit", "Trois semaines en Écosse", "La Corse à pied, du nord au sud", "Naples et les îles", "Le Québec chez des amis"]);
      return {
        objet: "valise",
        titre: "Partir ?",
        texte: `${ou}. Les billets sont encore à un prix correct.`,
        donnees: { cout },
        choix: [
          { cle: "oui", libelle: "Partir", effet: `${eur(cout)}, et la tête ailleurs` },
          { cle: "non", libelle: "Une autre année" },
        ],
      };
    },
    repondre: (e, choix, m) => {
      if (choix !== "oui") {
        ressentir(e, "Pas de vacances", -4);
        return;
      }
      bouger(e, "vie", -nb(m, "cout"));
      ressentir(e, "Le voyage", 16);
      dire(e, { objet: "valise", titre: "Trois semaines loin d'ici", poids: 1 });
    },
  },

  imprevu: {
    repos: 9,
    de: "vie",
    chance: () => 0.028,
    ouvrir: (e, h) => {
      const quoi = h.parmi([
        { mot: "Une couronne mal remboursée", prix: 540 },
        { mot: "Le lave-linge a rendu l'âme", prix: 430 },
        { mot: "Des lunettes, et la mutuelle qui soupire", prix: 260 },
        { mot: "Le mariage d'une cousine", prix: 480 },
        { mot: "Un téléphone tombé dans l'évier", prix: 390 },
        { mot: "Le vétérinaire, un dimanche", prix: 310 },
        { mot: "Une régularisation de charges", prix: 350 },
      ]);
      const cout = cent(quoi.prix * h.entre(0.8, 1.3) * vie(e));
      bouger(e, "vie", -cout);
      dire(e, { objet: "recu", titre: quoi.mot, detail: eur(cout), poids: 1 });
    },
  },

  restaurant: {
    repos: 400,
    de: "vie",
    chance: (e) => (e.compte > 14_000 ? 0.0055 : 0),
    ouvrir: (e, h) => {
      const mise = cent(5000 * vie(e), 500);
      const ami = h.parmi(["Un ami d'enfance", "Votre cousin", "Une ancienne collègue"]);
      return {
        objet: "panier",
        titre: "Le restaurant",
        texte: `${ami} ouvre une table de vingt-deux couverts et cherche ${eur(mise)}. Le dossier tient sur une nappe en papier, et il est assez beau.`,
        donnees: { mise },
        choix: [
          { cle: "oui", libelle: "Mettre l'argent", effet: "Le double dans trois ans, ou rien" },
          { cle: "non", libelle: "Promettre de venir dîner" },
        ],
      };
    },
    repondre: (e, choix, m, h) => {
      if (choix !== "oui") return;
      bouger(e, "autre", -nb(m, "mise"));
      e.promesses.push({ mois: e.mois + 34, cle: "restaurant", montant: h.chance(0.34) ? nb(m, "mise") * 2.1 : 0 });
    },
  },

  /* ── La banque et le monde ──────────────────────────────────────────────── */

  renegocier: {
    repos: 20,
    de: "bien",
    chance: (e, b) => {
      const p = b.credit ? pretMemorise(b) : null;
      if (!p) return 0;
      const jour = jourDe(e);
      const annees = p.echeances.filter((x) => x.date > jour).length / 12;
      const crd = restantDu(b, jour);
      if (annees < 7 || crd < 45_000 || !["cdi", "titulaire", "independant"].includes(e.moi.travail.contrat)) return 0;
      return (b.credit_taux ?? 0) - tauxPour(mondeDe(e), annees) > 0.75 ? 0.22 : 0;
    },
    ouvrir: (e, _h, b) => {
      const jour = jourDe(e);
      const p = pretMemorise(b)!;
      const mois = p.echeances.filter((x) => x.date > jour).length;
      const crd = restantDu(b, jour);
      const annees = Math.round(mois / 12);
      const taux = Math.round((tauxPour(mondeDe(e), annees) + 0.1) * 100) / 100;
      const frais = penalites(b, crd) + 900;
      const avant = p.mensualite;
      const apres = mensualiteTheorique(crd + frais, taux, annees * 12);
      return {
        objet: "banque",
        titre: "Les taux ont baissé",
        texte: `${b.nom} : votre prêt est à ${String(b.credit_taux).replace(".", ",")} %, on emprunte aujourd'hui à ${String(taux).replace(".", ",")} %. Une autre banque est prête à le reprendre.`,
        bienId: b.id,
        donnees: { montant: Math.round(crd + frais), taux, annees },
        choix: [
          {
            cle: "oui",
            libelle: "Renégocier",
            effet: `${eur(avant - apres)} de moins par mois, ${eur(frais)} de frais ajoutés au prêt`,
          },
          { cle: "non", libelle: "Garder le prêt actuel" },
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      if (choix !== "oui") return;
      emprunter(
        b,
        {
          montant: nb(m, "montant"),
          taux: nb(m, "taux"),
          annees: nb(m, "annees"),
          assurance: b.credit_assurance_annuelle ?? 0,
        },
        ajouterMois(jourDe(e), 1)
      );
      dire(e, { objet: "banque", titre: `${b.nom} : prêt renégocié`, detail: `${String(m.donnees!.taux).replace(".", ",")} %`, bienId: b.id, poids: 1 });
    },
  },

  tourisme: {
    repos: 48,
    de: "bien",
    chance: (e, b) => {
      const f = e.fiches[b.id];
      return f.usage === "sejours" && VILLES[f.traits.ville].sejours === "limites" ? 0.016 : 0;
    },
    ouvrir: (e, _h, b) => {
      const v = VILLES[e.fiches[b.id].traits.ville];
      const frais = cent(1300 * vie(e));
      return {
        objet: "courrier",
        titre: "La ville resserre la règle",
        texte: `${v.nom} n'accepte plus de nouveaux meublés de tourisme et revoit les anciens un par un. Le vôtre est sur la liste.`,
        bienId: b.id,
        donnees: { frais },
        choix: [
          { cle: "dossier", libelle: "Défendre votre dossier", effet: `${eur(frais)}, une chance sur deux` },
          { cle: "bail", libelle: "Passer en bail meublé", effet: "Moins de revenus, plus de dimanches" },
        ],
      };
    },
    repondre: (e, choix, m, h, b) => {
      const f = e.fiches[b.id];
      if (choix === "dossier") {
        payer(e, b, "gestion", nb(m, "frais"), "Dossier de changement d'usage");
        if (h.chance(0.5)) {
          dire(e, { objet: "releve", titre: "Autorisation renouvelée", bienId: b.id, poids: 1 });
          return;
        }
        dire(e, { objet: "courrier", titre: "Autorisation refusée", bienId: b.id, poids: 2 });
      }
      f.usage = "meuble";
      const { marche, max } = bornesLoyer(e, b, true);
      f.demande = Math.min(marche, max);
      f.vacantDepuis = e.mois;
      b.type_location_meublee = "longue_duree";
      b.actuellement_loue = false;
    },
  },

  /* ── Les occasions ──────────────────────────────────────────────────────── */

  parking: {
    repos: 30,
    de: "bien",
    chance: (e, b) => (enCopro(e, b) && e.compte > 9000 ? 0.0055 : 0),
    ouvrir: (e, h, b) => {
      const { ville, situation, epoque } = e.fiches[b.id].traits;
      const traits: Traits = {
        ville,
        sorte: h.parmi(["parking", "box"] as const),
        surface: 12,
        situation,
        epoque,
        etage: 0,
        dpe: null,
        etat: 2 as Etat,
        atout: null,
        copro: { sante: 60, charges: 8, ascenseur: false },
      };
      const prix = cent(valeurDe(traits, mondeDe(e)) * h.entre(0.82, 0.92), 250);
      const frais = fraisNotaire(prix);
      return {
        objet: "panneau",
        titre: "Le voisin vend son emplacement",
        texte: `${b.nom} : ${traits.sorte === "box" ? "un box fermé" : "une place au sous-sol"}, ${eur(prix)} si l'affaire se fait sans agence. Il préfère vous le proposer d'abord.`,
        bienId: b.id,
        donnees: { prix, frais, sorte: traits.sorte },
        choix: [
          {
            cle: "oui",
            libelle: "L'acheter comptant",
            effet: `${eur(prix + frais)}, frais compris`,
            ...(e.compte < prix + frais && { ferme: "Votre épargne n'y suffit pas" }),
          },
          { cle: "non", libelle: "Le remercier" },
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      if (choix !== "oui") return;
      const { ville, situation, epoque } = e.fiches[b.id].traits;
      const sorte = m.donnees!.sorte as "parking" | "box";
      const nouveau = creerBien(e, {
        traits: { ville, sorte, surface: 12, situation, epoque, etage: 0, dpe: null, etat: 2, atout: null, copro: { sante: 60, charges: 8, ascenseur: false } },
        adresse: b.adresse ?? b.nom ?? "",
        ville: b.ville ?? "",
        codePostal: b.code_postal ?? "",
        prix: nb(m, "prix"),
        frais: nb(m, "frais"),
      });
      nouveau.nom = `${sorte === "box" ? "Box" : "Parking"}, ${(b.adresse ?? b.nom ?? "").replace(/^\d+\s*/, "")}`;
      bouger(e, "achat", -(nb(m, "prix") + nb(m, "frais")), nouveau.id);
      dire(e, { objet: "cles", titre: `${sorte === "box" ? "Un box" : "Un parking"} de plus`, detail: eur(nb(m, "prix")), bienId: nouveau.id, poids: 2 });
    },
  },

  acheteur: {
    repos: 60,
    de: "bien",
    chance: (e, b) => {
      const f = e.fiches[b.id];
      return !f.cession && !f.vente && f.part === 1 && f.usage !== "habite" && mondeDe(e).phase !== "repli" ? 0.0035 : 0;
    },
    ouvrir: (e, h, b) => {
      const prix = cent(prixMarche(e, b) * h.entre(1.03, 1.1), 500);
      return {
        objet: "panneau",
        titre: "Une agence a un acheteur",
        texte: `Il veut cette rue-là, et pas une autre. ${b.nom} : ${eur(prix)}, un peu plus que le marché.`,
        bienId: b.id,
        donnees: { prix },
        choix: [
          { cle: "oui", libelle: "Vendre", effet: "Signature dans trois mois" },
          { cle: "non", libelle: "Garder" },
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      if (choix === "oui") e.fiches[b.id].cession = { prix: nb(m, "prix"), acte: e.mois + 3 };
    },
  },

  "locataire-acheteur": {
    repos: 90,
    de: "bien",
    chance: (e, b) => {
      const l = loc(e, b);
      const f = e.fiches[b.id];
      return l && !l.impaye && !f.cession && e.mois - l.entree > 30 && l.envie > 60 && b.type === "appartement" ? 0.006 : 0;
    },
    ouvrir: (e, h, b) => {
      const plein = prixMarche(e, b) / 0.9;
      const prix = cent(plein * h.entre(0.95, 1.01), 500);
      return {
        objet: "panneau",
        titre: `${loc(e, b)!.nom} voudrait acheter`,
        texte: `Cela fait ${Math.floor((e.mois - loc(e, b)!.entree) / 12)} ans que l'appartement est tenu comme si c'était le sien. L'offre est de ${eur(prix)}, sans agence.`,
        bienId: b.id,
        donnees: { prix },
        choix: [
          { cle: "oui", libelle: "Vendre", effet: "Signature dans trois mois" },
          { cle: "non", libelle: "Décliner" },
        ],
      };
    },
    repondre: (e, choix, m, _h, b) => {
      if (choix === "oui") e.fiches[b.id].cession = { prix: nb(m, "prix"), acte: e.mois + 3 };
      else plaire(e, b, -12);
    },
  },
} satisfies Record<string, Alea>;

export type CleAlea = keyof typeof ALEAS;
const LISTE = Object.entries(ALEAS) as [CleAlea, Alea][];

/** Deux questions par mois au plus : au-delà, la vie attend le mois suivant. */
const MAX_QUESTIONS = 2;

export function survenir(e: Partie) {
  for (const [cle, a] of LISTE) {
    const cibles: (Bien | null)[] = a.de === "bien" ? e.biens : [null];
    for (const b of cibles) {
      if (b && !e.biens.includes(b)) continue;
      const trace = b ? `${cle}|${b.id}` : cle;
      const dernier = e.vecus[trace];
      if (dernier != null && e.mois - dernier < a.repos) continue;
      const h = tirage(e.graine, e.mois, "alea", trace);
      // Le tirage se fait avant la condition : la vie garde les mêmes dates.
      const de = h.f();
      if (de >= a.chance(e, b!)) continue;
      if (a.repondre && e.courrier.length >= MAX_QUESTIONS) continue;
      const q = a.ouvrir(e, h, b!);
      e.vecus[trace] = e.mois;
      if (q) demander(e, { cle, ...q });
    }
  }
}

export function repondreAlea(e: Partie, m: Message, choix: string, h: Tirage): boolean {
  const a = (ALEAS as Record<string, Alea>)[m.cle];
  if (!a?.repondre) return false;
  const b = e.biens.find((x) => x.id === m.bienId);
  if (a.de === "bien" && !b) return true;
  a.repondre(e, choix, m, h, b!);
  return true;
}

/** Le conjoint suit sa propre route, plus calme. */
export function vivreConjoint(e: Partie) {
  const c = e.moi.conjoint;
  if (!c) return;
  const h = tirage(e.graine, e.mois, "conjoint");
  if (c.contrat === "cdi" && h.chance(0.0016 * mondeDe(e).emploi)) {
    Object.assign(c, { contrat: "chomage", jusqua: e.mois + 18 });
    dire(e, { objet: "courrier", titre: `${c.prenom} perd son emploi`, poids: 2 });
  } else if (c.contrat === "chomage" && h.chance(0.12)) {
    Object.assign(c, {
      contrat: "essai",
      salaire: cent(c.salaire * h.entre(0.9, 1.06)),
      depuis: 0,
      jusqua: e.mois + 3,
    });
    dire(e, { objet: "releve", titre: `${c.prenom} retrouve un emploi`, poids: 1 });
  }
}

/** Ce qui était promis pour ce mois-ci. */
export function tenirPromesses(e: Partie) {
  for (const p of e.promesses.filter((x) => x.mois === e.mois)) {
    if (p.cle !== "restaurant") continue;
    if (p.montant > 0) {
      bouger(e, "autre", p.montant);
      dire(e, { objet: "panier", titre: "Le restaurant est complet tous les soirs", detail: `Votre part : ${eur(p.montant)}`, poids: 2 });
    } else {
      dire(e, { objet: "panier", titre: "Le restaurant a fermé", detail: "La mise est perdue, l'amitié s'en remettra", poids: 2 });
    }
  }
  e.promesses = e.promesses.filter((x) => x.mois > e.mois);
}

/** Revenus du foyer, loyer de son toit : pour dire une situation en une ligne. */
export const situation = (e: Partie) => ({
  revenus: revenus(e),
  mien: revenuDe(e.moi.travail, e.mois),
  toit: coutToit(e),
});
