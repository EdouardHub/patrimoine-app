"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Met le montant dans le presse-papiers, comme le formulaire l'attend : sans espace ni signe. */
export function Copier({ montant, quoi }: { montant: number; quoi: string }) {
  const [copie, setCopie] = useState(false);
  const Icone = copie ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={copie ? `${quoi}, copié` : `Copier : ${quoi}`}
      title={copie ? "Copié" : "Copier"}
      onClick={() =>
        // Refusé par le navigateur : l'icône ne change pas, le montant reste lisible.
        navigator.clipboard
          ?.writeText(String(Math.abs(montant)))
          .then(() => setCopie(true))
          .catch(() => setCopie(false))
      }
      onBlur={() => setCopie(false)}
      className="no-print flex size-11 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <Icone aria-hidden="true" className="size-4" />
    </button>
  );
}
