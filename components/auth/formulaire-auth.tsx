"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { seConnecter, sInscrire, type EtatAuth } from "@/app/(auth)/actions";
import { MAQUETTES } from "@/components/etabli/maquettes";
import { Feuille } from "@/components/etabli/matieres";
import { Socle } from "@/components/etabli/socle";
import { BoutonVerre } from "@/components/etabli/verre";

const ETAT_INITIAL: EtatAuth = { erreur: null };

interface FormulaireAuthProps {
  mode: "connexion" | "inscription";
  suivant?: string;
}

export function FormulaireAuth({ mode, suivant }: FormulaireAuthProps) {
  const estConnexion = mode === "connexion";
  const [etat, soumettre, enCours] = useActionState(
    estConnexion ? seConnecter : sInscrire,
    ETAT_INITIAL
  );
  const [mdpVisible, setMdpVisible] = useState(false);
  // React vide les champs après une action : on garde l'adresse saisie.
  const [email, setEmail] = useState("");

  return (
    <>
      {/* Mobile : une maquette posée sur le bord de la feuille */}
      <div
        aria-hidden="true"
        className="relative z-10 mx-auto -mb-9 w-44 lg:hidden"
      >
        <Socle
          maquette={estConnexion ? MAQUETTES.garage : MAQUETTES.parking}
          reserve
          priorite
          tailles="180px"
        />
      </div>

      <Feuille className="!pt-12 sm:!p-9 max-lg:sm:!pt-14">
        <h1 className="titre text-[1.9rem]">
          {estConnexion ? "Connexion" : "Créer un compte"}
        </h1>
        <p className="mt-2.5 text-muted-foreground">
          {estConnexion
            ? "Retrouvez vos biens et leur suivi fiscal."
            : "Posez votre premier bien : parking, garage, box ou appartement."}
        </p>

        <form action={soumettre} className="mt-7 space-y-5">
          {suivant ? (
            <input type="hidden" name="suivant" value={suivant} />
          ) : null}

          <div>
            <label htmlFor="email" className="mb-1.5 block font-semibold">
              Adresse e-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.fr"
              className="champ-input"
            />
          </div>

          <div>
            <label htmlFor="mot_de_passe" className="mb-1.5 block font-semibold">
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
                aria-describedby={estConnexion ? undefined : "mdp-aide"}
                className="champ-input !pr-14"
              />
              <button
                type="button"
                onClick={() => setMdpVisible((v) => !v)}
                aria-label={
                  mdpVisible
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                className="absolute top-0 right-0 grid size-12 place-items-center text-muted-foreground transition-colors hover:text-foreground"
              >
                {mdpVisible ? (
                  <EyeOff className="size-5" />
                ) : (
                  <Eye className="size-5" />
                )}
              </button>
            </div>
            {!estConnexion && (
              <p
                id="mdp-aide"
                className="mt-1.5 text-[0.9375rem] leading-snug text-muted-foreground"
              >
                8 caractères minimum. Vos données patrimoniales restent privées
                et ne sont jamais partagées.
              </p>
            )}
          </div>

          {etat.erreur && (
            <p
              role="alert"
              className="border-l-[5px] border-destructive py-0.5 pl-3.5 font-semibold text-destructive"
            >
              {etat.erreur}
            </p>
          )}
          {etat.info && (
            <p
              role="status"
              className="border-l-[5px] border-success py-0.5 pl-3.5 font-semibold text-success"
            >
              {etat.info}
            </p>
          )}

          <BoutonVerre
            type="submit"
            disabled={enCours}
            icone={enCours ? <Loader2 className="animate-spin" /> : undefined}
            iconePosition="start"
            className="w-full"
          >
            {estConnexion ? "Se connecter" : "Créer mon compte"}
          </BoutonVerre>
        </form>

        <p className="mt-6 border-t border-border pt-4 text-muted-foreground">
          {estConnexion ? "Pas encore de compte ? " : "Déjà un compte ? "}
          <Link
            href={estConnexion ? "/inscription" : "/connexion"}
            className="lien inline-flex min-h-11 items-center font-semibold text-foreground"
          >
            {estConnexion ? "Créer un compte" : "Se connecter"}
          </Link>
        </p>
      </Feuille>
    </>
  );
}
