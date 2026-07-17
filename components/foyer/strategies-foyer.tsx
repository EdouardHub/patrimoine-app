"use client";

import * as React from "react";
import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Scale,
  Ban,
  ChevronDown,
  ExternalLink,
  ArrowRight,
  CircleSlash,
} from "lucide-react";
import type {
  StrategieEvaluee,
  NiveauRisque,
  StatutStrategie,
} from "@/lib/moteur/strategies";
import { formatEuros } from "@/lib/format";
import { VerrouPremium } from "@/components/premium/verrou-premium";

/*
  « Stratégies du foyer » — présentation des montages patrimoniaux évalués par
  lib/moteur/strategies.ts. Trois blocs : les pistes du foyer, les non
  applicables (exhaustivité visible), et « À éviter » (montages requalifiés).

  Garde-fous côté UI : AUCUN bouton d'action nulle part (seuls des liens
  informatifs internes) ; les pistes renvoyant à un professionnel l'affichent
  explicitement ; disclaimer renforcé toujours visible.
*/

const RISQUE: Record<
  NiveauRisque,
  { libelle: string; classe: string; Icone: typeof ShieldCheck }
> = {
  vert: {
    libelle: "Cadre validé",
    classe: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    Icone: ShieldCheck,
  },
  orange: {
    libelle: "À étudier avec un professionnel",
    classe: "border-secondary/30 bg-secondary/10 text-secondary",
    Icone: Scale,
  },
  rouge: {
    libelle: "À éviter",
    classe: "border-red-500/30 bg-red-500/10 text-red-400",
    Icone: Ban,
  },
};

function formaterGain(gain: StrategieEvaluee["champs"]["gain"]): string | null {
  if (!gain) return null;
  const suffixe = gain.unite === "an" ? "/an" : " une fois";
  if (Math.abs(gain.max - gain.min) < 1) {
    return `${formatEuros(gain.min)}${suffixe}`;
  }
  return `${formatEuros(gain.min)} à ${formatEuros(gain.max)}${suffixe}`;
}

function Champ6({
  libelle,
  valeur,
  enAvant = false,
}: {
  libelle: string;
  valeur: string;
  enAvant?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-3 ${
        enAvant
          ? "border-secondary/25 bg-secondary/5"
          : "border-border bg-white/[0.02]"
      }`}
    >
      <div className="text-xs font-medium tracking-wide text-zinc-400 uppercase">
        {libelle}
      </div>
      <div className="mt-1 text-sm leading-relaxed text-zinc-300">{valeur}</div>
    </div>
  );
}

function CarteStrategie({ s }: { s: StrategieEvaluee }) {
  const [ouvert, setOuvert] = useState(false);
  const risque = RISQUE[s.niveauRisque];
  const gain = formaterGain(s.champs.gain);

  return (
    <div
      className={`rounded-xl border ${
        s.statut === "recommandee"
          ? "border-secondary/25 bg-secondary/5"
          : "border-border bg-card"
      }`}
    >
      <button
        type="button"
        aria-expanded={ouvert}
        onClick={() => setOuvert((o) => !o)}
        className="flex w-full items-start gap-3 p-4 text-left"
      >
        <span
          className={`mt-0.5 flex-none rounded-md border p-1.5 ${risque.classe}`}
        >
          <risque.Icone className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-foreground">{s.titre}</span>
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] ${risque.classe}`}
            >
              {risque.libelle}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {s.resume}
          </p>
        </div>
        <div className="flex flex-none items-center gap-2">
          {gain && (
            <span className="text-sm font-bold tabular-nums text-secondary">
              {gain}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${
              ouvert ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      {ouvert && (
        <div className="space-y-4 border-t border-border px-4 pt-4 pb-4">
          {s.declencheurs.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                Pourquoi cette piste vous concerne
              </h4>
              <ul className="mt-1.5 space-y-1">
                {s.declencheurs.map((d, i) => (
                  <li
                    key={i}
                    className="flex gap-2 text-sm leading-relaxed text-zinc-300"
                  >
                    <span className="text-secondary">•</span>
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <Champ6
              libelle="Gain estimé"
              valeur={gain ?? "non chiffrable ici"}
              enAvant={gain != null}
            />
            <Champ6
              libelle="Échéance"
              valeur={s.champs.echeance ?? "pas de date butoir"}
              enAvant={s.champs.echeance != null}
            />
            <Champ6 libelle="Coût" valeur={s.champs.coutEuros} />
            <Champ6 libelle="Temps" valeur={s.champs.coutTemps} />
            <Champ6 libelle="Engagement" valeur={s.champs.engagement} />
            <Champ6 libelle="Confiance" valeur={s.champs.confiance} />
          </div>

          <p className="text-sm leading-relaxed text-zinc-300">{s.detail}</p>

          {s.champs.gainDetail && (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {s.champs.gainDetail}
            </p>
          )}

          {s.manques.length > 0 && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-zinc-400">Pour affiner : </span>
              renseignez {s.manques.join(", ")}.
            </p>
          )}

          {s.renvoiPro && (
            <p className="rounded-lg border border-secondary/20 bg-secondary/5 p-3 text-xs leading-relaxed text-zinc-300">
              Piste à étudier avec votre notaire ou votre expert-comptable :
              l&apos;app informe et chiffre, elle n&apos;engage aucune démarche.
            </p>
          )}

          {s.sourceLabel && s.sourceUrl && (
            <a
              href={s.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ExternalLink className="h-3 w-3" />
              Source : {s.sourceLabel}
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function StrategiesFoyer({
  items,
  lienProfil,
  verrouille = false,
}: {
  items: StrategieEvaluee[];
  lienProfil: string;
  /** Non premium : le détail des pistes est réservé à l'optimisation
      personnalisée. Les préventions « à éviter » restent toujours visibles. */
  verrouille?: boolean;
}) {
  const { pistes, avecActe, nonApplicables, preventions } = useMemo(() => {
    const pertinentes = (s: StrategieEvaluee) =>
      s.statut === "recommandee" ||
      s.statut === "a_etudier" ||
      s.statut === "information";
    const ordreStatut: Record<StatutStrategie, number> = {
      recommandee: 0,
      a_etudier: 1,
      information: 2,
      prevention: 3,
      non_applicable: 4,
    };
    const tri = (a: StrategieEvaluee, b: StrategieEvaluee) => {
      if (ordreStatut[a.statut] !== ordreStatut[b.statut])
        return ordreStatut[a.statut] - ordreStatut[b.statut];
      return (b.champs.gain?.min ?? 0) - (a.champs.gain?.min ?? 0);
    };
    const toutesPistes = items.filter(pertinentes).sort(tri);
    return {
      pistes: toutesPistes.filter((s) => !s.avecActe),
      avecActe: toutesPistes.filter((s) => s.avecActe),
      nonApplicables: items.filter((s) => s.statut === "non_applicable"),
      preventions: items.filter((s) => s.statut === "prevention"),
    };
  }, [items]);

  const nbPistes = pistes.length + avecActe.length;

  return (
    <section
      id="strategies-foyer"
      className="mt-8 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-sm font-semibold">Stratégies du foyer</h2>
        <Link
          href={lienProfil}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          Modifier mon profil
        </Link>
      </div>

      {/* Disclaimer renforcé, toujours visible */}
      <p className="mt-3 rounded-lg border border-border bg-white/[0.02] p-3 text-xs leading-relaxed text-muted-foreground">
        Information personnalisée, pas un conseil fiscal réglementé. Les
        montages notariés ou en société se décident avec votre notaire ou votre
        expert-comptable ; aucune démarche n&apos;est engagée depuis cette page.
        Les gains sont des estimations fondées sur vos données et les règles
        2026 sourcées.
      </p>

      {/* Groupe 1 — les pistes (détail réservé à l'optimisation personnalisée) */}
      {nbPistes > 0 ? (
        verrouille ? (
          <div className="mt-5">
            <VerrouPremium
              feature="strategies"
              titre={`Débloquez le détail de vos ${nbPistes} piste${
                nbPistes > 1 ? "s" : ""
              } personnalisée${nbPistes > 1 ? "s" : ""}`}
              description="Pour chaque montage adapté à votre foyer : le gain estimé, le coût, le temps, l'engagement, l'échéance, pourquoi il vous concerne et ses sources."
            />
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {pistes.map((s) => (
              <CarteStrategie key={s.slug} s={s} />
            ))}

            {avecActe.length > 0 && (
              <details className="group rounded-xl border border-border bg-white/[0.02]">
                <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-sm font-medium">
                  <span>
                    Montages avec acte notarié ou société ({avecActe.length})
                  </span>
                  <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-3 px-3 pb-3">
                  {avecActe.map((s) => (
                    <CarteStrategie key={s.slug} s={s} />
                  ))}
                </div>
              </details>
            )}
          </div>
        )
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">
          Aucune stratégie active détectée pour l&apos;instant avec les
          informations renseignées. Complétez le profil du foyer pour affiner
          l&apos;analyse.
        </p>
      )}

      {/* Groupe 2 — non applicables (exhaustivité visible) */}
      {nonApplicables.length > 0 && (
        <details className="group mt-4 rounded-xl border border-border">
          <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-sm text-muted-foreground">
            <span>Non applicable aujourd&apos;hui ({nonApplicables.length})</span>
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-2 px-4 pb-4">
            {nonApplicables.map((s) => (
              <div key={s.slug} className="flex gap-2.5 text-sm">
                <CircleSlash className="mt-0.5 h-4 w-4 flex-none text-zinc-600" />
                <div>
                  <span className="text-zinc-400">{s.titre}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    — {s.champs.gainDetail}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Groupe 3 — à éviter (préventions) */}
      {preventions.length > 0 && (
        <div className="mt-6 rounded-xl border border-red-500/25 bg-red-500/[0.04] p-4">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-red-400" />
            <h3 className="text-sm font-semibold text-red-300">
              À éviter — montages requalifiés
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Ces schémas circulent encore ; l&apos;administration les requalifie
            (abus de droit, pénalités de 40 à 80 %). Ils sont listés pour vous
            en prémunir, jamais comme des pistes.
          </p>
          <div className="mt-3 space-y-3">
            {preventions.map((s) => (
              <div key={s.slug}>
                <div className="text-sm font-medium text-zinc-200">
                  {s.titre}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {s.detail}
                </p>
                {s.sourceLabel && s.sourceUrl && (
                  <a
                    href={s.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Source : {s.sourceLabel}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 border-t border-border pt-4">
        <Link
          href={lienProfil}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Compléter ou modifier le profil du foyer
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
