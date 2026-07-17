"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

/*
  Toast de confirmation minimal, sans dépendance. Les actions qui NAVIGUENT
  (enregistrer un bien, supprimer) ajoutent `?toast=<code>` à leur destination.
  Le message est dérivé du param au rendu (pas d'état) ; un effet retire le param
  après 3,5 s → le toast se ferme de lui-même. Les formulaires qui restent sur
  place (foyer, simulations) ont déjà leur confirmation inline.
*/

const MESSAGES: Record<string, string> = {
  "bien-enregistre": "Bien enregistré.",
  "bien-supprime": "Bien supprimé.",
};

export function Toaster() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const code = params.get("toast");
  const message = code ? (MESSAGES[code] ?? null) : null;

  // Effet purement « nettoyage d'URL » : après un délai, on retire le param,
  // ce qui fait disparaître le toast (dérivé du param). Aucun setState.
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => {
      const sp = new URLSearchParams(window.location.search);
      sp.delete("toast");
      const q = sp.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    }, 3500);
    return () => clearTimeout(t);
  }, [message, pathname, router]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-24 left-1/2 z-50 -translate-x-1/2 md:bottom-6"
    >
      <div className="flex items-center gap-2.5 rounded-lg border border-success/30 bg-card px-4 py-3 text-sm font-medium shadow-lg shadow-black/40">
        <CheckCircle2 className="h-4 w-4 text-success" />
        {message}
      </div>
    </div>
  );
}
