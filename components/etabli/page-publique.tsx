import { BarrePublique } from "./barre-publique";
import { Pied } from "./pied";
import { cn } from "@/lib/utils";

/** Coquille des pages publiques : barre, contenu, bord bas du tapis. */
export function PagePublique({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <>
      <BarrePublique />
      <main className="flex-1 overflow-x-clip">
        <div
          className={cn(
            "mx-auto max-w-6xl px-5 pt-32 pb-20 sm:px-8 sm:pt-36",
            className
          )}
        >
          {children}
        </div>
      </main>
      <Pied />
    </>
  );
}
