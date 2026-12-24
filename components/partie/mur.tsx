import { majuscule } from "@/lib/partie/dire";
import { enPierres } from "@/lib/partie/mesures";
import { cn } from "@/lib/utils";
import { eur } from "./pieces";

/* Ce que l'on possède, pierre par pierre. Pleine, elle est payée ; vide, la banque l'attend encore. */

const PAR_RANG = 9;
const combien = (n: number) => (n === 1 ? "une" : String(n));

export function Mur({
  valeur,
  dette,
  monte = false,
  className,
}: {
  valeur: number;
  dette: number;
  /** Les pierres se posent une à une. */
  monte?: boolean;
  className?: string;
}) {
  const p = enPierres(valeur, dette);
  if (!p) return null;
  const { unite, payees, dues } = p;
  const total = payees + dues;
  const rangs = Array.from({ length: Math.ceil(total / PAR_RANG) }, (_, r) =>
    Array.from({ length: Math.min(PAR_RANG, total - r * PAR_RANG) }, (_, k) => r * PAR_RANG + k)
  );
  return (
    <figure className={className}>
      <div className={cn("j-mur", monte && "j-mur-monte")} aria-hidden="true">
        {rangs.map((rang, r) => (
          <div key={r}>
            {rang.map((i) => (
              <i
                key={i}
                data-teinte={(i * 7 + r * 3) % 5}
                data-due={i >= payees || undefined}
                style={{ "--i": i } as React.CSSProperties}
              />
            ))}
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-[0.9375rem] text-muted-foreground">
        Une pierre vaut {eur(unite)}.{" "}
        {!dues
          ? "Tout est payé."
          : !payees
            ? "Tout est encore à la banque."
            : `${majuscule(combien(payees))} ${payees > 1 ? "sont" : "est"} à vous, ${combien(dues)} à la banque.`}
      </figcaption>
    </figure>
  );
}
