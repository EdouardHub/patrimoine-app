import type { Choix, CleProjet, Fait, Message, Partie } from "./etat";
import { dettes, patrimoine, valeurs } from "./etat";
import { refaire } from "./gestes";
import { avancer, repondre } from "./mois";
import { avancement, PROJETS } from "./projets";

/*
  La fin d'une vie : ce qu'elle a laissé en argent, en temps et en tranquillité,
  et la même vie sans rien acheter, avec les mêmes hasards et les mêmes réponses.
*/

/* ── Rejouer ──────────────────────────────────────────────────────────────── */

/** Ce qu'on répond quand personne ne décide : ne rien engager, ne rien casser. */
export function choixParDefaut(m: Message): string {
  const ouverts = m.choix.filter((c: Choix) => !c.ferme);
  const prudents = [
    "plombier", "neuf", "comptant", "reparer", "contre", "conseil", "partage",
    "bail", "famille", "pret", "attendre", "vide", "marche", "garder", "non",
  ];
  for (const cle of prudents) {
    const c = ouverts.find((x) => x.cle === cle);
    if (c) return c.cle;
  }
  return (ouverts.at(-1) ?? m.choix[0]).cle;
}

/** La même vie sans un achat : mêmes dates, mêmes réponses, mêmes choix de travail. */
export function sansAcheter(depart: Partie, decisions: Partie["decisions"]): Partie {
  // La dernière réponse donnée à une question vaut pour les fois où elle tombe un autre mois.
  const habitudes: Record<string, string> = {};
  const gestes: Record<number, [string, string][]> = {};
  for (const [cle, valeur] of Object.entries(decisions)) {
    const [mois, quoi] = cle.split("|");
    if (quoi.startsWith("geste:")) (gestes[Number(mois)] ??= []).push([quoi.slice(6), valeur]);
    else habitudes[quoi] = valeur;
  }
  let e = depart;
  for (let garde = 0; !e.terminee && garde < 5000; garde++) {
    const m = e.courrier[0];
    if (m) {
      const voulu = decisions[`${m.mois}|${m.cle}`] ?? habitudes[m.cle];
      const permis = m.choix.some((c) => c.cle === voulu && !c.ferme);
      e = repondre(e, m.id, permis ? voulu : choixParDefaut(m));
      continue;
    }
    for (const [cle, valeur] of gestes[e.mois] ?? []) e = refaire(e, cle, valeur);
    e = avancer(e);
  }
  return e;
}

/* ── Le bilan ─────────────────────────────────────────────────────────────── */

export interface Compte {
  patrimoine: number;
  epargne: number;
  biens: number;
  dette: number;
  /** Heures passées sur ses biens. */
  heures: number;
  tranquillite: number;
  decouverts: number;
}
const moyenne = (l: number[]) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : 0);

export function compter(e: Partie): Compte {
  return {
    patrimoine: Math.round(patrimoine(e)),
    epargne: Math.round(e.compte),
    biens: Math.round(valeurs(e)),
    dette: Math.round(dettes(e)),
    heures: Math.round(e.temps.biens),
    tranquillite: Math.round(moyenne(e.releves.map((r) => r.tranquillite))),
    decouverts: e.decouverts.length,
  };
}

export interface Bilan {
  epithete: string;
  phrase: string;
  avec: Compte;
  moments: Fait[];
  projet: { cle: CleProjet; titre: string; atteint: boolean; part: number; mois: number | null };
}

/** Un nom pour la vie qu'on a menée. Toujours « une vie », jamais une note. */
function nommer(e: Partie, c: Compte): [string, string] {
  const ans = Math.max(1, e.mois / 12);
  const parMois = c.heures / Math.max(1, e.mois);
  const minimum = Math.min(...e.releves.map((r) => r.tranquillite));
  if (c.decouverts >= 18)
    return ["Une vie sur le fil", `${c.decouverts} mois dans le rouge, et vous êtes encore là.`];
  if (e.vecus.arret != null && c.tranquillite < 50)
    return ["Une vie à cent à l'heure", "Tout a tenu, sauf vous, une fois au moins."];
  if (!e.biens.length && !e.anciens.length)
    return ["Une vie légère", "Pas de murs, pas de clés à retrouver au fond d'un sac."];
  if (parMois > 16)
    return ["Une vie de clés et de seaux de peinture", `${Math.round(c.heures / ans)} heures par an pour vos biens.`];
  if (c.tranquillite >= 74 && parMois < 6)
    return ["Une vie tranquille", "Des biens qui vous demandent peu, des mois qui se ressemblent."];
  if (e.toit.mode === "chez-soi" && e.biens.length === 1)
    return ["Une vie chez soi", "Un seul logement, le vôtre."];
  if (e.anciens.length >= 3)
    return ["Une vie en mouvement", `${e.anciens.length} ventes, et autant de cartons.`];
  if (minimum < 25)
    return ["Une vie avec des hauts et des bas", "Le creux a été profond, la suite l'a comblé."];
  if (e.biens.length >= 4)
    return ["Une vie de pierre", `${e.biens.length} biens, et leurs taxes d'octobre.`];
  return ["Une vie pierre à pierre", "Un achat après l'autre, sans se presser."];
}

export function bilan(e: Partie): Bilan {
  const avec = compter(e);
  const [epithete, phrase] = nommer(e, avec);
  const a = avancement(e);
  const quand = e.vecus.projet;
  return {
    epithete,
    phrase,
    avec,
    moments: e.journal.filter((f) => f.poids === 3),
    projet: {
      cle: e.projet,
      titre: PROJETS[e.projet].titre,
      atteint: quand != null,
      part: quand != null ? 1 : a.part,
      mois: quand ?? null,
    },
  };
}
