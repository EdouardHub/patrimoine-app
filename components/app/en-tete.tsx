import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** Haut d'écran de l'espace connecté : retour, titre, précision, actions. */
export function EnTete({
  titre,
  detail,
  retour,
  actions,
  className,
}: {
  titre: string;
  detail?: React.ReactNode;
  retour?: { href: string; libelle: string };
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("no-print", className)}>
      {retour && <Retour {...retour} />}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="titre text-[1.75rem] break-words sm:text-[2.125rem]">
            {titre}
          </h1>
          {detail && (
            <div className="mt-1 max-w-[46rem] text-muted-foreground">
              {detail}
            </div>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}

export function Retour({ href, libelle }: { href: string; libelle: string }) {
  return (
    <Link
      href={href}
      className="no-print -ml-1 mb-1 inline-flex h-11 items-center gap-2 px-1 font-semibold text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-4.5" aria-hidden="true" />
      {libelle}
    </Link>
  );
}
