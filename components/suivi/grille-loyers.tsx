"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus, X } from "lucide-react";
import {
  effacerLoyer,
  pointerLoyer,
  pointerRecus,
} from "@/app/app/actions";
import { formatDateCourte, formatEuros, formatMois, parseMontant } from "@/lib/format";
import type { CaseMois, EtatMois } from "@/lib/suivi";
import { cn } from "@/lib/utils";
import { enSaisie } from "./champs";
import { useGeste } from "./soumission";

/*
  Le pointage : une ligne par bien, une case par mois. Une case s'ouvre sous sa
  ligne pour corriger ce qui était dû et ce qui est arrivé.
*/

export interface LigneGrille {
  bienId: string;
  nom: string;
  /** Loyer et provisions de la fiche, proposés pour un mois non pointé. */
  loyer: number | null;
  charges: number;
  cases: CaseMois[];
  /** Contenu de la première colonne, rendu côté serveur. */
  entete?: React.ReactNode;
}

const COURTS = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const LIBELLE: Record<EtatMois, string> = {
  recu: "reçu",
  partiel: "partiel",
  impaye: "impayé",
  vacant: "vacant",
  a_pointer: "à pointer",
  a_venir: "à venir",
  vide: "non renseigné",
};

const ALLURE: Record<EtatMois, string> = {
  recu: "bg-[#dcebe2] text-[#0a5a3f] hover:bg-[#c8dfd2]",
  partiel: "bg-[#fbe3d8] text-[#8f2407] hover:bg-[#f6d2c2]",
  impaye: "bg-[#b32d0c] text-white hover:bg-[#8f2407]",
  vacant: "bg-[#e6ebe7] text-[#48605a] hover:bg-[#d8e0da]",
  a_pointer: "border-[1.5px] border-dashed border-input bg-white hover:border-encre",
  a_venir: "text-muted-foreground/70 hover:bg-muted",
  vide: "text-muted-foreground/70 hover:bg-muted",
};

function Signe({ etat }: { etat: EtatMois }) {
  if (etat === "recu") return <Check className="size-4" strokeWidth={2.6} />;
  if (etat === "impaye") return <X className="size-4" strokeWidth={2.6} />;
  if (etat === "partiel") return <span className="font-bold">½</span>;
  if (etat === "vacant") return <Minus className="size-4" strokeWidth={2.4} />;
  if (etat === "a_pointer") return null;
  return <span>·</span>;
}

export function GrilleLoyers({
  lignes,
  jour,
}: {
  lignes: LigneGrille[];
  jour: string;
}) {
  const [ouverte, setOuverte] = useState<{ bienId: string; mois: string } | null>(null);
  const { lancer, enCours, erreur } = useGeste();
  const seul = lignes.length === 1 && !lignes[0].entete;
  const attente = lignes.flatMap((l) =>
    l.cases
      .filter((c) => c.etat === "a_pointer")
      .map((c) => ({ bienId: l.bienId, mois: c.mois }))
  );

  return (
    <div>
      {attente.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border bg-muted px-5 py-2.5">
          <p>
            {attente.length === 1
              ? `1 mois à pointer : ${formatMois(attente[0].mois)}`
              : `${attente.length} mois à pointer`}
          </p>
          <button
            type="button"
            className="bouton-2"
            disabled={enCours}
            onClick={() => lancer(() => pointerRecus(attente))}
          >
            <Check aria-hidden="true" />
            {attente.length === 1 ? "Reçu en entier" : "Tous reçus en entier"}
          </button>
        </div>
      )}
      {erreur && (
        <p role="alert" className="px-5 py-3 font-semibold text-destructive">
          {erreur}
        </p>
      )}

      {/* Repère des mois, au-dessus des cases sur grand écran. */}
      <div
        aria-hidden="true"
        className={cn(
          "hidden gap-1.5 px-5 pt-3 text-center lg:grid",
          seul ? "grid-cols-12" : "grid-cols-[15rem_repeat(12,minmax(0,1fr))]"
        )}
      >
        {!seul && <span />}
        {COURTS.map((m) => (
          <span key={m} className="legende text-muted-foreground">
            {m}
          </span>
        ))}
      </div>

      <ul>
        {lignes.map((l) => {
          const choisie = ouverte?.bienId === l.bienId
            ? l.cases.find((c) => c.mois === ouverte.mois)
            : undefined;
          return (
            <li key={l.bienId} className="border-t border-border px-5 py-3 first:border-0">
              <div
                className={cn(
                  "grid gap-1.5",
                  !seul && "lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-center"
                )}
              >
                {!seul && <div className="min-w-0 max-lg:mb-1">{l.entete ?? l.nom}</div>}
                <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-12">
                  {l.cases.map((c, i) => {
                    const active = choisie?.mois === c.mois;
                    const recu = c.ligne ? `, ${formatEuros(c.ligne.recu)}` : "";
                    return (
                      <button
                        key={c.mois}
                        type="button"
                        disabled={c.mois > jour && !c.ligne}
                        aria-expanded={active}
                        aria-label={`${l.nom}, ${formatMois(c.mois)} : ${LIBELLE[c.etat]}${recu}`}
                        title={`${formatMois(c.mois)} : ${LIBELLE[c.etat]}${recu}`}
                        onClick={() =>
                          setOuverte(active ? null : { bienId: l.bienId, mois: c.mois })
                        }
                        className={cn(
                          "flex h-11 flex-col items-center justify-center rounded-[3px] leading-none transition-colors disabled:pointer-events-none",
                          ALLURE[c.etat],
                          active && "outline-2 outline-offset-1 outline-encre"
                        )}
                      >
                        <span className="legende mb-0.5 text-[0.75rem] lg:hidden">
                          {COURTS[i]}
                        </span>
                        <Signe etat={c.etat} />
                      </button>
                    );
                  })}
                </div>
              </div>
              {choisie && (
                <Pointage
                  key={choisie.mois}
                  ligne={l}
                  c={choisie}
                  jour={jour}
                  fermer={() => setOuverte(null)}
                />
              )}
            </li>
          );
        })}
      </ul>

      <ul className="legende flex flex-wrap gap-x-5 gap-y-1.5 border-t border-border px-5 py-3 text-muted-foreground">
        {(["recu", "partiel", "impaye", "vacant", "a_pointer"] as const).map((e) => (
          <li key={e} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none flex size-6 items-center justify-center rounded-[3px]",
                ALLURE[e]
              )}
            >
              <Signe etat={e} />
            </span>
            {LIBELLE[e]}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Pointage({
  ligne,
  c,
  jour,
  fermer,
}: {
  ligne: LigneGrille;
  c: CaseMois;
  jour: string;
  fermer: () => void;
}) {
  const { lancer, enCours, erreur } = useGeste();
  const [invalide, setInvalide] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const loyer = c.ligne?.loyer ?? ligne.loyer ?? 0;
  const charges = c.ligne?.charges ?? ligne.charges;
  const du = loyer + charges;
  const champ = (nom: string) => `pt-${ligne.bienId}-${nom}`;

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("button, input")?.focus();
  }, []);

  function enregistrer(v: {
    loyer: number;
    charges: number;
    recu: number;
    recuLe: string | null;
  }) {
    lancer(
      () => pointerLoyer({ bienId: ligne.bienId, mois: c.mois, ...v }),
      fermer
    );
  }

  return (
    <form
      ref={form}
      aria-label={`${ligne.nom}, ${formatMois(c.mois)}`}
      onKeyDown={(e) => e.key === "Escape" && fermer()}
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const lire = (n: string) => parseMontant(String(d.get(n) ?? "")) ?? 0;
        const v = {
          loyer: lire("loyer"),
          charges: lire("charges"),
          recu: lire("recu"),
          recuLe: String(d.get("recu_le") ?? "") || null,
        };
        const faux = [v.loyer, v.charges, v.recu].some(
          (n) => Number.isNaN(n) || n < 0
        );
        setInvalide(faux);
        if (!faux) enregistrer(v);
      }}
      className="mt-3 rounded-[3px] border border-border bg-[#f8faf8] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="font-bold first-letter:uppercase">
          {formatMois(c.mois)}
          {c.ligne?.calcule && (
            <span className="font-normal text-muted-foreground">
              , d&apos;après les séjours du calendrier
            </span>
          )}
          {c.ligne?.recu_le && (
            <span className="font-normal text-muted-foreground">
              , reçu le {formatDateCourte(c.ligne.recu_le)}
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {du > 0 && (
            <button
              type="button"
              className="bouton-2"
              disabled={enCours}
              onClick={() =>
                enregistrer({ loyer, charges, recu: du, recuLe: null })
              }
            >
              Reçu, {formatEuros(du, { decimales: du % 1 ? 2 : 0 })}
            </button>
          )}
          {du > 0 && (
            <button
              type="button"
              className="bouton-2"
              disabled={enCours}
              onClick={() =>
                enregistrer({ loyer, charges, recu: 0, recuLe: null })
              }
            >
              Impayé
            </button>
          )}
          <button
            type="button"
            className="bouton-2"
            disabled={enCours}
            onClick={() =>
              enregistrer({ loyer: 0, charges: 0, recu: 0, recuLe: null })
            }
          >
            Vacant
          </button>
          {c.ligne && !c.ligne.calcule && (
            <button
              type="button"
              className="h-11 px-3 font-semibold text-muted-foreground hover:text-foreground"
              disabled={enCours}
              onClick={() =>
                lancer(() => effacerLoyer(ligne.bienId, c.mois), fermer)
              }
            >
              Effacer
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 items-end gap-3 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        {(
          [
            ["loyer", "Loyer dû", loyer],
            ["charges", "Provisions dues", charges],
            ["recu", "Reçu en tout", c.ligne?.recu ?? du],
          ] as const
        ).map(([nom, libelle, valeur]) => (
          <label key={nom} htmlFor={champ(nom)} className="min-w-0">
            <span className="mb-1 block text-[0.9375rem] font-semibold">
              {libelle}
            </span>
            <input
              id={champ(nom)}
              name={nom}
              defaultValue={enSaisie(valeur)}
              inputMode="decimal"
              autoComplete="off"
              className="champ-input tabular-nums"
            />
          </label>
        ))}
        <label htmlFor={champ("recu_le")} className="min-w-0">
          <span className="mb-1 block text-[0.9375rem] font-semibold">
            Reçu le
          </span>
          <input
            id={champ("recu_le")}
            name="recu_le"
            type="date"
            max={jour}
            defaultValue={c.ligne?.recu_le ?? ""}
            className="champ-input"
          />
        </label>
        <button type="submit" className="bouton h-12 max-sm:col-span-2" disabled={enCours}>
          Enregistrer
        </button>
      </div>
      {(erreur || invalide) && (
        <p role="alert" className="mt-3 font-semibold text-destructive">
          {invalide ? "Un montant est invalide." : erreur}
        </p>
      )}
    </form>
  );
}
