"use client";

import { enregistrerFiscal } from "@/app/app/actions";
import { useGeste } from "@/components/suivi/soumission";

/** Les décisions possibles face à un avis : chacune l'éteint. */
export function Decider({
  choix,
}: {
  choix: { libelle: string; champs: Record<string, string> }[];
}) {
  const { lancer, enCours, erreur } = useGeste();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {choix.map(({ libelle, champs }, i) => (
        <button
          key={libelle}
          type="button"
          className={i === 0 ? "bouton" : "bouton-2"}
          disabled={enCours}
          onClick={() =>
            lancer(() => {
              const d = new FormData();
              for (const [k, v] of Object.entries(champs)) d.set(k, v);
              return enregistrerFiscal(d);
            })
          }
        >
          {libelle}
        </button>
      ))}
      {erreur && (
        <p role="alert" className="font-semibold text-destructive">
          {erreur}
        </p>
      )}
    </div>
  );
}
