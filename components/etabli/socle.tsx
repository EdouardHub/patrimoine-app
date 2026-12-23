import Image from "next/image";
import { cn } from "@/lib/utils";
import { ISO, type Maquette } from "./maquettes";

/*
  Un lot imprimé sur le tapis (losange isométrique) et la maquette posée dessus.
  La boîte du composant est le losange ; la maquette dépasse vers le haut, sauf
  si `reserve` ajoute la place qu'elle occupe au-dessus du lot.
*/

/** Largeur de la maquette, en fraction de la largeur du lot. */
const EMPRISE = 0.76;

/** Ce que la maquette dépasse au-dessus du lot, en fraction de la largeur du lot. */
export function depassement(m: Maquette): number {
  const hauteur = EMPRISE * (m.h / m.l);
  const pied = ISO / 2 + (EMPRISE * ISO) / 2;
  return Math.max(0, hauteur - pied);
}

export function Lot({
  legende,
  choisi = false,
  vide = false,
  className,
}: {
  legende?: string;
  choisi?: boolean;
  vide?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="-1 -1 202 117.47"
      aria-hidden="true"
      className={cn("absolute inset-0 h-full w-full overflow-visible", className)}
    >
      <path
        d="M100 0 200 57.735 100 115.47 0 57.735Z"
        className="transition-[fill,stroke] duration-300"
        fill={
          choisi
            ? "var(--cutter)"
            : vide
              ? "rgb(255 217 31 / 0.05)"
              : "rgb(214 245 220 / 0.13)"
        }
        stroke={choisi || vide ? "var(--cutter)" : "var(--trait)"}
        strokeOpacity={choisi || vide ? 1 : 0.7}
        strokeWidth={vide ? 1.1 : 0.9}
        strokeDasharray={vide ? "5 3.5" : undefined}
        strokeLinejoin="round"
      />
      {!vide && (
        <path
          d="M100 5 191.3 57.735 100 110.47 8.7 57.735Z"
          fill="none"
          stroke={choisi ? "var(--encre)" : "var(--trait)"}
          strokeOpacity={choisi ? 0.35 : 0.3}
          strokeWidth={0.6}
        />
      )}
      {legende && (
        // Écrit à plat sur le tapis, le long de l'arête avant gauche.
        <text
          transform="matrix(.866 .5 -.866 .5 21 63.2)"
          fontSize="8.6"
          fontWeight="600"
          fill={choisi ? "var(--encre)" : "var(--trait)"}
          fillOpacity={choisi ? 0.9 : 0.95}
          style={{ fontStretch: "78%" }}
        >
          {legende}
        </text>
      )}
    </svg>
  );
}

export function Socle({
  maquette,
  legende,
  choisi = false,
  reserve = false,
  rang = 0,
  anime = true,
  priorite = false,
  tailles = "(min-width: 1024px) 340px, 50vw",
  className,
  classeMaquette,
}: {
  maquette: Maquette;
  /** Imprimé le long de l'arête du lot. */
  legende?: string;
  choisi?: boolean;
  /** Réserve la hauteur de la maquette au-dessus du lot. */
  reserve?: boolean;
  /** Rang dans la séquence de pose. */
  rang?: number;
  anime?: boolean;
  priorite?: boolean;
  tailles?: string;
  className?: string;
  classeMaquette?: string;
}) {
  const pied = 0.5 + EMPRISE / 2; // en fraction de la hauteur du losange
  return (
    <div
      className={cn("relative w-full", className)}
      style={{ "--i": rang } as React.CSSProperties}
    >
      {/* Un bloc à part : en pourcentage, une marge interne posée sur la boîte
          elle-même se calculerait sur son parent, pas sur sa largeur. */}
      {reserve && (
        <div style={{ paddingTop: `${depassement(maquette) * 100}%` }} />
      )}
      <div className="relative w-full" style={{ aspectRatio: `1 / ${ISO}` }}>
        <Lot legende={legende} choisi={choisi} />
        <svg
          viewBox="0 0 200 115.47"
          aria-hidden="true"
          className={cn(
            "absolute inset-0 h-full w-full overflow-visible blur-[5px]",
            anime && "pose-ombre"
          )}
        >
          <path
            d="M112 22 184 63.5 118 101.5 30 60Z"
            fill="#022a20"
            fillOpacity=".5"
          />
        </svg>
        <div
          className={cn("absolute", classeMaquette)}
          style={{
            width: `${EMPRISE * 100}%`,
            left: `${(0.5 - EMPRISE * maquette.axe) * 100}%`,
            bottom: `${(1 - pied) * 100}%`,
          }}
        >
          <Image
            src={maquette.src}
            alt=""
            width={maquette.l}
            height={maquette.h}
            sizes={tailles}
            priority={priorite}
            draggable={false}
            className={cn("block h-auto w-full select-none", anime && "pose")}
          />
        </div>
      </div>
    </div>
  );
}
