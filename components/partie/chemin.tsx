"use client";

import { useSearchParams } from "next/navigation";

/*
  Où l'on est dans le jeu : l'adresse le dit, le bouton retour marche. Aucune
  requête ne part, tout est déjà dans la page.
*/

export const VUES = ["quartier", "annonces", "banque", "comptes", "vous"] as const;
export type Vue = (typeof VUES)[number];
export interface Lieu {
  vue: Vue;
  bien: string | null;
  ville: string | null;
  annonce: string | null;
}
export type Destination = Partial<Lieu>;

export function useLieu(): Lieu {
  const p = useSearchParams();
  const vue = p.get("vue") as Vue | null;
  return {
    vue: vue && VUES.includes(vue) ? vue : "quartier",
    bien: p.get("bien"),
    ville: p.get("ville"),
    annonce: p.get("annonce"),
  };
}

const adresse = (d: Destination) => {
  const q = new URLSearchParams();
  for (const [cle, v] of Object.entries(d)) if (v && v !== "quartier") q.set(cle, v);
  const texte = q.toString();
  return `/jeu/partie${texte ? `?${texte}` : ""}`;
};

export function aller(d: Destination, remonter = true) {
  window.history.pushState(null, "", adresse(d));
  if (remonter) window.scrollTo({ top: 0 });
}

/** Un vrai lien : il s'ouvre aussi dans un nouvel onglet. */
export function Vers({
  vue,
  bien,
  ville,
  annonce,
  ...reste
}: Destination & Omit<React.ComponentProps<"a">, "href">) {
  const d = { vue, bien, ville, annonce };
  return (
    <a
      {...reste}
      href={adresse(d)}
      onClick={(ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return;
        ev.preventDefault();
        aller(d);
      }}
    />
  );
}
