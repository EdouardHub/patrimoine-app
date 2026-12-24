import { Vide } from "@/components/suivi/tableau";
import { formatEuros, formatPourcent } from "@/lib/format";
import type { Cote, Regime, VueFoncier, VueMeuble } from "@/lib/moteur/fiscal";
import type { Millesime } from "@/lib/moteur/millesimes";

/*
  Du loyer à l'impôt, dans un régime ou dans les deux. La comparaison ne sort que
  s'il y a un choix à faire : simulateur, première déclaration, régime qui coûte.
*/

interface Ligne {
  libelle: string;
  /** undefined : sans objet dans ce régime. null : non calculable. */
  micro?: number | null;
  reel?: number | null;
  fort?: boolean;
}

const pct = (v: number) => formatPourcent(v * 100, (v * 100) % 1 ? 1 : 0);

const impots = (
  micro: Cote,
  reel: Cote,
  ps: number,
  tmi: number | null
): Ligne[] => [
  {
    libelle: tmi == null ? "Impôt sur le revenu" : `Impôt sur le revenu, ${pct(tmi)}`,
    micro: micro.ir,
    reel: reel.ir,
  },
  { libelle: `Prélèvements sociaux, ${pct(ps)}`, micro: micro.ps, reel: reel.ps },
  { libelle: "Total", micro: micro.total, reel: reel.total, fort: true },
];

export function lignesFoncier(
  v: VueFoncier,
  m: Millesime,
  tmi: number | null
): Ligne[] {
  return [
    { libelle: "Loyers hors charges", micro: v.loyers, reel: v.loyers },
    {
      libelle: `Abattement, ${pct(m.microFoncier.abattement)}`,
      micro: v.micro.assiette - v.loyers,
    },
    { libelle: "Charges", reel: -v.charges },
    { libelle: "Intérêts et assurance du prêt", reel: -v.interets },
    ...(v.amortissement
      ? [{ libelle: "Amortissement bailleur privé", reel: -v.amortissement }]
      : []),
    {
      libelle: v.resultat < 0 ? "Revenu imposable, ou déficit" : "Revenu imposable",
      micro: v.micro.assiette,
      reel: v.resultat,
      fort: true,
    },
    ...impots(v.micro, v.reel, m.psFoncier, tmi).map((l, i) =>
      i === 0 && v.deficit
        ? { ...l, libelle: `${l.libelle} (déficit imputé sur le revenu global)` }
        : l
    ),
  ];
}

export function lignesMeuble(
  v: VueMeuble,
  m: Millesime,
  tmi: number | null,
  /** Le seul montré ; absent, les deux. */
  regime?: Regime
): Ligne[] {
  const provisions = v.recettes - v.loyers;
  return [
    {
      libelle: !provisions
        ? "Recettes"
        : regime === "micro"
          ? "Recettes, provisions comprises"
          : regime === "reel"
            ? "Recettes hors provisions"
            : "Recettes (micro : provisions comprises)",
      micro: v.recettes,
      reel: v.loyers,
    },
    {
      libelle: v.recettes
        ? `Abattement, ${pct(1 - v.micro.assiette / v.recettes)}`
        : "Abattement",
      micro: v.micro.assiette - v.recettes,
    },
    { libelle: "Charges", reel: -v.charges },
    { libelle: "Intérêts et assurance du prêt", reel: -v.interets },
    { libelle: "Amortissement utilisé", reel: -v.amortissementUtilise },
    {
      libelle: v.resultat < 0 ? "Bénéfice, ou déficit" : "Bénéfice imposable",
      micro: v.micro.assiette,
      reel: v.resultat,
      fort: true,
    },
    ...impots(v.micro, v.reel, m.psBic, tmi),
  ];
}

export function TableRegimes({
  lignes,
  regimes,
}: {
  lignes: Ligne[];
  /** Les colonnes montrées : le seul régime appliqué, ou les deux quand il y a à choisir. */
  regimes: readonly Regime[];
}) {
  const cellule = (v: number | null | undefined) =>
    v === undefined ? null : v === null ? <Vide /> : formatEuros(v);
  return (
    <table className="tableau">
      <thead className={regimes.length === 1 ? "sr-only" : undefined}>
        <tr>
          <th scope="col">
            <span className="sr-only">Poste</span>
          </th>
          {regimes.map((r) => (
            <th key={r} scope="col" className="n w-[24%]">
              {r === "micro" ? "Micro" : "Réel"}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lignes
          .filter((l) => regimes.some((r) => l[r] !== undefined))
          .map((l) => (
            <tr key={l.libelle} className={l.fort ? "font-bold" : undefined}>
              <td>{l.libelle}</td>
              {regimes.map((r) => (
                <td key={r} className="n">
                  {cellule(l[r])}
                </td>
              ))}
            </tr>
          ))}
      </tbody>
    </table>
  );
}

/** L'écart entre les deux régimes, en une phrase. Sous dix euros, il n'y en a pas. */
export function direEcart(ecart: number | null): string | null {
  if (ecart == null) return null;
  if (Math.abs(ecart) < 10) return "Les deux régimes se valent.";
  return `${ecart > 0 ? "Le réel" : "Le micro"} coûte ${formatEuros(Math.abs(ecart))} de moins.`;
}

/** `regime` : celui qui s'applique. Absent, les deux sont sous les yeux (simulateur). */
export function notesFoncier(
  v: VueFoncier,
  annee: number,
  regime?: Regime
): string[] {
  return [
    v.microFerme && `Micro fermé : ${bas(v.microFerme)}.`,
    !regime && direEcart(v.ecart),
    regime !== "micro" &&
      v.deficit &&
      [
        `Déficit : ${formatEuros(v.deficit.imputable)} sur le revenu global`,
        v.deficit.reportable > 0
          ? `, ${formatEuros(v.deficit.reportable)} reportables dix ans sur les loyers nus.`
          : ".",
        ` Le bien doit rester loué nu jusqu'au 31 décembre ${annee + 3}, sinon l'imputation est reprise.`,
      ].join(""),
  ].filter(Boolean) as string[];
}

export function notesMeuble(v: VueMeuble, regime?: Regime): string[] {
  const ecart = !regime && direEcart(v.ecart);
  const reel = regime !== "micro";
  return [
    v.microFerme && `Micro fermé : ${bas(v.microFerme)}.`,
    v.plafondDepasse &&
      `Recettes au-dessus de ${formatEuros(v.plafondDepasse)} : le micro se ferme après deux années de suite.`,
    ecart &&
      ecart +
        (v.ecart! >= 10
          ? " Les honoraires du comptable ne sont comptés que s'ils figurent dans vos dépenses."
          : ""),
    reel &&
      v.amortissementUtilise > 0 &&
      `${regime ? "Les" : "Au réel, les"} ${formatEuros(v.amortissementUtilise)} d'amortissement utilisés s'ajouteront à la plus-value en cas de revente.`,
    reel &&
      v.amortissementReporte > 0 &&
      `${formatEuros(v.amortissementReporte)} d'amortissement en réserve, sans limite de durée.`,
    reel &&
      v.deficitReportable > 0 &&
      `Déficit de ${formatEuros(v.deficitReportable)}, reportable dix ans sur les seuls revenus de location meublée.`,
    v.lmpPossible &&
      "Recettes au-dessus de 23 000 € : si elles dépassent aussi les autres revenus d'activité du foyer, vous relevez du régime professionnel (LMP), non calculé ici.",
  ].filter(Boolean) as string[];
}

/** Minuscule initiale, pour reprendre un motif au milieu d'une phrase. */
const bas = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
