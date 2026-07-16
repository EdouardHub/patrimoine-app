"use client";

import * as React from "react";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { seConnecter, sInscrire, type EtatAuth } from "@/app/(auth)/actions";

const ETAT_INITIAL: EtatAuth = { erreur: null };

interface FormulaireAuthProps {
  mode: "connexion" | "inscription";
  suivant?: string;
}

export function FormulaireAuth({ mode, suivant }: FormulaireAuthProps) {
  const action = mode === "connexion" ? seConnecter : sInscrire;
  const [etat, soumettre, enCours] = useActionState(action, ETAT_INITIAL);
  const [mdpVisible, setMdpVisible] = useState(false);

  const estConnexion = mode === "connexion";

  return (
    <div className="w-full max-w-sm">
      <div className="rounded-2xl border border-border bg-card p-8">
        <h1 className="text-xl font-semibold tracking-tight">
          {estConnexion ? "Connexion" : "Créer un compte"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {estConnexion
            ? "Retrouvez vos biens et leur suivi fiscal."
            : "Ajoutez votre premier bien : parking, garage, box ou appartement."}
        </p>

        <form action={soumettre} className="mt-7 space-y-5">
          {suivant ? (
            <input type="hidden" name="suivant" value={suivant} />
          ) : null}

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium"
            >
              Adresse e-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="vous@exemple.fr"
              className="champ-input"
            />
          </div>

          <div>
            <label
              htmlFor="mot_de_passe"
              className="mb-1.5 block text-sm font-medium"
            >
              Mot de passe
            </label>
            <div className="relative">
              <input
                id="mot_de_passe"
                name="mot_de_passe"
                type={mdpVisible ? "text" : "password"}
                autoComplete={estConnexion ? "current-password" : "new-password"}
                required
                minLength={estConnexion ? undefined : 8}
                placeholder={estConnexion ? "Votre mot de passe" : "8 caractères minimum"}
                className="champ-input pr-11"
              />
              <button
                type="button"
                onClick={() => setMdpVisible((v) => !v)}
                aria-label={
                  mdpVisible
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground"
              >
                {mdpVisible ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {!estConnexion && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                8 caractères minimum. Vos données patrimoniales restent
                privées et ne sont jamais partagées.
              </p>
            )}
          </div>

          {etat.erreur && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-red-400"
            >
              {etat.erreur}
            </p>
          )}

          {etat.info && (
            <p
              role="status"
              className="rounded-lg border border-secondary/30 bg-secondary/10 px-3.5 py-2.5 text-sm text-secondary"
            >
              {etat.info}
            </p>
          )}

          <button
            type="submit"
            disabled={enCours}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02] disabled:scale-100 disabled:opacity-60"
          >
            {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
            {estConnexion ? "Se connecter" : "Créer mon compte"}
          </button>
        </form>
      </div>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        {estConnexion ? (
          <>
            Pas encore de compte ?{" "}
            <Link
              href="/inscription"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Créer un compte
            </Link>
          </>
        ) : (
          <>
            Déjà un compte ?{" "}
            <Link
              href="/connexion"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Se connecter
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
