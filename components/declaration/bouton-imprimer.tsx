"use client";

import { Printer } from "lucide-react";

/** Impression du navigateur (« Enregistrer au format PDF » y est partout proposé). */
export function BoutonImprimer() {
  return (
    <button type="button" className="bouton-2 no-print" onClick={() => window.print()}>
      <Printer aria-hidden="true" />
      Imprimer ou enregistrer en PDF
    </button>
  );
}
