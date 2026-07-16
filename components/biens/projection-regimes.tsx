"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import type { Comparaison } from "@/lib/moteur/comparateur";
import { formatEuros } from "@/lib/format";
import { enregistrerSimulation } from "@/app/app/biens/actions";

/*
  Scénario "changement de régime sur plusieurs années" : cumul de l'impôt
  micro vs réel sur 3, 5 ou 10 ans, à montants constants (hypothèse
  affichée). Rend concret l'enjeu de l'engagement de 3 ans.
*/

const HORIZONS = [3, 5, 10] as const;

export function ProjectionRegimes({
  c,
  bienId,
  regimeActuel,
}: {
  c: Comparaison;
  bienId: string;
  regimeActuel: "micro" | "reel";
}) {
  const [horizon, setHorizon] = useState<number>(5);
  const [enCours, startTransition] = useTransition();
  const [sauvegardee, setSauvegardee] = useState(false);

  if (!c.applicable) return null;

  const eur = (v: number) => formatEuros(v, { decimales: 0 });

  if (c.tmi == null || c.micro.total == null || c.reel.total == null) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold">
          Micro ou réel sur plusieurs années
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Renseignez votre tranche marginale d&apos;imposition (Modifier,
          étape « Votre foyer ») pour projeter le cumul d&apos;impôt des deux
          régimes sur plusieurs années.
        </p>
      </section>
    );
  }

  const coutMicroAn = c.micro.total;
  const coutReelAn = c.reel.total - (c.deficit?.economieIR ?? 0);
  const cumulMicro = coutMicroAn * horizon;
  const cumulReel = coutReelAn * horizon;
  const ecart = Math.abs(cumulMicro - cumulReel);
  const gagnant = cumulMicro <= cumulReel ? "micro" : "reel";

  function sauvegarder() {
    startTransition(async () => {
      const r = await enregistrerSimulation({
        bienId,
        type: "regime",
        params: { horizon_annees: horizon, tmi: c.tmi },
        resultat: {
          cumul_micro: Math.round(cumulMicro),
          cumul_reel: Math.round(cumulReel),
          ecart: Math.round(ecart),
          gagnant,
        },
      });
      if (r.ok) setSauvegardee(true);
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          Micro ou réel sur plusieurs années
        </h2>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Horizon">
          {HORIZONS.map((h) => (
            <button
              key={h}
              type="button"
              role="radio"
              aria-checked={horizon === h}
              onClick={() => {
                setHorizon(h);
                setSauvegardee(false);
              }}
              className={`h-9 rounded-full border px-4 text-sm transition-colors ${
                horizon === h
                  ? "border-white/30 bg-white/10 font-medium text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {h} ans
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {(
          [
            { cle: "micro" as const, nom: "Micro-foncier", cumul: cumulMicro, possible: c.microPossible },
            { cle: "reel" as const, nom: "Régime réel", cumul: cumulReel, possible: true },
          ]
        ).map((r) => (
          <div
            key={r.cle}
            className={`rounded-xl border p-4 ${
              r.possible && gagnant === r.cle
                ? "border-white/30 bg-white/[0.04]"
                : "border-border"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">{r.nom}</span>
              <span className="flex gap-1.5">
                {regimeActuel === r.cle && (
                  <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                    Actuel
                  </span>
                )}
              </span>
            </div>
            {r.possible ? (
              <>
                <div className="mt-2 text-2xl font-bold tabular-nums">
                  {eur(r.cumul)}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  d&apos;impôt cumulé sur {horizon} ans
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Inaccessible : revenus fonciers du foyer au-dessus de
                15 000 €.
              </p>
            )}
          </div>
        ))}
      </div>

      <p className="mt-4 text-sm leading-relaxed">
        Sur {horizon} ans, le {gagnant === "micro" ? "micro-foncier" : "régime réel"}{" "}
        représente {eur(ecart)} d&apos;impôt en moins à montants constants.
        {gagnant === "reel" &&
          " L'option pour le réel engage 3 ans : ce cumul suppose que vos charges restent du même ordre sur la période."}
        {c.deficit != null &&
          " Le déficit foncier est compté la première année ; s'il se répète, l'avantage du réel est encore plus grand."}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Hypothèse : loyers et charges constants sur la période, règles
        fiscales 2026 inchangées.
      </p>

      <button
        type="button"
        onClick={sauvegarder}
        disabled={enCours || sauvegardee}
        className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
      >
        {enCours ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : sauvegardee ? (
          <Check className="h-4 w-4" />
        ) : null}
        {sauvegardee ? "Simulation enregistrée" : "Enregistrer cette simulation"}
      </button>
    </section>
  );
}
