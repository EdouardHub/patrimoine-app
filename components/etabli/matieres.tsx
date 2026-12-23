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

/** Le logo : un losange de lot, coupé net, et sa cote. */
export function Marque({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("size-9", className)}>
      <path d="M20 13 38 23.4 20 33.8 2 23.4Z" fill="var(--cutter)" />
      <path d="M20 4 29 9.2v10.4L20 24.8 11 19.6V9.2Z" fill="#fcfdfb" />
      <path d="M20 14.4 29 9.2v10.4L20 24.8Z" fill="#b9cbc1" />
      <path d="M11 9.2 20 14.4v10.4L11 19.6Z" fill="#e4ece6" />
    </svg>
  );
}
