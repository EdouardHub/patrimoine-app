import type { Metadata } from "next";
import Link from "next/link";
import { aujourdhui } from "@/lib/dates";
import { anneeDemandee, lireDossier } from "@/lib/donnees";
import { formatDate, formatEuros } from "@/lib/format";
import {
  fiscalAnnee,
  type LigneFiscale,
  type VueFoncier,
  type VueMeuble,
} from "@/lib/moteur/fiscal";
import { DERNIER_MILLESIME, MILLESIMES } from "@/lib/moteur/millesimes";
import { NOM_CATEGORIE } from "@/lib/moteur/regime";
import { Retour } from "@/components/app/en-tete";
import { BoutonImprimer } from "@/components/declaration/bouton-imprimer";
import { Case, Defilant, Volet } from "@/components/declaration/releve";

export const metadata: Metadata = {
  title: "Relevé pour la déclaration — Mes biens",
};

export default async function PageDeclaration({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string | string[] }>;
}) {
  const [{ biens, suivi, profil }, params] = await Promise.all([
    lireDossier(),
    searchParams,
  ]);
  const jour = aujourdhui();
  const demandee = anneeDemandee(params.annee, DERNIER_MILLESIME.annee);
  const annee = MILLESIMES[demandee] ? demandee : DERNIER_MILLESIME.annee;
  const fin = `${annee}-12-31`;
  const arrete = fin < jour ? fin : jour;
  const f = fiscalAnnee({
    biens,
    suivi,
    profil,
    annee,
    jour: arrete,
    m: MILLESIMES[annee],
  });
  const reprises = [
    ...(f.foncier?.lignes ?? []),
    ...(f.meuble?.lignes ?? []),
  ].filter((l) => l.repris.length > 0);
  const incertaines = (["foncier", "meuble"] as const)
    .filter((c) => {
      const choix = profil?.[`regime_${c}`];
      return f[c] && !f[c].microFerme && (!choix || choix === "aucun");
    })
    .map((c) => NOM_CATEGORIE[c].toLowerCase());
  const nonSuivis = f.foncier ? f.foncier.brutFoyer - f.foncier.loyers : 0;

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Retour href={`/app/fiscal?annee=${annee}`} libelle="Fiscal" />
        <BoutonImprimer />
      </div>

      <h1 className="titre text-[1.6rem] leading-tight">
        Relevé des revenus locatifs {annee}
      </h1>
      <p className="mt-1 max-w-[72ch] text-muted-foreground">
        À reporter sur la déclaration de {annee + 1}, d&apos;après vos
        enregistrements au {formatDate(arrete)}. Numéros de case des imprimés de
        2026
        {annee + 1 > 2026 ? `, à contrôler sur ceux de ${annee + 1}` : ""}.
      </p>

      <div className="mt-6 space-y-6">
        {!f.foncier && !f.meuble && (
          <Volet titre="Rien à déclarer d'après vos enregistrements">{null}</Volet>
        )}
        {f.foncier &&
          (f.declare.foncier === "micro" ? (
            <Volet titre="Location nue, micro-foncier" sousTitre="Formulaire 2042">
              <Case
                code="4BE"
                libelle="Recettes brutes, sans déduire l'abattement"
                montant={f.foncier.loyers}
              />
            </Volet>
          ) : (
            <ReelFoncier v={f.foncier} />
          ))}
        {f.meuble &&
          (f.declare.meuble === "micro" ? (
            <MicroBic v={f.meuble} />
          ) : (
            <ReelMeuble v={f.meuble} />
          ))}
      </div>

      {incertaines.length > 0 && (
        <p className="mt-6 max-w-[80ch] font-semibold">
          Régime non confirmé ({incertaines.join(", ")}) : ce relevé suppose le
          micro.{" "}
          <Link href={`/app/fiscal?annee=${annee}`} className="lien no-print">
            Le renseigner
          </Link>
        </p>
      )}

      <ul className="mt-6 max-w-[80ch] list-disc space-y-1.5 pl-5 text-[0.9375rem] text-muted-foreground">
        {reprises.map((l) => (
          <li key={l.bienId}>
            {`${l.nom} : ${l.repris.join(", ")} d'après la fiche, faute d'enregistrement en ${annee}. À remplacer par les montants réels.`}
          </li>
        ))}
        {arrete < fin && (
          <li>L&apos;année n&apos;est pas close : relevé provisoire.</li>
        )}
        {nonSuivis > 0 && (
          <li>
            Ajoutez les {formatEuros(nonSuivis)} de loyers nus du foyer non
            suivis ici, et leurs charges.
          </li>
        )}
        {f.foncier && (
          <li>
            Déficits fonciers antérieurs : case 4BD, à reprendre de votre
            dernière déclaration.
          </li>
        )}
        {f.exclus.map((e) => (
          <li key={e.nom}>
            {e.nom} : {e.motif}, absent de ce relevé.
          </li>
        ))}
        <li>
          Document de travail établi d&apos;après vos saisies, sans valeur de
          conseil fiscal.
        </li>
      </ul>
    </div>
  );
}

const LIGNES_2044 = ["221", "222", "223", "224", "227", "229"];

function ReelFoncier({ v }: { v: VueFoncier }) {
  const montant = (l: LigneFiscale, ligne: string) =>
    l.charges
      .filter((c) => c.ligne === ligne)
      .reduce((s, c) => s + c.montant, 0);
  const libelles: Record<string, string> = {
    "221": "Rémunérations, gestion",
    "222": "Autres frais de gestion",
    "223": "Primes d'assurance",
    "224": "Réparation, entretien, amélioration",
    "227": "Taxes foncières",
    "229": "Provisions pour charges de copropriété",
  };
  const rangees: [string, string, (l: LigneFiscale) => number, boolean?][] = [
    ["211", "Loyers bruts", (l) => l.loyers],
    ...LIGNES_2044.map(
      (n): [string, string, (l: LigneFiscale) => number] => [
        n,
        libelles[n],
        (l) => montant(l, n),
      ]
    ),
    ["250", "Intérêts et assurance d'emprunt", (l) => l.interets],
    ["", "Résultat", (l) => l.resultat, true],
  ];
  const utiles = rangees.filter(([, , f, fort]) => fort || v.lignes.some((l) => f(l)));
  return (
    <>
      <Volet
        titre="Location nue, réel"
        sousTitre="Formulaire 2044, une colonne par immeuble"
      >
        <Defilant libelle="Lignes de la déclaration 2044">
          <table className="tableau">
            <thead>
              <tr>
                <th scope="col">Ligne</th>
                <th scope="col">
                  <span className="sr-only">Intitulé</span>
                </th>
                {v.lignes.map((l) => (
                  <th key={l.bienId} scope="col" className="n !whitespace-normal">
                    {l.nom}
                  </th>
                ))}
                {v.lignes.length > 1 && (
                  <th scope="col" className="n">Total</th>
                )}
              </tr>
            </thead>
            <tbody>
              {utiles.map(([n, libelle, f, fort]) => (
                <tr key={libelle} className={fort ? "font-bold" : undefined}>
                  <td className="w-16 text-muted-foreground">{n}</td>
                  <td className="min-w-44">{libelle}</td>
                  {v.lignes.map((l) => (
                    <td key={l.bienId} className="n">
                      {f(l) ? formatEuros(f(l)) : "—"}
                    </td>
                  ))}
                  {v.lignes.length > 1 && (
                    <td className="n font-semibold">
                      {formatEuros(v.lignes.reduce((s, l) => s + f(l), 0))}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Defilant>
      </Volet>
      <Volet titre="Report sur la 2042">
        {v.deficit ? (
          <>
            {v.deficit.reportable > 0 && (
              <Case
                code="4BB"
                libelle="Déficit imputable sur les revenus fonciers"
                montant={v.deficit.reportable}
              />
            )}
            <Case
              code="4BC"
              libelle="Déficit imputable sur le revenu global"
              montant={v.deficit.imputable}
            />
          </>
        ) : (
          <Case
            code="4BA"
            libelle={
              v.amortissement
                ? `Revenus fonciers imposables, après ${formatEuros(v.amortissement)} d'amortissement bailleur privé`
                : "Revenus fonciers imposables"
            }
            montant={v.resultat}
          />
        )}
      </Volet>
    </>
  );
}

function MicroBic({ v }: { v: VueMeuble }) {
  const recettes = (types: (string | null)[]) =>
    v.lignes
      .filter((l) => types.includes(l.sousType))
      .reduce((s, l) => s + l.loyers + l.provisions, 0);
  const cases = [
    ["5NG", "Meublés de tourisme classés", recettes(["tourisme_classe"])],
    ["5NH", "Meublés de tourisme non classés", recettes(["tourisme_non_classe"])],
    ["5NI", "Autres locations meublées", recettes(["longue_duree"])],
  ] as const;
  return (
    <Volet
      titre="Location meublée, micro-BIC"
      sousTitre="Formulaire 2042 C PRO, déclarant 1. Recettes charges comprises, sans déduire l'abattement."
    >
      {cases
        .filter(([, , montant]) => montant > 0)
        .map(([code, libelle, montant]) => (
          <Case key={code} code={code} libelle={libelle} montant={montant} />
        ))}
    </Volet>
  );
}

function ReelMeuble({ v }: { v: VueMeuble }) {
  const deficit = v.resultat < 0;
  return (
    <Volet
      titre="Location meublée, réel"
      sousTitre="Liasse 2031 et 2033, puis 2042 C PRO, déclarant 1. Votre liasse fait foi."
    >
      <Case
        code={deficit ? "5NY" : "5NA"}
        libelle={deficit ? "Déficit de l'année" : "Bénéfice"}
        montant={Math.abs(v.resultat)}
      />
      <Case libelle="Amortissement utilisé" montant={v.amortissementUtilise} />
      {v.amortissementReporte > 0 && (
        <Case
          libelle="Amortissement en réserve, à suivre dans la liasse"
          montant={v.amortissementReporte}
        />
      )}
    </Volet>
  );
}
