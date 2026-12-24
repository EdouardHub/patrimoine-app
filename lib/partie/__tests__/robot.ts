import { choixParDefaut } from "../bilan";
import type { Partie } from "../etat";
import { avancer, repondre } from "../mois";

/** Répond à tout par défaut, ou selon `voulu` quand ce choix est ouvert. */
export function repondreATout(e: Partie, voulu: Record<string, string> = {}): Partie {
  while (e.courrier.length) {
    const m = e.courrier[0];
    const c = m.choix.find((x) => x.cle === voulu[m.cle] && !x.ferme);
    e = repondre(e, m.id, c?.cle ?? choixParDefaut(m));
  }
  return e;
}

export function vivre(
  depart: Partie,
  mois: number,
  voulu: Record<string, string> = {},
  chaqueMois: (e: Partie, avant: Partie) => void = () => {}
): Partie {
  let e = depart;
  for (let i = 0; i < mois && !e.terminee; i++) {
    e = repondreATout(e, voulu);
    const avant = e;
    e = avancer(e);
    chaqueMois(e, avant);
  }
  return e;
}
