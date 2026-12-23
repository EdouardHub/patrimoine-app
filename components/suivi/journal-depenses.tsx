"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { enregistrerDepense, supprimerDepense } from "@/app/app/actions";
import { anneeDe } from "@/lib/dates";
import { formatDateCourte, formatEuros } from "@/lib/format";
import { LIBELLE_NATURE } from "@/lib/suivi";
import { NATURES_DEPENSE, type Depense } from "@/lib/types";
import { DateSaisie, Liste, Montant, Texte } from "./champs";
import { useEnvoi, useGeste } from "./soumission";

/*
  Le journal des dépenses payées : une saisie d'une ligne, puis la liste, la
  plus récente d'abord. Sur la fiche d'un bien, `biens` n'en contient qu'un et
  la colonne disparaît.
*/

const NATURES = NATURES_DEPENSE.map((n) => [n, LIBELLE_NATURE[n]] as const);

export function JournalDepenses({
  depenses,
  biens,
  bienChoisi,
  jour,
}: {
  depenses: Depense[];
  biens: { id: string; nom: string }[];
  /** Bien présélectionné à la saisie. */
  bienChoisi?: string;
  jour: string;
}) {
  const [modifiee, setModifiee] = useState<Depense | null>(null);
  const [saisies, setSaisies] = useState(0);
  // Datée d'une autre année, la dépense n'est pas dans cette liste : on le dit.
  const [ailleurs, setAilleurs] = useState<number | null>(null);
  const { lancer, enCours: suppression, erreur: erreurSuppression } = useGeste();
  const seul = biens.length === 1;
  const noms = new Map(biens.map((b) => [b.id, b.nom]));

  return (
    <div>
      <Saisie
        // Une clé par ligne ouverte : le formulaire repart de ses valeurs.
        key={modifiee?.id ?? `nouvelle-${saisies}`}
        depense={modifiee}
        biens={biens}
        bienChoisi={bienChoisi}
        jour={jour}
        terminer={(date) => {
          setModifiee(null);
          setSaisies((n) => n + 1);
          setAilleurs(anneeDe(date) === anneeDe(jour) ? null : anneeDe(date));
        }}
        annuler={modifiee ? () => setModifiee(null) : undefined}
      />

      {ailleurs && (
        <p role="status" className="px-5 pb-4">
          Dépense enregistrée en {ailleurs}.{" "}
          <Link href={`/app/depenses?annee=${ailleurs}`} className="lien">
            Voir {ailleurs}
          </Link>
        </p>
      )}

      {erreurSuppression && (
        <p role="alert" className="px-5 py-3 font-semibold text-destructive">
          {erreurSuppression}
        </p>
      )}

      {depenses.length === 0 ? (
        <p className="border-t border-border px-5 py-5 text-muted-foreground">
          Aucune dépense enregistrée.
        </p>
      ) : (
        <ul className="border-t border-border">
          {depenses.map((d) => {
            const intitule = `${LIBELLE_NATURE[d.nature]} du ${formatDateCourte(d.date)}, ${formatEuros(d.montant)}`;
            return (
              <li
                key={d.id}
                aria-current={modifiee?.id === d.id || undefined}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 border-b border-border py-1.5 pr-2 pl-5 last:border-0 aria-[current]:bg-muted sm:grid-cols-[6.5rem_minmax(0,1fr)_auto_auto]"
              >
                <span className="text-muted-foreground tabular-nums max-sm:order-last max-sm:col-span-3 max-sm:-mt-1.5 max-sm:pb-1 max-sm:text-[0.9375rem]">
                  {formatDateCourte(d.date)}
                </span>
                <span className="min-w-0">
                  <span className="font-semibold">
                    {d.libelle ?? LIBELLE_NATURE[d.nature]}
                  </span>
                  <span className="legende block text-muted-foreground">
                    {[
                      !seul && noms.get(d.bien_id),
                      d.libelle && LIBELLE_NATURE[d.nature],
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
                <span className="text-right font-semibold whitespace-nowrap tabular-nums">
                  {formatEuros(d.montant, { decimales: 2 })}
                </span>
                <span className="flex">
                  <button
                    type="button"
                    aria-label={`Modifier : ${intitule}`}
                    title="Modifier"
                    onClick={() => setModifiee(d)}
                    className="flex size-11 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Supprimer : ${intitule}`}
                    title="Supprimer"
                    disabled={suppression}
                    onClick={() => {
                      if (window.confirm(`Supprimer « ${intitule} » ?`))
                        lancer(() => supprimerDepense(d.id));
                    }}
                    className="flex size-11 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Saisie({
  depense,
  biens,
  bienChoisi,
  jour,
  terminer,
  annuler,
}: {
  depense: Depense | null;
  biens: { id: string; nom: string }[];
  bienChoisi?: string;
  jour: string;
  terminer: (date: string) => void;
  annuler?: () => void;
}) {
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    enregistrerDepense,
    (_, form) => terminer(String(new FormData(form).get("date")))
  );
  const seul = biens.length === 1;
  return (
    <form
      onSubmit={envoyer}
      noValidate
      aria-label={depense ? "Modifier une dépense" : "Ajouter une dépense"}
      className={
        depense ? "bg-muted px-5 py-4" : "px-5 py-4"
      }
    >
      {depense && <input type="hidden" name="id" value={depense.id} />}
      {seul && <input type="hidden" name="bien_id" value={biens[0].id} />}
      <div
        className={
          seul
            ? "grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_15rem_9rem_minmax(0,1fr)]"
            : "grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_13rem_14rem_8.5rem_minmax(0,1fr)]"
        }
      >
        <DateSaisie
          nom="date"
          libelle="Payée le"
          defaut={depense?.date ?? jour}
          erreur={champs.date}
        />
        {!seul && (
          <Liste
            nom="bien_id"
            libelle="Bien"
            defaut={depense?.bien_id ?? bienChoisi}
            erreur={champs.bien_id}
            options={[["", "Choisir"], ...biens.map((b) => [b.id, b.nom] as const)]}
          />
        )}
        <Liste
          nom="nature"
          libelle="Nature"
          defaut={depense?.nature}
          erreur={champs.nature}
          options={[["", "Choisir"], ...NATURES]}
        />
        <Montant
          nom="montant"
          libelle="Montant"
          defaut={depense?.montant}
          erreur={champs.montant}
        />
        <Texte
          nom="libelle"
          libelle="Libellé"
          defaut={depense?.libelle}
          placeholder="Facultatif"
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="submit" className="bouton" disabled={enCours}>
          {!depense && <Plus aria-hidden="true" />}
          {depense ? "Enregistrer" : "Ajouter"}
        </button>
        {annuler && (
          <button type="button" className="bouton-2" onClick={annuler}>
            Annuler
          </button>
        )}
        {erreur && (
          <p role="alert" className="font-semibold text-destructive">
            {erreur}
          </p>
        )}
      </div>
    </form>
  );
}
