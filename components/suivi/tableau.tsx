import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { maquetteDe } from "@/components/etabli/maquettes";
import type { Bien } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Un volet du registre : titre, précision et action sur une ligne, puis le contenu bord à bord. */
export function Volet({
  id,
  titre,
  detail,
  action,
  pied,
  children,
  className,
}: {
  id?: string;
  titre: string;
  detail?: React.ReactNode;
  action?: React.ReactNode;
  pied?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const idTitre = id ? `${id}-titre` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={idTitre}
      aria-label={idTitre ? undefined : titre}
      className={cn("volet scroll-mt-6", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5">
        <div className="min-w-0">
          <h2 id={idTitre} className="text-[1.0625rem] font-bold">
            {titre}
          </h2>
          {detail && (
            <p className="text-[0.9375rem] text-muted-foreground">{detail}</p>
          )}
        </div>
        {action}
      </div>
      <div className="border-t border-border">{children}</div>
      {pied && (
        <div className="border-t border-border px-5 py-3 text-[0.9375rem] text-muted-foreground">
          {pied}
        </div>
      )}
    </section>
  );
}

/** Défile dans son cadre, au clavier aussi, plutôt que de faire déborder la page. */
export function Defilant({
  libelle,
  children,
  className,
}: {
  libelle: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={libelle}
      tabIndex={0}
      className={cn("overflow-x-auto", className)}
    >
      {children}
    </div>
  );
}

export function Miniature({
  bien,
  className,
}: {
  bien: Pick<Bien, "type" | "location_meublee">;
  className?: string;
}) {
  const m = maquetteDe(bien);
  return (
    <Image
      src={m.src}
      width={m.l}
      height={m.h}
      sizes="96px"
      alt=""
      className={cn("h-10 w-10 flex-none object-contain", className)}
    />
  );
}

/** Le bien en tête de ligne : miniature, nom, précision. */
export function NomBien({
  bien,
  detail,
  lien = true,
}: {
  bien: Bien;
  detail?: React.ReactNode;
  lien?: boolean;
}) {
  const nom = bien.nom ?? "Sans nom";
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Miniature
        bien={bien}
        className={bien.actuellement_loue ? undefined : "grayscale"}
      />
      <span className="min-w-0">
        {lien ? (
          <Link
            href={`/app/biens/${bien.id}`}
            className="font-semibold underline-offset-4 hover:underline"
          >
            {nom}
          </Link>
        ) : (
          <span className="font-semibold">{nom}</span>
        )}
        {detail && (
          <span className="legende block font-normal text-muted-foreground">
            {detail}
          </span>
        )}
      </span>
    </span>
  );
}

/** Une année à la fois, choisie dans l'URL : la page reste partageable et rechargeable. */
export function ChoixAnnee({
  annees,
  courante,
  href,
}: {
  annees: number[];
  courante: number;
  href: (annee: number) => string;
}) {
  return (
    <nav aria-label="Année" className="flex flex-wrap gap-1">
      {annees.map((a) => (
        <Link
          key={a}
          href={href(a)}
          aria-current={a === courante ? "page" : undefined}
          className={cn(
            "flex h-11 items-center rounded-[3px] px-3.5 font-semibold tabular-nums transition-colors",
            a === courante
              ? "bg-encre text-white"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          {a}
        </Link>
      ))}
    </nav>
  );
}

/** La poignée d'un volet dépliable ; son <details> porte la classe group. */
export function Resume({ children }: { children: React.ReactNode }) {
  return (
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 py-2 font-semibold [&::-webkit-details-marker]:hidden">
      {children}
      <ChevronDown
        aria-hidden="true"
        className="size-4 flex-none transition-transform group-open:rotate-180"
      />
    </summary>
  );
}

/** Valeur absente : un tiret, jamais un zéro. */
export function Vide() {
  return <span className="text-muted-foreground">—</span>;
}
