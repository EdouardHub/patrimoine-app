import Image from "next/image";
import { cn } from "@/lib/utils";

/* Primitives imprimées : feuille de carton, graduation, marque. */

export function Feuille({
  children,
  className,
  plate = false,
  as: Balise = "div",
  ...reste
}: {
  children: React.ReactNode;
  className?: string;
  plate?: boolean;
  as?: "div" | "section" | "article" | "aside";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Balise
      className={cn("feuille p-5 sm:p-7", plate && "feuille-plate", className)}
      {...reste}
    >
      {children}
    </Balise>
  );
}

/** Graduation imprimée : le bord d'un réglet, en séparateur ou en bordure. */
export function Graduation({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("h-3 w-full", className)}
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='12'%3E%3Cpath d='M.5 0v12M40.5 0v8.5M8.5 0v5M16.5 0v5M24.5 0v5M32.5 0v5M48.5 0v5M56.5 0v5M64.5 0v5M72.5 0v5' stroke='%23b6e3bf' stroke-opacity='.8'/%3E%3C/svg%3E")`,
        backgroundRepeat: "repeat-x",
      }}
    />
  );
}

/** Le logo : une clé et sa maison, dans leur écusson. Le nom est toujours écrit à côté. */
export function Marque({ className }: { className?: string }) {
  return (
    <Image
      src="/miniatures/logo.webp"
      width={400}
      height={400}
      sizes="48px"
      alt=""
      loading="eager"
      className={cn("size-10 flex-none rounded-[22.5%]", className)}
    />
  );
}
