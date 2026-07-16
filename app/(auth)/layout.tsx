import Link from "next/link";

/** Coquille des pages connexion / inscription : centré, sobre, wordmark en haut. */
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      {/* Halo ambré discret, même langage que la landing */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-[100%] bg-secondary/10 blur-3xl"
      />

      <header className="relative z-10 px-6 py-5">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="inline-block h-6 w-6 rounded-md bg-secondary" />
          <span className="text-lg font-bold tracking-tight">Mes biens</span>
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-16">
        {children}
      </main>

      <footer className="relative z-10 px-6 pb-6 text-center text-xs text-muted-foreground">
        Informations données à titre indicatif, ne constituant pas un conseil
        fiscal personnalisé.
      </footer>
    </div>
  );
}
