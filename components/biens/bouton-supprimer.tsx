"use client";

import * as React from "react";
import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { supprimerBien } from "@/app/app/biens/actions";

function BoutonConfirmation() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center gap-2 rounded-full bg-destructive px-4 text-sm font-semibold text-white transition-colors hover:bg-red-600 disabled:opacity-60"
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      Supprimer définitivement
    </button>
  );
}

/** Suppression en deux temps : un clic arme la confirmation, jamais de suppression directe. */
export function BoutonSupprimer({ bienId }: { bienId: string }) {
  const [confirmation, setConfirmation] = useState(false);

  if (!confirmation) {
    return (
      <button
        type="button"
        onClick={() => setConfirmation(true)}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm text-muted-foreground transition-colors hover:border-destructive/40 hover:text-red-400"
      >
        <Trash2 className="h-4 w-4" />
        Supprimer
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">
        Supprimer ce bien et son historique ?
      </span>
      <form action={supprimerBien}>
        <input type="hidden" name="id" value={bienId} />
        <BoutonConfirmation />
      </form>
      <button
        type="button"
        onClick={() => setConfirmation(false)}
        className="h-10 rounded-full border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        Annuler
      </button>
    </div>
  );
}
