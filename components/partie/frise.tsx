"use client";

import { ChevronRight, Pause, Play } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { aVenir } from "@/lib/partie/avenir";
import { duree, majuscule, moisEnMots, moisEtAnnee } from "@/lib/partie/dire";
import type { ObjetJeu, Partie } from "@/lib/partie/etat";
import { cn } from "@/lib/utils";
import { Choisir } from "./pieces";

/*
  L'année en cours, et les commandes du temps. Un point plein : ce qui est
  arrivé ; un point creux : ce que l'on sait déjà.
*/

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const TEINTES: Partial<Record<ObjetJeu, string>> = {
  valise: "#b4583a",
  cles: "#b4583a",
  panneau: "#b4583a",
  banque: "#075b49",
  outils: "#075b49",
  echafaudage: "#075b49",
  releve: "#075b49",
};
const teinte = (o: ObjetJeu) => TEINTES[o] ?? "#a67c22";

export function Frise({
  partie: e,
  joue,
  vitesse,
  attend,
  basculer,
  unMois,
  regler,
}: {
  partie: Partie;
  joue: boolean;
  vitesse: number;
  /** Une question attend : le temps est arrêté. */
  attend: boolean;
  basculer: () => void;
  unMois: () => void;
  regler: (v: number) => void;
}) {
  const calme = useReducedMotion();
  const debut = e.mois - (e.mois % 12);
  const futur = aVenir(e);
  const reste = e.fin - e.mois;
  return (
    <section className="volet j-frise" aria-label="Le temps">
      <div className="j-frise-date">
        <p className="titre text-[1.375rem]">
          <span className="max-sm:hidden">{majuscule(moisEnMots(e.mois))}</span>
          <span className="sm:hidden">{majuscule(moisEtAnnee(e.mois))}</span>
        </p>
        <p className="text-[0.875rem] text-muted-foreground max-sm:hidden">
          {reste > 0 ? `Encore ${duree(reste)}` : "La fin de la partie"}
        </p>
      </div>
      <ol className="j-mois" aria-hidden="true">
        {MOIS.map((nom, k) => {
          const m = debut + k;
          const passe = e.journal.filter((f) => f.mois === m && f.mois > 0);
          const connu = futur.filter((x) => x.mois === m);
          const points = m <= e.mois ? passe : connu;
          return (
            <li
              key={nom}
              title={points.map((x) => x.titre).join(", ") || undefined}
              className={cn(m === e.mois && "j-mois-ici", m < e.mois && "j-mois-fait", m > e.fin && "opacity-40")}
            >
              {m === e.mois && (
                <motion.span
                  layoutId="j-repere"
                  className="j-repere"
                  transition={calme ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">
                <span className="j-mois-nom">{nom}</span>
                <span className="j-mois-lettre">{nom[0].toUpperCase()}</span>
              </span>
              <span className="j-points">
                {[...new Set(points.map((x) => teinte(x.objet)))].slice(0, 3).map((c) => (
                  <i key={c} style={{ "--c": c } as React.CSSProperties} data-creux={m > e.mois || undefined} />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="j-commandes">
        <Choisir
          nom="Vitesse"
          valeur={vitesse}
          options={[
            { cle: 0, libelle: "Lent" },
            { cle: 1, libelle: "Normal" },
            { cle: 2, libelle: "Vite" },
          ]}
          changer={regler}
          className="max-sm:hidden"
        />
        <button type="button" className="bouton-2" aria-disabled={attend} onClick={unMois}>
          Un mois
          <ChevronRight aria-hidden="true" />
        </button>
        <button type="button" className="bouton j-jouer" aria-pressed={joue} aria-disabled={attend} onClick={basculer}>
          {joue ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {joue ? "Arrêter" : "Dérouler"}
        </button>
      </div>
    </section>
  );
}
