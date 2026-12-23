"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { enregistrerValeur, supprimerValeur } from "@/app/app/actions";
import { formatDateCourte, formatEuros } from "@/lib/format";
import { LIBELLE_ORIGINE } from "@/lib/suivi";
import { ORIGINES_VALEUR, type Valeur } from "@/lib/types";
import { DateSaisie, Liste, Montant } from "./champs";
import { useEnvoi, useGeste } from "./soumission";

/** Sur téléphone, l'origine passe sous la date : la ligne tient dans la feuille. */
function SousDate({ children }: { children: React.ReactNode }) {
  return <span className="block text-foreground sm:hidden">{children}</span>;
}

/** Les estimations d'un bien, datées et sourcées, et la saisie de la suivante. */
export function ValeursBien({
  bienId,
  valeurs,
  achat,
  jour,
}: {
  bienId: string;
  valeurs: Valeur[];
  achat: { date: string | null; montant: number; libelle: string } | null;
  jour: string;
}) {
  const [saisies, setSaisies] = useState(0);
  const { envoyer, enCours, erreur, champs } = useEnvoi(enregistrerValeur, () =>
    setSaisies((n) => n + 1)
  );
  const geste = useGeste();
  const recentes = [...valeurs].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <table className="tableau">
        <thead className="sr-only">
          <tr>
            <th scope="col">Date</th>
            <th scope="col" className="max-sm:hidden">
              Origine
            </th>
            <th scope="col">Valeur</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {recentes.map((v) => (
            <tr key={v.id}>
              <td className="whitespace-nowrap text-muted-foreground sm:w-28">
                {formatDateCourte(v.date)}
                <SousDate>{LIBELLE_ORIGINE[v.origine]}</SousDate>
              </td>
              <td className="max-sm:hidden">{LIBELLE_ORIGINE[v.origine]}</td>
              <td className="n font-semibold">{formatEuros(v.montant)}</td>
              <td className="w-[3.25rem] !p-0 !pr-2 !align-middle">
                <button
                  type="button"
                  aria-label={`Supprimer l'estimation du ${formatDateCourte(v.date)}`}
                  title="Supprimer"
                  disabled={geste.enCours}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Supprimer l'estimation du ${formatDateCourte(v.date)} ?`
                      )
                    )
                      geste.lancer(() => supprimerValeur(v.id));
                  }}
                  className="flex size-11 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </td>
            </tr>
          ))}
          {achat && (
            <tr>
              <td className="whitespace-nowrap text-muted-foreground sm:w-28">
                {achat.date ? formatDateCourte(achat.date) : "—"}
                <SousDate>{achat.libelle}</SousDate>
              </td>
              <td className="max-sm:hidden">{achat.libelle}</td>
              <td className="n font-semibold">{formatEuros(achat.montant)}</td>
              <td className="w-[3.25rem] !p-0 !pr-2 !align-middle" />
            </tr>
          )}
          {!achat && recentes.length === 0 && (
            <tr>
              <td colSpan={4} className="text-muted-foreground">
                Aucune valeur connue.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <form
        key={saisies}
        onSubmit={envoyer}
        noValidate
        aria-label="Ajouter une estimation"
        className="border-t border-border px-5 py-4"
      >
        <input type="hidden" name="bien_id" value={bienId} />
        <div className="grid items-start gap-3 sm:grid-cols-3">
          <DateSaisie
            nom="date"
            libelle="Estimée le"
            defaut={jour}
            max={jour}
            erreur={champs.date}
          />
          <Montant nom="montant" libelle="Valeur" erreur={champs.montant} />
          <Liste
            nom="origine"
            libelle="Origine"
            defaut="personnelle"
            options={ORIGINES_VALEUR.map((o) => [o, LIBELLE_ORIGINE[o]] as const)}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" className="bouton-2" disabled={enCours}>
            Ajouter cette estimation
          </button>
          {(erreur ?? geste.erreur) && (
            <p role="alert" className="font-semibold text-destructive">
              {erreur ?? geste.erreur}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
