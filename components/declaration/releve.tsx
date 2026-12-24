import { formatEuros } from "@/lib/format";
import { Defilant, Volet as VoletSuivi } from "@/components/suivi/tableau";

/* Le relevé : des cases officielles et leurs montants, à l'écran comme sur papier. */

export { Defilant };

export function Volet({
  titre,
  sousTitre,
  children,
}: {
  titre: string;
  sousTitre?: string;
  children: React.ReactNode;
}) {
  return (
    <VoletSuivi titre={titre} detail={sousTitre} className="evite-coupure">
      {children}
    </VoletSuivi>
  );
}

export function Case({
  code,
  libelle,
  montant,
}: {
  code?: string;
  libelle: string;
  montant: number;
}) {
  return (
    <dl className="border-b border-border px-5 last:border-0">
      <div className="flex min-h-12 items-center gap-4 py-2">
        <dt className="flex min-w-0 flex-1 items-center gap-4">
          <span className="w-14 flex-none text-center font-bold tabular-nums">
            {code && (
              <span className="block border-[1.5px] border-foreground py-1">
                {code}
              </span>
            )}
          </span>
          {libelle}
        </dt>
        <dd className="font-bold whitespace-nowrap tabular-nums">
          {formatEuros(Math.round(montant))}
        </dd>
      </div>
    </dl>
  );
}
