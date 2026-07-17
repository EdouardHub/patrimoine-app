import { cn } from "@/lib/utils";

/* Bloc de chargement pulsant, aux tokens de la DA sombre. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-white/5", className)}
    />
  );
}
