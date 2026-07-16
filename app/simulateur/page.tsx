import type { Metadata } from "next";
import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";
import { SimulateurAchat } from "@/components/simulateur/simulateur-achat";

export const metadata: Metadata = {
  title:
    "Simulateur de rentabilité : parking, garage ou box (2026) — brute, nette, après impôts",
  description:
    "Calculez gratuitement la rentabilité d'un parking, d'un garage ou d'un box : rentabilité brute, nette de charges et nette après impôts, avec le régime fiscal conseillé (micro-foncier ou réel). Sans inscription, règles 2026 sourcées BOFiP et impots.gouv.fr.",
};

export default function PageSimulateur() {
  return (
    <>
      <ScrollNavbar />
      <main className="flex-1 pt-16">
        <section className="mx-auto max-w-5xl px-4 pt-14 pb-10 sm:px-6">
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Combien rapporte vraiment un parking, un garage ou un box ?
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Rentabilité brute, nette de charges, et surtout nette après
            impôts, avec le régime fiscal le plus avantageux pour votre
            situation. Calcul immédiat, sans inscription, règles fiscales{" "}
            2026 sourcées.
          </p>

          <div className="mt-10">
            <SimulateurAchat />
          </div>
        </section>

        {/* Contenu explicatif (SEO), factuel et sourcé */}
        <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-base font-semibold">
                Comment est calculée la rentabilité ?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                La rentabilité brute rapporte les loyers annuels au coût
                d&apos;acquisition complet (prix + frais de notaire). La
                nette déduit la taxe foncière, les charges de copropriété et
                l&apos;assurance. La nette après impôts retire enfin
                l&apos;impôt sur le revenu et les prélèvements sociaux de
                17,2 % : c&apos;est le seul chiffre qui reflète ce qui reste
                dans votre poche.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-base font-semibold">
                Micro-foncier ou régime réel ?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Le micro-foncier applique un abattement forfaitaire de 30 %
                si les revenus fonciers de votre foyer restent sous
                15 000 € par an. Le régime réel déduit vos charges
                réelles, intérêts d&apos;emprunt compris, mais engage pour
                3 ans. Le simulateur désigne le plus avantageux d&apos;après
                vos montants (source : impots.gouv.fr, notice du formulaire
                2044).
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-base font-semibold">
                Quelles taxes sur un parking, garage ou box loué ?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Loué nu, sans services et en longue durée : pas de CFE, et
                pas de TVA à facturer sous 37 500 € de recettes de
                stationnement (franchise en base, art. 261 D-2° du CGI). Un
                garage ou box loué nu pour du <em>stockage</em> est même
                exonéré de TVA par nature. La taxe foncière reste due par le
                propriétaire, et à la revente la plus-value est totalement
                exonérée si le prix de cession ne dépasse pas 15 000 €
                (source : service-public.fr).
              </p>
            </div>
          </div>

          <p className="mt-8 text-xs text-muted-foreground">
            Simulation indicative fondée sur les règles fiscales 2026
            (prélèvements sociaux 17,2 %, abattement micro-foncier 30 %,
            franchise de TVA 37 500 €). Elle ne constitue pas un conseil
            fiscal personnalisé.
          </p>
        </section>

        <Footer />
      </main>
    </>
  );
}
