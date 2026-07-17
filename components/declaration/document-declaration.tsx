import { AlertTriangle, Info } from "lucide-react";
import type { Declaration, LigneDeclaration } from "@/lib/moteur/declaration";
import { formatEuros } from "@/lib/format";

/*
  Rendu du document « aide à la déclaration » d'un bien. Sobre à l'écran (DA
  sombre), bascule en clair à l'impression via les tokens redéfinis dans
  globals.css (@media print). Le cœur = les montants à reporter dans chaque case
  officielle (2042 / 2042-C-PRO), le détail 2044 / réel BIC, puis les rappels.
*/

function LigneCase({ ligne }: { ligne: LigneDeclaration }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-3 first:border-t-0">
      <div className="flex min-w-0 items-center gap-3">
        {ligne.caseDecl && (
          <span className="inline-flex flex-none items-center rounded-md border border-secondary/40 bg-secondary/10 px-2.5 py-1 text-sm font-bold tabular-nums text-secondary">
            {ligne.caseDecl}
          </span>
        )}
        <span className="min-w-0 text-sm">
          {ligne.libelle}
          {ligne.aVerifier && (
            <span className="ml-2 inline-flex items-center gap-1 align-middle text-xs text-secondary">
              <AlertTriangle className="h-3 w-3" />
              numéro à vérifier
            </span>
          )}
        </span>
      </div>
      <span className="flex-none text-base font-bold tabular-nums">
        {formatEuros(ligne.montant)}
      </span>
    </div>
  );
}

function Section({
  titre,
  children,
}: {
  titre: string;
  children: React.ReactNode;
}) {
  return (
    <section className="evite-coupure mt-6 rounded-xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold">{titre}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function DocumentDeclaration({
  titre,
  sousTitre,
  annee,
  declaration,
}: {
  titre: string;
  sousTitre?: string;
  annee: number;
  declaration: Declaration;
}) {
  const d = declaration;
  return (
    <article className="declaration-doc mx-auto max-w-3xl">
      {/* En-tête du document */}
      <header className="evite-coupure">
        <p className="text-xs font-medium uppercase tracking-wide text-secondary">
          Aide à la déclaration {annee}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{titre}</h1>
        {sousTitre && (
          <p className="mt-1 text-sm text-muted-foreground">{sousTitre}</p>
        )}
        {d.applicable && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-md border border-border px-2.5 py-0.5 text-muted-foreground">
              {d.famille === "meuble" ? "Meublé (BIC)" : "Location nue (foncier)"}
            </span>
            <span className="rounded-md border border-border px-2.5 py-0.5 text-muted-foreground">
              {d.regime === "reel" ? "Régime réel" : "Régime micro"}
            </span>
            <span className="rounded-md border border-border px-2.5 py-0.5 text-muted-foreground">
              {d.formulaire}
            </span>
          </div>
        )}
      </header>

      {/* Disclaimer */}
      <div className="evite-coupure mt-5 flex gap-2.5 rounded-lg border border-secondary/25 bg-secondary/5 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 flex-none text-secondary" />
        <p>
          Aide à la saisie établie à partir des montants annuels que vous avez
          renseignés, sur la base des règles 2026. Ce n&apos;est pas un document
          fiscal opposable&nbsp;: vérifiez les montants et, pour un cas
          particulier, rapprochez-vous d&apos;un professionnel.
        </p>
      </div>

      {!d.applicable ? (
        <Section titre="Rien à reporter pour l'instant">
          <p className="text-sm text-muted-foreground">{d.motif}</p>
        </Section>
      ) : (
        <>
          {/* Le cœur : les montants à reporter */}
          <Section titre="Montants à reporter">
            <div className="divide-border">
              {d.reports.map((l, i) => (
                <LigneCase key={i} ligne={l} />
              ))}
            </div>
          </Section>

          {/* Détail 2044 (réel foncier) */}
          {d.detail2044 && (
            <Section titre="Détail de la déclaration 2044 (régime réel)">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Ligne</th>
                    <th className="pb-2 font-medium">Poste</th>
                    <th className="pb-2 text-right font-medium">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {d.detail2044.map((l, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="py-2 pr-3 align-top tabular-nums text-muted-foreground">
                        {l.ligne2044 ?? "—"}
                      </td>
                      <td className="py-2 pr-3">{l.libelle}</td>
                      <td className="py-2 text-right tabular-nums">
                        {formatEuros(l.montant)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}

          {/* Détail réel BIC (meublé) */}
          {d.detailBic && (
            <Section titre="Détail du calcul (régime réel BIC)">
              <table className="w-full text-sm">
                <tbody>
                  {d.detailBic.charges.map((l, i) => (
                    <tr key={i} className="border-t border-border first:border-t-0">
                      <td className="py-2 pr-3">{l.libelle}</td>
                      <td className="py-2 text-right tabular-nums">
                        {formatEuros(l.montant)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-border">
                    <td className="py-2 pr-3 font-medium">Total des charges</td>
                    <td className="py-2 text-right font-medium tabular-nums">
                      {formatEuros(d.detailBic.totalCharges)}
                    </td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="py-2 pr-3">Amortissement utilisé cette année</td>
                    <td className="py-2 text-right tabular-nums">
                      {formatEuros(d.detailBic.amortUtilise)}
                    </td>
                  </tr>
                  {d.detailBic.amortDiffere > 0 && (
                    <tr className="border-t border-border">
                      <td className="py-2 pr-3 text-muted-foreground">
                        Amortissement différé (reporté sans limite)
                      </td>
                      <td className="py-2 text-right tabular-nums text-muted-foreground">
                        {formatEuros(d.detailBic.amortDiffere)}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-border">
                    <td className="py-2 pr-3 font-semibold">
                      {d.detailBic.deficitBic > 0
                        ? "Déficit BIC de l'année"
                        : "Résultat imposable"}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums">
                      {formatEuros(
                        d.detailBic.deficitBic > 0
                          ? d.detailBic.deficitBic
                          : d.detailBic.resultat
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </Section>
          )}

          {/* Rappels */}
          {d.notes.length > 0 && (
            <Section titre="À savoir">
              <ul className="space-y-2 text-sm text-muted-foreground">
                {d.notes.map((n, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 flex-none rounded-full bg-muted-foreground" />
                    {n}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Avertissements */}
          {d.avertissements.length > 0 && (
            <Section titre="Points d'attention">
              <ul className="space-y-2 text-sm text-muted-foreground">
                {d.avertissements.map((a, i) => (
                  <li key={i} className="flex gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none text-secondary" />
                    {a}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}

      <footer className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">
        Cases et lignes vérifiées sur impots.gouv.fr et economie.gouv.fr (2026).
        Les prélèvements sociaux (17,2 %) et l&apos;impôt sont calculés par
        l&apos;administration sur les montants reportés. Mes biens — information
        indicative, non opposable.
      </footer>
    </article>
  );
}
