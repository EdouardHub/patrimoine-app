import { ecartJours, moisDe } from "@/lib/dates";
import { traits, type Entree, type Occupation } from "@/lib/calendrier";
import { cn } from "@/lib/utils";
import { ALLURE_TRAIT, IconeGenre } from "./genres";

/** Une ligne de temps : l'occupation en trait, les événements en dessous. */
export function Frise({
  jours,
  graduations,
  jour,
  occupations,
  entrees,
}: {
  jours: string[];
  /** Débuts de colonne, parmi `jours`. */
  graduations: string[];
  jour: string;
  occupations: Occupation[];
  entrees: Entree[];
}) {
  const n = jours.length;
  const x = (d: string) => `${(ecartJours(jours[0], d) / n) * 100}%`;
  const points = entrees.filter(
    (e) => e.genre !== "sejour" && e.date >= jours[0] && e.date <= jours[n - 1]
  );
  return (
    <div aria-hidden="true" className="relative h-13 min-w-0 border-r border-border">
      {graduations.map((d) => (
        <span
          key={d}
          className="absolute inset-y-0 border-l border-border"
          style={{ left: x(d) }}
        />
      ))}
      {traits(occupations, jours).map((t) => (
        <span
          key={t.cle}
          title={t.nom ?? undefined}
          className={cn(
            ALLURE_TRAIT,
            "top-1 h-6 px-1.5 text-[0.875rem] font-semibold whitespace-nowrap",
            t.arrivee && "rounded-l-[3px]",
            t.depart && "rounded-r-[3px]"
          )}
          style={{ left: `${(t.de / n) * 100}%`, width: `${((t.a - t.de) / n) * 100}%` }}
        >
          <span className="truncate">{t.nom ?? "Occupé"}</span>
        </span>
      ))}
      {points.map((e) => (
        <span
          key={e.cle}
          title={e.titre}
          className="absolute top-8 -ml-2 flex size-4 items-center justify-center rounded-full bg-white"
          style={{ left: `${((ecartJours(jours[0], e.date) + 0.5) / n) * 100}%` }}
        >
          <IconeGenre
            genre={e.genre}
            className={cn("size-3.5", e.fait && "text-muted-foreground")}
          />
        </span>
      ))}
      {jour >= jours[0] && jour <= jours[n - 1] && (
        <span
          className="absolute inset-y-0 w-0.5 bg-destructive"
          style={{ left: `${((ecartJours(jours[0], jour) + 0.5) / n) * 100}%` }}
        />
      )}
    </div>
  );
}

const INITIALES = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Les repères au-dessus d'une frise : mois, ou jours. */
export function Echelle({
  jours,
  graduations,
}: {
  jours: string[];
  graduations: string[];
}) {
  const parMois = graduations.every((d) => d === moisDe(d));
  return (
    <div aria-hidden="true" className="relative h-6">
      {graduations.map((d) => (
        <span
          key={d}
          className="legende absolute pl-1 text-muted-foreground tabular-nums max-sm:text-[0.8125rem]"
          style={{ left: `${(ecartJours(jours[0], d) / jours.length) * 100}%` }}
        >
          {parMois ? (
            <>
              <span className="sm:hidden">
                {INITIALES[Number(d.slice(5, 7)) - 1].charAt(0).toUpperCase()}
              </span>
              <span className="max-sm:hidden">
                {INITIALES[Number(d.slice(5, 7)) - 1]}
              </span>
            </>
          ) : (
            Number(d.slice(8))
          )}
        </span>
      ))}
    </div>
  );
}
