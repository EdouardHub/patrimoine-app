import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien, Profil } from "@/lib/types";
import { cashFlowAnnuel } from "@/lib/calculs";
import { comparerRegimes } from "@/lib/moteur/comparateur";
import { familleFiscale } from "@/lib/moteur/famille";
import { amortissementAnnuel } from "@/lib/moteur/amortissement";
import { formatEuros } from "@/lib/format";
import { SimulateurRevente } from "@/components/biens/simulateur-revente";
import { ProjectionRegimes } from "@/components/biens/projection-regimes";

export const metadata: Metadata = {
  title: "Simulations — Mes biens",
};

interface SimulationEnregistree {
  id: string;
  type: "achat" | "revente" | "regime";
  params: Record<string, unknown>;
  resultat: Record<string, unknown> | null;
  created_at: string;
}

function resumeSimulation(s: SimulationEnregistree): string {
  const r = s.resultat ?? {};
  if (s.type === "revente") {
    const net = r["net_vendeur"];
    const prix = s.params["prix_cession"];
    return `Revente à ${
      typeof prix === "number" ? formatEuros(prix) : "?"
    } : net vendeur ${typeof net === "number" ? formatEuros(net) : "?"}${
      r["exonere_15k"] === true ? " (exonérée)" : ""
    }`;
  }
  if (s.type === "regime") {
    const ecart = r["ecart"];
    const gagnant = r["gagnant"] === "reel" ? "réel" : "micro";
    return `Projection sur ${s.params["horizon_annees"]} ans : ${
      typeof ecart === "number" ? formatEuros(ecart) : "?"
    } d'écart en faveur du ${gagnant}`;
  }
  return "Simulation d'achat";
}

export default async function PageSimulations({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: bienData },
    { data: tousLesBiens },
    { data: profilData },
    { data: simulationsData },
  ] = await Promise.all([
    supabase.from("biens").select("*").eq("id", id).maybeSingle(),
    supabase.from("biens").select("*"),
    supabase.from("profils").select("*").maybeSingle(),
    supabase
      .from("simulations")
      .select("id, type, params, resultat, created_at")
      .eq("bien_id", id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (!bienData) notFound();
  const bien = bienData as Bien;
  const biensParking = (tousLesBiens ?? []) as Bien[];
  const profil = (profilData ?? null) as Profil | null;
  const simulations = (simulationsData ?? []) as SimulationEnregistree[];

  const meuble = familleFiscale(bien) === "meuble";
  const comparaison = meuble
    ? null
    : comparerRegimes({ bien, profil, biensParking });
  const amortAnnuel = meuble ? amortissementAnnuel(bien).total : undefined;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/app/biens/${bien.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à la fiche
      </Link>

      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        Simulations — {bien.nom ?? "ce bien"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Projetez vos décisions avant de les prendre, chiffres à l&apos;appui.
        Pour simuler l&apos;achat d&apos;un nouveau bien, utilisez le{" "}
        <Link href="/simulateur" className="underline underline-offset-4">
          simulateur
        </Link>
        .
      </p>

      <div className="mt-8 space-y-6">
        <SimulateurRevente
          bien={bien}
          cashFlowAnnuel={cashFlowAnnuel(bien)}
          amortissementAnnuelMeuble={amortAnnuel}
        />
        {meuble ? (
          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-base font-semibold">
              Micro-BIC ou réel sur plusieurs années
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              La projection pluriannuelle du meublé (BIC, avec amortissements
              qui s&apos;épuisent dans le temps) arrivera dans une prochaine
              version. En attendant, le comparateur de la fiche calcule le
              micro-BIC et le régime réel sur l&apos;année en cours.
            </p>
          </section>
        ) : (
          <ProjectionRegimes
            c={comparaison!}
            bienId={bien.id}
            regimeActuel={bien.regime_actuel}
          />
        )}
      </div>

      {simulations.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold">Simulations enregistrées</h2>
          <ul className="mt-3 space-y-2">
            {simulations.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm"
              >
                <span>{resumeSimulation(s)}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleDateString("fr-FR")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-xs text-muted-foreground">
        Simulations indicatives fondées sur les règles fiscales 2026, ne
        constituant pas un conseil fiscal personnalisé.
      </p>
    </div>
  );
}
