"use client";

import { useEffect, useState } from "react";
import { enregistrerEvenement } from "@/app/app/actions";
import { Case, DateSaisie, Liste, Montant, Texte } from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import {
  estTache,
  LIBELLE_EVENEMENT,
  NATURE_DE,
  RYTHME,
} from "@/lib/calendrier";
import { ajouterJours, ecartJours } from "@/lib/dates";
import type { Evenement, TypeEvenement } from "@/lib/types";
import { cn } from "@/lib/utils";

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
  /** Départ, pour un séjour tracé à la souris. */
  fin?: string;
  type?: TypeEvenement;
}

/** Ce que le formulaire contient à l'instant, pour qui le montre ailleurs. */
export interface Apercu {
  bienId: string;
  type: TypeEvenement;
  debut: string;
  fin: string | null;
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
  suivre,
  className = "border-b border-border bg-muted px-5 py-4",
}: {
  ouverture: Ouverture;
  biens: BienCalendrier[];
  /** Noms déjà saisis, par type. */
  personnes: Partial<Record<TypeEvenement, string[]>>;
  jour: string;
  /** `date` : celle qui vient d'être enregistrée ; absente si l'on renonce. */
  fermer: (date?: string) => void;
  /** Prévenu à chaque changement ; doit être stable. */
  suivre?: (a: Apercu) => void;
  className?: string;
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
  const [fin, setFin] = useState<string | null>(
    e ? e.fin : (ouverture.fin ?? (bien.courte ? ajouterJours(debut, 1) : null))
  );
  const [menage, setMenage] = useState(bien.menageSuivi);
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    enregistrerEvenement,
    (_, form) => fermer(String(new FormData(form).get("debut")))
  );
  const sejour = type === "sejour";
  const paye = type in NATURE_DE;

  useEffect(() => {
    suivre?.({ bienId, type, debut, fin });
  }, [suivre, bienId, type, debut, fin]);

  /** Le départ suit l'arrivée : la durée ne change pas. */
  function decaler(v: string) {
    if (!e && bien.courte && v) {
      const nuits = debut && fin ? Math.max(1, ecartJours(debut, fin)) : 1;
      setFin(ajouterJours(v, nuits));
    }
    setDebut(v);
  }

  return (
    <form
      onSubmit={envoyer}
      onKeyDown={(x) => x.key === "Escape" && fermer()}
      noValidate
      aria-label={e ? "Modifier" : "Ajouter au calendrier"}
      className={cn("@container", className)}
    >
      {e && <input type="hidden" name="id" value={e.id} />}
      {biens.length === 1 && (
        <input type="hidden" name="bien_id" value={biens[0].id} />
      )}
      <div className="grid grid-cols-2 items-start gap-3 @3xl:grid-cols-[10.5rem_repeat(auto-fit,minmax(8.25rem,1fr))]">
        {biens.length > 1 && (
          <Liste
            nom="bien_id"
            libelle="Bien"
            defaut={bienId}
            onChange={(v) => {
              setBienId(v);
              const choisi = biens.find((b) => b.id === v);
              if (!choisi || e) return;
              setType(choisi.types[0][0]);
              setFin(choisi.courte && debut ? ajouterJours(debut, 1) : null);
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
          onChange={decaler}
          erreur={champs.debut}
        />
        {sejour && (
          <DateSaisie
            key={e ? "depart" : debut}
            nom="fin"
            libelle={bien.courte ? "Départ" : "Sortie"}
            defaut={fin}
            onChange={(v) => setFin(v || null)}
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
      <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-3">
        {sejour && bien.courte && !e && (
          <>
            <Case
              nom="menage_au_depart"
              libelle="Prévoir le ménage au départ"
              defaut={menage}
              onChange={setMenage}
            />
            {menage && (
              <Texte
                nom="menage_par"
                libelle="Ménage fait par"
                defaut={bien.menagePar}
                placeholder="Facultatif"
                suggestions={personnes.menage}
                className="w-56 max-w-full"
              />
            )}
          </>
        )}
        <div className="flex items-center gap-2 @3xl:ml-auto">
          <button type="button" className="bouton-2" onClick={() => fermer()}>
            Annuler
          </button>
          <button type="submit" className="bouton" disabled={enCours}>
            {e ? "Enregistrer" : "Ajouter"}
          </button>
        </div>
      </div>
      {((sejour && bien.courte) || paye) && (
        <p className="mt-2 text-[0.875rem] text-muted-foreground">
          {sejour
            ? "Prix avant commission de la plateforme, hors taxe de séjour : il va aux loyers du mois d'arrivée."
            : "Le montant payé va aux dépenses."}
        </p>
      )}
      {erreur && (
        <p role="alert" className="mt-2 font-semibold text-destructive">
          {erreur}
        </p>
      )}
    </form>
  );
}
