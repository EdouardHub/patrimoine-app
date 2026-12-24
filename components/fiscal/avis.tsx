import { Resume, Volet } from "@/components/suivi/tableau";
import { formatEuros, insecables } from "@/lib/format";
import type { Regime } from "@/lib/moteur/fiscal";
import {
  NOM_CATEGORIE,
  NOM_REGIME,
  type AvisRegime,
  type Categorie,
} from "@/lib/moteur/regime";
import { Decider } from "./decider";

/*
  L'avis ne sort que s'il y a quelque chose à décider : combien, quoi faire,
  avant quand. Répondre le fait disparaître.
*/

type AvisActif = Extract<AvisRegime, { cas: "a_revoir" | "impose" | "a_choisir" }>;

/** Vrai quand l'avis appelle une décision. */
export function appelleDecision(a: AvisRegime | null): a is AvisActif {
  return (
    a?.cas === "a_revoir" ||
    a?.cas === "impose" ||
    (a?.cas === "a_choisir" && a.conseil !== null)
  );
}

/** Ce que coûte le régime actuel, en titre et en précision. */
export function direCout(
  categorie: Categorie,
  { vers, ecart, effet, surTroisAns }: Extract<AvisRegime, { cas: "a_revoir" }>,
  annee: number
): { titre: string; detail: string } {
  const base =
    effet > annee ? `par an, sur la base de ${annee}` : `sur ${annee}`;
  return {
    titre: `${NOM_CATEGORIE[categorie]} : ${vers === "reel" ? "le réel" : "le micro"} coûterait moins`,
    detail:
      `${formatEuros(ecart)} de moins ${base}` +
      (surTroisAns != null
        ? `, ${formatEuros(surTroisAns)} sur les trois ans d'engagement, hors travaux exceptionnels.`
        : "."),
  };
}

export function VoletAvis({
  categorie,
  avis,
  annee,
  depuisInconnu,
  comparaison,
}: {
  categorie: Categorie;
  avis: AvisActif;
  annee: number;
  /** Location nue au réel, première année non renseignée. */
  depuisInconnu: boolean;
  /** Les deux calculs, à déplier. */
  comparaison: React.ReactNode;
}) {
  const nom = NOM_CATEGORIE[categorie];
  const noms = NOM_REGIME[categorie];
  const champ = `regime_${categorie}`;
  const nomme = (r: Regime) => (r === "reel" ? "réel" : noms.micro.replace("M", "m"));
  const passer = (r: Regime, depuis: number | null) => ({
    libelle: `Je passe au ${nomme(r)}`,
    champs: { [champ]: r, [`${champ}_depuis`]: depuis == null ? "" : String(depuis) },
  });

  if (avis.cas === "impose") {
    return (
      <Volet
        titre={`${nom} : le micro est fermé`}
        detail={`${avis.motif}.`}
        className="no-print"
      >
        <Corps
          points={[
            [
              "À déposer",
              categorie === "foncier"
                ? `Une déclaration 2044 pour les revenus ${annee}.`
                : `Une liasse 2031 pour les revenus ${annee}.`,
            ],
          ]}
        >
          <Decider choix={[passer("reel", annee)]} />
        </Corps>
      </Volet>
    );
  }

  if (avis.cas === "a_choisir") {
    const conseil = avis.conseil!;
    const ecart = Math.abs(avis.ecart!);
    const autre: Regime = conseil === "reel" ? "micro" : "reel";
    const moinsCher = (avis.ecart! > 0 ? "reel" : "micro") === conseil;
    return (
      <Volet
        titre={`${nom} : régime à choisir`}
        className="no-print"
        detail={
          ecart < 10
            ? "Les deux se valent cette année ; le micro demande moins de travail."
            : moinsCher
              ? `${noms[conseil]} : ${formatEuros(ecart)} de moins sur ${annee}.`
              : `Le réel ne ferait gagner que ${formatEuros(ecart)} sur ${annee}, ${
                  categorie === "foncier"
                    ? "pour trois ans d'engagement"
                    : "avant les frais d'une liasse"
                }.`
        }
      >
        <Corps points={demarche(categorie, conseil, annee, annee, false)}>
          <Decider
            choix={[conseil, autre].map((r) => ({
              libelle: `Je retiens le ${nomme(r)}`,
              champs: passer(r, r === "reel" ? annee : null).champs,
            }))}
          />
        </Corps>
        {comparaison}
      </Volet>
    );
  }

  const { vers, effet } = avis;
  const actuel: Regime = vers === "reel" ? "micro" : "reel";
  return (
    <Volet {...direCout(categorie, avis, annee)} className="no-print">
      <Corps points={demarche(categorie, vers, annee, effet, depuisInconnu)}>
        <Decider
          choix={[
            passer(vers, effet),
            {
              libelle: `Je garde le ${nomme(actuel)}`,
              champs: { [`${champ}_garde`]: String(annee) },
            },
          ]}
        />
      </Corps>
      {comparaison}
    </Volet>
  );
}

function Corps({
  points,
  children,
}: {
  points: [string, string][];
  children: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4">
      <dl className="grid max-w-[76ch] gap-x-6 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
        {points.map(([quoi, texte]) => (
          <div key={quoi} className="contents">
            <dt className="font-semibold max-sm:-mb-2">{quoi}</dt>
            <dd>{insecables(texte)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** Le changement en pratique : pièce, délai, durée. Sources dans lib/moteur/regime.ts. */
function demarche(
  categorie: Categorie,
  vers: Regime,
  annee: number,
  effet: number,
  depuisInconnu: boolean
): [string, string][] {
  const printemps = `printemps ${annee + 1}`;
  if (categorie === "foncier") {
    return vers === "reel"
      ? [
          ["Démarche", "Joindre une 2044 à la déclaration de revenus. Elle vaut option, sans autre formalité."],
          ["Quand", `Déclaration du ${printemps}, pour les revenus ${annee}.`],
          ["Durée", `Trois ans fermes, revenus ${annee} à ${annee + 2}. Retour au micro libre ensuite.`],
        ]
      : [
          ["Démarche", "Porter les loyers bruts case 4BE de la 2042, sans 2044."],
          ["Quand", `Déclaration du ${printemps}, pour les revenus ${annee}.`],
          ...(depuisInconnu
            ? ([
                ["À vérifier", "L'option pour le réel engage trois ans, et sa première année n'est pas renseignée."],
              ] as [string, string][])
            : []),
        ];
  }
  if (vers === "micro") {
    return [
      ...((effet > annee
        ? [
            ["Démarche", "Renoncer par écrit au réel, auprès du service des impôts des entreprises."],
            ["Quand", `Avant la date limite de la liasse, début mai ${annee + 1}, pour les revenus ${effet}. Les revenus ${annee} restent au réel.`],
          ]
        : [
            ["Démarche", "Porter les recettes sur la 2042 C PRO, sans liasse."],
            ["Quand", `Déclaration du ${printemps}, pour les revenus ${annee}.`],
          ]) as [string, string][]),
    ];
  }
  return [
    ["Démarche", "Opter par écrit auprès du service des impôts des entreprises, puis déposer une liasse 2031 chaque année."],
    [
      "Quand",
      effet > annee
        ? `Avant la date limite de la déclaration du ${printemps}, pour les revenus ${effet}. Les revenus ${annee} restent au micro.`
        : `Première année d'activité : avant la date limite de la liasse, début mai ${annee + 1}, pour les revenus ${annee}.`,
    ],
    ["Durée", "Un an, reconduit tacitement."],
    [
      "À savoir",
      "Honoraires comptables non déduits s'ils ne sont pas dans vos dépenses. La loi de finances pour 2027, pas encore publiée, plafonne l'amortissement : l'écart sera à recalculer.",
    ],
  ];
}

export function Comparaison({ children }: { children: React.ReactNode }) {
  return (
    <details className="group border-t border-border">
      <Resume>Les deux calculs</Resume>
      <div className="border-t border-border">{children}</div>
    </details>
  );
}
