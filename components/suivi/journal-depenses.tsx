"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import {
  enregistrerDepense,
  grouperDepenses,
  supprimerDepense,
} from "@/app/app/actions";
import { anneeDe } from "@/lib/dates";
import { formatDateCourte, formatEuros, formatJour } from "@/lib/format";
import { LIBELLE_NATURE, parChantier, type GroupeDepenses } from "@/lib/suivi";
import {
  NATURES_CHANTIER,
  NATURES_DEPENSE,
  type Depense,
  type NatureDepense,
} from "@/lib/types";
import { DateSaisie, Liste, Montant, Texte } from "./champs";
import { useEnvoi, useGeste } from "./soumission";

/*
  Le journal des dépenses payées : une saisie, puis la liste, la plus récente
  d'abord. Des achats faits en plusieurs fois se réunissent en un chantier, qui se
  replie en une ligne et n'en fait qu'une à la déclaration. Sur la fiche d'un
  bien, `biens` n'en contient qu'un et la colonne disparaît.
*/

const NATURES = NATURES_DEPENSE.map((n) => [n, LIBELLE_NATURE[n]] as const);
const seGroupe = (n: NatureDepense | "") =>
  (NATURES_CHANTIER as readonly string[]).includes(n);

const AIDE_NATURE: Partial<Record<NatureDepense, string>> = {
  copropriete: "L'appel de fonds en entier, charges du locataire comprises.",
};

interface NomBien {
  id: string;
  nom: string;
}

/** Ce qui se garde d'une saisie à l'autre. */
type Reprise = Pick<Depense, "bien_id" | "date"> &
  Partial<Pick<Depense, "nature" | "chantier" | "fournisseur">>;

export function JournalDepenses({
  depenses,
  connues,
  biens,
  bienChoisi,
  jour,
}: {
  depenses: Depense[];
  /** Toutes années confondues : leurs chantiers et leurs entreprises sont proposés. */
  connues: Depense[];
  biens: NomBien[];
  /** Bien présélectionné à la saisie. */
  bienChoisi?: string;
  jour: string;
}) {
  const [modifiee, setModifiee] = useState<Depense | null>(null);
  const [saisies, setSaisies] = useState(0);
  const [reprise, setReprise] = useState<Reprise | null>(null);
  const [groupage, setGroupage] = useState<Groupage | null>(null);
  // Datée d'une autre année, la dépense n'est pas dans cette liste : on le dit.
  const [ailleurs, setAilleurs] = useState<number | null>(null);
  const { lancer, enCours, erreur } = useGeste();
  const seul = biens.length === 1;
  const noms = new Map(biens.map((b) => [b.id, b.nom]));
  const groupables = depenses.filter((d) => seGroupe(d.nature));

  const actions: ActionsLigne = {
    bloque: enCours,
    modifiee: modifiee?.id ?? null,
    modifier: setModifiee,
    supprimer: (d) => {
      if (window.confirm(`Supprimer « ${intituleDe(d)} » ?`))
        lancer(() => supprimerDepense(d.id));
    },
  };

  return (
    <div>
      <Saisie
        // Une clé par ligne ouverte : le formulaire repart de ses valeurs.
        key={modifiee?.id ?? `nouvelle-${saisies}`}
        depense={modifiee}
        reprise={reprise}
        connues={connues}
        biens={biens}
        bienChoisi={bienChoisi}
        jour={jour}
        terminer={(r) => {
          if (!modifiee) setReprise(r);
          setModifiee(null);
          setSaisies((n) => n + 1);
          setAilleurs(anneeDe(r.date) === anneeDe(jour) ? null : anneeDe(r.date));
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

      {erreur && (
        <p role="alert" className="px-5 py-3 font-semibold text-destructive">
          {erreur}
        </p>
      )}

      {groupage ? (
        <Regroupement
          key={groupage.nom + groupage.ids.join()}
          depart={groupage}
          depenses={groupables}
          connues={connues}
          noms={seul ? null : noms}
          fermer={() => setGroupage(null)}
        />
      ) : depenses.length === 0 ? (
        <p className="border-t border-border px-5 py-5 text-muted-foreground">
          Aucune dépense enregistrée.
        </p>
      ) : (
        <>
          {groupables.length > 1 && (
            <div className="flex justify-end border-t border-border px-3 py-1">
              <button
                type="button"
                className="flex h-11 items-center gap-2 rounded-[3px] px-2 font-semibold hover:bg-muted"
                onClick={() => setGroupage({ nom: "", ids: [] })}
              >
                <Layers aria-hidden="true" className="size-4" />
                Grouper des achats
              </button>
            </div>
          )}
          <ul className="border-t border-border">
            {parChantier(depenses).map((g) =>
              g.depenses.length > 1 ? (
                <Chantier
                  key={`${g.bienId}-${g.chantier}`}
                  g={g}
                  nomBien={seul ? null : (noms.get(g.bienId) ?? null)}
                  actions={actions}
                  renommer={() =>
                    setGroupage({
                      nom: g.chantier!,
                      ids: g.depenses.map((d) => d.id),
                    })
                  }
                  separer={() =>
                    lancer(() =>
                      grouperDepenses(
                        g.depenses.map((d) => d.id),
                        null
                      )
                    )
                  }
                />
              ) : (
                <Ligne
                  key={g.depenses[0].id}
                  d={g.depenses[0]}
                  nomBien={seul ? null : (noms.get(g.bienId) ?? null)}
                  actions={actions}
                />
              )
            )}
          </ul>
        </>
      )}
    </div>
  );
}

/* ── La liste ─────────────────────────────────────────────────────────────── */

const intituleDe = (d: Depense) =>
  `${d.libelle ?? LIBELLE_NATURE[d.nature]} du ${formatDateCourte(d.date)}, ${formatEuros(d.montant)}`;

interface ActionsLigne {
  bloque: boolean;
  modifiee: string | null;
  modifier: (d: Depense) => void;
  supprimer: (d: Depense) => void;
}

const GRILLE_LIGNE =
  "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 py-1.5 pr-2 pl-5 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto_5.5rem]";
const DATE =
  "text-muted-foreground tabular-nums max-sm:order-last max-sm:col-span-3 max-sm:-mt-1.5 max-sm:pb-1 max-sm:text-[0.9375rem]";
const BOUTON_ICONE =
  "flex size-11 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted";

function Ligne({
  d,
  nomBien,
  actions,
  dansChantier = false,
}: {
  d: Depense;
  nomBien: string | null;
  actions: ActionsLigne;
  dansChantier?: boolean;
}) {
  const intitule = intituleDe(d);
  return (
    <li
      aria-current={actions.modifiee === d.id || undefined}
      className={`${GRILLE_LIGNE} border-b border-border last:border-0 aria-[current]:bg-muted`}
    >
      <span className={DATE}>{formatDateCourte(d.date)}</span>
      <span className="min-w-0">
        <span className="font-semibold">
          {d.libelle ?? LIBELLE_NATURE[d.nature]}
        </span>
        <span className="legende block text-muted-foreground">
          {[
            nomBien,
            !dansChantier && d.chantier,
            d.libelle && !dansChantier && LIBELLE_NATURE[d.nature],
            d.fournisseur,
            d.ordures_menageres
              ? `dont ${formatEuros(d.ordures_menageres)} d'ordures ménagères`
              : null,
          ]
            .filter(Boolean)
            .join(", ")}
        </span>
      </span>
      <span className="text-right font-semibold whitespace-nowrap tabular-nums">
        {formatEuros(d.montant, { decimales: 2 })}
      </span>
      <span className="flex justify-end">
        <button
          type="button"
          aria-label={`Modifier : ${intitule}`}
          title="Modifier"
          onClick={() => actions.modifier(d)}
          className={`${BOUTON_ICONE} hover:text-foreground`}
        >
          <Pencil className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Supprimer : ${intitule}`}
          title="Supprimer"
          disabled={actions.bloque}
          onClick={() => actions.supprimer(d)}
          className={`${BOUTON_ICONE} hover:text-destructive`}
        >
          <Trash2 className="size-4" />
        </button>
      </span>
    </li>
  );
}

function Chantier({
  g,
  nomBien,
  actions,
  renommer,
  separer,
}: {
  g: GroupeDepenses;
  nomBien: string | null;
  actions: ActionsLigne;
  renommer: () => void;
  separer: () => void;
}) {
  const periode =
    g.du === g.au
      ? `le ${formatJour(g.au)}`
      : `du ${formatJour(g.du)} au ${formatJour(g.au)}`;
  return (
    <li className="border-b border-border last:border-0">
      <details className="group">
        <summary
          className={`${GRILLE_LIGNE} cursor-pointer list-none hover:bg-muted [&::-webkit-details-marker]:hidden`}
        >
          <span className={DATE}>{formatDateCourte(g.au)}</span>
          <span className="min-w-0">
            <span className="font-semibold">{g.chantier}</span>
            <span className="legende block text-muted-foreground">
              {[nomBien, `${g.depenses.length} achats ${periode}`]
                .filter(Boolean)
                .join(", ")}
            </span>
          </span>
          <span className="text-right font-semibold whitespace-nowrap tabular-nums">
            {formatEuros(g.total, { decimales: 2 })}
          </span>
          <span className="flex size-11 items-center justify-center justify-self-end text-muted-foreground">
            <ChevronDown
              aria-hidden="true"
              className="size-4 transition-transform group-open:rotate-180"
            />
          </span>
        </summary>
        <div className="border-t border-border bg-[#f8faf8]">
          <ul>
            {g.depenses.map((d) => (
              <Ligne key={d.id} d={d} nomBien={null} actions={actions} dansChantier />
            ))}
          </ul>
          <p className="flex flex-wrap gap-x-2 border-t border-border px-3 py-1">
            <button
              type="button"
              className="h-11 rounded-[3px] px-2 font-semibold hover:bg-muted"
              onClick={renommer}
            >
              Renommer ou compléter
            </button>
            <button
              type="button"
              className="h-11 rounded-[3px] px-2 font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              disabled={actions.bloque}
              onClick={separer}
            >
              Séparer les achats
            </button>
          </p>
        </div>
      </details>
    </li>
  );
}

/* ── Le regroupement ──────────────────────────────────────────────────────── */

interface Groupage {
  nom: string;
  ids: string[];
}

const chantiersDe = (depenses: Depense[], bienId: string | null) =>
  [
    ...new Set(
      depenses
        .filter((d) => d.chantier && (!bienId || d.bien_id === bienId))
        .map((d) => d.chantier!)
    ),
  ].sort((a, b) => a.localeCompare(b, "fr"));

function Regroupement({
  depart,
  depenses,
  connues,
  noms,
  fermer,
}: {
  depart: Groupage;
  depenses: Depense[];
  connues: Depense[];
  /** null : un seul bien, son nom n'apporte rien. */
  noms: Map<string, string> | null;
  fermer: () => void;
}) {
  const [choisis, setChoisis] = useState(() => new Set(depart.ids));
  const { lancer, enCours, erreur } = useGeste();
  // Un chantier est sur un bien : le premier achat coché le fixe.
  const bienId = depenses.find((d) => choisis.has(d.id))?.bien_id ?? null;
  const total = depenses
    .filter((d) => choisis.has(d.id))
    .reduce((s, d) => s + d.montant, 0);

  return (
    <form
      noValidate
      aria-label="Grouper des achats"
      className="border-t border-border"
      onSubmit={(e) => {
        e.preventDefault();
        const nom = String(new FormData(e.currentTarget).get("chantier") ?? "");
        lancer(async () => {
          // Décocher un achat du chantier de départ l'en sort.
          const sortis = depart.ids.filter((id) => !choisis.has(id));
          if (sortis.length) {
            const r = await grouperDepenses(sortis, null);
            if (!r.ok) return r;
          }
          return grouperDepenses([...choisis], nom);
        }, fermer);
      }}
    >
      <div className="flex flex-wrap items-end gap-3 bg-muted px-5 py-4">
        <Texte
          nom="chantier"
          libelle="Nom du chantier"
          defaut={depart.nom}
          placeholder="Salle de bain"
          suggestions={chantiersDe(connues, bienId)}
          className="w-72 max-w-full"
        />
        <button
          type="submit"
          className="bouton"
          disabled={enCours || choisis.size === 0}
        >
          {choisis.size
            ? `Grouper ${choisis.size} achat${choisis.size > 1 ? "s" : ""}, ${formatEuros(total)}`
            : "Cochez les achats"}
        </button>
        <button type="button" className="bouton-2" onClick={fermer}>
          Annuler
        </button>
        {erreur && (
          <p role="alert" className="w-full font-semibold text-destructive">
            {erreur}
          </p>
        )}
      </div>
      <ul>
        {depenses.map((d) => {
          const autreBien = bienId != null && d.bien_id !== bienId;
          return (
            <li key={d.id} className="border-t border-border">
              <label
                className={`grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-1.5 sm:grid-cols-[auto_6.5rem_minmax(0,1fr)_auto] ${
                  autreBien ? "opacity-50" : "cursor-pointer hover:bg-muted"
                }`}
              >
                <input
                  type="checkbox"
                  className="size-5 accent-[#0a6b53]"
                  checked={choisis.has(d.id)}
                  disabled={autreBien}
                  onChange={(e) => {
                    const suite = new Set(choisis);
                    if (e.target.checked) suite.add(d.id);
                    else suite.delete(d.id);
                    setChoisis(suite);
                  }}
                />
                <span className="text-muted-foreground tabular-nums max-sm:hidden">
                  {formatDateCourte(d.date)}
                </span>
                <span className="min-w-0">
                  <span className="font-semibold">
                    {d.libelle ?? LIBELLE_NATURE[d.nature]}
                  </span>
                  <span className="legende block text-muted-foreground">
                    <span className="sm:hidden">
                      {formatDateCourte(d.date)}
                      {noms || d.chantier || d.fournisseur ? ", " : ""}
                    </span>
                    {[
                      noms?.get(d.bien_id),
                      d.chantier && `chantier ${d.chantier}`,
                      d.fournisseur,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {formatEuros(d.montant, { decimales: 2 })}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </form>
  );
}

/* ── La saisie ────────────────────────────────────────────────────────────── */

function Saisie({
  depense,
  reprise,
  connues,
  biens,
  bienChoisi,
  jour,
  terminer,
  annuler,
}: {
  depense: Depense | null;
  /** Saisie précédente : plusieurs tickets d'un même chantier se suivent sans tout redire. */
  reprise: Reprise | null;
  connues: Depense[];
  biens: NomBien[];
  bienChoisi?: string;
  jour: string;
  terminer: (r: Reprise) => void;
  annuler?: () => void;
}) {
  const base = depense ?? reprise;
  const seul = biens.length === 1;
  const [nature, setNature] = useState<NatureDepense | "">(base?.nature ?? "");
  const [bienId, setBienId] = useState(
    seul ? biens[0].id : (base?.bien_id ?? bienChoisi ?? "")
  );
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    enregistrerDepense,
    (_, form) => {
      const d = new FormData(form);
      const lu = (n: string) => String(d.get(n) ?? "") || null;
      terminer({
        bien_id: lu("bien_id")!,
        date: lu("date")!,
        ...(seGroupe(nature) && nature
          ? { nature, chantier: lu("chantier"), fournisseur: lu("fournisseur") }
          : {}),
      });
    }
  );
  const groupe = seGroupe(nature);
  const fournisseurs = [
    ...new Set(connues.map((d) => d.fournisseur).filter((x) => x != null)),
  ].sort((a, b) => a.localeCompare(b, "fr"));

  return (
    <form
      onSubmit={envoyer}
      noValidate
      aria-label={depense ? "Modifier une dépense" : "Ajouter une dépense"}
      className={depense ? "bg-muted px-5 py-4" : "px-5 py-4"}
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
          defaut={base?.date ?? jour}
          erreur={champs.date}
        />
        {!seul && (
          <Liste
            nom="bien_id"
            libelle="Bien"
            defaut={bienId}
            onChange={setBienId}
            erreur={champs.bien_id}
            options={[["", "Choisir"], ...biens.map((b) => [b.id, b.nom] as const)]}
          />
        )}
        <Liste
          nom="nature"
          libelle="Nature"
          defaut={nature}
          onChange={(v) => setNature(v as NatureDepense | "")}
          aide={nature ? AIDE_NATURE[nature] : undefined}
          erreur={champs.nature}
          options={[["", "Choisir"], ...NATURES]}
        />
        <Montant
          nom="montant"
          libelle="Montant"
          defaut={depense?.montant}
          erreur={champs.montant}
          // Après un ajout, le ticket suivant commence par son montant.
          focus={!depense && reprise?.nature != null}
        />
        <Texte
          nom="libelle"
          libelle="Libellé"
          defaut={depense?.libelle}
          placeholder="Facultatif"
        />
      </div>
      {(groupe || nature === "gestion" || nature === "taxe_fonciere") && (
        <div className="mt-3 grid items-start gap-3 sm:grid-cols-2 lg:max-w-[46rem]">
          {nature === "taxe_fonciere" ? (
            <Montant
              nom="ordures_menageres"
              libelle="Dont ordures ménagères"
              aide="Colonne à part sur l'avis. Non déductible en location nue."
              defaut={depense?.ordures_menageres}
              erreur={champs.ordures_menageres}
            />
          ) : (
            <Texte
              nom="fournisseur"
              libelle={groupe ? "Entreprise ou magasin" : "Payé à"}
              aide={
                groupe ? "Nom et ville, demandés par la déclaration au réel." : undefined
              }
              defaut={base?.fournisseur}
              placeholder="Facultatif"
              suggestions={fournisseurs}
            />
          )}
          {groupe && (
            <Texte
              nom="chantier"
              libelle="Chantier"
              aide="Les achats du même nom font une seule ligne."
              defaut={base?.chantier}
              placeholder="Facultatif"
              suggestions={chantiersDe(connues, bienId || null)}
            />
          )}
        </div>
      )}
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
