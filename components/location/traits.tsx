"use client";

import { useState } from "react";
import { enregistrerTraits } from "@/app/app/location/actions";
import { Liste, Montant } from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import type { TraitsLogement } from "@/lib/types";

/* Ce qui décide des pièces exigées, et où le vérifier. */

const OUI_NON = [
  ["", "Non renseigné"],
  ["oui", "Oui"],
  ["non", "Non"],
] as const;
const mot = (v: boolean | null) => (v == null ? "" : v ? "oui" : "non");

function Verifier({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="lien">
      {children}
    </a>
  );
}

export function Traits({
  bienId,
  traits: t,
  logement,
  residence,
}: {
  bienId: string;
  traits: TraitsLogement;
  logement: boolean;
  /** Résidence principale du locataire : le permis de louer ne vise qu'elle. */
  residence: boolean;
}) {
  const [gaz, setGaz] = useState(mot(t.gaz));
  const [sauve, setSauve] = useState(false);
  const { envoyer, enCours, erreur, champs } = useEnvoi(enregistrerTraits, () =>
    setSauve(true)
  );
  return (
    <form
      onSubmit={envoyer}
      onChange={() => setSauve(false)}
      noValidate
      className="px-5 py-4"
    >
      <input type="hidden" name="bien_id" value={bienId} />
      <div className="grid items-start gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {logement && (
          <>
            <Montant
              nom="annee_construction"
              libelle="Année de construction"
              suffixe=""
              defaut={t.annee_construction}
              erreur={champs.annee_construction}
            />
            <Montant
              nom="annee_electricite"
              libelle="Électricité refaite en"
              suffixe=""
              defaut={t.annee_electricite}
              erreur={champs.annee_electricite}
              aide="Vide si elle est d'origine."
            />
            <Liste nom="gaz" libelle="Gaz" options={OUI_NON} defaut={gaz} onChange={setGaz} />
            {gaz === "oui" && (
              <Montant
                nom="annee_gaz"
                libelle="Gaz refait en"
                suffixe=""
                defaut={t.annee_gaz}
                erreur={champs.annee_gaz}
                aide="Vide s'il est d'origine."
              />
            )}
          </>
        )}
        <Liste
          nom="zone_risques"
          libelle="Zone à risques"
          options={OUI_NON}
          defaut={mot(t.zone_risques)}
          aide={
            <Verifier href="https://errial.georisques.gouv.fr/">
              Vérifier l&apos;adresse sur Géorisques
            </Verifier>
          }
        />
        {logement && (
          <Liste
            nom="zone_bruit"
            libelle="Zone de bruit d'un aéroport"
            options={OUI_NON}
            defaut={mot(t.zone_bruit)}
            aide={
              <Verifier href="https://www.service-public.gouv.fr/particuliers/vosdroits/F35266">
                Vérifier le plan d&apos;exposition
              </Verifier>
            }
          />
        )}
        {residence && (
          <Liste
            nom="permis_louer"
            libelle="Permis de louer"
            options={[
              ["", "Non renseigné"],
              ["non", "Pas dans cette commune"],
              ["autorisation", "Autorisation préalable"],
              ["declaration", "Simple déclaration"],
            ]}
            defaut={t.permis_louer}
            aide="La mairie ou l'ADIL le dit."
          />
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="bouton-2" disabled={enCours}>
          Enregistrer
        </button>
        <span role="status" className="legende text-muted-foreground">
          {sauve ? "Enregistré, la liste est à jour." : ""}
        </span>
        {erreur && (
          <p role="alert" className="font-semibold text-destructive">
            {erreur}
          </p>
        )}
      </div>
    </form>
  );
}
