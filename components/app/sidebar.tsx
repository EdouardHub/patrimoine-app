"use client";

import * as React from "react";
import { startTransition, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Calculator,
  CalendarCheck,
  CalendarDays,
  Dices,
  House,
  KeyRound,
  Landmark,
  LogOut,
  Menu,
  Plus,
  Receipt,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { seDeconnecter } from "@/app/(auth)/actions";
import { Marque } from "@/components/etabli/matieres";
import { cn } from "@/lib/utils";

/*
  Navigation de l'espace connecté. Bureau (≥ 1024 px) : un panneau vert forêt,
  la plaque ivoire se cale sur l'écran courant ; sur un écran bas, les lignes se
  resserrent pour que tout tienne. En dessous : une barre à cinq entrées, le
  reste dans le menu du haut, la location et le fiscal compris : le calendrier,
  lui, sert toute l'année.
*/

interface Entree {
  titre: string;
  url: string;
  icone: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  exact: boolean;
}

const PRINCIPALES: Entree[] = [
  { titre: "Accueil", url: "/app", icone: House, exact: true },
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
  { titre: "Pierre à pierre", url: "/jeu", icone: Dices, exact: false },
];

const NOUVEAU = "/app/biens/nouveau";

export function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const calme = useReducedMotion();
  const menu = useRef<HTMLDivElement>(null);
  // Les fiches vivent sous /app/biens : elles relèvent de l'accueil.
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
            layoutId="plaque-nav"
            aria-hidden="true"
            transition={
              calme
                ? { duration: 0 }
                : { type: "spring", stiffness: 420, damping: 36 }
            }
            className="absolute inset-0 rounded-[9px] bg-[#f5f1e8] shadow-[0_2px_0_#04332a]"
          />
        )}
        <Link
          href={e.url}
          aria-current={actif ? "page" : undefined}
          className={cn(
            "relative flex h-11 items-center gap-3 rounded-[9px] px-3 transition-colors [@media(max-height:42.75rem)]:h-10",
            actif
              ? "font-semibold text-[#064638]"
              : "font-medium text-[#d5e4d6] hover:bg-[#0b5847] hover:text-white"
          )}
        >
          <Icone className="size-5" strokeWidth={1.9} />
          {e.titre}
        </Link>
      </li>
    );
  };

  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-56 flex-none flex-col overflow-y-auto bg-[#064638] px-3.5 pt-6 pb-4 [--ring:#ecd08a] lg:flex">
        <Link
          href="/app"
          className="mb-6 ml-1 flex w-fit items-center gap-3 rounded-[9px] text-[1.1875rem] font-[680] text-white"
        >
          <Marque className="size-11" />
          Mes biens
        </Link>

        <nav aria-label="Navigation principale" className="flex flex-1 flex-col">
          <ul className="space-y-1">{PRINCIPALES.map(lien)}</ul>
          <Link
            href={NOUVEAU}
            aria-current={pathname === NOUVEAU ? "page" : undefined}
            className="my-5 flex h-11 items-center gap-3 rounded-[10px] bg-[#0b5847] px-3 font-semibold text-white shadow-[0_3px_0_#04332a] transition-[background-color,transform,box-shadow] hover:bg-[#0e6552] active:translate-y-[3px] active:shadow-none [@media(max-height:42.75rem)]:my-3"
          >
            <Plus className="size-5 text-[#ecd08a]" strokeWidth={2.4} aria-hidden="true" />
            Ajouter un bien
          </Link>
          <ul className="space-y-1">{SECONDAIRES.map(lien)}</ul>
        </nav>

        <div className="mt-6 flex items-center gap-1 pl-3">
          <span
            className="min-w-0 flex-1 truncate text-[0.875rem] text-[#a8c6ae]"
            title={email}
          >
            {email}
          </span>
          <button
            type="button"
            onClick={deconnecter}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-[9px] text-[#a8c6ae] transition-colors hover:bg-[#0b5847] hover:text-white"
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </aside>

      <header className="no-print flex items-center justify-between bg-[#064638] px-4 py-2.5 [--ring:#ecd08a] sm:px-8 lg:hidden">
        <Link
          href="/app"
          className="flex items-center gap-2.5 text-[1.125rem] font-[680] text-white"
        >
          <Marque />
          Mes biens
        </Link>
        <button
          type="button"
          popoverTarget="menu-app"
          aria-label="Menu"
          className="flex size-11 cursor-pointer items-center justify-center rounded-[9px] bg-[#0b5847] text-white"
        >
          <Menu className="size-5" />
        </button>
        {/* Popover natif : il se referme seul, par Échap ou en touchant à côté. */}
        <div
          ref={menu}
          id="menu-app"
          popover="auto"
          className="fixed inset-auto top-16 right-4 w-60 rounded-[14px] bg-[#fffdf8] p-2 text-[#12362c] shadow-[0_3px_0_#e2d8c4,0_24px_44px_-14px_rgb(6_50_40/0.6)] [--ring:#a67c22]"
        >
          <ul>
            {[...OCCASIONNELLES, ...SECONDAIRES].map((e) => {
              const Icone = e.icone;
              return (
                <li key={e.url}>
                  <Link
                    href={e.url}
                    aria-current={estActif(e) ? "page" : undefined}
                    onClick={() => menu.current?.hidePopover()}
                    className="flex h-12 items-center gap-3 rounded-[9px] px-3 font-medium hover:bg-[#f3eee1] aria-[current=page]:bg-[#f3eee1] aria-[current=page]:font-semibold"
                  >
                    <Icone className="size-5" strokeWidth={1.9} />
                    {e.titre}
                  </Link>
                </li>
              );
            })}
            <li className="mt-2 border-t border-[#e6ddca] pt-2">
              <button
                type="button"
                onClick={deconnecter}
                className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-[9px] px-3 font-medium hover:bg-[#f3eee1]"
              >
                <LogOut className="size-5" strokeWidth={1.9} />
                Se déconnecter
              </button>
            </li>
          </ul>
        </div>
      </header>

      <nav
        aria-label="Navigation principale"
        className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(0.625rem+env(safe-area-inset-bottom))] [--ring:#ecd08a] lg:hidden"
      >
        <ul className="pointer-events-auto grid w-full max-w-md grid-cols-5 items-stretch gap-0.5 rounded-[18px] bg-[#064638] p-1.5 shadow-[0_3px_0_#04332a,0_18px_30px_-14px_rgb(6_50_40/0.75)]">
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
                      "flex h-13 flex-col items-center justify-center gap-0.5 rounded-[13px] text-[0.8125rem] font-semibold transition-colors [font-stretch:86%]",
                      actif
                        ? "bg-[#f5f1e8] text-[#064638]"
                        : e
                          ? "text-[#d5e4d6]"
                          : "text-[#ecd08a]"
                    )}
                  >
                    <Icone className="size-5.5" strokeWidth={e ? 1.9 : 2.5} />
                    {e ? e.titre : "Ajouter"}
                  </Link>
                </li>
              );
            }
          )}
        </ul>
      </nav>
    </>
  );
}
