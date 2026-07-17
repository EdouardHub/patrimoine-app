import Link from "next/link";
import { Landmark } from "lucide-react";

const LIENS = [
  { libelle: "Guides", href: "/guides" },
  { libelle: "Mentions légales", href: "/mentions-legales" },
  { libelle: "Confidentialité", href: "/confidentialite" },
];

export function Footer() {
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-secondary text-secondary-foreground">
              <Landmark className="h-3.5 w-3.5" strokeWidth={2.5} />
            </span>
            <span className="text-sm font-bold">Mes biens</span>
          </div>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LIENS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {l.libelle}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-6 flex flex-col gap-2 border-t border-border/60 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Informations données à titre indicatif, ne constituant pas un
            conseil fiscal personnalisé.
          </p>
          <p className="text-xs text-muted-foreground">© 2026 Mes biens</p>
        </div>
      </div>
    </footer>
  );
}
