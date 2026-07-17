"use client";

import { Printer } from "lucide-react";

/*
  Déclenche l'impression du navigateur (→ « Enregistrer au format PDF » dispo
  partout). Marqué no-print pour ne pas figurer sur le document imprimé.
*/
export function BoutonImprimer() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
    >
      <Printer className="h-4 w-4" />
      Imprimer / PDF
    </button>
  );
}
