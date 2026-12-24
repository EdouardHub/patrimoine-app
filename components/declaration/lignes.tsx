import { formatDateCourte, formatEuros, insecables } from "@/lib/format";
import type { Immeuble, LigneDeclaree } from "@/lib/declaration";
import { Defilant, Vide, Volet } from "@/components/suivi/tableau";
import { AutresLignes } from "./autres-lignes";
import { Copier } from "./copier";

/* La déclaration, ligne par ligne, à l'écran comme sur papier. */

const GRILLE =
  "grid grid-cols-[3.5rem_minmax(0,1fr)_auto_2.75rem] items-center gap-x-3 pr-2 pl-5 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto_2.75rem]";

/** Les lignes d'un formulaire. Celles qu'il calcule lui-même servent de contrôle : rien à copier. */
export function Lignes({
  lignes,
  nom,
}: {
  lignes: LigneDeclaree[];
  /** Pour les lecteurs d'écran, quand le même numéro revient d'un immeuble à l'autre. */
  nom: string;
}) {
  return (
    <ul>
      {lignes.map((l) => (
        <li
          key={l.code}
          className={`${GRILLE} min-h-12 border-b border-border py-1 last:border-0 ${
            l.calcule ? "bg-muted font-bold" : ""
          }`}
        >
          <span className="font-bold tabular-nums">{l.code}</span>
          <span className="min-w-0">
            {l.libelle}
            {l.detail && (
              <span className="legende block font-normal text-muted-foreground">
                {insecables(l.detail)}
              </span>
            )}
          </span>
          <span className="text-right font-bold whitespace-nowrap tabular-nums">
            {formatEuros(l.montant)}
          </span>
          {l.calcule ? (
            <span />
          ) : (
            <Copier
              montant={l.montant}
              quoi={`${nom}, ligne ${l.code}, ${formatEuros(l.montant)}`}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** Un immeuble de la 2044 : ce que demandent les rubriques 200, 210 à 260, 400 et 410. */
export function VoletImmeuble({
  i,
  rang,
  sur,
  annee,
}: {
  i: Immeuble;
  rang: number;
  sur: number;
  annee: number;
}) {
  return (
    <Volet
      titre={`${sur > 1 ? `Immeuble ${rang} : ` : ""}${i.nom}`}
      detail="Déclaration 2044"
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-b border-border px-5 py-3.5 lg:grid-cols-4">
        {(
          [
            [
              i.locataires.length > 1 ? "Locataires de l'année" : "Locataire",
              i.locataires.join(", "),
            ],
            ["Adresse", i.adresse],
            ["Acquis le", i.acquisLe && formatDateCourte(i.acquisLe)],
            ["Nombre de locaux", "1"],
          ] as const
        ).map(([quoi, v]) => (
          <div key={quoi} className="min-w-0">
            <dt className="legende text-muted-foreground">{quoi}</dt>
            <dd className="font-semibold">{v || <Vide />}</dd>
          </div>
        ))}
      </dl>

      <Lignes lignes={i.lignes} nom={i.nom} />

      {i.travaux.length > 0 && (
        <Rubrique
          titre="Rubrique 400, travaux des lignes 224 et 224 bis"
          colonnes={["Nature", "Entreprise", "Payé le", "Montant"]}
          rangees={i.travaux.map((t) => [
            t.nb > 1 ? `${t.nature} (${t.nb} factures)` : t.nature,
            t.entreprise,
            formatDateCourte(t.date),
            formatEuros(t.montant),
          ])}
        />
      )}
      {i.pret && (
        <Rubrique
          titre="Rubrique 410, intérêts de la ligne 250"
          colonnes={["Prêteur", "Date du prêt", "Intérêts"]}
          rangees={[
            [
              i.pret.preteur,
              i.pret.signeLe && formatDateCourte(i.pret.signeLe),
              formatEuros(i.pret.interets),
            ],
          ]}
        />
      )}
      <AutresLignes
        key={JSON.stringify(i.complements)}
        bienId={i.bienId}
        annee={annee}
        complements={i.complements}
      />
    </Volet>
  );
}

function Rubrique({
  titre,
  colonnes,
  rangees,
}: {
  titre: string;
  colonnes: string[];
  rangees: (string | null)[][];
}) {
  const montant = colonnes.length - 1;
  return (
    <div className="evite-coupure border-t border-border">
      <h3 className="px-5 pt-3 pb-1 font-bold">{titre}</h3>
      <Defilant libelle={titre}>
        <table className="tableau">
          <thead>
            <tr>
              {colonnes.map((c, k) => (
                <th key={c} scope="col" className={k === montant ? "n" : undefined}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rangees.map((r, k) => (
              <tr key={k}>
                {r.map((v, c) => (
                  <td key={c} className={c === montant ? "n font-semibold" : undefined}>
                    {v ?? <Vide />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Defilant>
    </div>
  );
}
