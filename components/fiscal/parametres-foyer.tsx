"use client";

import { useState } from "react";
import { enregistrerFiscal } from "@/app/app/actions";
import { Liste, Montant } from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import {
  NOM_CATEGORIE,
  NOM_REGIME,
  type Categorie,
} from "@/lib/moteur/regime";
import type { ChoixRegime, Profil } from "@/lib/types";

/*
  Ce que le calcul doit savoir du foyer. Deux formulaires : les questions encore
  sans réponse, posées d'après ce qui a été déposé, puis la fiche complète, pour
  corriger.
*/

const TRANCHES = [
  ["", "Non renseignée"],
  ["0", "0 %"],
  ["0.11", "11 %"],
  ["0.3", "30 %"],
  ["0.41", "41 %"],
  ["0.45", "45 %"],
] as const;

const DEPOSE: Record<Categorie, [ChoixRegime, string, string][]> = {
  foncier: [
    ["micro", "Micro-foncier", "loyers bruts portés case 4BE, rien d'autre"],
    ["reel", "Réel", "une déclaration 2044 jointe"],
    ["aucun", "Rien encore", "première déclaration à venir"],
  ],
  meuble: [
    ["micro", "Micro-BIC", "recettes portées sur la 2042 C PRO, sans liasse"],
    ["reel", "Réel", "une liasse 2031 déposée"],
    ["aucun", "Rien encore", "première déclaration à venir"],
  ],
};

export function QuestionsFiscales({
  categories,
  tranche,
}: {
  /** Catégories dont le régime manque. */
  categories: Categorie[];
  tranche: boolean;
}) {
  const [choix, setChoix] = useState<Partial<Record<Categorie, string>>>({});
  const { envoyer, enCours, erreur, champs } = useEnvoi(enregistrerFiscal);
  return (
    <form onSubmit={envoyer} noValidate className="px-5 py-5">
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        {categories.map((c) => (
          <fieldset key={c}>
            <legend className="mb-1 font-semibold">
              {NOM_CATEGORIE[c]} : ce que vous avez déposé la dernière fois
            </legend>
            {DEPOSE[c].map(([valeur, titre, piece]) => (
              <label
                key={valeur}
                className="flex min-h-11 cursor-pointer items-start gap-2.5 py-2"
              >
                <input
                  type="radio"
                  name={`regime_${c}`}
                  value={valeur}
                  onChange={() => setChoix((x) => ({ ...x, [c]: valeur }))}
                  className="mt-0.5 size-5 flex-none accent-[#0a6b53]"
                />
                <span>
                  <span className="font-semibold">{titre}</span> : {piece}
                </span>
              </label>
            ))}
            {c === "foncier" && choix[c] === "reel" && (
              <Montant
                nom="regime_foncier_depuis"
                libelle="Première année au réel"
                suffixe=""
                aide="Année des revenus. L'option engage trois ans."
                erreur={champs.regime_foncier_depuis}
                className="mt-2 max-w-60"
              />
            )}
          </fieldset>
        ))}
        {tranche && (
          <Liste
            nom="tmi"
            libelle="Taux marginal d'imposition"
            aide="Écrit tel quel sur l'avis d'impôt."
            options={TRANCHES}
            className="max-w-60"
          />
        )}
      </div>
      <p className="mt-4 text-[0.9375rem] text-muted-foreground">
        Déclarations et avis se retrouvent sur impots.gouv.fr, espace
        particulier, rubrique Documents.
      </p>
      <Envoi enCours={enCours} erreur={erreur} classe="bouton" />
    </form>
  );
}

export function ParametresFoyer({
  profil,
  categories,
}: {
  profil: Omit<Profil, "user_id">;
  /** Catégories où le foyer a des biens. */
  categories: Categorie[];
}) {
  const [enregistre, setEnregistre] = useState(false);
  const { envoyer, enCours, erreur, champs } = useEnvoi(enregistrerFiscal, () =>
    setEnregistre(true)
  );
  return (
    <form
      onSubmit={envoyer}
      onChange={() => setEnregistre(false)}
      noValidate
      className="px-5 py-5"
    >
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Liste
          nom="tmi"
          libelle="Taux marginal"
          defaut={profil.tmi == null ? "" : String(profil.tmi)}
          options={TRANCHES}
        />
        {categories.includes("foncier") && (
          <Montant
            nom="revenus_fonciers_foyer"
            libelle="Loyers nus du foyer"
            suffixe="€/an"
            aide="Si des biens ne sont pas suivis ici."
            defaut={profil.revenus_fonciers_foyer}
            erreur={champs.revenus_fonciers_foyer}
          />
        )}
        {categories.map((c) => (
          <ChampRegime
            key={c}
            categorie={c}
            defaut={profil[`regime_${c}`]}
            depuis={profil[`regime_${c}_depuis`]}
            erreur={champs[`regime_${c}_depuis`]}
          />
        ))}
      </div>
      <Envoi
        enCours={enCours}
        erreur={erreur}
        classe="bouton-2"
        message={enregistre && !enCours ? "Enregistré." : ""}
      />
    </form>
  );
}

function ChampRegime({
  categorie,
  defaut,
  depuis,
  erreur,
}: {
  categorie: Categorie;
  defaut: ChoixRegime | null;
  depuis: number | null;
  erreur?: string;
}) {
  const [choix, setChoix] = useState<string>(defaut ?? "");
  const nom = `regime_${categorie}`;
  return (
    <div className="space-y-4">
      <Liste
        nom={nom}
        libelle={NOM_CATEGORIE[categorie]}
        defaut={defaut}
        onChange={setChoix}
        options={[
          ["", "Non renseigné"],
          ["micro", NOM_REGIME[categorie].micro],
          ["reel", NOM_REGIME[categorie].reel],
          ["aucun", "Première déclaration à venir"],
        ]}
      />
      {choix === "reel" ? (
        <Montant
          nom={`${nom}_depuis`}
          libelle="Première année au réel"
          suffixe=""
          aide={
            categorie === "foncier"
              ? "L'option engage trois ans."
              : "Facultatif."
          }
          defaut={defaut === "reel" ? depuis : null}
          erreur={erreur}
        />
      ) : (
        // Retour au micro : les années d'avant restent au réel.
        choix === defaut &&
        depuis != null && (
          <input type="hidden" name={`${nom}_depuis`} value={depuis} />
        )
      )}
    </div>
  );
}

function Envoi({
  enCours,
  erreur,
  classe,
  message,
}: {
  enCours: boolean;
  erreur: string | null;
  classe: string;
  message?: string;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="submit" className={classe} disabled={enCours}>
        Enregistrer
      </button>
      {message !== undefined && (
        <p role="status" className="text-muted-foreground">
          {message}
        </p>
      )}
      {erreur && (
        <p role="alert" className="font-semibold text-destructive">
          {erreur}
        </p>
      )}
    </div>
  );
}
