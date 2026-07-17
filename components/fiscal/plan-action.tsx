import Link from "next/link";
import {
  Sparkles,
  Scale,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  PartyPopper,
  Building2,
  Users,
} from "lucide-react";
import type { ActionPrioritaire, PlanAction as PlanActionData } from "@/lib/moteur/plan-action";
import { formatEuros } from "@/lib/format";

/*
  « Votre plan d'action » — la mise en scène de l'optimisation (P-D).
  Un index compact et priorisé en tête de la page Fiscal : les actions classées
  par €, un total chiffré honnête, les vigilances à ne pas rater, et le bruit
  (déjà en place / pour info / sans objet) replié. Chaque ligne renvoie au rendu
  détaillé existant (fiche du bien #optimisation, ou section stratégies du foyer)
  — une seule source de détail, aucune duplication. L'ambre reste réservé au
  « à gagner ».
*/

function ChipBien({ action }: { action: ActionPrioritaire }) {
  const estFoyer = action.source === "strategie";
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
      {estFoyer ? (
        <Users className="h-3 w-3" />
      ) : (
        <Building2 className="h-3 w-3" />
      )}
      {estFoyer ? "Foyer" : action.bienNom}
    </span>
  );
}

function LigneAction({ action }: { action: ActionPrioritaire }) {
  const Icone = action.aEtudier ? Scale : Sparkles;
  return (
    <Link
      href={action.href}
      className="group flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-white/20"
    >
      <span className="mt-0.5 flex-none rounded-md bg-secondary/15 p-1.5 text-secondary">
        <Icone className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-foreground">
            {action.titre}
          </span>
          <ChipBien action={action} />
          {action.aEtudier && (
            <span className="rounded-md border border-secondary/30 bg-secondary/10 px-2 py-0.5 text-[10px] font-medium tracking-wide text-secondary uppercase">
              À étudier avec un pro
            </span>
          )}
        </span>
        {(action.effort || action.echeance) && (
          <span className="mt-1 block text-xs text-muted-foreground">
            {[action.echeance ? `Échéance : ${action.echeance}` : null, action.effort]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </span>
      <span className="flex flex-none items-center gap-2">
        {action.gainLabel && (
          <span
            className={`text-sm font-bold tabular-nums ${
              action.gainMin != null ? "text-secondary" : "text-muted-foreground"
            }`}
          >
            {action.gainLabel}
          </span>
        )}
        <ArrowRight className="h-4 w-4 flex-none text-zinc-500 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export function PlanAction({ plan }: { plan: PlanActionData }) {
  const {
    actions,
    vigilances,
    bruit,
    totalFermeMin,
    totalFermeMax,
    upsideMax,
    gainsPonctuels,
    nbActions,
    nbBruit,
  } = plan;

  const aDuFerme = totalFermeMax > 0;
  const montantFerme =
    totalFermeMin === totalFermeMax
      ? formatEuros(totalFermeMax)
      : `${formatEuros(totalFermeMin)} à ${formatEuros(totalFermeMax)}`;

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">Votre plan d&apos;action</h2>

      {/* Headline chiffré, honnête */}
      {aDuFerme ? (
        <div className="mt-3 rounded-xl border border-secondary/25 bg-secondary/5 p-5">
          <div className="flex items-start gap-3">
            <span className="rounded-md bg-secondary/15 p-2 text-secondary">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm text-muted-foreground">
                Potentiel identifié
              </div>
              <div className="text-2xl font-bold tabular-nums text-secondary">
                {montantFerme}
                <span className="text-base font-semibold">/an</span>
              </div>
              {upsideMax > 0 && (
                <div className="mt-1 text-sm text-muted-foreground">
                  + jusqu&apos;à{" "}
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatEuros(upsideMax)}/an
                  </span>{" "}
                  selon les montages à étudier
                </div>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Socle chiffré sur les actions sûres (choix de régime, stratégies
            validées). D&apos;autres leviers ci-dessous se décident au cas par cas
            et ne sont pas additionnés ici.
            {gainsPonctuels
              ? " Certains gains sont ponctuels (transmission) et comptés à part."
              : ""}
          </p>
        </div>
      ) : nbActions > 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Des optimisations à examiner sur vos biens et votre foyer. Renseignez
          votre tranche d&apos;imposition (TMI) pour les chiffrer.
        </p>
      ) : (
        <div className="mt-3 flex gap-3 rounded-xl border border-border bg-card p-4">
          <span className="flex-none rounded-md bg-white/5 p-1.5 text-zinc-300">
            <PartyPopper className="h-4 w-4" />
          </span>
          <p className="text-sm leading-relaxed">
            <span className="font-semibold">Rien à activer de plus aujourd&apos;hui.</span>{" "}
            <span className="text-muted-foreground">
              D&apos;après vos données, vos biens et votre foyer sont déjà
              configurés au mieux. Les points « pour info » compteront lors
              d&apos;une décision future (travaux, revente, transmission).
            </span>
          </p>
        </div>
      )}

      {/* Tier 1 — actions triées par € */}
      {nbActions > 0 && (
        <ul className="mt-4 space-y-2.5">
          {actions.map((a) => (
            <li key={a.id}>
              <LigneAction action={a} />
            </li>
          ))}
        </ul>
      )}

      {/* Tier 2 — vigilances / échéances */}
      {vigilances.length > 0 && (
        <div className="mt-6">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 text-red-400" />À vérifier / échéances
          </h3>
          <ul className="mt-3 space-y-2">
            {vigilances.map((v) => (
              <li key={v.id}>
                <Link
                  href={v.href}
                  className="group flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/[0.04] px-4 py-3 transition-colors hover:border-red-500/35"
                >
                  <AlertTriangle className="h-3.5 w-3.5 flex-none text-red-400" />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{v.titre}</span>
                    {v.bienNom && (
                      <span className="text-muted-foreground"> — {v.bienNom}</span>
                    )}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 flex-none text-zinc-500 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Repli — déjà en place / pour info / sans objet */}
      {nbBruit > 0 && (
        <details className="group mt-4 rounded-xl border border-border bg-card">
          <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-sm text-muted-foreground">
            <span>
              Déjà vérifié · pour info · sans objet ({nbBruit})
            </span>
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="space-y-1.5 px-4 pb-4">
            {bruit.map((b, i) => (
              <li key={i}>
                <Link
                  href={b.href}
                  className="group/l flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span className="font-medium text-zinc-400">{b.titre}</span>
                  <span className="text-zinc-500">— {b.detail}</span>
                  <ArrowRight className="h-3 w-3 flex-none transition-transform group-hover/l:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
