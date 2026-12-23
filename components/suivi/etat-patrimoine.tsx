import { formatDateCourte, formatEuros } from "@/lib/format";
import {
  tresorerieDe,
  type BilanAnnee,
  type Situation,
  type SituationParc,
} from "@/lib/suivi";
import type { Bien } from "@/lib/types";
import { Defilant, NomBien, Vide, Volet } from "./tableau";

/*
  L'état du patrimoine et sa suite d'années. Présentation pure : l'accueil
  public s'en sert aussi, avec un dossier d'exemple.
*/

function origineValeur(s: Situation): string | null {
  if (!s.valeur) return null;
  const date = s.valeur.date ? ` ${formatDateCourte(s.valeur.date)}` : "";
  return s.valeur.origine === "achat"
    ? `prix d'achat${date}`
    : `estimée${date ? ` le${date}` : ""}`;
}

const pluriel = (n: number, un: string, plusieurs: string) =>
  n === 1 ? un : `${n} ${plusieurs}`;

/** Ce qui rend le total partiel, dit en une ligne. */
export function reserves(p: SituationParc): string | null {
  const r = [
    p.auPrixAchat > 0 &&
      pluriel(
        p.auPrixAchat,
        "un bien compté à son prix d'achat",
        "biens comptés à leur prix d'achat"
      ),
    p.sansValeur > 0 &&
      pluriel(p.sansValeur, "un bien sans valeur", "biens sans valeur"),
    p.detteInconnue > 0 &&
      pluriel(p.detteInconnue, "un prêt non chiffré", "prêts non chiffrés"),
  ].filter(Boolean) as string[];
  if (!r.length) return null;
  const t = r.join(", ");
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
}

export function EtatPatrimoine({
  lignes,
  total,
  liens = true,
}: {
  lignes: { bien: Bien; situation: Situation }[];
  total: SituationParc;
  liens?: boolean;
}) {
  const loyers = lignes.reduce(
    (s, { bien }) =>
      s + (bien.actuellement_loue ? (bien.loyer_mensuel ?? 0) : 0),
    0
  );
  return (
    <Volet
      titre={lignes.length > 1 ? `${lignes.length} biens` : "1 bien"}
      pied={reserves(total)}
    >
      {/* Mobile : une fiche par bien, les montants sous le nom. */}
      <ul className="divide-y divide-border md:hidden">
        {lignes.map(({ bien, situation: s }) => (
          <li key={bien.id} className="px-5 py-3.5">
            <NomBien
              bien={bien}
              lien={liens}
              detail={bien.actuellement_loue ? bien.ville : "Vacant"}
            />
            <dl className="mt-2.5 grid grid-cols-3 gap-x-3 tabular-nums">
              {(
                [
                  ["Valeur", s.valeur && formatEuros(s.valeur.montant)],
                  ["Reste dû", s.dette != null && formatEuros(s.dette)],
                  ["Net", s.net != null && formatEuros(s.net)],
                ] as const
              ).map(([l, v]) => (
                <div key={l}>
                  <dt className="legende text-muted-foreground">{l}</dt>
                  <dd className="font-semibold">{v || <Vide />}</dd>
                </div>
              ))}
            </dl>
            <p className="legende mt-1.5 text-muted-foreground">
              {[
                origineValeur(s),
                bien.actuellement_loue &&
                  bien.loyer_mensuel != null &&
                  `loyer ${formatEuros(bien.loyer_mensuel)}`,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </li>
        ))}
        <li className="bg-muted px-5 py-3.5">
          <p className="font-bold">Total</p>
          <dl className="mt-1.5 grid grid-cols-3 gap-x-3 font-bold tabular-nums">
            {[total.valeur, total.dette, total.net].map((v, i) => (
              <div key={i}>
                <dt className="sr-only">{["Valeur", "Reste dû", "Net"][i]}</dt>
                <dd>{formatEuros(v)}</dd>
              </div>
            ))}
          </dl>
        </li>
      </ul>

      <table className="tableau max-md:hidden [&_tbody_:is(th,td)]:align-middle">
        <thead>
          <tr>
            <th scope="col">Bien</th>
            <th scope="col" className="n">
              Valeur
            </th>
            <th scope="col" className="n">
              Capital restant dû
            </th>
            <th scope="col" className="n">
              Valeur nette
            </th>
            <th scope="col" className="n">
              Loyer mensuel
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ bien, situation: s }) => (
            <tr key={bien.id}>
              <th scope="row">
                <NomBien bien={bien} lien={liens} detail={bien.ville} />
              </th>
              <td className="n">
                {s.valeur ? (
                  <>
                    {formatEuros(s.valeur.montant)}
                    <span className="legende block text-muted-foreground">
                      {origineValeur(s)}
                    </span>
                  </>
                ) : (
                  <Vide />
                )}
              </td>
              <td className="n">
                {s.dette == null ? (
                  <Vide />
                ) : s.dette === 0 ? (
                  <span className="text-muted-foreground">0&nbsp;€</span>
                ) : (
                  formatEuros(s.dette)
                )}
              </td>
              <td className="n">
                {s.net != null ? formatEuros(s.net) : <Vide />}
              </td>
              <td className="n">
                {!bien.actuellement_loue ? (
                  <span className="text-muted-foreground">Vacant</span>
                ) : bien.loyer_mensuel != null ? (
                  formatEuros(bien.loyer_mensuel)
                ) : (
                  <Vide />
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="n">{formatEuros(total.valeur)}</td>
            <td className="n">{formatEuros(total.dette)}</td>
            <td className="n">{formatEuros(total.net)}</td>
            <td className="n">{formatEuros(loyers)}</td>
          </tr>
        </tfoot>
      </table>
    </Volet>
  );
}

export interface AnneeParc {
  annee: number;
  /** Date d'arrêté : fin d'année, ou aujourd'hui pour l'année en cours. */
  date: string;
  parc: SituationParc;
  bilans: BilanAnnee[];
}

export function AnneesParc({ annees }: { annees: AnneeParc[] }) {
  return (
    <Volet titre="Par année">
      <Defilant libelle="Patrimoine et trésorerie par année">
        <table className="tableau min-w-[46rem]">
          <thead>
            <tr>
              <th scope="col">Au</th>
              <th scope="col" className="n">
                Valeur
              </th>
              <th scope="col" className="n">
                Restant dû
              </th>
              <th scope="col" className="n">
                Net
              </th>
              <th scope="col" className="n">
                Loyers encaissés
              </th>
              <th scope="col" className="n">
                Dépenses
              </th>
              <th scope="col" className="n">
                Prêts
              </th>
              <th scope="col" className="n">
                Trésorerie
              </th>
            </tr>
          </thead>
          <tbody>
            {annees.map(({ annee, date, parc, bilans }) => {
              const t = tresorerieDe(bilans);
              return (
                <tr key={annee}>
                  <th scope="row" className="whitespace-nowrap">
                    {formatDateCourte(date)}
                  </th>
                  <td className="n">{formatEuros(parc.valeur)}</td>
                  <td className="n">{formatEuros(parc.dette)}</td>
                  <td className="n">{formatEuros(parc.net)}</td>
                  {[t?.loyers, t?.depenses, t?.prets, t?.solde].map((v, i) => (
                    <td key={i} className={i === 3 ? "n font-semibold" : "n"}>
                      {v == null ? <Vide /> : formatEuros(v)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Defilant>
    </Volet>
  );
}
