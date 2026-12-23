import { cn } from "@/lib/utils";

/** Bloc en attente, en creux dans le papier. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[3px] bg-foreground/6 motion-reduce:animate-none",
        className
      )}
    />
  );
}

export function Chargement({ children }: { children: React.ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Chargement…</span>
      {children}
    </div>
  );
}
