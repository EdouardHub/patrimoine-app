"use client";

import * as React from "react";
import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";

/* Primitives de formulaire, à poser sur une feuille : libellé visible, aide
   permanente, erreur sous le champ (annoncée et reliée), cibles de 48 px. */

/** Relie le champ à son aide ou à son erreur (aria-describedby). */
const ContexteAide = createContext<string | undefined>(undefined);

interface ChampProps {
  id: string;
  label: string;
  aide?: string;
  erreur?: string;
  facultatif?: boolean;
  children: React.ReactNode;
}

export function Champ({
  id,
  label,
  aide,
  erreur,
  facultatif,
  children,
}: ChampProps) {
  const idAide = erreur || aide ? `${id}-aide` : undefined;
  return (
    <div className="min-w-0">
      <label
        id={`${id}-libelle`}
        htmlFor={id}
        className="mb-1.5 flex items-baseline justify-between gap-3 font-semibold"
      >
        {label}
        {facultatif && (
          <span className="legende flex-none font-normal text-muted-foreground">
            facultatif
          </span>
        )}
      </label>
      <ContexteAide.Provider value={idAide}>{children}</ContexteAide.Provider>
      {erreur ? (
        <p
          id={idAide}
          role="alert"
          className="mt-1.5 text-[0.9375rem] leading-snug font-semibold text-destructive"
        >
          {erreur}
        </p>
      ) : aide ? (
        <p
          id={idAide}
          className="mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground"
        >
          {aide}
        </p>
      ) : null}
    </div>
  );
}

interface ChampMontantProps {
  id: string;
  valeur: string;
  onChange: (v: string) => void;
  suffixe?: string;
  placeholder?: string;
  erreur?: boolean;
}

export function ChampMontant({
  id,
  valeur,
  onChange,
  suffixe = "€",
  placeholder,
  erreur,
}: ChampMontantProps) {
  const idAide = useContext(ContexteAide);
  return (
    <div className="relative">
      <input
        id={id}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={erreur || undefined}
        aria-describedby={idAide}
        className={cn(
          "champ-input font-semibold placeholder:font-normal",
          suffixe.length > 2 ? "!pr-14" : "!pr-10"
        )}
      />
      <span className="legende pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
        {suffixe}
      </span>
    </div>
  );
}

/** Groupe de boutons radio : un seul arrêt de tabulation, flèches pour changer. */
export function surFleches(e: React.KeyboardEvent<HTMLElement>) {
  const sens =
    e.key === "ArrowRight" || e.key === "ArrowDown"
      ? 1
      : e.key === "ArrowLeft" || e.key === "ArrowUp"
        ? -1
        : 0;
  if (!sens) return;
  const boutons = [
    ...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
  ];
  const ici = boutons.indexOf(document.activeElement as HTMLButtonElement);
  if (ici < 0) return;
  e.preventDefault();
  const suivant = boutons[(ici + sens + boutons.length) % boutons.length];
  suivant.focus();
  suivant.click();
}

export function ChoixOuiNon({
  valeur,
  onChange,
  idBase,
}: {
  valeur: boolean;
  onChange: (v: boolean) => void;
  idBase: string;
}) {
  const idAide = useContext(ContexteAide);
  const options = [
    { v: true, libelle: "Oui" },
    { v: false, libelle: "Non" },
  ];
  return (
    <div
      role="radiogroup"
      id={idBase}
      aria-labelledby={`${idBase}-libelle`}
      aria-describedby={idAide}
      onKeyDown={surFleches}
      className="flex w-full max-w-60 rounded-[3px] border-[1.5px] border-input bg-white p-[3px]"
    >
      {options.map((o) => (
        <button
          key={o.libelle}
          type="button"
          role="radio"
          aria-checked={valeur === o.v}
          tabIndex={valeur === o.v ? 0 : -1}
          onClick={() => onChange(o.v)}
          className={cn(
            "h-[2.4375rem] flex-1 rounded-[2px] font-semibold transition-colors",
            valeur === o.v
              ? "bg-encre text-white"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}
