"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  Rangée de cartes défilable horizontalement, avec des flèches "précédent /
  suivant" placées en HAUT À DROITE (jamais par-dessus les cartes) et des
  fondus discrets aux bords pour signaler qu'il reste des cartes à voir. Le
  swipe tactile et la navigation clavier (le focus fait défiler) restent
  disponibles : les flèches ajoutent l'affordance souris/desktop qui manquait.
  DA sombre, accent ambre au survol. Générique (types de bien, guides…).
*/

interface CarrouselCartesProps {
  children: React.ReactNode;
  /** Classe du conteneur externe (marges…). */
  className?: string;
  /** Rôle ARIA de la rangée défilable (ex. "radiogroup"). */
  role?: string;
  ariaLabel?: string;
}

export function CarrouselCartes({
  children,
  className,
  role,
  ariaLabel,
}: CarrouselCartesProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [peutGauche, setPeutGauche] = React.useState(false);
  const [peutDroite, setPeutDroite] = React.useState(false);

  const majEtat = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setPeutGauche(el.scrollLeft > 1);
    setPeutDroite(el.scrollLeft < max - 1);
  }, []);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    majEtat();
    el.addEventListener("scroll", majEtat, { passive: true });
    const ro = new ResizeObserver(majEtat);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", majEtat);
      ro.disconnect();
    };
  }, [majEtat]);

  function defiler(direction: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    // Un pas = la largeur d'une carte (+ l'écart), pour avancer bien par bien.
    const premier = el.firstElementChild as HTMLElement | null;
    const pas = premier ? premier.offsetWidth + 16 : el.clientWidth * 0.8;
    const reduit =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * pas, behavior: reduit ? "auto" : "smooth" });
  }

  const bouton =
    "flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-200 hover:border-secondary/50 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none";

  return (
    <div className={className}>
      {/* Contrôles en haut à droite : jamais par-dessus les cartes. */}
      <div className="mb-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => defiler(-1)}
          disabled={!peutGauche}
          aria-label="Voir les cartes précédentes"
          className={bouton}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => defiler(1)}
          disabled={!peutDroite}
          aria-label="Voir les cartes suivantes"
          className={bouton}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Rangée défilable + fondus aux bords */}
      <div className="relative">
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-linear-to-r from-background to-transparent transition-opacity duration-200 motion-reduce:transition-none",
            peutGauche ? "opacity-100" : "opacity-0"
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-linear-to-l from-background to-transparent transition-opacity duration-200 motion-reduce:transition-none",
            peutDroite ? "opacity-100" : "opacity-0"
          )}
        />
        <div
          ref={ref}
          role={role}
          aria-label={ariaLabel}
          className="flex snap-x gap-4 overflow-x-auto py-3 pl-1 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
