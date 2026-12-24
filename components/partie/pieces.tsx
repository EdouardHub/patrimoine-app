"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { ClasseDpe } from "@/lib/types";
import { formatEuros, insecables } from "@/lib/format";
import type { ObjetJeu } from "@/lib/partie/etat";
import { imageBatiment, imageObjet, type BatimentJeu } from "@/lib/partie/plateau";
import { cn } from "@/lib/utils";

/* Les petites pièces du jeu, communes à tous les écrans. */

export const eur = (v: number) => formatEuros(Math.round(v));
export const signe = (v: number) => formatEuros(Math.round(v), { signe: true });

export function Vignette({ objet, className }: { objet: ObjetJeu; className?: string }) {
  return (
    <Image
      src={imageObjet(objet)}
      width={300}
      height={300}
      sizes="128px"
      alt=""
      loading="eager"
      className={cn("size-12 flex-none", className)}
    />
  );
}

export function Miniature({
  batiment,
  allume,
  className,
}: {
  batiment: BatimentJeu;
  allume: boolean;
  className?: string;
}) {
  return (
    <Image
      src={imageBatiment(batiment, allume)}
      width={640}
      height={640}
      sizes="320px"
      alt=""
      className={className}
    />
  );
}

/** Une phrase du jeu : ni un montant ni un nom composé n'y sont coupés en fin de ligne. */
export function Phrase({ texte }: { texte: string }) {
  return insecables(texte)
    .split(" ")
    .map((mot, i) => (
      <Fragment key={i}>
        {i > 0 && " "}
        {/\p{L}-\p{L}/u.test(mot) ? <span className="inline-block">{mot}</span> : mot}
      </Fragment>
    ));
}

/** Un montant qui roule d'une valeur à l'autre. */
export function Montant({ valeur, className }: { valeur: number; className?: string }) {
  const calme = useReducedMotion();
  const v = useSpring(valeur, { stiffness: 170, damping: 30 });
  const texte = useTransform(v, (x) => eur(x));
  useEffect(() => {
    if (calme) v.jump(valeur);
    else v.set(valeur);
  }, [v, valeur, calme]);
  return <motion.span className={className}>{texte}</motion.span>;
}

export function Barre({
  part,
  ton = "calme",
  className,
}: {
  /** De 0 à 1. */
  part: number;
  ton?: "calme" | "attente" | "souci";
  className?: string;
}) {
  return (
    <span className={cn("j-barre", className)} data-ton={ton} aria-hidden="true">
      <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, part))})` }} />
    </span>
  );
}

export function Dpe({ classe }: { classe: ClasseDpe }) {
  return (
    <span className={`j-dpe j-dpe-${classe.toLowerCase()}`}>
      <span className="sr-only">Classe énergie </span>
      {classe}
    </span>
  );
}

/** Une mesure, et derrière elle ce qui la fait. Une seule s'ouvre à la fois. */
export function Mesure({
  libelle,
  valeur,
  mot,
  className,
  children,
}: {
  libelle: string;
  valeur: React.ReactNode;
  mot?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const fermer = (ev: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (ev instanceof KeyboardEvent ? ev.key === "Escape" : !d.contains(ev.target as Node)) {
        d.open = false;
        if (ev instanceof KeyboardEvent) d.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", fermer);
    document.addEventListener("keydown", fermer);
    return () => {
      document.removeEventListener("pointerdown", fermer);
      document.removeEventListener("keydown", fermer);
    };
  }, []);
  return (
    <details ref={ref} name="mesures" className={cn("j-mesure", className)}>
      <summary>
        <span className="j-mesure-nom">{libelle}</span>
        <span className="j-mesure-val">{valeur}</span>
        {mot != null && <span className="j-mesure-mot">{mot}</span>}
      </summary>
      <div className="volet j-mesure-corps">{children}</div>
    </details>
  );
}

/** Des lignes « ce qui compte, combien », et leur total. */
export function Detail({
  lignes,
  total,
  ecrire,
}: {
  lignes: { libelle: string; valeur: number }[];
  total?: { libelle: string; valeur: number };
  ecrire: (v: number) => string;
}) {
  return (
    <dl className="j-detail">
      {lignes.map((l, i) => (
        <div key={`${l.libelle}-${i}`}>
          <dt>{l.libelle}</dt>
          <dd className={cn(l.valeur < 0 && "text-destructive")}>{ecrire(l.valeur)}</dd>
        </div>
      ))}
      {total && (
        <div className="j-detail-total">
          <dt>{total.libelle}</dt>
          <dd>{ecrire(total.valeur)}</dd>
        </div>
      )}
    </dl>
  );
}

/** Un tableau plus large que l'écran glisse sous sa première colonne. */
export function Defilant({ nom, children }: { nom: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [deborde, setDeborde] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const voir = new ResizeObserver(() => setDeborde(el.scrollWidth > el.clientWidth + 1));
    voir.observe(el);
    return () => voir.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className="j-defilant"
      {...(deborde && { role: "region", "aria-label": `${nom}, tableau à faire défiler`, tabIndex: 0 })}
    >
      {children}
    </div>
  );
}

export function Curseur({
  libelle,
  valeur,
  min,
  max,
  pas,
  dire,
  aide,
  changer,
}: {
  libelle: string;
  valeur: number;
  min: number;
  max: number;
  pas: number;
  dire: string;
  aide?: React.ReactNode;
  changer: (v: number) => void;
}) {
  const id = useId();
  const part = max > min ? (valeur - min) / (max - min) : 0;
  return (
    <div className="j-curseur">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold">
          {libelle}
        </label>
        <output htmlFor={id} className="text-[1.1875rem] font-[680]">
          {dire}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={pas}
        value={valeur}
        disabled={max <= min}
        aria-valuetext={dire}
        style={{ "--part": part } as React.CSSProperties}
        onChange={(ev) => changer(Number(ev.target.value))}
      />
      {aide && <p className="text-[0.9375rem] text-muted-foreground">{aide}</p>}
    </div>
  );
}

/** Un choix parmi quelques-uns, dans son logement. */
export function Choisir<T extends string | number>({
  nom,
  valeur,
  options,
  changer,
  className,
}: {
  nom: string;
  valeur: T;
  options: { cle: T; libelle: string; ferme?: string | null }[];
  changer: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("zooms j-zooms", className)} role="group" aria-label={nom}>
      {options.map((o) => (
        <button
          key={o.cle}
          type="button"
          aria-pressed={o.cle === valeur}
          disabled={!!o.ferme && o.cle !== valeur}
          title={o.ferme ?? undefined}
          onClick={() => changer(o.cle)}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}

/** Un réglage qu'on allume ou qu'on éteint, et ce qu'il change. */
export function Bascule({
  libelle,
  mot,
  actif,
  changer,
}: {
  libelle: string;
  mot: string;
  actif: boolean;
  changer: (v: boolean) => void;
}) {
  return (
    <label className="j-bascule">
      <input
        type="checkbox"
        role="switch"
        checked={actif}
        onChange={(ev) => changer(ev.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{libelle}</span>
        <span className="block text-[0.9375rem] text-muted-foreground">{mot}</span>
      </span>
    </label>
  );
}
