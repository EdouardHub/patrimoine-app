"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import { Lock, Sparkles, Check } from "lucide-react";
import { enregistrerInteretPremium } from "@/app/premium/actions";
import type { FeaturePremium } from "@/lib/premium";

/*
  « Verrou » de l'offre Optimisation personnalisée — phase fake-door.

  Ce n'est PAS un simple mur : il présente ce que le paiement débloque (adapté à
  VOS données), puis mesure l'intention. Au clic « Débloquer », on enregistre
  l'intérêt (aucun débit, aucun accès accordé : honnête), puis on pose une
  micro-question de prix pour la découverte de valeur. Le vrai paiement viendra
  en phase 3.

  Formulation : « adapté à votre situation », jamais « conseil personnalisé ».
*/

const PRIX_BUCKETS: { libelle: string; valeur: number }[] = [
  { libelle: "Moins de 30 €", valeur: 20 },
  { libelle: "30 à 50 €", valeur: 40 },
  { libelle: "50 à 80 €", valeur: 65 },
  { libelle: "Plus de 80 €", valeur: 100 },
];

type Etape = "idle" | "prix" | "merci";

export function VerrouPremium({
  feature,
  titre,
  description,
  cta = "Débloquer l'optimisation personnalisée",
  compact = false,
}: {
  feature: FeaturePremium;
  titre: string;
  description: string;
  cta?: string;
  compact?: boolean;
}) {
  const [etape, setEtape] = useState<Etape>("idle");
  const [enCours, startTransition] = useTransition();

  function declencher() {
    startTransition(async () => {
      await enregistrerInteretPremium({ feature });
      setEtape("prix");
    });
  }

  function repondrePrix(valeur: number | null) {
    startTransition(async () => {
      await enregistrerInteretPremium({ feature, prixMax: valeur });
      setEtape("merci");
    });
  }

  return (
    <div
      className={`rounded-xl border border-secondary/25 bg-secondary/5 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      {etape === "merci" ? (
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex-none rounded-md bg-secondary/15 p-1.5 text-secondary">
            <Check className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Merci, c&apos;est noté.</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              L&apos;accès fondateur ouvre très bientôt. On vous prévient dès son
              ouverture, au prix de lancement. Rien n&apos;a été débité.
            </p>
          </div>
        </div>
      ) : etape === "prix" ? (
        <div>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex-none rounded-md bg-secondary/15 p-1.5 text-secondary">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">Une dernière question.</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Pour cette optimisation adaptée à votre situation (mise à jour
                chaque année), quel prix annuel vous semblerait juste ?
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {PRIX_BUCKETS.map((b) => (
              <button
                key={b.valeur}
                type="button"
                disabled={enCours}
                onClick={() => repondrePrix(b.valeur)}
                className="h-9 rounded-lg border border-border px-3.5 text-xs text-foreground transition-colors hover:border-white/30 disabled:opacity-50"
              >
                {b.libelle}
              </button>
            ))}
            <button
              type="button"
              disabled={enCours}
              onClick={() => repondrePrix(null)}
              className="h-9 rounded-lg px-3 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              Je ne sais pas
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex-none rounded-md bg-secondary/15 p-2 text-secondary">
              <Lock className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${compact ? "text-sm" : "text-base"}`}>
                {titre}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              disabled={enCours}
              onClick={declencher}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {cta}
            </button>
            <span className="text-xs text-muted-foreground">
              Accès fondateur — à partir de 39 €/an. Rien n&apos;est débité.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
