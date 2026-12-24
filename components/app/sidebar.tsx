"use client";

import * as React from "react";
import { startTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarDays,
  KeyRound,
  Landmark,
  LogOut,
  Menu,
  Plus,
  Receipt,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { GlassCard } from "@/components/liquid-glass";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import { seDeconnecter } from "@/app/(auth)/actions";
import { PLEXI_SOMBRE } from "@/components/etabli/barre-publique";
import { Marque } from "@/components/etabli/matieres";
import { LienVerre } from "@/components/etabli/verre";
import { cn } from "@/lib/utils";

/*
  Navigation de l'espace connecté. Bureau (≥ 1024 px) : le bord gauche du tapis
  et sa règle graduée, le curseur jaune se cale devant l'écran courant. En
  dessous : une barre de plexi à cinq entrées, le reste dans le menu du haut, la
  location et le fiscal compris : le calendrier, lui, sert toute l'année.
*/

interface Entree {
  titre: string;
  url: string;
  icone: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  exact: boolean;
}

const PRINCIPALES: Entree[] = [
  { titre: "Patrimoine", url: "/app", icone: Building2, exact: true },
  { titre: "Calendrier", url: "/app/calendrier", icone: CalendarDays, exact: false },
  { titre: "Loyers", url: "/app/loyers", icone: CalendarCheck, exact: false },
  { titre: "Dépenses", url: "/app/depenses", icone: Receipt, exact: false },
  { titre: "Location", url: "/app/location", icone: KeyRound, exact: false },
  { titre: "Fiscal", url: "/app/fiscal", icone: Landmark, exact: false },
];

/** Hors de la barre du téléphone : on y passe de temps en temps. */
const OCCASIONNELLES = PRINCIPALES.slice(4);

const SECONDAIRES: Entree[] = [
  { titre: "Simuler un achat", url: "/simulateur", icone: Calculator, exact: true },
  { titre: "Guides", url: "/guides", icone: BookOpen, exact: false },
];

const NOUVEAU = "/app/biens/nouveau";

/** Graduation verticale du bord du tapis. */
const REGLE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='80'%3E%3Cpath d='M0 .5h14M4 40.5h10M9 8.5h5M9 16.5h5M9 24.5h5M9 32.5h5M9 48.5h5M9 56.5h5M9 64.5h5M9 72.5h5' stroke='%23b6e3bf' stroke-opacity='.7'/%3E%3C/svg%3E")`;

export function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const calme = useReducedMotion();
  // Les fiches vivent sous /app/biens : elles relèvent de « Patrimoine ».
  const estActif = (e: Entree) =>
    pathname !== NOUVEAU &&
    (pathname === e.url ||
      (e.url === "/app" && pathname.startsWith("/app/biens/")) ||
      (!e.exact && pathname.startsWith(e.url)));
  const deconnecter = () => startTransition(() => seDeconnecter());

  const lien = (e: Entree) => {
    const actif = estActif(e);
    const Icone = e.icone;
    return (
      <li key={e.url} className="relative">
        {actif && (
          <motion.span
            layoutId="curseur-nav"
            aria-hidden="true"
            transition={
              calme
                ? { duration: 0 }
                : { type: "spring", stiffness: 420, damping: 34 }
            }
            className="absolute inset-y-0 -right-px left-0 bg-cutter [clip-path:polygon(0_0,calc(100%-14px)_0,100%_50%,calc(100%-14px)_100%,0_100%)]"
          />
        )}
        <Link
          href={e.url}
          aria-current={actif ? "page" : undefined}
          className={cn(
            "relative flex h-11 items-center gap-3 pr-8 pl-6 font-semibold transition-colors",
            actif ? "text-encre" : "text-foreground/85 hover:bg-white/8 hover:text-white"
          )}
        >
          <Icone className="size-5" strokeWidth={2} />
          {e.titre}
        </Link>
      </li>
    );
  };

  return (
    <>
      <aside
        className="no-print sticky top-0 hidden h-dvh w-66 flex-none flex-col overflow-y-auto bg-tapis-creux/75 pt-7 pb-5 lg:flex"
        style={{
          backgroundImage: REGLE,
          backgroundPosition: "right top",
          backgroundRepeat: "repeat-y",
        }}
      >
        <Link href="/app" className="mb-7 ml-5 flex w-fit items-center gap-2.5">
          <Marque className="size-10" />
          <span className="titre text-[1.2rem]">Mes biens</span>
        </Link>

        <nav aria-label="Navigation principale" className="flex flex-1 flex-col">
          <ul>{PRINCIPALES.map(lien)}</ul>
          <div className="my-6 px-6">
            <LienVerre
              href={NOUVEAU}
              icone={<Plus />}
              iconePosition="start"
              className="w-[calc(100%-0.5rem)]"
            >
              Ajouter un bien
            </LienVerre>
          </div>
          <ul>{SECONDAIRES.map(lien)}</ul>
        </nav>

        <div className="mt-6 flex items-center gap-1 pr-6 pl-6">
          <span
            className="legende min-w-0 flex-1 truncate text-muted-foreground"
            title={email}
          >
            {email}
          </span>
          <button
            type="button"
            onClick={deconnecter}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="flex size-11 flex-none items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </aside>

      <header className="no-print flex items-center justify-between px-4 pt-4 sm:px-8 lg:hidden">
        <Link href="/app" className="flex items-center gap-2.5">
          <Marque />
          <span className="titre text-xl">Mes biens</span>
        </Link>
        <GlassMenu>
          <GlassMenuTrigger aria-label="Menu" className="w-12 px-0">
            <Menu />
          </GlassMenuTrigger>
          <GlassMenuContent align="end">
            {[...OCCASIONNELLES, ...SECONDAIRES].map((e) => (
              <GlassMenuItem key={e.url} onSelect={() => router.push(e.url)}>
                {e.titre}
              </GlassMenuItem>
            ))}
            <GlassMenuSeparator />
            <GlassMenuItem onSelect={deconnecter}>Se déconnecter</GlassMenuItem>
          </GlassMenuContent>
        </GlassMenu>
      </header>

      <nav
        aria-label="Navigation principale"
        className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden"
      >
        <GlassCard
          blur={5}
          tint={0.8}
          optics={PLEXI_SOMBRE}
          className="pointer-events-auto w-full max-w-md rounded-[34px] p-1.5 !text-white"
        >
          <ul className="grid grid-cols-5 items-stretch">
            {[PRINCIPALES[0], PRINCIPALES[1], null, PRINCIPALES[2], PRINCIPALES[3]].map(
              (e) => {
                const actif = e ? estActif(e) : pathname === NOUVEAU;
                const Icone = e?.icone ?? Plus;
                return (
                  <li key={e?.url ?? NOUVEAU}>
                    <Link
                      href={e?.url ?? NOUVEAU}
                      aria-current={actif ? "page" : undefined}
                      className={cn(
                        "legende flex h-14 flex-col items-center justify-center gap-0.5 rounded-[28px] text-[0.875rem] font-semibold transition-colors",
                        actif
                          ? "bg-cutter text-encre"
                          : e
                            ? "text-white/90"
                            : "text-cutter"
                      )}
                    >
                      <Icone className="size-5.5" strokeWidth={e ? 2 : 2.6} />
                      {e ? e.titre : "Ajouter"}
                    </Link>
                  </li>
                );
              }
            )}
          </ul>
        </GlassCard>
      </nav>
    </>
  );
}
