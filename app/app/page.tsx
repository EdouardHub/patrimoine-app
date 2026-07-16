import type { Metadata } from "next";
import Link from "next/link";
import {
  Plus,
  Building2,
  Wallet,
  TrendingUp,
  Landmark,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien } from "@/lib/types";
import {
  coutAcquisition,
  loyersAnnuels,
  loyersEffectifsAnnuels,
  sortiesAnnuelles,
  chargesAnnuellesHorsCredit,
  rentaBrute,
  rentaNette,
  cashFlowMensuel,
} from "@/lib/calculs";
import { formatEuros, formatPourcent } from "@/lib/format";
import type { Profil } from "@/lib/types";
import { comparerRegimes, ANNEE_FISCALE } from "@/lib/moteur/comparateur";
import { consoliderFoncier } from "@/lib/moteur/foyer";
import type { RegleFiscale } from "@/lib/moteur/checklist";
import {
  evaluerStrategies,
  profilFoyerRenseigne,
} from "@/lib/moteur/strategies";
import { GraphiqueFlux, type FluxBien } from "@/components/app/graphique-flux";
import { BanniereOptimisation } from "@/components/biens/banniere-optimisation";
import { StrategiesFoyer } from "@/components/foyer/strategies-foyer";
import { Users } from "lucide-react";

export const metadata: Metadata = {
  title: "Tableau de bord — Mes biens",
};

function CarteKpi({
  libelle,
  valeur,
  detail,
  icone,
  negatif = false,
}: {
  libelle: string;
  valeur: string;
  detail: string;
  icone: React.ReactNode;
  negatif?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between">
        <span className="text-xs text-muted-foreground">{libelle}</span>
        <span className="rounded-md bg-white/5 p-1.5 text-zinc-400">
          {icone}
        </span>
      </div>
      <div
        className={`mt-2 text-2xl font-bold tabular-nums ${
          negatif ? "text-red-400" : ""
        }`}
      >
        {valeur}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

export default async function PageTableauDeBord() {
  const supabase = await createClient();
  const [{ data }, { data: profilData }, { data: reglesFoyer }] =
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
        .eq("type_bien", "foyer")
        .order("ordre"),
    ]);

  const biens = (data ?? []) as Bien[];
  const profil = (profilData ?? null) as Profil | null;

  if (biens.length === 0) {
    return (
      <div className="mx-auto max-w-2xl pt-10 text-center md:pt-24">
        <span className="inline-flex rounded-2xl bg-white/5 p-4 text-zinc-400">
          <Building2 className="h-8 w-8" />
        </span>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">
          Ajoutez votre premier bien
        </h1>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">
          Renseignez votre bien étape par étape, parking, garage, box ou
          appartement : acquisition, financement, loyer, charges. Chaque champ
          est expliqué, et rien n&apos;est obligatoire d&apos;un coup, vous
          pourrez compléter plus tard.
        </p>
        <Link
          href="/app/biens/nouveau"
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
        >
          <Plus className="h-4 w-4" />
          Ajouter mon premier bien
        </Link>
      </div>
    );
  }

  /* Agrégats du portefeuille */
  const patrimoine = biens.reduce(
    (s, b) => s + (coutAcquisition(b) ?? 0),
    0
  );
  const totalLoyers = biens.reduce(
    (s, b) => s + (loyersEffectifsAnnuels(b) ?? 0),
    0
  );
  const totalCashFlow = biens.reduce(
    (s, b) => s + (cashFlowMensuel(b) ?? 0),
    0
  );

  // Renta nette pondérée par le coût d'acquisition (biens complets uniquement)
  const biensComplets = biens.filter(
    (b) => coutAcquisition(b) != null && loyersAnnuels(b) != null
  );
  const coutComplets = biensComplets.reduce(
    (s, b) => s + (coutAcquisition(b) ?? 0),
    0
  );
  const netComplets = biensComplets.reduce(
    (s, b) => s + ((loyersAnnuels(b) ?? 0) - chargesAnnuellesHorsCredit(b)),
    0
  );
  const rentaNettePortefeuille =
    coutComplets > 0 ? (netComplets / coutComplets) * 100 : null;

  const fluxParBien: FluxBien[] = biens.map((b, i) => ({
    nom: b.nom ?? `Bien ${i + 1}`,
    loyers: loyersEffectifsAnnuels(b) ?? 0,
    sorties: sortiesAnnuelles(b),
  }));
  const aDesFlux = fluxParBien.some((f) => f.loyers > 0 || f.sorties > 0);

  // Meilleure optimisation détectée par le moteur (bannière)
  const recos = biens
    .map((b) => ({
      bien: b,
      c: comparerRegimes({ bien: b, profil, biensParking: biens }),
    }))
    .filter(({ c }) => c.applicable && !c.dejaOptimal)
    .sort(
      (a, b) => (b.c.economieAnnuelle ?? 0) - (a.c.economieAnnuelle ?? 0)
    );
  const meilleureReco = recos[0] ?? null;

  // Résultat foncier consolidé du foyer (compensation inter-biens, plafond
  // déficit appliqué une seule fois). Le résultat foncier est global, pas
  // bien par bien : c'est cette vue qui reflète l'impôt réellement dû.
  const foncier = consoliderFoncier({ biens, profil });

  // Stratégies patrimoniales du foyer (P-C) : évaluées seulement si le profil
  // du foyer est renseigné, sinon on invite à le compléter (aucune stratégie
  // à moitié évaluée).
  const profilRenseigne = profilFoyerRenseigne(profil);
  const strategies = profilRenseigne
    ? evaluerStrategies({
        biens,
        profil,
        consolidation: foncier,
        regles: (reglesFoyer ?? []) as RegleFiscale[],
      })
    : [];

  const pct = (v: number | null) => (v != null ? formatPourcent(v) : "—");

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Tableau de bord
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Voici où en sont vos biens.
          </p>
        </div>
        <Link
          href="/app/biens/nouveau"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
        >
          <Plus className="h-4 w-4" />
          Ajouter un bien
        </Link>
      </div>

      {/* KPIs consolidés */}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteKpi
          libelle="Patrimoine suivi"
          valeur={formatEuros(patrimoine)}
          detail={`${biens.length} bien${biens.length > 1 ? "s" : ""}, frais d'acquisition inclus`}
          icone={<Landmark className="h-3.5 w-3.5" />}
        />
        <CarteKpi
          libelle="Loyers annuels"
          valeur={formatEuros(totalLoyers)}
          detail="hors charges récupérables"
          icone={<TrendingUp className="h-3.5 w-3.5" />}
        />
        <CarteKpi
          libelle="Rentabilité nette"
          valeur={pct(rentaNettePortefeuille)}
          detail="charges déduites, hors crédit et impôts"
          icone={<Building2 className="h-3.5 w-3.5" />}
        />
        <CarteKpi
          libelle="Cash-flow mensuel"
          valeur={formatEuros(totalCashFlow, { signe: true })}
          detail="après charges et crédit"
          icone={<Wallet className="h-3.5 w-3.5" />}
          negatif={totalCashFlow < 0}
        />
      </div>

      {/* Meilleure optimisation détectée */}
      {meilleureReco && (
        <div className="mt-4">
          <BanniereOptimisation
            titre={
              meilleureReco.c.gagnant === "reel"
                ? `Passez au régime réel — ${meilleureReco.bien.nom ?? "votre bien"}`
                : `Revenez au micro-foncier — ${meilleureReco.bien.nom ?? "votre bien"}`
            }
            detail={
              meilleureReco.c.economieAnnuelle != null
                ? "D'après vos montants, voir le détail du calcul sur la fiche du bien."
                : "Un régime plus avantageux existe. Renseignez votre TMI pour le chiffrage."
            }
            montant={meilleureReco.c.economieAnnuelle}
            href={`/app/biens/${meilleureReco.bien.id}#optimisation`}
          />
        </div>
      )}

      {/* Fiscalité foncière consolidée du foyer (P-A : compensation inter-biens) */}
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
        </div>
      )}

      {/* Stratégies du foyer (P-C) : profil renseigné → moteur ; sinon invite */}
      {profilRenseigne ? (
        <StrategiesFoyer items={strategies} lienProfil="/app/foyer" />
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
            conditions et ses sources.
          </p>
          <Link
            href="/app/foyer"
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
          >
            <Users className="h-4 w-4" />
            Compléter le profil du foyer
          </Link>
        </div>
      )}

      {/* Flux annuels par bien */}
      {aDesFlux && (
        <div className="mt-8 rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Flux annuels par bien</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Loyers encaissés face aux sorties d&apos;argent (charges, taxe
            foncière, crédit), hors impôts.
          </p>
          <div className="mt-5">
            <GraphiqueFlux donnees={fluxParBien} />
          </div>
        </div>
      )}

      {/* Détail par bien */}
      <div className="mt-8 rounded-xl border border-border bg-card">
        <div className="flex items-baseline justify-between gap-4 p-5 pb-0">
          <h2 className="text-sm font-semibold">Détail par bien</h2>
          <Link
            href="/app/biens"
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Voir les fiches
          </Link>
        </div>
        <div className="overflow-x-auto p-2 pt-4">
          <table className="w-full min-w-[42rem] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">Bien</th>
                <th className="px-3 py-2 font-medium">Régime</th>
                <th className="px-3 py-2 text-right font-medium">Loyer</th>
                <th className="px-3 py-2 text-right font-medium">
                  Renta brute
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  Renta nette
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  Cash-flow/mois
                </th>
              </tr>
            </thead>
            <tbody>
              {biens.map((b) => {
                const cf = cashFlowMensuel(b);
                return (
                  <tr key={b.id} className="group border-t border-border">
                    <td className="px-3 py-3">
                      <Link
                        href={`/app/biens/${b.id}`}
                        className="font-medium text-foreground group-hover:underline group-hover:underline-offset-4"
                      >
                        {b.nom ?? "Parking sans nom"}
                      </Link>
                      {b.ville && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {b.ville}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {b.regime_actuel === "micro" ? "Micro" : "Réel"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {!b.actuellement_loue ? (
                        <span className="text-muted-foreground">Vacant</span>
                      ) : b.loyer_mensuel != null ? (
                        `${formatEuros(b.loyer_mensuel)}/mois`
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {pct(rentaBrute(b))}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {pct(rentaNette(b))}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-medium tabular-nums ${
                        cf != null && cf < 0 ? "text-red-400" : ""
                      }`}
                    >
                      {cf != null ? formatEuros(cf, { signe: true }) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Rentabilité nette : loyers moins charges annuelles, rapportés au coût
        d&apos;acquisition. Les impôts et le crédit ne sont pas déduits, ils
        dépendent de votre régime fiscal.
      </p>
    </div>
  );
}
