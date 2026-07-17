"use client";

import * as React from "react";
import { useState, useMemo } from "react";
import {
  Sparkles,
  Check,
  AlertTriangle,
  Info,
  CircleSlash,
  ExternalLink,
  ChevronDown,
  PartyPopper,
} from "lucide-react";
import type { ItemChecklist, StatutLevier } from "@/lib/moteur/checklist";
import type { ContenuPedagogique } from "@/lib/moteur/pedagogie";
import { formatEuros } from "@/lib/format";
import { VerrouPremium } from "@/components/premium/verrou-premium";

/*
  Checklist v2 (retours Edouard) : statuts expliqués en langage humain,
  bandeau d'état explicite, filtres par statut, et chaque levier cliquable
  s'ouvre sur un contenu à deux niveaux (en clair / exemple chiffré /
  concrètement / pour aller plus loin). L'ambre reste réservé aux actions
  à gain, le rouge aux vigilances.
*/

export type ItemAvecPedagogie = ItemChecklist & {
  pedagogie: ContenuPedagogique | null;
};

const STATUTS: Record<
  StatutLevier,
  { libelle: string; explication: string }
> = {
  action: {
    libelle: "Action possible",
    explication: "quelque chose à faire qui vous rapporte, chiffré quand c'est possible",
  },
  attention: {
    libelle: "À vérifier",
    explication: "un point de vigilance dans votre situation, à regarder de près",
  },
  ok: {
    libelle: "En place",
    explication: "vérifié sur vos données : c'est déjà optimal, rien à faire",
  },
  info: {
    libelle: "Bon à savoir",
    explication: "ne joue pas aujourd'hui, mais comptera dans une décision future",
  },
  na: {
    libelle: "Ne s'applique pas",
    explication: "pas votre situation — affiché quand même, pour que rien ne soit caché",
  },
};

const ORDRE_FILTRES: StatutLevier[] = ["action", "attention", "ok", "info", "na"];

function IconeStatut({ statut }: { statut: StatutLevier }) {
  switch (statut) {
    case "action":
      return (
        <span className="rounded-md bg-secondary/15 p-1.5 text-secondary">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
      );
    case "attention":
      return (
        <span className="rounded-md bg-red-500/10 p-1.5 text-red-400">
          <AlertTriangle className="h-3.5 w-3.5" />
        </span>
      );
    case "ok":
      return (
        <span className="rounded-md bg-white/5 p-1.5 text-zinc-400">
          <Check className="h-3.5 w-3.5" />
        </span>
      );
    case "info":
      return (
        <span className="rounded-md bg-white/5 p-1.5 text-zinc-500">
          <Info className="h-3.5 w-3.5" />
        </span>
      );
    case "na":
      return (
        <span className="rounded-md bg-white/5 p-1.5 text-zinc-600">
          <CircleSlash className="h-3.5 w-3.5" />
        </span>
      );
  }
}

function BlocPedagogie({
  titre,
  children,
}: {
  titre: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h4 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
        {titre}
      </h4>
      <div className="mt-1.5 text-sm leading-relaxed text-zinc-300">
        {children}
      </div>
    </div>
  );
}

export function ChecklistOptimisation({
  items,
  premium,
  slugEchantillon,
}: {
  items: ItemAvecPedagogie[];
  /** Accès Optimisation personnalisée : ouvre le détail de tous les leviers. */
  premium: boolean;
  /** Levier laissé ouvert en entier pour les non-premium (preuve de qualité). */
  slugEchantillon: string | null;
}) {
  const [filtre, setFiltre] = useState<StatutLevier | "tous">("tous");
  const [ouvert, setOuvert] = useState<string | null>(null);

  const comptes = useMemo(() => {
    const c = { action: 0, attention: 0, ok: 0, info: 0, na: 0 };
    items.forEach((i) => c[i.statut]++);
    return c;
  }, [items]);

  const gainTotal = items.reduce((s, i) => s + (i.gain ?? 0), 0);
  // Tri : les leviers actionnables d'abord (action → attention → ok → info → na),
  // puis par gain décroissant — les actions à € ne sont plus noyées au milieu de
  // la liste (ordre du référentiel).
  const visibles = useMemo(() => {
    const liste =
      filtre === "tous" ? items : items.filter((i) => i.statut === filtre);
    return [...liste].sort((a, b) => {
      const rang =
        ORDRE_FILTRES.indexOf(a.statut) - ORDRE_FILTRES.indexOf(b.statut);
      if (rang !== 0) return rang;
      return (b.gain ?? 0) - (a.gain ?? 0);
    });
  }, [items, filtre]);

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Checklist d&apos;optimisation</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Les {items.length} leviers du référentiel de ce bien, vérifiés un par
        un sur vos données.{" "}
        {premium
          ? "Cliquez sur un levier pour l'explication complète, un exemple chiffré et la marche à suivre."
          : "Cliquez pour l'explication ; l'exemple chiffré sur votre bien et la marche à suivre relèvent de l'optimisation personnalisée (un levier est ouvert en entier en exemple)."}
      </p>

      {/* Bandeau d'état : dire explicitement ce que la situation signifie */}
      {comptes.action === 0 && comptes.attention === 0 ? (
        <div className="mt-5 flex gap-3 rounded-xl border border-border bg-card p-4">
          <span className="rounded-md bg-white/5 p-1.5 text-zinc-300">
            <PartyPopper className="h-4 w-4" />
          </span>
          <p className="text-sm leading-relaxed">
            <span className="font-semibold">
              Rien à activer de plus aujourd&apos;hui.
            </span>{" "}
            <span className="text-muted-foreground">
              D&apos;après vos données, ce bien est déjà configuré au mieux :
              les leviers « en place » sont vérifiés et optimaux, les « bon à
              savoir » compteront lors d&apos;une décision future (travaux,
              revente, transmission). C&apos;est exactement la situation
              recherchée.
            </span>
          </p>
        </div>
      ) : (
        <div className="mt-5 flex gap-3 rounded-xl border border-secondary/25 bg-secondary/5 p-4">
          <span className="rounded-md bg-secondary/15 p-1.5 text-secondary">
            <Sparkles className="h-4 w-4" />
          </span>
          <p className="text-sm leading-relaxed">
            <span className="font-semibold">
              {comptes.action > 0
                ? `${comptes.action} action${comptes.action > 1 ? "s" : ""} possible${
                    comptes.action > 1 ? "s" : ""
                  }${gainTotal > 0 ? `, ${formatEuros(gainTotal)} par an à la clé` : ""}.`
                : `${comptes.attention} point${comptes.attention > 1 ? "s" : ""} à vérifier.`}
            </span>{" "}
            <span className="text-muted-foreground">
              {comptes.action > 0 && comptes.attention > 0
                ? `Et ${comptes.attention} point${comptes.attention > 1 ? "s" : ""} de vigilance à regarder.`
                : "Le détail est dans la liste ci-dessous."}
            </span>
          </p>
        </div>
      )}

      {/* Légende des statuts, dépliable */}
      <details className="mt-3 rounded-lg border border-border bg-card px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
          Que signifient les statuts ?
        </summary>
        <ul className="mt-3 space-y-2">
          {ORDRE_FILTRES.map((s) => (
            <li key={s} className="flex items-center gap-2.5 text-xs">
              <IconeStatut statut={s} />
              <span>
                <span className="font-medium">{STATUTS[s].libelle}</span>
                <span className="text-muted-foreground">
                  {" "}
                  : {STATUTS[s].explication}.
                </span>
              </span>
            </li>
          ))}
        </ul>
      </details>

      {/* Filtres par statut */}
      <div
        className="mt-4 flex flex-wrap gap-1.5"
        role="radiogroup"
        aria-label="Filtrer par statut"
      >
        <button
          type="button"
          role="radio"
          aria-checked={filtre === "tous"}
          onClick={() => setFiltre("tous")}
          className={`h-9 rounded-lg border px-3.5 text-xs transition-colors ${
            filtre === "tous"
              ? "border-white/30 bg-white/10 font-medium text-foreground"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          Tout ({items.length})
        </button>
        {ORDRE_FILTRES.filter((s) => comptes[s] > 0).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={filtre === s}
            onClick={() => setFiltre(filtre === s ? "tous" : s)}
            className={`h-9 rounded-lg border px-3.5 text-xs transition-colors ${
              filtre === s
                ? "border-white/30 bg-white/10 font-medium text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {STATUTS[s].libelle} ({comptes[s]})
          </button>
        ))}
      </div>

      {/* Leviers en accordéon */}
      <ul className="mt-4 space-y-3">
        {visibles.map((item) => {
          const estOuvert = ouvert === item.slug;
          const estNa = item.statut === "na";
          return (
            <li
              key={item.slug}
              className={`rounded-xl border transition-colors ${
                item.statut === "action"
                  ? "border-secondary/25 bg-secondary/5"
                  : "border-border bg-card"
              } ${estNa && !estOuvert ? "opacity-60" : ""}`}
            >
              <button
                type="button"
                onClick={() => setOuvert(estOuvert ? null : item.slug)}
                aria-expanded={estOuvert}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <IconeStatut statut={item.statut} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span
                      className={`text-sm font-semibold ${
                        estNa ? "text-zinc-500" : ""
                      }`}
                    >
                      {item.titre}
                      {item.niveau === "avance" && (
                        <span className="ml-2 rounded-md border border-border px-2 py-0.5 align-middle text-[10px] font-medium tracking-wide text-zinc-400 uppercase">
                          Avancé
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-3">
                      {item.gain != null && item.gain > 0 && (
                        <span className="text-sm font-bold text-secondary tabular-nums">
                          {formatEuros(item.gain, { signe: true })}/an
                        </span>
                      )}
                      <span className="text-[11px] text-zinc-500">
                        {STATUTS[item.statut].libelle}
                      </span>
                    </span>
                  </span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-muted-foreground">
                    {item.detail}
                  </span>
                </span>
                <ChevronDown
                  className={`mt-1 h-4 w-4 flex-none text-zinc-500 transition-transform ${
                    estOuvert ? "rotate-180" : ""
                  }`}
                />
              </button>

              {estOuvert && item.pedagogie && (
                <div className="space-y-4 border-t border-border px-4 py-4 sm:px-5">
                  {/* « En clair » (l'explication générale) reste toujours gratuit ;
                      l'exemple chiffré sur le bien, la marche à suivre et la source
                      relèvent de l'optimisation personnalisée (sauf l'échantillon). */}
                  <BlocPedagogie titre="En clair">
                    {item.pedagogie.enClair}
                  </BlocPedagogie>
                  {premium || item.slug === slugEchantillon ? (
                    <>
                      <BlocPedagogie titre="Exemple">
                        {item.pedagogie.exemple}
                      </BlocPedagogie>
                      <BlocPedagogie titre="Concrètement">
                        <ul className="list-inside list-disc space-y-1">
                          {item.pedagogie.concretement.map((etape) => (
                            <li key={etape}>{etape}</li>
                          ))}
                        </ul>
                      </BlocPedagogie>
                      <BlocPedagogie titre="Pour aller plus loin">
                        {item.pedagogie.pourAllerPlusLoin}
                      </BlocPedagogie>
                      {item.sourceLabel && item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-zinc-500 transition-colors hover:text-foreground"
                        >
                          Source : {item.sourceLabel}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </>
                  ) : (
                    <VerrouPremium
                      feature="levier"
                      compact
                      titre="Le détail chiffré sur votre bien"
                      description="L'exemple calculé sur vos montants, la marche à suivre pas à pas et la source font partie de l'optimisation personnalisée."
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
