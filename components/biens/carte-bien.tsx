import Link from "next/link";
import { SquareParking, Warehouse, Building2, MapPin } from "lucide-react";
import type { Bien } from "@/lib/types";
import { rentaBrute } from "@/lib/calculs";
import { libelleType } from "@/lib/moteur/famille";
import { formatEuros, formatPourcent } from "@/lib/format";

export function CarteBien({ bien }: { bien: Bien }) {
  const renta = rentaBrute(bien);
  const Icone =
    bien.type === "parking"
      ? SquareParking
      : bien.type === "appartement"
        ? Building2
        : Warehouse;

  return (
    <Link
      href={`/app/biens/${bien.id}`}
      className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-white/20"
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className="rounded-lg bg-white/5 p-2 text-zinc-400"
          title={libelleType(bien.type)}
        >
          <Icone className="h-5 w-5" />
        </span>
        <span className="flex flex-wrap justify-end gap-1.5">
          {!bien.actuellement_loue && (
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
              Vacant
            </span>
          )}
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
            {bien.regime_actuel === "micro" ? "Micro-foncier" : "Régime réel"}
          </span>
        </span>
      </div>

      <h3 className="mt-4 font-semibold text-foreground group-hover:text-white">
        {bien.nom ?? `${libelleType(bien.type)} sans nom`}
      </h3>
      {(bien.ville || bien.code_postal) && (
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" />
          {[bien.ville, bien.code_postal].filter(Boolean).join(" · ")}
        </p>
      )}

      <div className="mt-5 flex items-end justify-between border-t border-border pt-4">
        <div>
          <div className="text-xs text-muted-foreground">Loyer</div>
          <div className="text-lg font-bold tabular-nums">
            {!bien.actuellement_loue ? (
              <span className="text-muted-foreground">Vacant</span>
            ) : bien.loyer_mensuel != null ? (
              `${formatEuros(bien.loyer_mensuel)}/mois`
            ) : (
              "—"
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">Renta brute</div>
          <div className="text-lg font-bold tabular-nums">
            {renta != null ? formatPourcent(renta) : "—"}
          </div>
        </div>
      </div>
    </Link>
  );
}
