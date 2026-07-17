"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  PieChart,
  Users,
  Calculator,
  BookOpen,
  Landmark,
  Plus,
  LogOut,
  Sparkles,
} from "lucide-react";
import { seDeconnecter } from "@/app/(auth)/actions";

const NAVIGATION = [
  { titre: "Tableau de bord", url: "/app", icone: LayoutDashboard, exact: true, mobile: true },
  { titre: "Mes biens", url: "/app/biens", icone: Building2, exact: false, mobile: true },
  { titre: "Fiscal", url: "/app/fiscal", icone: PieChart, exact: true, mobile: true },
  // Mon foyer et Simulateur : desktop seulement, pour garder la barre mobile
  // à 5 entrées (foyer reste accessible depuis la page Fiscal).
  { titre: "Mon foyer", url: "/app/foyer", icone: Users, exact: true, mobile: false },
  { titre: "Simulateur", url: "/simulateur", icone: Calculator, exact: true, mobile: false },
  { titre: "Guides", url: "/guides", icone: BookOpen, exact: false, mobile: true },
  { titre: "Optimisation +", url: "/premium", icone: Sparkles, exact: true, mobile: false },
];

function LienNav({
  item,
  actif,
  compact = false,
}: {
  item: (typeof NAVIGATION)[number];
  actif: boolean;
  compact?: boolean;
}) {
  const Icone = item.icone;
  return (
    <Link
      href={item.url}
      aria-current={actif ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
        actif
          ? "bg-muted font-medium text-foreground"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
      } ${compact ? "flex-col gap-1 px-2 py-1.5 text-[11px]" : ""}`}
    >
      <Icone className={compact ? "h-5 w-5" : "h-4 w-4"} />
      {item.titre}
    </Link>
  );
}

function BoutonDeconnexion({ email }: { email: string }) {
  return (
    <form action={seDeconnecter} className="flex min-w-0 items-center gap-2">
      <span
        className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
        title={email}
      >
        {email}
      </span>
      <button
        type="submit"
        aria-label="Se déconnecter"
        title="Se déconnecter"
        className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </form>
  );
}

export function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const estActif = (item: (typeof NAVIGATION)[number]) =>
    item.exact ? pathname === item.url : pathname.startsWith(item.url);

  return (
    <>
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 flex-none flex-col border-r border-border bg-[#0d0d0d] p-4 md:flex print:!hidden">
        <Link href="/app" className="mb-6 flex items-center gap-2.5 px-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
            <Landmark className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <span className="text-base font-bold tracking-tight">Mes biens</span>
        </Link>

        <Link
          href="/app/biens/nouveau"
          className="mb-5 flex h-10 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Ajouter un bien
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {NAVIGATION.map((item) => (
            <LienNav key={item.url} item={item} actif={estActif(item)} />
          ))}
        </nav>

        <div className="border-t border-border pt-3">
          <BoutonDeconnexion email={email} />
        </div>
      </aside>

      {/* Barre mobile : header + navigation en bas */}
      <header className="fixed top-0 right-0 left-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md md:hidden print:!hidden">
        <Link href="/app" className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded bg-secondary text-secondary-foreground">
            <Landmark className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
          <span className="text-sm font-bold">Mes biens</span>
        </Link>
        <BoutonDeconnexion email={email} />
      </header>

      <nav className="fixed right-0 bottom-0 left-0 z-40 flex items-stretch justify-around border-t border-border bg-background/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden print:!hidden">
        {NAVIGATION.filter((item) => item.mobile).map((item) => (
          <LienNav key={item.url} item={item} actif={estActif(item)} compact />
        ))}
        <Link
          href="/app/biens/nouveau"
          className="flex flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-5 w-5" />
          Ajouter
        </Link>
      </nav>
    </>
  );
}
