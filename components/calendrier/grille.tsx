"use client";

import {
  semainesDuMois,
  traits,
  type Entree,
  type Occupation,
} from "@/lib/calendrier";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ALLURE_TRAIT, IconeGenre } from "./genres";

const JOURS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

/** Le mois en semaines : qui est là, d'un trait ; le reste, en icônes au bas du jour. */
export function GrilleMois({
  mois,
  jour,
  occupations,
  entrees,
  choisir,
}: {
  /** Premier jour du mois. */
  mois: string;
  jour: string;
  occupations: Occupation[];
  entrees: Entree[];
  /** `occupe` : quelqu'un dort là cette nuit. Absent : la grille se regarde, sans plus. */
  choisir?: (date: string, occupe: boolean) => void;
}) {
  const presents = (d: string) =>
    occupations.filter(
      (o) => (!o.debut || o.debut <= d) && (!o.fin || o.fin >= d)
    );
  return (
    <div className="px-2 pt-2 pb-3 sm:px-5">
      <div aria-hidden="true" className="grid grid-cols-7">
        {JOURS.map((j) => (
          <span
            key={j}
            className="legende px-1.5 pb-1 text-muted-foreground"
          >
            {j}
          </span>
        ))}
      </div>
      <div className="border-t border-l border-border">
        {semainesDuMois(mois).map((semaine) => (
          <div key={semaine[0]} className="relative grid grid-cols-7">
            {semaine.map((d) => {
              const dedans = d.slice(0, 7) === mois.slice(0, 7);
              if (!dedans) {
                return (
                  <span
                    key={d}
                    className="h-19 border-r border-b border-border bg-muted/60 px-1.5 pt-1 text-[0.875rem] text-muted-foreground/70 tabular-nums sm:h-22"
                  >
                    {Number(d.slice(8))}
                  </span>
                );
              }
              const du = entrees.filter(
                (e) => e.date === d && e.genre !== "sejour"
              );
              const la = presents(d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={!choisir}
                  onClick={() => choisir?.(d, la.some((o) => o.fin !== d))}
                  aria-label={[
                    `${choisir ? "Ajouter le " : ""}${formatDate(d)}`,
                    ...la.map((o) => o.nom ?? "occupé"),
                    ...du.map((e) => e.titre),
                  ].join(", ")}
                  className="flex h-19 min-w-0 flex-col items-start justify-between border-r border-b border-border px-1 pt-1 pb-1 text-left transition-colors hover:bg-muted sm:h-22 sm:px-1.5"
                >
                  <span
                    className={cn(
                      "text-[0.875rem] leading-5 tabular-nums",
                      d === jour &&
                        "-ml-0.5 rounded-[3px] bg-encre px-1 font-bold text-white"
                    )}
                  >
                    {Number(d.slice(8))}
                  </span>
                  <span className="flex gap-1">
                    {du.slice(0, 3).map((e) => (
                      <IconeGenre
                        key={e.cle}
                        genre={e.genre}
                        className={cn(
                          "size-3.5 sm:size-4",
                          e.fait && "text-muted-foreground"
                        )}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-7 h-6"
            >
              {traits(occupations, semaine).map((t) => (
                <span
                  key={t.cle}
                  className={cn(
                    ALLURE_TRAIT,
                    "inset-y-0 px-1.5 text-[0.875rem] font-semibold whitespace-nowrap",
                    t.arrivee && "rounded-l-[3px]",
                    t.depart && "rounded-r-[3px]"
                  )}
                  style={{
                    left: `${(t.de / 7) * 100}%`,
                    width: `${((t.a - t.de) / 7) * 100}%`,
                  }}
                >
                  <span className="truncate">{t.nom ?? "Occupé"}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
