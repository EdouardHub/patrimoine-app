import Link from "next/link";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { ISO, type Maquette } from "./maquettes";
import { Lot, Socle, depassement } from "./socle";

/*
  Le quartier : des lots isométriques qui s'emboîtent en quinconce, une
  maquette par lot. Les logements, hauts, vont au fond ; le stationnement,
  bas, passe devant : rien ne se cache.
*/

export interface Parcelle {
  id: string;
  /** Absent : maquette décorative. */
  href?: string;
  /** Nom accessible du lien. */
  titre: string;
  /** null : lot libre, à découper. */
  maquette: Maquette | null;
  /** Imprimé à plat sur le lot. */
  legende?: string;
  /** Petit carton planté au coin avant du lot (visuel : `titre` doit tout dire). */
  carton?: React.ReactNode;
  /** Bien vacant : la maquette perd ses couleurs. */
  eteint?: boolean;
}

/** Rue entre deux lots. */
const PAS = 1.07;

/** Motifs de rangées essayés dans l'ordre ; le premier qui tombe juste gagne. */
function rangees(n: number, c: number): number[] {
  if (n <= 2) return n === 2 && c > 2 ? [2] : Array<number>(n).fill(1);
  const motifs: [number, number][] = [
    [c - 1, c],
    [c, c - 1],
    [c, c],
    [c - 1, c - 1],
  ];
  const remplir = ([a, b]: [number, number]) => {
    const lignes: number[] = [];
    for (let reste = n; reste > 0; ) {
      const k = Math.min(reste, Math.max(1, lignes.length % 2 ? b : a));
      lignes.push(k);
      reste -= k;
    }
    return lignes;
  };
  const justes = motifs
    .map(remplir)
    .filter((l, i) => l[l.length - 1] === Math.max(1, motifs[i][(l.length - 1) % 2]));
  return justes.sort((a, b) => a.length - b.length)[0] ?? remplir(motifs[0]);
}

export function disposer<P extends { maquette: Maquette | null }>(
  parcelles: P[],
  colonnes: number,
  /** Écarte les rangées, pour laisser lire les cartons posés devant les lots. */
  interligne = 1
) {
  const haute = (p: P) =>
    p.maquette != null && p.maquette.h / p.maquette.l > 1.2;
  const triees = [...parcelles].sort(
    (a, b) => Number(haute(b)) - Number(haute(a))
  );
  const lignes = rangees(triees.length, colonnes);
  const max = Math.max(...lignes);
  const places: { p: P; x: number; y: number }[] = [];
  let rang = 0;
  let phase = -1;
  lignes.forEach((k, r) => {
    // Quinconce : chaque rangée est décalée d'un demi-lot par rapport à la précédente.
    let base = (max - k) / 2;
    if (base % 1 === phase) base += 0.5;
    phase = base % 1;
    for (let c = 0; c < k; c++) {
      places.push({
        p: triees[rang++],
        x: (base + c) * PAS,
        y: ((r * ISO * PAS) / 2) * interligne,
      });
    }
  });
  const largeur = Math.max(...places.map((q) => q.x)) + 1;
  const bas = Math.max(...places.map((q) => q.y)) + ISO;
  const haut = Math.max(
    0,
    ...places.map((q) => (q.p.maquette ? depassement(q.p.maquette) : 0) - q.y)
  );
  return { places, largeur, hauteur: haut + bas, haut };
}

function Enveloppe({
  href,
  children,
}: {
  href?: string;
  children: React.ReactNode;
}) {
  if (!href) return <div>{children}</div>;
  return (
    <Link
      href={href}
      className="group block outline-none [&_img]:pointer-events-auto [&_path]:pointer-events-auto"
    >
      {children}
    </Link>
  );
}

function Plan({
  parcelles,
  colonnes,
  tailles,
  className,
}: {
  parcelles: Parcelle[];
  colonnes: number;
  tailles: string;
  className?: string;
}) {
  const { places, largeur, hauteur, haut } = disposer(
    parcelles,
    colonnes,
    parcelles.some((p) => p.carton) ? (colonnes <= 2 ? 1.7 : 1.35) : 1
  );
  return (
    <ul
      className={cn("relative isolate w-full", className)}
      style={{ aspectRatio: `${largeur} / ${hauteur}` }}
    >
      {places.map(({ p, x, y }, i) => (
        <li
          key={p.id}
          className="pointer-events-none absolute"
          style={{
            left: `${(x / largeur) * 100}%`,
            top: `${((haut + y) / hauteur) * 100}%`,
            width: `${(1 / largeur) * 100}%`,
            zIndex: i + 1,
          }}
        >
          <Enveloppe href={p.href}>
            <span className="sr-only">{p.titre}</span>
            {p.maquette ? (
              <Socle
                maquette={p.maquette}
                legende={p.legende}
                rang={i}
                tailles={tailles}
                priorite={i < 5}
                className="[&_svg_path]:transition-[fill] group-hover:[&>div>svg:first-child_path:first-child]:fill-cutter/45 group-focus-visible:[&>div>svg:first-child_path:first-child]:fill-cutter/70"
                classeMaquette={cn(
                  "transition-transform duration-300 ease-(--ease-pose) group-hover:-translate-y-[7%] group-focus-visible:-translate-y-[7%]",
                  p.eteint && "grayscale"
                )}
              />
            ) : (
              <div className="relative" style={{ aspectRatio: `1 / ${ISO}` }}>
                <Lot vide />
                <span className="entre absolute inset-0 flex flex-col items-center justify-center gap-1 text-cutter transition-transform group-hover:scale-110">
                  <Plus className="size-7" strokeWidth={2.5} aria-hidden="true" />
                  <span className="legende font-semibold" aria-hidden="true">
                    {p.legende}
                  </span>
                </span>
              </div>
            )}
          </Enveloppe>
        </li>
      ))}
      {/* Les cartons passent devant toutes les maquettes : couche à part. */}
      {places.map(({ p, x, y }, i) =>
        p.carton && p.href ? (
          <li
            key={`${p.id}-carton`}
            aria-hidden="true"
            className="absolute flex justify-center"
            style={{
              left: `${(x / largeur) * 100}%`,
              top: `${((haut + y + ISO * 0.86) / hauteur) * 100}%`,
              width: `${(1 / largeur) * 100}%`,
              zIndex: 40 + i,
            }}
          >
            <Link href={p.href} tabIndex={-1} className="entre block max-w-full">
              {p.carton}
            </Link>
          </li>
        ) : null
      )}
    </ul>
  );
}

export function Quartier({
  parcelles,
  colonnes = 3,
  colonnesMobile = 2,
  className,
}: {
  parcelles: Parcelle[];
  colonnes?: number;
  colonnesMobile?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      <Plan
        parcelles={parcelles}
        colonnes={colonnesMobile}
        tailles="40vw"
        className="sm:hidden"
      />
      <Plan
        parcelles={parcelles}
        colonnes={colonnes}
        tailles="(min-width: 1024px) 320px, 26vw"
        className="hidden sm:block"
      />
    </div>
  );
}
