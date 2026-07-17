"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  Carte de choix orientée image : grande image en haut (elle occupe la majorité
  de la carte), titre + description dans une bande dessous, SANS recouvrement.
  Les visuels sont hétérogènes (icônes 3D à fond transparent pour le
  stationnement, rendus paysage à fond gris pour les logements), d'où `imageFit` :
  - "contain" : icône entière, centrée sur un fond discret (parking, garage, box) ;
  - "cover"   : le rendu remplit la zone bord à bord (appartement, meublé).
  Modes : onSelect → <button role="radio"> ; href → carte-lien ; sinon statique.
  Sélection en ambré (même langage que les champs de formulaire), focus clavier
  visible, `prefers-reduced-motion` respecté.
*/

export interface OfferCardProps {
  title: string;
  description: string;
  imageSrc?: string;
  imageFit?: "cover" | "contain";
  selected?: boolean;
  href?: string;
  onSelect?: () => void;
  className?: string;
}

function ContenuCarte({
  title,
  description,
  imageSrc,
  imageFit = "cover",
  selected,
  interactif,
}: Pick<
  OfferCardProps,
  "title" | "description" | "imageSrc" | "imageFit" | "selected"
> & { interactif: boolean }) {
  return (
    <>
      {/* Zone image : haut de la carte, pleine largeur (dominante visuelle) */}
      <div className="relative h-64 w-full shrink-0 overflow-hidden bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.07),transparent_70%)]">
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt=""
            className={cn(
              "h-full w-full transition-transform duration-500 ease-in-out motion-reduce:transition-none",
              imageFit === "contain" ? "object-contain p-3" : "object-cover",
              interactif && "group-hover:scale-[1.06]"
            )}
          />
        ) : null}
        {/* Fondu vers la bande texte : unifie fonds clairs (rendus) et sombres (icônes) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card to-transparent"
        />
        {selected ? (
          <span
            aria-hidden="true"
            className="absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-md"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
        ) : null}
      </div>

      {/* Bande texte, sous l'image */}
      <div className="flex flex-1 flex-col justify-start p-4">
        <h3 className="text-base font-semibold text-card-foreground">{title}</h3>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">
          {description}
        </p>
      </div>
    </>
  );
}

export function OfferCard({
  className,
  selected = false,
  title,
  description,
  imageSrc,
  imageFit,
  href,
  onSelect,
}: OfferCardProps) {
  const interactif = Boolean(onSelect || href);
  const classes = cn(
    "group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-all duration-300 ease-in-out motion-reduce:transition-none",
    selected
      ? "border-[rgba(245,158,11,0.55)] shadow-[0_0_0_3px_rgba(245,158,11,0.10)]"
      : "border-border",
    interactif &&
      "cursor-pointer hover:-translate-y-1 hover:shadow-lg hover:shadow-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:hover:translate-y-0",
    interactif && !selected && "hover:border-white/20",
    className
  );

  const contenu = (
    <ContenuCarte
      title={title}
      description={description}
      imageSrc={imageSrc}
      imageFit={imageFit}
      selected={selected}
      interactif={interactif}
    />
  );

  if (onSelect) {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={classes}
      >
        {contenu}
      </button>
    );
  }

  return (
    <div className={classes}>
      {href ? (
        <a href={href} className="absolute inset-0 z-10" aria-label={title}>
          <span className="sr-only">Voir {title}</span>
        </a>
      ) : null}
      {contenu}
    </div>
  );
}
