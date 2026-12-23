"use client";

import { Fragment, useOptimistic } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { cocherEvenement, supprimerEvenement } from "@/app/app/actions";
import { useGeste } from "@/components/suivi/soumission";
import { Resume } from "@/components/suivi/tableau";
import type { Entree } from "@/lib/calendrier";
import { formatDate, formatEuros, formatJour, formatMois } from "@/lib/format";
import { cn } from "@/lib/utils";
import { IconeGenre } from "./genres";

/*
  La liste dit tout ce que la grille ou la frise ne fait que situer : elle se
  lit seule, au clavier comme au lecteur d'écran.
*/

interface Commun {
  /** Un intertitre par mois, quand la période en couvre plusieurs. */
  parMois: boolean;
  /** Nom de chaque bien, quand la liste en mêle plusieurs. */
  noms?: Map<string, string>;
  modifier: (e: Entree) => void;
}

export function ListeEntrees({
  entrees,
  jour,
  enCours,
  vide,
  ...commun
}: Commun & {
  entrees: Entree[];
  jour: string;
  /** La période contient le jour : ce qui vient d'abord, le passé replié. */
  enCours: boolean;
  vide: string;
}) {
  if (!entrees.length) {
    return <p className="px-5 py-4 text-muted-foreground">{vide}</p>;
  }
  // Une tâche passée mais pas cochée attend toujours.
  const devant = (e: Entree) =>
    !enCours || (e.fin ?? e.date) >= jour || e.fait === false;
  const suite = entrees.filter(devant);
  const passe = entrees.filter((e) => !devant(e));
  return (
    <>
      {suite.length ? (
        <Lignes entrees={suite} {...commun} />
      ) : (
        <p className="px-5 py-4 text-muted-foreground">
          Rien à venir sur cette période.
        </p>
      )}
      {passe.length > 0 && (
        <details className="group border-t border-border">
          <Resume>Passé ({passe.length})</Resume>
          <div className="border-t border-border">
            <Lignes entrees={passe} {...commun} />
          </div>
        </details>
      )}
    </>
  );
}

function Lignes({
  entrees,
  parMois,
  noms,
  modifier,
}: Commun & { entrees: Entree[] }) {
  const { lancer, enCours, erreur } = useGeste();
  return (
    <div>
      {erreur && (
        <p role="alert" className="px-5 py-3 font-semibold text-destructive">
          {erreur}
        </p>
      )}
      <ul>
        {entrees.map((e, i) => {
          const mois = e.date.slice(0, 7);
          return (
            <Fragment key={e.cle}>
              {parMois && mois !== entrees[i - 1]?.date.slice(0, 7) && (
                <li className="legende border-b border-border bg-muted px-5 py-1.5 text-muted-foreground first-letter:uppercase">
                  {formatMois(`${mois}-01`)}
                </li>
              )}
              <LigneEntree
                e={e}
                bien={noms?.get(e.bienId)}
                enCours={enCours}
                cocher={(fait, prevoir) =>
                  lancer(() => {
                    prevoir();
                    return cocherEvenement(e.cle, fait);
                  })
                }
                modifier={() => modifier(e)}
                supprimer={() => {
                  const liee = e.evenement?.depense_id;
                  if (
                    window.confirm(
                      `Supprimer « ${e.titre} » du ${formatDate(e.date)}${liee ? ", et la dépense liée" : ""} ?`
                    )
                  )
                    lancer(() => supprimerEvenement(e.cle));
                }}
              />
            </Fragment>
          );
        })}
      </ul>
    </div>
  );
}

const ACTION =
  "flex size-11 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-foreground";

function LigneEntree({
  e,
  bien,
  enCours,
  cocher,
  modifier,
  supprimer,
}: {
  e: Entree;
  bien?: string;
  enCours: boolean;
  /** `prevoir` coche tout de suite, dans la transition de l'action. */
  cocher: (fait: boolean, prevoir: () => void) => void;
  modifier: () => void;
  supprimer: () => void;
}) {
  const [fait, prevoir] = useOptimistic(e.fait);
  const quand = e.fin
    ? `${formatJour(e.date)} au ${formatJour(e.fin)}`
    : formatJour(e.date);
  const intitule = `${e.titre}, ${quand}`;
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto_auto] items-center gap-x-3 border-b border-border py-1 pr-2 pl-5 last:border-0 sm:grid-cols-[1.5rem_9.5rem_minmax(0,1fr)_auto_auto]">
      {fait === null ? (
        <IconeGenre genre={e.genre} className="size-5 text-muted-foreground" />
      ) : (
        <label
          className="flex h-11 w-6 cursor-pointer items-center"
          title={fait ? "Fait" : "À faire"}
        >
          <span className="sr-only">Fait : {intitule}</span>
          <input
            type="checkbox"
            checked={fait}
            disabled={enCours}
            onChange={(x) => {
              const v = x.target.checked;
              cocher(v, () => prevoir(v));
            }}
            className="size-5 accent-[#0a6b53]"
          />
        </label>
      )}
      <span className="text-muted-foreground tabular-nums max-sm:order-last max-sm:col-span-3 max-sm:col-start-2 max-sm:-mt-1.5 max-sm:pb-1 max-sm:text-[0.9375rem]">
        {quand}
      </span>
      <span className="min-w-0">
        <span className={cn("font-semibold", fait && "text-muted-foreground")}>
          {fait !== null && (
            <IconeGenre
              genre={e.genre}
              className="mr-1.5 inline size-4 align-[-0.15em]"
            />
          )}
          {e.titre}
        </span>
        {(bien || e.detail) && (
          <span className="legende block text-muted-foreground">
            {[bien, e.detail].filter(Boolean).join(", ")}
          </span>
        )}
      </span>
      <span className="text-right font-semibold whitespace-nowrap tabular-nums">
        {e.montant != null && formatEuros(e.montant)}
      </span>
      <span className="flex justify-end">
        {e.href ? (
          <Link
            href={e.href}
            aria-label={`Modifier : ${intitule}`}
            title="Modifier là où c'est saisi"
            className={ACTION}
          >
            <Pencil className="size-4" />
          </Link>
        ) : (
          <>
            <button
              type="button"
              aria-label={`Modifier : ${intitule}`}
              title="Modifier"
              onClick={modifier}
              className={ACTION}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Supprimer : ${intitule}`}
              title="Supprimer"
              disabled={enCours}
              onClick={supprimer}
              className={cn(ACTION, "hover:text-destructive")}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      </span>
    </li>
  );
}
