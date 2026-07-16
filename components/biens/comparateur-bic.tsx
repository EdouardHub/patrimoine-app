import { Info } from "lucide-react";
import type { ComparaisonBic } from "@/lib/moteur/comparateur-bic";
import { ANNEE_FISCALE } from "@/lib/moteur/comparateur";
import { formatEuros } from "@/lib/format";

/*
  Comparateur micro-BIC / réel BIC du meublé (LMNP). Pendant de
  comparateur-regimes.tsx, même DA. L'atout du réel, l'amortissement, est
  détaillé : ce qu'il déduit, ce qu'il reporte, le résultat imposable obtenu.
  Ton factuel, hypothèses affichées.
*/

const eur = (v: number) => formatEuros(v, { decimales: 0 });

const LIBELLE_SOUS_TYPE: Record<ComparaisonBic["sousType"], string> = {
  longue_duree: "meublé longue durée",
  tourisme_classe: "meublé de tourisme classé",
  tourisme_non_classe: "meublé de tourisme non classé",
};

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

export function ComparateurBic({ c }: { c: ComparaisonBic }) {
  if (!c.applicable) {
    return (
      <section id="optimisation" className="mt-10">
        <h2 className="text-lg font-semibold">Micro-BIC ou régime réel ?</h2>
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
  const irTexte = (ir: number | null) => (ir != null ? eur(ir) : "—");
  const abattPct = Math.round(c.abattementMicro * 100);
  const d = c.detailReel;

  const phraseReco = (() => {
    if (c.dejaOptimal) {
      if (!c.microPossible) {
        return `${c.motifMicroImpossible} Vous y êtes déjà : rien à changer.`;
      }
      const marge =
        c.economieAnnuelle != null && c.economieAnnuelle > 0
          ? ` Ce choix vous fait économiser ${eur(c.economieAnnuelle)} par an par rapport à l'autre régime.`
          : "";
      return `Votre régime actuel est le bon d'après vos montants ${ANNEE_FISCALE}.${marge}`;
    }
    if (!c.microPossible) {
      return `${c.motifMicroImpossible} Votre bien est pourtant marqué au micro : vérifiez votre situation déclarative.`;
    }
    const gain =
      c.economieAnnuelle != null
        ? `environ ${eur(c.economieAnnuelle)} par an`
        : `au moins ${eur(c.economiePSSeuls)} de prélèvements sociaux par an — renseignez votre TMI pour le chiffrage complet`;
    if (c.gagnant === "reel") {
      return `D'après vos montants, le régime réel vous ferait gagner ${gain}, surtout grâce à l'amortissement. Il suppose une comptabilité (liasse 2031/2033), dont le coût est lui-même déductible.`;
    }
    return `D'après vos montants, le micro-BIC vous ferait gagner ${gain} : l'abattement forfaitaire de ${abattPct} % dépasse vos charges et amortissements. Vous pouvez y rester ou y revenir librement.`;
  })();

  return (
    <section id="optimisation" className="mt-10 scroll-mt-24">
      <h2 className="text-lg font-semibold">Micro-BIC ou régime réel ?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Votre {LIBELLE_SOUS_TYPE[c.sousType]} relève des BIC (LMNP). Les deux
        régimes calculés sur vos montants, année {ANNEE_FISCALE}.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {/* Micro-BIC */}
        {c.microPossible ? (
          <CarteRegime
            nom="Micro-BIC"
            actuel={c.regimeActuel === "micro"}
            gagnant={c.gagnant === "micro"}
            total={c.micro.total != null ? eur(c.micro.total) : `${eur(c.micro.ps)} + IR`}
            mentionTotal={
              c.micro.total != null
                ? "Impôt et prélèvements sociaux"
                : "Prélèvements sociaux (IR selon TMI)"
            }
            enfants={
              <>
                <LigneCalcul libelle="Recettes" valeur={eur(c.recettes)} />
                <LigneCalcul
                  libelle={`Abattement forfaitaire ${abattPct} %`}
                  valeur={eur(c.recettes - c.micro.assiette)}
                  soustrait
                />
                <LigneCalcul libelle="Base imposable" valeur={eur(c.micro.assiette)} />
                <LigneCalcul
                  libelle={`Impôt sur le revenu (${tmiPct})`}
                  valeur={irTexte(c.micro.ir)}
                />
                <LigneCalcul libelle="Prélèvements sociaux 17,2 %" valeur={eur(c.micro.ps)} />
              </>
            }
          />
        ) : (
          <div className="flex flex-col justify-center rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold text-muted-foreground">Micro-BIC</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {c.motifMicroImpossible}
            </p>
          </div>
        )}

        {/* Régime réel */}
        <CarteRegime
          nom="Régime réel"
          actuel={c.regimeActuel === "reel"}
          gagnant={c.gagnant === "reel"}
          total={c.reel.total != null ? eur(c.reel.total) : `${eur(c.reel.ps)} + IR`}
          mentionTotal={
            c.reel.total != null
              ? "Impôt et prélèvements sociaux"
              : "Prélèvements sociaux (IR selon TMI)"
          }
          enfants={
            <>
              <LigneCalcul libelle="Recettes" valeur={eur(c.recettes)} />
              {d.charges.map((ch) => (
                <LigneCalcul
                  key={ch.libelle}
                  libelle={ch.libelle}
                  valeur={eur(ch.montant)}
                  soustrait
                  muted
                />
              ))}
              <LigneCalcul
                libelle="Amortissements (immeuble + mobilier)"
                valeur={eur(d.amortUtilise)}
                soustrait
                muted
              />
              <LigneCalcul libelle="Résultat imposable" valeur={eur(d.resultat)} />
              <LigneCalcul
                libelle={`Impôt sur le revenu (${tmiPct})`}
                valeur={irTexte(c.reel.ir)}
              />
              <LigneCalcul libelle="Prélèvements sociaux 17,2 %" valeur={eur(c.reel.ps)} />
            </>
          }
        />
      </div>

      {/* Détail de l'amortissement */}
      {d.amortTheorique > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold">
            Amortissement : {eur(d.amortTheorique)} par an
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {eur(d.amortImmeuble)} d&apos;immeuble (hors terrain) et{" "}
            {eur(d.amortMobilier)} de mobilier.{" "}
            {d.amortUtilise < d.amortTheorique
              ? `${eur(
                  d.amortUtilise
                )} sont déduits cette année (l'amortissement ne peut pas créer de déficit), et ${eur(
                  d.amortDiffere
                )} sont reportés sans limite de durée.`
              : "Entièrement déduits cette année."}{" "}
            C&apos;est ce qui ramène votre résultat imposable à {eur(d.resultat)}.
          </p>
        </div>
      )}

      {/* Déficit BIC */}
      {d.deficitBic > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold">
            Déficit BIC de {eur(d.deficitBic)}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Vos charges dépassent vos recettes. Contrairement au déficit foncier,
            ce déficit ne s&apos;impute pas sur votre revenu global : il se
            reporte 10 ans sur vos seuls revenus meublés. L&apos;amortissement,
            lui, est intégralement reporté (il ne creuse jamais le déficit).
          </p>
        </div>
      )}

      {/* Recommandation */}
      <p className="mt-5 text-sm leading-relaxed">{phraseReco}</p>

      {/* Avertissements */}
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

      {/* Hypothèses de calcul */}
      <details className="mt-5 rounded-lg border border-border bg-card px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
          Hypothèses du calcul
        </summary>
        <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-muted-foreground">
          <li>Année {ANNEE_FISCALE}, régime BIC, prélèvements sociaux à 17,2 %.</li>
          <li>
            Micro-BIC : abattement de {abattPct} % (plafond {eur(c.plafondMicro)}
            {" "}de recettes pour ce type de meublé).
          </li>
          <li>
            Amortissement simplifié : immeuble hors terrain (part terrain 15 %
            par défaut) sur 30 ans, mobilier sur 7 ans. Un amortissement ne peut
            créer de déficit (art. 39 C), l&apos;excédent est reporté sans limite.
          </li>
          <li>
            À la revente, les amortissements déduits au réel sont réintégrés dans
            la plus-value (réforme 2025) : l&apos;avantage annuel se paie en
            partie à la sortie.
          </li>
          <li>
            Sources : impots.gouv.fr (location meublée), CGI art. 39 C et 50-0.
            Informations indicatives, pas un conseil fiscal personnalisé.
          </li>
        </ul>
      </details>
    </section>
  );
}
