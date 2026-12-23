"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Volet } from "@/components/suivi/tableau";
import type { Entree, Occupation } from "@/lib/calendrier";
import { formatDate } from "@/lib/format";
import type { TypeEvenement } from "@/lib/types";
import { ListeEntrees } from "./entrees";
import { GrilleMois } from "./grille";
import {
  SaisieEvenement,
  type BienCalendrier,
  type Ouverture,
} from "./saisie";

/*
  Un calendrier, trois allures : la grille du mois pour la courte durée, douze
  mois en frise pour un bail, une ligne par bien pour tout le parc. La saisie et
  la liste sont les mêmes partout.
*/

export function Calendrier({
  titre,
  detail,
  periode,
  biens,
  personnes,
  entrees,
  du,
  au,
  jour,
  grille,
  vide,
  children,
}: {
  titre: string;
  detail?: React.ReactNode;
  /** Navigation d'une période à l'autre. */
  periode: React.ReactNode;
  biens: BienCalendrier[];
  personnes: Partial<Record<TypeEvenement, string[]>>;
  entrees: Entree[];
  du: string;
  au: string;
  jour: string;
  /** Courte durée : les jours du mois se cliquent. */
  grille?: { mois: string; occupations: Occupation[] };
  vide: string;
  /** Une frise, à défaut de grille. */
  children?: React.ReactNode;
}) {
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);
  // Chaque ouverture remonte le formulaire avec ses propres valeurs.
  const [rang, setRang] = useState(0);
  const [ailleurs, setAilleurs] = useState<string | null>(null);
  const zone = useRef<HTMLDivElement>(null);

  function ouvrir(o: Ouverture) {
    setAilleurs(null);
    setOuverture(o);
    setRang((n) => n + 1);
    requestAnimationFrame(() => {
      zone.current?.scrollIntoView({ block: "nearest" });
      zone.current
        ?.querySelector<HTMLElement>("select, input:not([type=hidden])")
        ?.focus({ preventScroll: true });
    });
  }

  const defaut = jour >= du && jour <= au ? jour : du;
  return (
    <Volet
      id="calendrier"
      titre={titre}
      detail={detail}
      action={
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-between">
          {periode}
          <button
            type="button"
            className="bouton-2 max-sm:px-3"
            onClick={() => ouvrir({ date: defaut })}
          >
            <Plus aria-hidden="true" />
            Ajouter
          </button>
        </div>
      }
    >
      <div ref={zone} className="scroll-my-24">
        {ouverture && (
          <SaisieEvenement
            key={rang}
            ouverture={ouverture}
            biens={biens}
            personnes={personnes}
            jour={jour}
            fermer={(date) => {
              setOuverture(null);
              setAilleurs(date && (date < du || date > au) ? date : null);
            }}
          />
        )}
        {ailleurs && (
          <p role="status" className="border-b border-border px-5 py-3">
            Enregistré au {formatDate(ailleurs)}, hors de la période affichée.
          </p>
        )}
      </div>
      {grille && (
        <GrilleMois
          {...grille}
          jour={jour}
          entrees={entrees}
          choisir={(date, occupe) =>
            ouvrir({ date, type: occupe ? "menage" : "sejour" })
          }
        />
      )}
      {children}
      <div className="border-t border-border">
        <ListeEntrees
          entrees={entrees}
          jour={jour}
          enCours={jour >= du && jour <= au}
          parMois={du.slice(0, 7) !== au.slice(0, 7)}
          noms={
            biens.length > 1 ? new Map(biens.map((b) => [b.id, b.nom])) : undefined
          }
          modifier={(e) =>
            ouvrir({ evenement: e.evenement!, montant: e.montant })
          }
          vide={vide}
        />
      </div>
    </Volet>
  );
}
