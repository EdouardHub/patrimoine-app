import { Info } from "lucide-react";
import type { Comparaison } from "@/lib/moteur/comparateur";
import { ANNEE_FISCALE, TAUX_PS } from "@/lib/moteur/comparateur";
import { formatEuros, formatDate } from "@/lib/format";

/*
  Comparateur micro-foncier / régime réel : deux cartes face à face, le détail
  du calcul ligne par ligne, le gagnant encadré. Ton factuel, hypothèses
  affichées, sources en pied.
*/

const eur = (v: number) => formatEuros(v, { decimales: 0 });

function LigneCalcul({
  libelle,
  valeur,
  soustrait = false,
  muted = false,
}: {
  libelle: string;
  valeur: string;
  soustrait?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className={muted ? "text-zinc-500" : "text-muted-foreground"}>
        {libelle}
      </dt>
      <dd
        className={`text-right tabular-nums ${
          muted ? "text-zinc-500" : "font-medium"
        }`}
      >
        {soustrait ? "− " : ""}
        {valeur}
      </dd>
    </div>
  );
}

function CarteRegime({
  nom,
  actuel,
  gagnant,
  enfants,
  total,
  mentionTotal,
}: {
  nom: string;
  actuel: boolean;
  gagnant: boolean;
  enfants: React.ReactNode;
  total: string;
  mentionTotal: string;
}) {
  return (
    <div
      className={`flex flex-col rounded-xl border p-5 ${
        gagnant ? "border-white/30 bg-white/[0.04]" : "border-border bg-card"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{nom}</h3>
        <span className="flex gap-1.5">
          {actuel && (
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
              Votre régime
            </span>
          )}
          {gagnant && (
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium">
              Le plus avantageux
            </span>
          )}
        </span>
      </div>
      <dl className="mt-4 flex-1 space-y-2">{enfants}</dl>
      <div className="mt-4 border-t border-border pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-muted-foreground">{mentionTotal}</span>
          <span className="text-xl font-bold tabular-nums">{total}</span>
        </div>
      </div>
    </div>
  );
}

export function ComparateurRegimes({ c }: { c: Comparaison }) {
  if (!c.applicable) {
    return (
      <section id="optimisation" className="mt-10">
        <h2 className="text-lg font-semibold">Micro-foncier ou régime réel ?</h2>
        <div className="mt-4 flex gap-3 rounded-xl border border-border bg-card p-5">
          <Info className="mt-0.5 h-4 w-4 flex-none text-zinc-500" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            {c.motifNonApplicable}
          </p>
        </div>
      </section>
    );
  }

  const tmiPct =
    c.tmi != null ? `${Math.round(c.tmi * 100)} %` : "TMI à renseigner";
  const irTexte = (ir: number | null) =>
    ir != null ? eur(ir) : "—";

  const phraseReco = (() => {
    if (c.dejaOptimal) {
      if (!c.microPossible && c.motifMicroImpossible) {
        return `${c.motifMicroImpossible} Vous y êtes déjà : rien à changer.`;
      }
      const marge =
        c.economieAnnuelle != null && c.economieAnnuelle > 0
          ? ` Ce choix vous fait économiser ${eur(c.economieAnnuelle)} par an par rapport à l'autre régime.`
          : "";
      return `Votre régime actuel est le bon d'après vos montants ${ANNEE_FISCALE}.${marge}`;
    }
    if (!c.microPossible) {
      return `${c.motifMicroImpossible ?? ""} Votre bien est pourtant marqué au micro-foncier : vérifiez votre situation déclarative.`;
    }
    const gain =
      c.economieAnnuelle != null
        ? `environ ${eur(c.economieAnnuelle)} par an`
        : `au moins ${eur(c.economiePSSeuls)} de prélèvements sociaux par an — renseignez votre TMI (Modifier, étape « Votre foyer ») pour le chiffrage complet`;
    if (c.gagnant === "reel") {
      return `D'après vos montants, l'option pour le régime réel vous ferait gagner ${gain}. Elle se prend en déposant une déclaration 2044 : elle engage pour 3 ans et s'applique à l'ensemble des revenus fonciers de votre foyer.`;
    }
    const engagement =
      c.engagement.concerne && c.engagement.sortiePossible === false
        ? ` Votre option pour le réel vous engage toutefois jusqu'au ${
            c.engagement.finEngagement
              ? formatDate(c.engagement.finEngagement)
              : "terme des 3 ans"
          } : le retour au micro ne sera possible qu'ensuite.`
        : " Le retour au micro est possible : il suffit de cesser de déposer la 2044 une fois l'engagement de 3 ans écoulé.";
    return `D'après vos montants, le micro-foncier vous ferait gagner ${gain}.${engagement}`;
  })();

  return (
    <section id="optimisation" className="mt-10 scroll-mt-24">
      <h2 className="text-lg font-semibold">Micro-foncier ou régime réel ?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Les deux régimes calculés sur vos montants réels, année {ANNEE_FISCALE}.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {/* Micro-foncier */}
        {c.microPossible ? (
          <CarteRegime
            nom="Micro-foncier"
            actuel={cRegimeActuel(c) === "micro"}
            gagnant={c.gagnant === "micro"}
            total={c.micro.total != null ? eur(c.micro.total) : `${eur(c.micro.ps)} + IR`}
            mentionTotal={
              c.micro.total != null
                ? "Impôt et prélèvements sociaux"
                : "Prélèvements sociaux (IR selon TMI)"
            }
            enfants={
              <>
                <LigneCalcul libelle="Loyers imposables" valeur={eur(c.loyers)} />
                <LigneCalcul
                  libelle="Abattement forfaitaire 30 %"
                  valeur={eur(c.loyers * 0.3)}
                  soustrait
                />
                <LigneCalcul
                  libelle="Base imposable"
                  valeur={eur(c.micro.assiette)}
                />
                <LigneCalcul
                  libelle={`Impôt sur le revenu (${tmiPct})`}
                  valeur={irTexte(c.micro.ir)}
                />
                <LigneCalcul
                  libelle={`Prélèvements sociaux ${(TAUX_PS * 100).toLocaleString("fr-FR")} %`}
                  valeur={eur(c.micro.ps)}
                />
              </>
            }
          />
        ) : (
          <div className="flex flex-col justify-center rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold text-muted-foreground">
              Micro-foncier
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {c.motifMicroImpossible}
            </p>
          </div>
        )}

        {/* Régime réel */}
        <CarteRegime
          nom="Régime réel"
          actuel={cRegimeActuel(c) === "reel"}
          gagnant={c.gagnant === "reel"}
          total={c.reel.total != null ? eur(c.reel.total) : `${eur(c.reel.ps)} + IR`}
          mentionTotal={
            c.deficit
              ? "Impôt sur ce bien (déficit : voir ci-dessous)"
              : c.reel.total != null
                ? "Impôt et prélèvements sociaux"
                : "Prélèvements sociaux (IR selon TMI)"
          }
          enfants={
            <>
              <LigneCalcul libelle="Loyers imposables" valeur={eur(c.loyers)} />
              {c.charges.map((ch) => (
                <LigneCalcul
                  key={ch.libelle}
                  libelle={ch.libelle}
                  valeur={eur(ch.montant)}
                  soustrait
                  muted
                />
              ))}
              <LigneCalcul
                libelle="Base imposable"
                valeur={eur(c.reel.assiette)}
              />
              <LigneCalcul
                libelle={`Impôt sur le revenu (${tmiPct})`}
                valeur={irTexte(c.reel.ir)}
              />
              <LigneCalcul
                libelle={`Prélèvements sociaux ${(TAUX_PS * 100).toLocaleString("fr-FR")} %`}
                valeur={eur(c.reel.ps)}
              />
            </>
          }
        />
      </div>

      {/* Déficit foncier */}
      {c.deficit && (
        <div className="mt-4 rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold">
            Déficit foncier de {eur(c.deficit.total)}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Au régime réel, vos charges dépassent vos loyers.{" "}
            {eur(c.deficit.imputableRevenuGlobal)} s&apos;imputent sur votre
            revenu global de l&apos;année
            {c.deficit.economieIR != null
              ? ` (environ ${eur(c.deficit.economieIR)} d'impôt en moins)`
              : ""}
            {c.deficit.reportable > 0
              ? `, et ${eur(
                  c.deficit.reportable
                )} se reportent sur vos revenus fonciers des 10 années suivantes`
              : ""}
            . La part liée aux intérêts d&apos;emprunt ne s&apos;impute jamais
            sur le revenu global.
          </p>
        </div>
      )}

      {/* Recommandation */}
      <p className="mt-5 text-sm leading-relaxed">{phraseReco}</p>

      {/* Avertissements contextuels */}
      {c.avertissements.length > 0 && (
        <ul className="mt-4 space-y-2">
          {c.avertissements.map((a) => (
            <li
              key={a}
              className="flex gap-2.5 text-xs leading-relaxed text-muted-foreground"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 flex-none text-zinc-500" />
              {a}
            </li>
          ))}
        </ul>
      )}

      {/* Hypothèses de calcul, affichées, pas cachées */}
      <details className="mt-5 rounded-lg border border-border bg-card px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
          Hypothèses du calcul
        </summary>
        <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-muted-foreground">
          <li>Année fiscale {ANNEE_FISCALE}, prélèvements sociaux à 17,2 %.</li>
          <li>Micro-foncier : abattement forfaitaire de 30 %, applicable si les revenus fonciers bruts du foyer restent sous 15 000 €.</li>
          <li>Régime réel : charges de votre saisie + forfait de gestion courante de 20 € par local. L&apos;option engage 3 ans et couvre tous les revenus fonciers du foyer.</li>
          <li>
            La CSG déductible n&apos;est pas comptée dans les totaux : au
            réel, 6,8 % du revenu foncier net se déduisent de votre revenu
            global l&apos;année suivante
            {c.reel.assiette > 0
              ? `, soit ici ${eur(c.reel.assiette * 0.068)} déductibles${
                  c.tmi != null
                    ? ` (≈ ${eur(
                        c.reel.assiette * 0.068 * c.tmi
                      )} d'impôt en moins l'an prochain)`
                    : ""
                }`
              : ""}
            . L&apos;écart réel vous est donc légèrement plus favorable au
            réel que ce qui est affiché.
          </li>
          <li>Sources : impots.gouv.fr (revenus fonciers), notice du formulaire 2044. Informations indicatives, pas un conseil fiscal personnalisé.</li>
        </ul>
      </details>
    </section>
  );
}

/** Le régime actuel du bien tel que vu par la comparaison (badge "Votre régime"). */
function cRegimeActuel(c: Comparaison): "micro" | "reel" {
  return c.engagement.concerne ? "reel" : "micro";
}
