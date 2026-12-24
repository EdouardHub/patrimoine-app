"use client";

import { useSyncExternalStore } from "react";
import { VERSION, type Figurine, type Partie } from "@/lib/partie/etat";

/*
  La partie en cours et les vies passées, gardées dans le navigateur. Rien ne
  part sur un serveur.
*/

export interface Sauvegarde {
  /** Le premier jour, gardé pour rejouer la même vie sans rien acheter. */
  depart: Partie;
  partie: Partie;
}
export interface VieFinie {
  graine: number;
  prenom: string;
  figurine: Figurine;
  epithete: string;
  annees: number;
  /** En euros de 2027. */
  patrimoine: number;
}
export interface Magasin {
  pret: boolean;
  jeu: Sauvegarde | null;
  vies: VieFinie[];
  /** L'enregistrement a échoué : navigation privée, ou plus de place. */
  perdu: boolean;
}

const CLE = "pierre:partie";
const CLE_VIES = "pierre:vies";
const VIES_GARDEES = 12;

const VIDE: Magasin = { pret: false, jeu: null, vies: [], perdu: false };
let etat = VIDE;
const abonnes = new Set<() => void>();
let attente: ReturnType<typeof setTimeout> | null = null;

function lire<T>(cle: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function charger(): Magasin {
  const jeu = lire<Sauvegarde>(CLE);
  return {
    pret: true,
    jeu: jeu?.partie?.version === VERSION ? jeu : null,
    vies: lire<VieFinie[]>(CLE_VIES) ?? [],
    perdu: false,
  };
}
function poser(suivant: Partial<Magasin>) {
  etat = { ...etat, ...suivant };
  abonnes.forEach((f) => f());
}

function ecrire() {
  if (attente) clearTimeout(attente);
  attente = null;
  try {
    if (etat.jeu) localStorage.setItem(CLE, JSON.stringify(etat.jeu));
    else localStorage.removeItem(CLE);
    if (etat.perdu) poser({ perdu: false });
  } catch {
    if (!etat.perdu) poser({ perdu: true });
  }
}
const bientot = () => {
  attente ??= setTimeout(ecrire, 600);
};
const partir = () => {
  if (attente) ecrire();
};
/** La même partie ouverte dans un autre onglet : le dernier qui joue a raison. */
const ailleurs = (ev: StorageEvent) => {
  if (ev.key !== CLE && ev.key !== CLE_VIES) return;
  if (attente) clearTimeout(attente);
  attente = null;
  poser(charger());
};

function abonner(f: () => void) {
  if (!abonnes.size) {
    window.addEventListener("pagehide", partir);
    window.addEventListener("storage", ailleurs);
  }
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
    if (abonnes.size) return;
    partir();
    window.removeEventListener("pagehide", partir);
    window.removeEventListener("storage", ailleurs);
  };
}

export const useMagasin = () =>
  useSyncExternalStore(
    abonner,
    () => {
      if (!etat.pret) etat = charger();
      return etat;
    },
    () => VIDE
  );

/* ── Agir ─────────────────────────────────────────────────────────────────── */

export function jouer(faire: (e: Partie) => Partie) {
  if (!etat.jeu) return;
  const partie = faire(etat.jeu.partie);
  if (partie === etat.jeu.partie) return;
  poser({ jeu: { ...etat.jeu, partie } });
  bientot();
}

export function commencerVie(depart: Partie) {
  if (!etat.pret) etat = charger();
  poser({ jeu: { depart, partie: depart } });
  ecrire();
}

export function quitterVie() {
  poser({ jeu: null });
  ecrire();
}

export function rangerVie(v: VieFinie) {
  if (etat.vies.some((x) => x.graine === v.graine && x.epithete === v.epithete)) return;
  const vies = [v, ...etat.vies].slice(0, VIES_GARDEES);
  poser({ vies });
  try {
    localStorage.setItem(CLE_VIES, JSON.stringify(vies));
  } catch {
    /* Sans place, la vie reste à l'écran et n'est pas gardée. */
  }
}

/** Le tirage d'une vie : à demander dans un geste, jamais pendant un rendu. */
export const nouvelleGraine = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
