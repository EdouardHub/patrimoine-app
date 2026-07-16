import Link from "next/link";
import { Sparkles } from "lucide-react";
import { formatEuros } from "@/lib/format";

/*
  Bannière de recommandation : le seul endroit où l'ambre s'exprime pleinement,
  réservé aux vrais moments "il y a quelque chose à gagner".
*/
export function BanniereOptimisation({
  titre,
  detail,
  montant,
  href,
}: {
  titre: string;
  detail: string;
  montant: number | null;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-wrap items-center gap-3 rounded-xl border border-secondary/20 bg-secondary/8 p-4 transition-colors hover:border-secondary/35"
    >
      <span className="rounded-lg bg-secondary/15 p-2 text-secondary">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{titre}</span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
      {montant != null && (
        <span className="text-sm font-bold text-secondary tabular-nums">
          {formatEuros(montant, { signe: true })}/an
        </span>
      )}
    </Link>
  );
}
