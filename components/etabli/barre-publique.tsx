"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { GlassCard } from "@/components/liquid-glass";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Marque } from "./matieres";
import { LienVerre } from "./verre";

/*
  La barre des pages publiques : une lame de plexi teinté qui glisse au-dessus
  du tapis. Le slot d'authentification lit la session côté client (les pages
  restent statiques) : tant que l'état est inconnu, il n'affiche rien, pour
  éviter le flash du mauvais bouton.
*/

const LIENS = [
  { titre: "Simulateur", url: "/simulateur" },
  { titre: "Guides", url: "/guides" },
];

/** Plexi vert sombre : le texte reste blanc, que la barre passe sur le tapis ou sur une feuille. */
export const PLEXI_SOMBRE = { tintColor: "#06392d", saturation: 1.2 } as const;

function useConnecte(): boolean | null {
  const [connecte, setConnecte] = useState<boolean | null>(null);
  useEffect(() => {
    const supabase = createClient();
    // onAuthStateChange émet la session courante dès l'abonnement
    // (INITIAL_SESSION), puis chaque connexion/déconnexion.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setConnecte(session != null);
    });
    return () => subscription.unsubscribe();
  }, []);
  return connecte;
}

export function BarrePublique() {
  const chemin = usePathname();
  const router = useRouter();
  const connecte = useConnecte();
  const actif = (url: string) => chemin === url || chemin.startsWith(`${url}/`);

  return (
    <header className="no-print pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-5 sm:pt-4">
      <GlassCard
        blur={5}
        tint={0.74}
        optics={PLEXI_SOMBRE}
        className="pointer-events-auto flex h-16 w-full max-w-[1240px] items-center gap-2 rounded-full pr-2.5 pl-4 !text-white"
      >
        <Link
          href="/"
          className="mr-auto flex items-center gap-2.5 rounded-full pr-3"
        >
          <Marque />
          <span className="titre text-xl">Mes biens</span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {LIENS.map((l) => (
              <li key={l.url}>
                <Link
                  href={l.url}
                  aria-current={actif(l.url) ? "page" : undefined}
                  className="flex h-11 items-center rounded-full px-4 font-semibold transition-colors hover:bg-white/12 aria-[current=page]:bg-white aria-[current=page]:text-encre"
                >
                  {l.titre}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div
          className={cn(
            "hidden min-w-[17.5rem] items-center justify-end gap-1 transition-opacity duration-300 lg:flex",
            connecte == null && "opacity-0"
          )}
        >
          {connecte === true && (
            <LienVerre href="/app" taille="md">
              Ouvrir mes biens
            </LienVerre>
          )}
          {connecte === false && (
            <>
              <Link
                href="/connexion"
                className="flex h-11 items-center rounded-full px-4 font-semibold transition-colors hover:bg-white/12"
              >
                Se connecter
              </Link>
              <LienVerre href="/inscription" taille="md">
                Créer un compte
              </LienVerre>
            </>
          )}
        </div>

        <div className="lg:hidden">
          <GlassMenu>
            <GlassMenuTrigger aria-label="Menu" className="w-12 px-0">
              <Menu />
            </GlassMenuTrigger>
            <GlassMenuContent align="end">
              {LIENS.map((l) => (
                <GlassMenuItem key={l.url} onSelect={() => router.push(l.url)}>
                  {l.titre}
                </GlassMenuItem>
              ))}
              <GlassMenuSeparator />
              {connecte ? (
                <GlassMenuItem onSelect={() => router.push("/app")}>
                  Ouvrir mes biens
                </GlassMenuItem>
              ) : (
                <>
                  <GlassMenuItem onSelect={() => router.push("/connexion")}>
                    Se connecter
                  </GlassMenuItem>
                  <GlassMenuItem onSelect={() => router.push("/inscription")}>
                    Créer un compte
                  </GlassMenuItem>
                </>
              )}
            </GlassMenuContent>
          </GlassMenu>
        </div>
      </GlassCard>
    </header>
  );
}
