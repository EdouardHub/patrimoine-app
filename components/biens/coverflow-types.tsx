"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { OfferCard } from "@/components/ui/offer-card";

/*
  Sélecteur de type en "coverflow" : le bien choisi est net et grand au centre,
  ses deux voisins immédiats (un à gauche, un à droite) sont réduits, floutés et
  à peine visibles aux bords. Naviguer (flèches, clavier ←/→, ou clic sur un
  voisin) recentre un autre bien, qui devient la sélection. Cyclique.
  Aucun autre bien n'est rendu : jamais plus d'un de chaque côté.
*/

export interface CoverflowItem {
  id: string;
  titre: string;
  description: string;
  image: string;
  imageFit: "cover" | "contain";
}

// Atténuation des voisins : réglages "à peine visibles" (retour Edouard).
const COTE = {
  decalage: 70, // % de la largeur de carte dont on décale le voisin
  echelle: 0.7,
  opacite: 0.3,
  flou: 4, // px
};

export function CoverflowTypes({
  items,
  selectedId,
  onSelect,
  ariaLabel = "Type de bien",
}: {
  items: CoverflowItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
}) {
  const n = items.length;
  const centre = Math.max(
    0,
    items.findIndex((i) => i.id === selectedId)
  );
  const a = (offset: number) => items[(((centre + offset) % n) + n) % n];
  const aller = (delta: number) => onSelect(a(delta).id);

  // Rendu : voisins d'abord (dessous), centre en dernier (dessus).
  const positions: { item: CoverflowItem; role: "gauche" | "droite" | "centre" }[] =
    n <= 1
      ? [{ item: items[0], role: "centre" }]
      : [
          { item: a(-1), role: "gauche" },
          { item: a(1), role: "droite" },
          { item: a(0), role: "centre" },
        ];

  function style(role: "gauche" | "droite" | "centre"): React.CSSProperties {
    if (role === "centre") {
      return {
        transform: "translate(-50%, -50%) scale(1)",
        opacity: 1,
        zIndex: 20,
      };
    }
    const signe = role === "gauche" ? -1 : 1;
    return {
      transform: `translate(calc(-50% + ${signe * COTE.decalage}%), -50%) scale(${COTE.echelle})`,
      opacity: COTE.opacite,
      filter: `blur(${COTE.flou}px)`,
      zIndex: 10,
    };
  }

  const fleche =
    "absolute top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 text-muted-foreground backdrop-blur transition-colors hover:border-secondary/50 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70";

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          aller(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          aller(1);
        }
      }}
      className="relative select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {/* Scène : hauteur fixe = carte centrale, les voisins débordent et sont coupés. */}
      <div className="relative mx-auto h-96 overflow-hidden">
        {positions.map(({ item, role }) => (
          <div
            key={item.id}
            style={style(role)}
            className="absolute top-1/2 left-1/2 transition-all duration-300 ease-out motion-reduce:transition-none"
          >
            <OfferCard
              title={item.titre}
              description={item.description}
              imageSrc={item.image}
              imageFit={item.imageFit}
              selected={role === "centre"}
              onSelect={() => onSelect(item.id)}
              className="h-96 w-72"
            />
          </div>
        ))}

        {/* Fondus aux bords : renforce le "s'efface dans la distance". */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-16 bg-gradient-to-r from-background to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-16 bg-gradient-to-l from-background to-transparent"
        />

        {n > 1 && (
          <>
            <button
              type="button"
              onClick={() => aller(-1)}
              aria-label="Type précédent"
              className={`${fleche} left-2`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => aller(1)}
              aria-label="Type suivant"
              className={`${fleche} right-2`}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Pastilles de position (repère discret) */}
      {n > 1 && (
        <div className="mt-4 flex justify-center gap-1.5">
          {items.map((it, i) => (
            <button
              key={it.id}
              type="button"
              aria-label={`Aller à ${it.titre}`}
              onClick={() => onSelect(it.id)}
              className={`h-1.5 rounded-full transition-all ${
                i === centre
                  ? "w-5 bg-secondary"
                  : "w-1.5 bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
