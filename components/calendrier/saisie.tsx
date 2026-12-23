"use client";

import { useState } from "react";
import { enregistrerEvenement } from "@/app/app/actions";
import { Case, DateSaisie, Liste, Montant, Texte } from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import {
  estTache,
  LIBELLE_EVENEMENT,
  NATURE_DE,
  RYTHME,
} from "@/lib/calendrier";
import { ajouterJours } from "@/lib/dates";
import type { Evenement, TypeEvenement } from "@/lib/types";

/** Ce que le formulaire sait d'un bien. */
export interface BienCalendrier {
  id: string;
  nom: string;
  courte: boolean;
  types: [TypeEvenement, string][];
  /** Dernière personne notée pour un ménage. */
  menagePar: string | null;
  /** Les ménages de ce bien sont suivis ici. */
  menageSuivi: boolean;
}

/** Ce qui est ouvert : une date libre, ou un événement à corriger. */
export interface Ouverture {
  evenement?: Evenement;
  montant?: number | null;
  bienId?: string;
  date?: string;
  type?: TypeEvenement;
}

const QUI: Record<TypeEvenement, string> = {
  sejour: "Occupant",
  menage: "Fait par",
  entretien: "Intervenant",
  achat: "Où",
  visite: "Avec",
  etat_des_lieux: "Avec",
  echeance: "Avec",
  autre: "Avec",
};
const RYTHMES = [
  ["", "Non"],
  ...Object.entries(RYTHME).map(([n, l]) => [n, l] as const),
] as const;

export function SaisieEvenement({
  ouverture,
  biens,
  personnes,
  jour,
  fermer,
}: {
  ouverture: Ouverture;
  biens: BienCalendrier[];
  /** Noms déjà saisis, par type. */
  personnes: Partial<Record<TypeEvenement, string[]>>;
  jour: string;
  /** `date` : celle qui vient d'être enregistrée ; absente si l'on renonce. */
  fermer: (date?: string) => void;
}) {
  const e = ouverture.evenement;
  const [bienId, setBienId] = useState(
    e?.bien_id ?? ouverture.bienId ?? (biens.length === 1 ? biens[0].id : "")
  );
  const bien = biens.find((b) => b.id === bienId) ?? biens[0];
  const [type, setType] = useState<TypeEvenement>(
    e?.type ?? ouverture.type ?? bien.types[0][0]
  );
  const types = bien.types.some(([t]) => t === type)
    ? bien.types
    : [...bien.types, [type, LIBELLE_EVENEMENT[type]] as [TypeEvenement, string]];
  const [debut, setDebut] = useState(e?.debut ?? ouverture.date ?? jour);
  const [menage, setMenage] = useState(bien.menageSuivi);
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    enregistrerEvenement,
    (_, form) => fermer(String(new FormData(form).get("debut")))
  );
  const sejour = type === "sejour";
  const paye = type in NATURE_DE;

  return (
    <form
      onSubmit={envoyer}
      onKeyDown={(x) => x.key === "Escape" && fermer()}
      noValidate
      aria-label={e ? "Modifier" : "Ajouter au calendrier"}
      className="border-b border-border bg-muted px-5 py-4"
    >
      {e && <input type="hidden" name="id" value={e.id} />}
      {biens.length === 1 && (
        <input type="hidden" name="bien_id" value={biens[0].id} />
      )}
      <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {biens.length > 1 && (
          <Liste
            nom="bien_id"
            libelle="Bien"
            defaut={bienId}
            onChange={(v) => {
              setBienId(v);
              const choisi = biens.find((b) => b.id === v);
              if (choisi && !e) setType(choisi.types[0][0]);
            }}
            erreur={champs.bien_id}
            options={[
              ["", "Choisir"],
              ...biens.map((b) => [b.id, b.nom] as const),
            ]}
          />
        )}
        <Liste
          key={`type-${bienId}`}
          nom="type"
          libelle="Type"
          defaut={type}
          onChange={(v) => setType(v as TypeEvenement)}
          erreur={champs.type}
          options={types}
        />
        <DateSaisie
          nom="debut"
          libelle={sejour ? (bien.courte ? "Arrivée" : "Entrée") : "Date"}
          defaut={debut}
          onChange={setDebut}
          erreur={champs.debut}
        />
        {sejour && (
          <DateSaisie
            // Le départ suit l'arrivée tant qu'il n'a pas été saisi.
            key={e ? "depart" : debut}
            nom="fin"
            libelle={bien.courte ? "Départ" : "Sortie"}
            defaut={e?.fin ?? (debut && bien.courte ? ajouterJours(debut, 1) : null)}
            erreur={champs.fin}
          />
        )}
        <Texte
          key={`qui-${type}`}
          nom="personne"
          libelle={sejour && !bien.courte ? "Locataire" : QUI[type]}
          defaut={
            e?.personne ?? (type === "menage" && !e ? bien.menagePar : null)
          }
          placeholder="Facultatif"
          suggestions={personnes[type]}
        />
        <Texte
          nom="libelle"
          libelle={sejour ? "Note" : "Objet"}
          defaut={e?.libelle}
          placeholder={type === "achat" ? "Linge, vaisselle" : "Facultatif"}
        />
        {((sejour && bien.courte) || paye) && (
          <Montant
            key={sejour ? "recu" : "paye"}
            nom="montant"
            libelle={sejour ? "Prix du séjour" : "Montant payé"}
            aide={
              sejour
                ? "Avant commission de la plateforme, hors taxe de séjour. Va aux loyers du mois d'arrivée."
                : "Va aux dépenses."
            }
            defaut={e?.type === type ? ouverture.montant : null}
            erreur={champs.montant}
          />
        )}
        {estTache(type) && type !== "visite" && type !== "etat_des_lieux" && (
          <Liste
            nom="repete_mois"
            libelle="Répéter"
            defaut={e?.repete_mois ? String(e.repete_mois) : ""}
            options={RYTHMES}
          />
        )}
      </div>
      {sejour && bien.courte && !e && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Case
            nom="menage_au_depart"
            libelle="Prévoir le ménage au départ"
            defaut={menage}
            onChange={setMenage}
          />
          {menage && (
            <Texte
              nom="menage_par"
              libelle="Fait par"
              defaut={bien.menagePar}
              placeholder="Facultatif"
              suggestions={personnes.menage}
              className="w-60 max-w-full"
            />
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="submit" className="bouton" disabled={enCours}>
          {e ? "Enregistrer" : "Ajouter"}
        </button>
        <button type="button" className="bouton-2" onClick={() => fermer()}>
          Annuler
        </button>
        {erreur && (
          <p role="alert" className="font-semibold text-destructive">
            {erreur}
          </p>
        )}
      </div>
    </form>
  );
}
