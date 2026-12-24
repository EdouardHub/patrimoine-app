"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import type { Erreurs, Resultat } from "@/lib/saisie";

/**
 * Envoi d'un formulaire sans `action` : React viderait les champs au retour,
 * même refusé. Ici la saisie reste, et chaque erreur va à son champ.
 */
export function useEnvoi<T extends object>(
  action: (d: FormData) => Promise<Resultat<T>>,
  reussite?: (r: { ok: true } & T, form: HTMLFormElement) => void
) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const [champs, setChamps] = useState<Erreurs>({});

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    transmettre(e.currentTarget);
  }

  /** Le même envoi, pour un second bouton du formulaire. */
  function transmettre(form: HTMLFormElement) {
    const donnees = new FormData(form);
    demarrer(async () => {
      const r = await action(donnees).catch(
        (): Resultat<T> => ({
          ok: false,
          erreur: "Connexion interrompue. Votre saisie est toujours là, réessayez.",
        })
      );
      if (r.ok) {
        setErreur(null);
        setChamps({});
        reussite?.(r, form);
      } else {
        setErreur(r.erreur);
        setChamps(r.champs ?? {});
        const premier = Object.keys(r.champs ?? {})[0];
        const champ = premier && form.elements.namedItem(premier);
        if (champ instanceof HTMLElement) champ.focus();
      }
    });
  }
  return { envoyer, transmettre, enCours, erreur, champs };
}

/** Une action sans formulaire (pointer, supprimer) et son erreur éventuelle. */
export function useGeste() {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  function lancer(action: () => Promise<Resultat>, apres?: () => void) {
    demarrer(async () => {
      const r = await action().catch((e): Resultat => {
        // Une redirection rejette la promesse : elle revient à Next.
        unstable_rethrow(e);
        return { ok: false, erreur: "Connexion interrompue. Réessayez." };
      });
      setErreur(r.ok ? null : r.erreur);
      if (r.ok) apres?.();
    });
  }
  return { lancer, enCours, erreur };
}
