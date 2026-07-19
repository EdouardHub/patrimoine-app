import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Users, FileText, ArrowRight, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { formatEuros } from "@/lib/format";
import { ANNEE_FISCALE } from "@/lib/moteur/comparateur";
import { consoliderFoncier } from "@/lib/moteur/foyer";
import type { RegleFiscale } from "@/lib/moteur/checklist";
import {
  evaluerStrategies,
  profilFoyerRenseigne,
  type ImpotReventeSimule,
} from "@/lib/moteur/strategies";
import { construirePlanAction } from "@/lib/moteur/plan-action";
import { estPremium } from "@/lib/premium";
import { PlanAction } from "@/components/fiscal/plan-action";
import { StrategiesFoyer } from "@/components/foyer/strategies-foyer";

export const metadata: Metadata = {
  title: "Optimisation fiscale — Mes biens",
};

export default async function PageFiscal() {
  const supabase = await createClient();
  const [{ data }, { data: profilData }, { data: reglesData }, { data: simsData }] =
    await Promise.all([
      supabase
        .from("biens")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase.from("profils").select("*").maybeSingle(),
      supabase
        .from("regles_fiscales")
        .select(
          "type_bien, slug, titre, resume, source_label, source_url, ordre, niveau"
        )
        .eq("annee", ANNEE_FISCALE)
        .order("ordre"),
      // Simulations de revente : chiffrent « donation avant cession »
      // (l'impôt de plus-value simulé = le montant purgeable).
      supabase
        .from("simulations")
        .select("bien_id, resultat, created_at")
        .eq("type", "revente")
        .order("created_at", { ascending: false }),
    ]);

  const biens = (data ?? []) as Bien[];
  const profil = (profilData ?? null) as Profil | null;
  const premium = estPremium(profil);
  // Toutes les règles de l'année (tous types) : le plan d'action en a besoin
  // pour évaluer la checklist de chaque bien ; le sous-ensemble « foyer » sert
  // aux stratégies.
  const regles = (reglesData ?? []) as (RegleFiscale & { type_bien: string })[];
  const reglesFoyer = regles.filter((r) => r.type_bien === "foyer");

  // Résultat foncier consolidé du foyer.
  const foncier = consoliderFoncier({ biens, profil });

  // Stratégies patrimoniales : évaluées dès que le profil du foyer est
  // renseigné, MÊME sans bien (35 bis, PER, arbitrage enfant... n'en dépendent
  // pas). C'est la vue qui centralise toute l'optimisation.
  const profilRenseigne = profilFoyerRenseigne(profil);
  // Dernière simulation de revente par bien (la requête est triée du plus
  // récent au plus ancien : la première occurrence gagne).
  const impotsRevente: ImpotReventeSimule[] = [];
  const biensVus = new Set<string>();
  for (const s of (simsData ?? []) as {
    bien_id: string;
    resultat: Record<string, unknown> | null;
  }[]) {
    if (biensVus.has(s.bien_id)) continue;
    biensVus.add(s.bien_id);
    const impot = s.resultat?.impot_total;
    if (typeof impot === "number" && Number.isFinite(impot) && impot > 0) {
      impotsRevente.push({ bienId: s.bien_id, impotTotal: impot });
    }
  }
  const strategies = profilRenseigne
    ? evaluerStrategies({
        biens,
        profil,
        consolidation: foncier,
        regles: reglesFoyer,
        impotsRevente,
      })
    : [];

  // Plan d'action priorisé : agrège reco de régime + leviers de chaque bien +
  // stratégies foyer en une liste triée par € (mise en scène de l'optimisation).
  const plan =
    biens.length > 0 || strategies.length > 0
      ? construirePlanAction({ biens, profil, regles, strategies })
      : null;

  const rienAAfficher = biens.length === 0 && !profilRenseigne;

  return (
    <div className="mx-auto max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Optimisation fiscale
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Les leviers et stratégies adaptés à vos biens et à votre foyer,
          chiffrés quand vos données le permettent, avec leurs sources.
        </p>
      </div>

      {/* Plan d'action priorisé — la mise en scène de l'optimisation */}
      {plan && <PlanAction plan={plan} />}

      {/* Fiscalité foncière consolidée du foyer */}
      {foncier.applicable && (
        <div className="mt-8 rounded-xl border border-border bg-card p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold">Fiscalité foncière du foyer</h2>
            <span className="text-xs text-muted-foreground">
              {foncier.nbBiens} bien{foncier.nbBiens > 1 ? "s" : ""} nu
              {foncier.nbBiens > 1 ? "s" : ""} loué
              {foncier.nbBiens > 1 ? "s" : ""}, régime réel
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Vos revenus fonciers sont imposés globalement, pas bien par bien.
            Voici le résultat consolidé du foyer.
          </p>

          {foncier.deficit ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <div className="text-xs text-muted-foreground">
                  Déficit foncier
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums text-red-400">
                  {formatEuros(foncier.deficit.total)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Imputable sur le revenu global
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {formatEuros(foncier.deficit.imputableRevenuGlobal)}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {foncier.deficit.economieIR != null
                    ? `~${formatEuros(foncier.deficit.economieIR)} d'impôt en moins`
                    : "renseignez votre TMI pour le chiffrage"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Reportable (10 ans)
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {formatEuros(foncier.deficit.reportable)}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <div className="text-xs text-muted-foreground">
                  Résultat foncier net
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {formatEuros(foncier.resultatNet)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Prélèvements sociaux (17,2 %)
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {formatEuros(foncier.psReel)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Impôt sur le revenu
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {foncier.irReel != null ? formatEuros(foncier.irReel) : "—"}
                </div>
                {foncier.irReel == null && (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    renseignez votre TMI
                  </div>
                )}
              </div>
            </div>
          )}

          {foncier.compensation && (
            <p className="mt-4 rounded-lg bg-white/5 p-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                Compensation inter-biens active.
              </span>{" "}
              Certains biens sont bénéficiaires, d&apos;autres déficitaires :
              c&apos;est leur solde global qui est imposé. Un bien en déficit
              réduit donc l&apos;impôt des autres.
            </p>
          )}

          <p className="mt-3 text-xs text-muted-foreground">
            Calcul au régime réel, sur les biens nus effectivement loués.{" "}
            {foncier.microPossible
              ? "Le micro-foncier reste possible (moins de 15 000 € de loyers)."
              : "Au-delà de 15 000 € de loyers fonciers, le régime réel est obligatoire."}
          </p>

          <Link
            href="/app/fiscal/declaration"
            className="group mt-4 inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-secondary/80"
          >
            <FileText className="h-4 w-4" />
            Voir le récap prêt pour la déclaration
            {!premium && <Lock className="h-3.5 w-3.5" />}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      )}

      {/* Stratégies du foyer */}
      {profilRenseigne ? (
        <StrategiesFoyer
          items={strategies}
          lienProfil="/app/foyer"
          verrouille={!premium}
        />
      ) : (
        <div className="mt-8 rounded-xl border border-dashed border-secondary/25 bg-secondary/5 p-5">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-secondary/15 p-1.5 text-secondary">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold">Stratégies du foyer</h2>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Renseignez le profil de votre foyer (5 minutes, tout est
            facultatif) : famille, âge, projets, façon de gérer. L&apos;app
            évalue alors les stratégies patrimoniales adaptées à votre
            situation, transmission, démembrement, PER, location d&apos;une
            pièce, chacune chiffrée quand vos données le permettent, avec ses
            conditions et ses sources. Utile même sans bien enregistré.
          </p>
          <Link
            href="/app/foyer"
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Users className="h-4 w-4" />
            Compléter le profil du foyer
          </Link>
        </div>
      )}

      {/* Aucune donnée du tout : orienter l'utilisateur */}
      {rienAAfficher && (
        <div className="mt-6 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Ajoutez un bien pour voir les optimisations micro / réel et la
          fiscalité foncière consolidée.
          <div className="mt-4">
            <Link
              href="/app/biens/nouveau"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-foreground transition-colors hover:border-white/20"
            >
              <Plus className="h-4 w-4" />
              Ajouter un bien
            </Link>
          </div>
        </div>
      )}

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Barèmes et règles applicables en 2026, sourcés (BOFiP, service-public.fr,
        impots.gouv.fr). Informations générales, elles ne constituent pas un
        conseil fiscal ou juridique personnalisé.
      </p>
    </div>
  );
}
