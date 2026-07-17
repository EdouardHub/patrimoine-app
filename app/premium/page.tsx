import type { Metadata } from "next";
import Link from "next/link";
import { Check, Sparkles, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";
import { VerrouPremium } from "@/components/premium/verrou-premium";

export const metadata: Metadata = {
  title: "Optimisation personnalisée — Mes biens",
  description:
    "L'analyse de base est gratuite. L'optimisation personnalisée débloque le détail chiffré de chaque levier, vos stratégies de foyer et l'aide à la déclaration prête à recopier.",
};

const GRATUIT = [
  "Le suivi de tous vos biens (parking, garage, box, appartement, meublé)",
  "Le simulateur et les guides fiscaux",
  "Le verdict micro / réel et le comparateur détaillé sur chaque bien",
  "Chaque levier d'optimisation analysé un par un sur vos données",
  "Votre plan d'action priorisé et chiffré",
  "Le profil de votre foyer et le potentiel d'économie identifié",
];

const PAYANT = [
  "Le détail chiffré de chaque levier : l'exemple sur vos montants, la marche à suivre, les sources",
  "Le détail de vos stratégies de foyer (transmission, démembrement, PER…) : gain, coût, échéance, engagement",
  "L'aide à la déclaration « prête à recopier », case par case, imprimable en PDF",
  "La mise à jour chaque année selon les règles en vigueur",
];

export default async function PagePremium() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <>
      <ScrollNavbar />
      <main className="flex-1 pt-16">
        <section className="mx-auto max-w-5xl px-4 pt-14 pb-10 sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-secondary/25 bg-secondary/10 px-3 py-1 text-xs font-medium text-secondary">
            <Sparkles className="h-3.5 w-3.5" />
            Optimisation personnalisée
          </span>
          <h1 className="mt-5 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            L&apos;analyse est gratuite. Le passage à l&apos;action, adapté à
            votre situation, est réservé aux membres.
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Vous voyez gratuitement tout ce que le moteur détecte sur vos biens
            et votre foyer, chiffré. L&apos;offre débloque le détail
            actionnable : comment faire, vos stratégies de foyer, et
            l&apos;aide à la déclaration prête à recopier.
          </p>

          {/* Comparaison des deux niveaux */}
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-base font-semibold">Analyse de base</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Gratuit, sans limite de biens.
              </p>
              <ul className="mt-5 space-y-3">
                {GRATUIT.map((l) => (
                  <li key={l} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 h-4 w-4 flex-none text-zinc-400" />
                    <span className="text-zinc-300">{l}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-secondary/30 bg-secondary/5 p-6">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Sparkles className="h-4 w-4 text-secondary" />
                Optimisation personnalisée
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tout l&apos;analyse de base, plus :
              </p>
              <ul className="mt-5 space-y-3">
                {PAYANT.map((l) => (
                  <li key={l} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 h-4 w-4 flex-none text-secondary" />
                    <span className="text-zinc-200">{l}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Appel à l'action selon l'état de connexion */}
          <div className="mt-8">
            {user ? (
              <VerrouPremium
                feature="offre"
                titre="Rejoignez l'accès fondateur"
                description="Débloquez l'optimisation personnalisée adaptée à votre foyer et à vos biens. Prix de lancement bloqué pour les premiers membres."
                cta="Je veux l'accès fondateur"
              />
            ) : (
              <div className="rounded-xl border border-secondary/25 bg-secondary/5 p-5">
                <p className="text-sm leading-relaxed">
                  <span className="font-semibold">
                    Accès fondateur — à partir de 39 €/an, prix bloqué.
                  </span>{" "}
                  <span className="text-muted-foreground">
                    Créez votre compte gratuit : vous obtenez toute
                    l&apos;analyse de base et pourrez rejoindre l&apos;accès
                    fondateur en un clic.
                  </span>
                </p>
                <Link
                  href="/inscription"
                  className="group mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition-opacity hover:opacity-90"
                >
                  Créer mon compte gratuit
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            )}
          </div>

          <p className="mt-8 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Optimisation adaptée à vos données et aux règles 2026 sourcées
            (BOFiP, service-public.fr, impots.gouv.fr). Informations générales,
            elles ne constituent pas un conseil fiscal ou juridique
            personnalisé. L&apos;accès fondateur ouvre prochainement ; rien
            n&apos;est débité aujourd&apos;hui.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
