import { Info, AlertTriangle } from "lucide-react";
import type { ConsolidationFoncier } from "@/lib/moteur/foyer";
import { formatEuros } from "@/lib/format";

/*
  Récap foncier consolidé du foyer : les revenus fonciers nus de tous les biens
  se déclarent ENSEMBLE sur une seule 2044/2042, et l'option micro/réel vaut
  pour l'ensemble. On montre les deux vues (micro puis réel) à partir de
  consoliderFoncier(). Même bascule clair/impression que le document par bien.
*/

function Case({
  code,
  libelle,
  montant,
}: {
  code: string;
  libelle: string;
  montant: number;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-3 first:border-t-0">
      <div className="flex min-w-0 items-center gap-3">
        <span className="inline-flex flex-none items-center rounded-md border border-secondary/40 bg-secondary/10 px-2.5 py-1 text-sm font-bold tabular-nums text-secondary">
          {code}
        </span>
        <span className="min-w-0 text-sm">{libelle}</span>
      </div>
      <span className="flex-none text-base font-bold tabular-nums">
        {formatEuros(montant)}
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

export function RecapFoncier({
  annee,
  c,
}: {
  annee: number;
  c: ConsolidationFoncier;
}) {
  return (
    <article className="declaration-doc mx-auto max-w-3xl">
      <header className="evite-coupure">
        <p className="text-xs font-medium uppercase tracking-wide text-secondary">
          Aide à la déclaration {annee}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Récap foncier du foyer
        </h1>
        {c.applicable && (
          <p className="mt-1 text-sm text-muted-foreground">
            {c.nbBiens} bien{c.nbBiens > 1 ? "s" : ""} nu
            {c.nbBiens > 1 ? "s" : ""} loué{c.nbBiens > 1 ? "s" : ""} consolidé
            {c.nbBiens > 1 ? "s" : ""}
          </p>
        )}
      </header>

      <div className="evite-coupure mt-5 flex gap-2.5 rounded-lg border border-secondary/25 bg-secondary/5 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 flex-none text-secondary" />
        <p>
          Vos revenus fonciers nus se déclarent{" "}
          <strong className="font-semibold text-foreground">ensemble</strong>,
          sur une seule 2044 / 2042. L&apos;option micro-foncier ou réel vaut
          pour l&apos;ensemble du foyer, pas bien par bien&nbsp;: choisissez une
          seule des deux vues ci-dessous. Aide indicative, non opposable.
        </p>
      </div>

      {!c.applicable ? (
        <Section titre="Rien à consolider">
          <p className="text-sm text-muted-foreground">
            Aucun bien nu effectivement loué à consolider pour l&apos;instant.
            Les locations meublées relèvent des BIC et se déclarent séparément.
          </p>
        </Section>
      ) : (
        <>
          {c.microPossible && (
            <Section titre="Option 1 — Micro-foncier (2042)">
              <Case
                code="4BE"
                libelle="Loyers bruts encaissés de tous vos biens nus"
                montant={c.loyers}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Abattement de 30 % appliqué automatiquement. Possible tant que
                les revenus fonciers bruts du foyer restent sous 15 000 €.
              </p>
            </Section>
          )}

          <Section titre="Option 2 — Régime réel (2044 puis 2042)">
            <div className="mb-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Loyers bruts (tous biens)</span>
                <span className="tabular-nums">{formatEuros(c.loyers)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Charges déductibles</span>
                <span className="tabular-nums">
                  {formatEuros(-c.totalCharges)}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-1.5 font-medium">
                <span>Résultat foncier</span>
                <span
                  className={`tabular-nums ${
                    c.resultatNet < 0 ? "text-secondary" : ""
                  }`}
                >
                  {formatEuros(c.resultatNet, { signe: true })}
                </span>
              </div>
            </div>

            {c.deficit ? (
              <>
                {c.deficit.imputableRevenuGlobal > 0 && (
                  <Case
                    code="4BC"
                    libelle={`Déficit imputable sur le revenu global (plafond ${c.plafondDeficit.toLocaleString(
                      "fr-FR"
                    )} €)`}
                    montant={c.deficit.imputableRevenuGlobal}
                  />
                )}
                {c.deficit.reportable > 0 && (
                  <Case
                    code="4BB"
                    libelle="Déficit imputable sur les revenus fonciers (reportable 10 ans)"
                    montant={c.deficit.reportable}
                  />
                )}
              </>
            ) : (
              <Case
                code="4BA"
                libelle="Bénéfice foncier"
                montant={c.resultatNet}
              />
            )}
          </Section>

          <Section titre="À savoir">
            <ul className="space-y-2 text-sm text-muted-foreground">
              {c.compensation && (
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 flex-none rounded-full bg-muted-foreground" />
                  Un bien en déficit réduit l&apos;imposition d&apos;un bien
                  bénéficiaire&nbsp;: c&apos;est l&apos;intérêt de la
                  consolidation au foyer.
                </li>
              )}
              <li className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none text-secondary" />
                Ce récap ne couvre que les biens nus suivis ici. Si votre foyer
                perçoit d&apos;autres loyers nus, ajoutez-les.
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 flex-none rounded-full bg-muted-foreground" />
                Case 4BD&nbsp;: déficits fonciers antérieurs non encore imputés,
                à reporter vous-même.
              </li>
            </ul>
          </Section>
        </>
      )}

      <footer className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">
        Cases vérifiées sur impots.gouv.fr (2026). Mes biens — information
        indicative, non opposable.
      </footer>
    </article>
  );
}
