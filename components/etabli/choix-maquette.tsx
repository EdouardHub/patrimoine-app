"use client";

import { surFleches } from "@/components/simulateur/champs";
import { cn } from "@/lib/utils";
import {
  MAQUETTES,
  ORDRE_MAQUETTES,
  type MaquetteId,
} from "./maquettes";
import { Socle } from "./socle";

/*
  Les cinq maquettes alignées sur le tapis, en choix exclusif : le lot retenu
  passe au jaune, sa maquette se soulève. Sur mobile la rangée défile.
*/
export function RangeeMaquettes({
  valeur,
  onChange,
  ariaLabel,
  className,
}: {
  valeur: MaquetteId;
  onChange: (id: MaquetteId) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={surFleches}
      className={cn(
        "-mx-5 flex snap-x scroll-px-5 items-end gap-2 overflow-x-auto px-5 pt-3 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-4 sm:overflow-visible sm:px-0",
        className
      )}
    >
      {ORDRE_MAQUETTES.map((id, i) => {
        const m = MAQUETTES[id];
        const elu = valeur === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={elu}
            tabIndex={elu ? 0 : -1}
            onClick={(e) => {
              onChange(id);
              e.currentTarget.scrollIntoView({
                block: "nearest",
                inline: "center",
                behavior: "smooth",
              });
            }}
            className="group w-[38vw] flex-none snap-center rounded-[3px] sm:w-auto"
          >
            <Socle
              maquette={m}
              choisi={elu}
              reserve
              rang={i}
              priorite
              tailles="(min-width: 1024px) 200px, 38vw"
              classeMaquette={cn(
                "transition-transform duration-300 ease-(--ease-pose)",
                elu ? "-translate-y-[5%]" : "group-hover:-translate-y-[5%]"
              )}
            />
            {/* Deux lignes réservées quand les colonnes sont étroites : un titre
                long ne doit pas soulever sa maquette au-dessus des autres. */}
            <span className="mt-2 flex items-start justify-center sm:max-lg:min-h-14">
              <span
                className={cn(
                  "rounded-[2px] px-2.5 py-1 leading-snug font-bold transition-colors",
                  elu ? "bg-cutter text-encre" : "text-foreground"
                )}
              >
                {m.titre}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
