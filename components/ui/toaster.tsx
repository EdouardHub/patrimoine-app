"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";

/*
  Confirmation après une action qui NAVIGUE (enregistrer un bien, supprimer) :
  l'action ajoute `?toast=<code>` à sa destination ; on affiche le message puis
  on retire le paramètre, pour qu'un rechargement ne le répète pas. Les
  formulaires qui restent sur place ont leur confirmation à côté du bouton.
*/

const MESSAGES: Record<string, string> = {
  "bien-enregistre": "Bien enregistré",
  "bien-supprime": "Bien supprimé",
  "bail-reporte": "Bail reporté sur la fiche",
};

export function Toaster() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const code = params.get("toast");
  const message = code ? (MESSAGES[code] ?? null) : null;

  useEffect(() => {
    if (!message) return;
    // `id` : le double montage du mode strict ne crée qu'un message.
    toast.success(message, { id: "navigation" });
    const sp = new URLSearchParams(window.location.search);
    sp.delete("toast");
    const q = sp.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  }, [message, pathname, router]);

  return (
    // Hors du flux : avant de se fixer à la fenêtre, la pile du kit occupait
    // 360 px à côté du contenu et le faisait sauter au chargement.
    <div className="no-print fixed top-0 left-0 size-0">
      <GlassToaster
        gather={false}
        labels={{ less: "Réduire", clear: "Tout effacer" }}
      />
    </div>
  );
}
