"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  Carte visuelle "offer card" (composant 21st.dev éponyme, adapté) :
  image 3D flottante au centre, contenu épinglé en bas à gauche, survol qui
  soulève la carte et zoome l'image. Adaptations à ce projet :
  - les images viennent de public/ (Fluent Emoji 3D, licence MIT), jamais
    d'un CDN tiers ;
  - un mode sélection en plus du mode lien :
    onSelect fourni → <button role="radio"> (choix dans un formulaire)
    href fourni     → carte-lien plein cadre (navigation)
    sinon           → carte statique ;
  - état sélectionné dans le langage ambré de la DA (même focus que les
    champs de formulaire) + pastille de coche ;
  - reduced-motion respecté, focus clavier visible.
*/

const carteVariants = cva(
  "group relative flex h-full w-full flex-col justify-end overflow-hidden rounded-xl border bg-card p-5 text-left transition-all duration-300 ease-in-out motion-reduce:transition-none",
  {
    variants: {
      variant: {
        default:
          "cursor-pointer hover:-translate-y-1 hover:scale-[1.02] hover:shadow-lg hover:shadow-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100",
        faded: "",
      },
      selected: {
        true: "border-[rgba(245,158,11,0.55)] bg-[rgba(245,158,11,0.05)] shadow-[0_0_0_3px_rgba(245,158,11,0.10)]",
        false: "border-border",
      },
    },
    compoundVariants: [
      { variant: "default", selected: false, class: "hover:border-white/20" },
    ],
    defaultVariants: { variant: "default", selected: false },
  }
);

export interface OfferCardProps extends VariantProps<typeof carteVariants> {
  /** Titre de la carte (ex. type de bien). */
  title: string;
  /** Texte descriptif court sous le titre. */
  description: string;
  /** Image flottante (PNG transparent servi depuis public/). */
  imageSrc?: string;
  /** Illustration alternative (icône, SVG…) si pas d'image. */
  illustration?: React.ReactNode;
  /** Mode lien : la carte entière navigue vers cette URL. */
  href?: string;
  /** Mode sélection : la carte devient un bouton radio. */
  onSelect?: () => void;
  className?: string;
}

function ContenuCarte({
  title,
  description,
  imageSrc,
  illustration,
  selected,
  interactif,
}: Pick<
  OfferCardProps,
  "title" | "description" | "imageSrc" | "illustration" | "selected"
> & { interactif: boolean }) {
  return (
    <>
      {selected ? (
        <span
          aria-hidden="true"
          className="absolute right-3 top-3 z-30 flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
        >
          <Check className="h-3 w-3" strokeWidth={3} />
        </span>
      ) : null}

      {/* Image flottante, centrée dans la carte, derrière le texte */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 flex items-center justify-center"
      >
        <div
          className={cn(
            "transition-transform duration-500 ease-in-out motion-reduce:transition-none",
            interactif && "group-hover:scale-110"
          )}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt=""
              width={256}
              height={256}
              className="h-36 w-36 object-contain sm:h-40 sm:w-40"
            />
          ) : (
            illustration
          )}
        </div>
      </div>

      {/* Contenu épinglé en bas à gauche */}
      <div className="relative z-20 mt-24 sm:mt-28">
        <h3 className="text-base font-semibold text-card-foreground sm:text-lg">
          {title}
        </h3>
        <p className="mt-1 text-sm font-medium leading-snug text-foreground/90">
          {description}
        </p>
      </div>
    </>
  );
}

export function OfferCard({
  className,
  variant,
  selected,
  title,
  description,
  imageSrc,
  illustration,
  href,
  onSelect,
}: OfferCardProps) {
  const classes = cn(carteVariants({ variant, selected }), className);
  const contenu = (
    <ContenuCarte
      title={title}
      description={description}
      imageSrc={imageSrc}
      illustration={illustration}
      selected={selected}
      interactif={Boolean(onSelect || href)}
    />
  );

  if (onSelect) {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={Boolean(selected)}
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
