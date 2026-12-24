"use client";

import { useId } from "react";
import Link from "next/link";
import { enregistrerComplements, enregistrerOrdures } from "@/app/app/actions";
import { enSaisie } from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import type { Manque } from "@/lib/declaration";
import { insecables } from "@/lib/format";

/** Ce qui manque à la déclaration, bien par bien : un montant se saisit sur place, le reste renvoie au bon écran. */
export function Manques({ manques, annee }: { manques: Manque[]; annee: number }) {
  const noms = [...new Set(manques.map((m) => m.nom))];
  return (
    <ul className="divide-y divide-border">
      {noms.map((nom) => (
        <li
          key={nom}
          className="grid gap-x-4 px-5 py-2 sm:grid-cols-[11rem_minmax(0,1fr)]"
        >
          <h3 className="pt-1.5 font-semibold sm:py-2.5">{nom}</h3>
          <ul>
            {manques
              .filter((m) => m.nom === nom)
              .map((m) => (
                <li key={m.cle}>
                  {m.saisie ? (
                    <Saisie m={m} annee={annee} />
                  ) : (
                    <Link
                      href={m.href!}
                      className="flex min-h-11 items-center py-1.5 underline decoration-border decoration-1 underline-offset-4 hover:decoration-current"
                    >
                      <span className="first-letter:uppercase">
                        {insecables(m.texte)}
                      </span>
                    </Link>
                  )}
                </li>
              ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

const AIDE = {
  ordures: "Sur l'avis de taxe foncière. 0 s'il n'y en a pas.",
  regularisation:
    "Comptes du syndic : dépenses récupérables, dépenses non déductibles et solde en votre faveur. Prérempli avec les provisions du locataire.",
};

function Saisie({ m, annee }: { m: Manque; annee: number }) {
  const s = m.saisie!;
  const id = useId();
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    s.quoi === "ordures" ? enregistrerOrdures : enregistrerComplements
  );
  const champ = s.quoi === "ordures" ? "montant" : "ligne_230";
  const probleme = champs[champ] ?? erreur;
  return (
    <form
      onSubmit={envoyer}
      noValidate
      className="grid items-center gap-x-6 gap-y-2 py-1.5 sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      {s.quoi === "ordures" ? (
        <input type="hidden" name="depense_id" value={s.depenseId} />
      ) : (
        <>
          <input type="hidden" name="bien_id" value={s.bienId} />
          <input type="hidden" name="annee" value={annee} />
          <input type="hidden" name="requis" value="oui" />
        </>
      )}
      <label htmlFor={id} className="min-w-0">
        <span className="block first-letter:uppercase">{insecables(m.texte)}</span>
        <span
          id={`${id}-aide`}
          className={`legende block ${probleme ? "font-semibold text-destructive" : "text-muted-foreground"}`}
          role={probleme ? "alert" : undefined}
        >
          {probleme ?? AIDE[s.quoi]}
        </span>
      </label>
      <span className="flex items-center gap-2">
        <span className="relative w-32">
          <input
            id={id}
            name={champ}
            inputMode="decimal"
            autoComplete="off"
            aria-describedby={`${id}-aide`}
            aria-invalid={probleme ? true : undefined}
            defaultValue={s.quoi === "regularisation" ? enSaisie(s.propose) : ""}
            className="champ-input !pr-9 tabular-nums"
          />
          <span className="legende pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
            €
          </span>
        </span>
        <button type="submit" className="bouton-2" disabled={enCours}>
          Valider
        </button>
      </span>
    </form>
  );
}
