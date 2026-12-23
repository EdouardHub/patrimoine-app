"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

/** Une lecture a échoué : on le dit, plutôt que d'afficher un compte vide. */
export default function ErreurApp({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="max-w-[40rem] pt-[12vh]" role="alert">
      <h1 className="titre text-[1.6rem] leading-tight">
        Vos biens n&apos;ont pas pu être chargés.
      </h1>
      <p className="mt-3 text-muted-foreground">
        La base de données n&apos;a pas répondu. Vos données ne sont pas
        perdues : réessayez dans un instant.
      </p>
      <div className="mt-6">
        <button
          type="button"
          className="bouton"
          onClick={() => unstable_retry()}
        >
          <RotateCcw aria-hidden="true" />
          Réessayer
        </button>
      </div>
    </div>
  );
}
