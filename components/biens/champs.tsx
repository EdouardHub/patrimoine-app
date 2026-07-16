"use client";

import * as React from "react";
import { Info } from "lucide-react";

/* Primitives de formulaire du wizard : label visible, aide persistante,
   erreur sous le champ, cibles tactiles 44px. */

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
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium"
      >
        {label}
        {facultatif && (
          <span className="text-xs font-normal text-zinc-600">facultatif</span>
        )}
      </label>
      {children}
      {erreur ? (
        <p role="alert" className="mt-1.5 text-xs text-red-400">
          {erreur}
        </p>
      ) : aide ? (
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {aide}
        </p>
      ) : null}
    </div>
  );
}

interface ChampTexteProps {
  id: string;
  valeur: string;
  onChange: (v: string) => void;
  placeholder?: string;
  erreur?: boolean;
  inputMode?: "text" | "decimal" | "numeric";
  autoComplete?: string;
}

export function ChampTexte({
  id,
  valeur,
  onChange,
  placeholder,
  erreur,
  inputMode = "text",
  autoComplete,
}: ChampTexteProps) {
  return (
    <input
      id={id}
      value={valeur}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      inputMode={inputMode}
      autoComplete={autoComplete}
      className={`champ-input ${erreur ? "border-destructive/60" : ""}`}
    />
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
  return (
    <div className="relative">
      <input
        id={id}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
        className={`champ-input pr-12 tabular-nums ${
          erreur ? "border-destructive/60" : ""
        }`}
      />
      <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-zinc-500">
        {suffixe}
      </span>
    </div>
  );
}

export function ChampDate({
  id,
  valeur,
  onChange,
}: {
  id: string;
  valeur: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      id={id}
      type="date"
      value={valeur}
      onChange={(e) => onChange(e.target.value)}
      className="champ-input"
    />
  );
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
  const options = [
    { v: true, libelle: "Oui" },
    { v: false, libelle: "Non" },
  ];
  return (
    <div role="radiogroup" id={idBase} className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <button
          key={o.libelle}
          type="button"
          role="radio"
          aria-checked={valeur === o.v}
          onClick={() => onChange(o.v)}
          className={`h-11 rounded-lg border text-sm transition-colors ${
            valeur === o.v
              ? "border-white/30 bg-white/10 font-medium text-foreground"
              : "border-border text-muted-foreground hover:border-white/15 hover:text-foreground"
          }`}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}

interface OptionCarte<T extends string> {
  v: T;
  titre: string;
  description: string;
}

/** Choix exclusif présenté en cartes (2 ou 3 options). */
export function SelecteurCartes<T extends string>({
  valeur,
  onChange,
  options,
  ariaLabel,
}: {
  valeur: T;
  onChange: (v: T) => void;
  options: OptionCarte<T>[];
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`grid gap-2 ${
        options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
      }`}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={valeur === o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-xl border p-4 text-left transition-colors ${
            valeur === o.v
              ? "border-white/30 bg-white/10"
              : "border-border hover:border-white/15"
          }`}
        >
          <div
            className={`text-sm font-semibold ${
              valeur === o.v ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {o.titre}
          </div>
          <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {o.description}
          </div>
        </button>
      ))}
    </div>
  );
}

export function SelecteurRegime({
  valeur,
  onChange,
}: {
  valeur: "micro" | "reel";
  onChange: (v: "micro" | "reel") => void;
}) {
  return (
    <SelecteurCartes
      valeur={valeur}
      onChange={onChange}
      ariaLabel="Régime d'imposition actuel"
      options={[
        {
          v: "micro",
          titre: "Micro-foncier",
          description:
            "Abattement forfaitaire de 30 %, aucune charge à détailler.",
        },
        {
          v: "reel",
          titre: "Régime réel",
          description: "Déduction des charges réelles, engagement de 3 ans.",
        },
      ]}
    />
  );
}

/** Note fiscale contextuelle : le moment "expertise", seul usage de l'ambre ici. */
export function NoteFiscale({
  children,
  source,
}: {
  children: React.ReactNode;
  source?: string;
}) {
  return (
    <div className="flex gap-3 rounded-lg border border-secondary/20 bg-secondary/5 p-3.5">
      <Info className="mt-0.5 h-4 w-4 flex-none text-secondary" />
      <div className="text-xs leading-relaxed text-zinc-300">
        {children}
        {source && (
          <span className="mt-1 block text-zinc-500">Source : {source}</span>
        )}
      </div>
    </div>
  );
}
