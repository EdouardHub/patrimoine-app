import Link from "next/link";
import {
  ArrowRight,
  TrendingUp,
  Wallet,
  PiggyBank,
  FileText,
  ListChecks,
  Scale,
  Sparkles,
  Building2,
  LayoutDashboard,
  Calculator,
  BookOpen,
} from "lucide-react";
import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";

export default function Home() {
  return (
    <>
      <ScrollNavbar />

      <main className="relative flex-1 overflow-hidden pt-16">
        {/* ===================== HERO ===================== */}
        <section className="relative mx-auto max-w-5xl px-4 pt-20 pb-8 text-center sm:px-6 md:pt-28">
          {/* Pill d'annonce */}
          <Link
            href="/simulateur"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Parkings, garages, box et appartements
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          {/* Titre géant en dégradé blanc -> gris */}
          <h1 className="mx-auto mt-8 max-w-4xl bg-linear-to-b from-white via-white to-zinc-500 bg-clip-text text-5xl font-semibold tracking-tight text-balance text-transparent sm:text-6xl md:text-7xl">
            Suivez vos biens locatifs.
            <br />
            Optimisez leur fiscalité.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Rentabilité, cash-flow, régime d&apos;imposition : une vue claire
            de chaque bien, et les optimisations qui s&apos;y appliquent
            réellement. Parkings, garages, box et appartements, type par type,
            chaque règle vérifiée et sourcée (BOFiP, service-public.fr).
          </p>

          {/* CTA */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/simulateur"
              className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
            >
              Ouvrir le simulateur
            </Link>
            <Link
              href="#fonctionnalites"
              className="rounded-full border border-border px-6 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Voir comment ça marche
            </Link>
          </div>
        </section>

        {/* ============ APERÇU PRODUIT + GLOW AMBRÉ ============ */}
        <section className="relative mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          {/* Glow façon horizon, derrière le haut du dashboard */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-4 left-1/2 h-56 w-[85%] -translate-x-1/2 rounded-[100%] bg-amber-500/25 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute top-10 left-1/2 h-24 w-[60%] -translate-x-1/2 rounded-[100%] bg-orange-400/20 blur-2xl"
          />

          {/* Cadre glass */}
          <div className="relative mt-10 rounded-2xl border border-white/10 bg-white/5 p-2 backdrop-blur-xl">
            {/* Dashboard aperçu */}
            <div className="flex overflow-hidden rounded-xl border border-white/8 bg-[#101010]">
              {/* Sidebar */}
              <aside className="hidden w-52 flex-none flex-col gap-1 border-r border-border bg-[#121212] p-4 md:flex">
                <div className="mb-4 flex items-center gap-2 px-2">
                  <span className="inline-block h-5 w-5 rounded bg-secondary" />
                  <span className="text-sm font-bold">Mes biens</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg bg-muted px-3 py-2 text-sm font-medium">
                  <LayoutDashboard className="h-4 w-4" />
                  Tableau de bord
                </div>
                <div className="flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground">
                  <Building2 className="h-4 w-4" />
                  Mes biens
                </div>
                <div className="flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground">
                  <Calculator className="h-4 w-4" />
                  Simulateur
                </div>
                <div className="flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground">
                  <BookOpen className="h-4 w-4" />
                  Guides
                </div>
              </aside>

              {/* Contenu principal */}
              <div className="flex-1 p-5 text-left sm:p-6">
                <div className="mb-5">
                  <h2 className="text-lg font-semibold">Tableau de bord</h2>
                  <p className="text-sm text-muted-foreground">
                    Bonjour Édouard, voici où en sont vos biens.
                  </p>
                </div>

                {/* KPI */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-muted-foreground">
                        Rentabilité nette
                      </span>
                      <span className="rounded-md bg-white/5 p-1.5 text-zinc-400">
                        <TrendingUp className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <div className="mt-2 text-2xl font-bold tabular-nums">
                      5,1 %
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      brute 8,7 %
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-muted-foreground">
                        Cash-flow mensuel
                      </span>
                      <span className="rounded-md bg-white/5 p-1.5 text-zinc-400">
                        <Wallet className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <div className="mt-2 text-2xl font-bold tabular-nums">
                      +42 €
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      par mois, net de charges
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-muted-foreground">
                        Écart micro / réel
                      </span>
                      <span className="rounded-md bg-secondary/10 p-1.5 text-secondary">
                        <PiggyBank className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <div className="mt-2 text-2xl font-bold tabular-nums">
                      190 €/an
                    </div>
                    <div className="mt-1 text-xs text-secondary">
                      1 levier détecté sur ce bien
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-muted-foreground">
                        Régime actuel
                      </span>
                      <span className="rounded-md bg-white/5 p-1.5 text-zinc-400">
                        <FileText className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <div className="mt-2 text-2xl font-bold">Micro</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      abattement 30 %
                    </div>
                  </div>
                </div>

                {/* Bannière d'optimisation */}
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-secondary/20 bg-secondary/8 p-4">
                  <span className="rounded-lg bg-secondary/15 p-2 text-secondary">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">
                      Passez au régime réel
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Vos charges dépassent l&apos;abattement de 30 % du
                      micro-foncier
                    </div>
                  </div>
                  <span className="text-sm font-bold text-secondary tabular-nums">
                    +190 €/an
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ FONCTIONNALITÉS (glass sur aurora) ============ */}
        <section
          id="fonctionnalites"
          className="relative overflow-hidden py-24"
        >
          {/* Fond : halo discret, un seul accent */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="absolute -top-24 left-1/4 h-72 w-96 rounded-full bg-secondary/8 blur-3xl" />
            <div className="absolute bottom-0 right-[15%] h-72 w-72 rounded-full bg-white/4 blur-3xl" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
              De la précision, pas des promesses.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
              Chaque type de bien est traité à fond, avec ses règles fiscales
              propres, vérifiées et sourcées. Pas de généralités, du cas par
              cas.
            </p>

            <div className="mt-14 grid gap-5 md:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-7 backdrop-blur-xl">
                <span className="inline-flex rounded-xl bg-white/5 p-3 text-secondary">
                  <ListChecks className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">
                  Checklist des leviers
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Les leviers fiscaux de votre type de bien, évalués un par un
                  sur vos montants : régime d&apos;imposition, TVA, plus-value,
                  charges déductibles. Chaque point renvoie à sa source
                  officielle, y compris ceux qui ne s&apos;appliquent pas.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-7 backdrop-blur-xl">
                <span className="inline-flex rounded-xl bg-white/5 p-3 text-secondary">
                  <Scale className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">
                  Comparateur de régimes
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Micro-foncier ou régime réel : le gagnant chiffré selon vos
                  vrais montants, engagement de 3 ans pris en compte, avec
                  l&apos;explication du pourquoi.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-7 backdrop-blur-xl">
                <span className="inline-flex rounded-xl bg-white/5 p-3 text-secondary">
                  <TrendingUp className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">Simulation</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Achat d&apos;un bien, revente, changement de régime :
                  projetez chaque décision avant de la prendre, hypothèses
                  affichées et chiffres à l&apos;appui.
                </p>
              </div>
            </div>
          </div>
        </section>

        <Footer />
      </main>
    </>
  );
}
