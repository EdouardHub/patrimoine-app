"use client";

import Link from "next/link";
import {
  GlassButton,
  type GlassButtonProps,
} from "@/components/liquid-glass";
import { cn } from "@/lib/utils";

/*
  Les boutons en plexi. Trois teintes : le jaune du cutter (l'action de
  l'écran, une seule), l'encre (action sur une feuille), le clair (secondaire
  sur le tapis, dont le verre courbe la trame).
*/

const TONS = {
  cutter: "bg-cutter text-encre",
  encre: "bg-encre text-white",
  clair: "text-white data-[glass-tone=light]:text-encre",
} as const;

export type TonVerre = keyof typeof TONS;

export function LienVerre({
  href,
  children,
  ton = "cutter",
  taille = "lg",
  icone,
  iconePosition = "end",
  className,
  ...reste
}: {
  href: string;
  children: React.ReactNode;
  ton?: TonVerre;
  taille?: GlassButtonProps["size"];
  icone?: React.ReactNode;
  iconePosition?: "start" | "end";
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <GlassButton
      asChild
      size={taille}
      material={ton === "clair" ? "clear" : "tinted"}
      tint={ton === "clair" ? 0.08 : undefined}
      icon={icone}
      iconPosition={iconePosition}
      className={cn(TONS[ton], className)}
    >
      <Link href={href} {...reste}>
        {children}
      </Link>
    </GlassButton>
  );
}

export function BoutonVerre({
  children,
  ton = "cutter",
  taille = "lg",
  icone,
  iconePosition = "end",
  className,
  ...reste
}: {
  children?: React.ReactNode;
  ton?: TonVerre;
  taille?: GlassButtonProps["size"];
  icone?: React.ReactNode;
  iconePosition?: "start" | "end";
  className?: string;
} & Omit<
  GlassButtonProps,
  "children" | "size" | "icon" | "iconPosition" | "material" | "className"
>) {
  return (
    <GlassButton
      size={taille}
      material={ton === "clair" ? "clear" : "tinted"}
      tint={ton === "clair" ? 0.08 : undefined}
      icon={icone}
      iconPosition={iconePosition}
      className={cn(TONS[ton], className)}
      {...reste}
    >
      {children}
    </GlassButton>
  );
}
