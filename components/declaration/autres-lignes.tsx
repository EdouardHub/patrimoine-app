"use client";

import { enregistrerComplements } from "@/app/app/actions";
import { Montant } from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import { Resume } from "@/components/suivi/tableau";
import type { LigneComplement } from "@/lib/types";

const CHAMPS: [LigneComplement, string, string?][] = [
  ["213", "Subventions, indemnités d'assurance", "Reçues dans l'année."],
  [
    "225",
    "Charges non récupérées",
    "Payées pour le locataire, restées dues à son départ.",
  ],
  ["226", "Indemnités d'éviction"],
  ["250", "Frais d'emprunt", "Dossier et garantie, l'année où ils sont payés."],
];

/** Les lignes rares, qu'aucun loyer ni aucune dépense ne donne. Repliées tant qu'elles sont vides. */
export function AutresLignes({
  bienId,
  annee,
  complements,
}: {
  bienId: string;
  annee: number;
  complements: Partial<Record<LigneComplement, number>>;
}) {
  const { envoyer, enCours, erreur, champs } = useEnvoi(enregistrerComplements);
  const regularisee = complements["230"] != null;
  return (
    <details className="no-print group border-t border-border">
      <Resume>Autres lignes : subvention, indemnité, frais d&apos;emprunt</Resume>
      <form
        onSubmit={envoyer}
        noValidate
        className="border-t border-border px-5 py-4"
      >
        <input type="hidden" name="bien_id" value={bienId} />
        <input type="hidden" name="annee" value={annee} />
        <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CHAMPS.map(([ligne, libelle, aide]) => (
            <Montant
              key={ligne}
              nom={`ligne_${ligne}`}
              libelle={`${ligne}. ${libelle}`}
              aide={aide}
              defaut={complements[ligne]}
              erreur={champs[`ligne_${ligne}`]}
            />
          ))}
          {/* Demandée plus haut tant qu'elle est estimée ; ici, pour la corriger. */}
          {regularisee && (
            <Montant
              nom="ligne_230"
              libelle={`230. Régularisation ${annee - 1}`}
              aide="Vide : estimée d'après les provisions du locataire."
              defaut={complements["230"]}
              erreur={champs.ligne_230}
            />
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="submit" className="bouton-2" disabled={enCours}>
            Enregistrer
          </button>
          {erreur && (
            <p role="alert" className="font-semibold text-destructive">
              {erreur}
            </p>
          )}
        </div>
      </form>
    </details>
  );
}
