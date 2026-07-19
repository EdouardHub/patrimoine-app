import { Info } from "lucide-react";
import type { Bien } from "@/lib/types";
import type { Comparaison } from "@/lib/moteur/comparateur";
import { ANNEE_FISCALE, TAUX_PS } from "@/lib/moteur/comparateur";
import {
  eligibiliteBailleurPrive,
  effetBailleurPrive,
  libelleEtatLogement,
  libelleNiveauLoyer,
  BP_ENGAGEMENT_ANS,
} from "@/lib/moteur/bailleur-prive";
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
            <span className="rounded-md border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
              Votre régime
            </span>
          )}
          {gagnant && (
            <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium">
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

export function ComparateurRegimes({
  c,
  bien,
}: {
  c: Comparaison;
  /** Fourni sur la fiche : active le bloc « statut du bailleur privé » quand pertinent. */
  bien?: Bien;
}) {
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

      {/* Statut du bailleur privé (art. 47 LF 2026) : option sur le réel */}
      {bien && <BlocBailleurPrive bien={bien} c={c} />}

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

/**
 * Option « statut du bailleur privé » (art. 47 LF 2026) : affichée quand le
 * statut est déclaré sur le bien, ou que le bien y semble éligible. Chiffrage
 * exact si niveau de loyer + état renseignés, fourchette sinon. Paramètres
 * définitifs (aucun décret attendu) — référentiel §10 bis.
 */
function BlocBailleurPrive({ bien, c }: { bien: Bien; c: Comparaison }) {
  const elig = eligibiliteBailleurPrive(bien);
  if (!elig.opte && !elig.eligible) return null;

  const effet = effetBailleurPrive({
    bien,
    assietteReel: c.reel.assiette,
    tmi: c.tmi,
  });

  const plage = (v: { min: number; max: number }) =>
    v.min === v.max ? eur(v.min) : `${eur(v.min)} à ${eur(v.max)}`;

  const cadre =
    bien.bp_niveau_loyer != null && bien.bp_etat_logement != null
      ? `logement ${libelleEtatLogement(bien.bp_etat_logement)}, loyer ${libelleNiveauLoyer(bien.bp_niveau_loyer)}`
      : null;

  return (
    <div className="mt-4 rounded-xl border border-secondary/25 bg-secondary/5 p-5">
      <h3 className="text-sm font-semibold">
        {elig.opte
          ? "Statut du bailleur privé déclaré sur ce bien"
          : "Ce bien semble éligible au statut du bailleur privé (LF 2026)"}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Nouveau en 2026 : la location nue peut s&apos;amortir. Un amortissement
        annuel (3 à 5,5 % de 80 % du prix selon le niveau de loyer, plafonné à
        8 000-12 000 € dans le neuf et 10 700 € dans l&apos;ancien réhabilité)
        se déduit des loyers imposables au régime réel, en échange d&apos;un
        loyer plafonné pendant {BP_ENGAGEMENT_ANS} ans.
        {cadre ? ` Votre cadre : ${cadre}.` : ""}
      </p>

      {effet.deduction != null && effet.amortissement.annuel != null ? (
        <dl className="mt-3 space-y-1.5">
          <LigneCalcul
            libelle="Assiette au réel (avant amortissement)"
            valeur={eur(c.reel.assiette)}
          />
          <LigneCalcul
            libelle={
              effet.amortissement.exact
                ? "Amortissement déductible"
                : "Amortissement déductible (selon niveau et état)"
            }
            valeur={plage(effet.deduction)}
            soustrait
          />
          <LigneCalcul
            libelle="Nouvelle assiette imposable"
            valeur={
              effet.deduction.min === effet.deduction.max
                ? eur(Math.max(0, c.reel.assiette - effet.deduction.min))
                : `${eur(Math.max(0, c.reel.assiette - effet.deduction.max))} à ${eur(
                    Math.max(0, c.reel.assiette - effet.deduction.min)
                  )}`
            }
          />
          {effet.economie != null ? (
            <LigneCalcul
              libelle="Économie annuelle (IR + prélèvements sociaux)"
              valeur={plage(effet.economie)}
            />
          ) : effet.economiePS != null ? (
            <LigneCalcul
              libelle="Économie annuelle (prélèvements sociaux seuls, TMI à renseigner)"
              valeur={plage(effet.economiePS)}
            />
          ) : null}
        </dl>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Renseignez le prix d&apos;achat pour chiffrer l&apos;amortissement.
        </p>
      )}

      <ul className="mt-3 space-y-1 text-xs leading-relaxed text-muted-foreground">
        {effet.borneParResultat && (
          <li>
            Amortissement borné au résultat foncier positif du bien :
            l&apos;articulation avec le déficit foncier n&apos;est pas tranchée
            par la doctrine publiée, hypothèse prudente affichée.
          </li>
        )}
        {elig.opte && !elig.eligible && (
          <li>
            D&apos;après la fiche, des conditions ne semblent pas réunies :{" "}
            {elig.motifs.join(" ; ")}. Corrigez la fiche ou vérifiez votre
            éligibilité, un manquement fait perdre l&apos;avantage.
          </li>
        )}
        {elig.opte && cadre == null && (
          <li>
            Précisez le niveau de loyer et l&apos;état du logement (Modifier →
            étape Exploitation) pour passer de la fourchette au chiffrage
            exact.
          </li>
        )}
        {!elig.opte && (
          <li>
            Pour l&apos;activer : Modifier → étape Exploitation → dispositif «
            Statut du bailleur privé ». Conditions à respecter : loyers et
            ressources du locataire sous plafonds, location nue{" "}
            {BP_ENGAGEMENT_ANS} ans en résidence principale (famille exclue).
          </li>
        )}
        <li>
          Contreparties : loyer 15 à 45 % sous le marché, régime réel
          obligatoire, amortissements réintégrés dans la plus-value à la
          revente. Source : art. 47, loi n° 2026-103 du 19/02/2026, application
          immédiate confirmée (mars 2026).
        </li>
      </ul>
    </div>
  );
}
