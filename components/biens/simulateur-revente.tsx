"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import type { Bien } from "@/lib/types";
import { parseMontant, formatEuros } from "@/lib/format";
import { calculerPlusValue } from "@/lib/moteur/plusvalue";
import { enregistrerSimulation } from "@/app/app/biens/actions";
import { Champ, ChampMontant, ChoixOuiNon } from "./champs";

/*
  Scénario "garder ou revendre" : plus-value à la revente avec la vraie
  mécanique des abattements (exonération IR à 22 ans, PS à 30 ans,
  exonération totale si cession <= 15 000 €), face au rendement de la
  conservation.
*/

function anneesDetenues(dateIso: string): number {
  const d = new Date(dateIso);
  const maintenant = new Date();
  let annees = maintenant.getFullYear() - d.getFullYear();
  const anniversaire = new Date(d);
  anniversaire.setFullYear(d.getFullYear() + annees);
  if (anniversaire.getTime() > maintenant.getTime()) annees -= 1;
  return Math.max(0, annees);
}

function n(s: string): number | null {
  const v = parseMontant(s);
  return v == null || Number.isNaN(v) ? null : v;
}

function Ligne({
  libelle,
  valeur,
  soustrait = false,
  fort = false,
}: {
  libelle: string;
  valeur: string;
  soustrait?: boolean;
  fort?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <dt className={fort ? "font-semibold" : "text-muted-foreground"}>
        {libelle}
      </dt>
      <dd
        className={`text-right tabular-nums ${
          fort ? "text-lg font-bold" : "font-medium"
        }`}
      >
        {soustrait ? "− " : ""}
        {valeur}
      </dd>
    </div>
  );
}

export function SimulateurRevente({
  bien,
  cashFlowAnnuel,
  amortissementAnnuelMeuble,
}: {
  bien: Bien;
  cashFlowAnnuel: number | null;
  /** Meublé (LMNP) : amortissement annuel estimé, pour réintégrer les amortissements cumulés à la plus-value (réforme 2025). */
  amortissementAnnuelMeuble?: number;
}) {
  const anneesConnues = bien.date_achat ? anneesDetenues(bien.date_achat) : null;
  const [prixCession, setPrixCession] = useState("");
  const [anneesSaisies, setAnneesSaisies] = useState("");
  const [forfaitTravaux, setForfaitTravaux] = useState(true);
  const [enCours, startTransition] = useTransition();
  const [sauvegardee, setSauvegardee] = useState(false);

  const annees = anneesConnues ?? n(anneesSaisies);
  const prix = n(prixCession);
  const valeurEntree = bien.prix_achat;

  const pret =
    prix != null && prix > 0 && annees != null && valeurEntree != null;

  const amortissementsReintegres =
    amortissementAnnuelMeuble != null && annees != null
      ? amortissementAnnuelMeuble * annees
      : 0;

  const resultat = pret
    ? calculerPlusValue({
        prixCession: prix,
        prixAcquisition: valeurEntree,
        fraisAcquisitionReels:
          (bien.frais_notaire ?? 0) + (bien.frais_agence ?? 0) || null,
        acquisitionTitreOnereux: bien.mode_acquisition === "achat",
        anneesDetention: annees,
        appliquerForfaitTravaux: forfaitTravaux,
        amortissementsReintegres,
      })
    : null;

  const eur = (v: number) => formatEuros(v, { decimales: 0 });

  function sauvegarder() {
    if (!resultat || !pret) return;
    startTransition(async () => {
      const r = await enregistrerSimulation({
        bienId: bien.id,
        type: "revente",
        params: {
          prix_cession: prix,
          annees_detention: annees,
          forfait_travaux: forfaitTravaux,
        },
        resultat: {
          impot_total: resultat.impotTotal,
          net_vendeur: resultat.netVendeur,
          exonere_15k: resultat.exonere15k,
        },
      });
      if (r.ok) setSauvegardee(true);
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Garder ou revendre ?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Impôt sur la plus-value selon votre durée de détention, et net
        vendeur réel.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Champ id="rev-prix" label="Prix de cession envisagé">
          <ChampMontant
            id="rev-prix"
            valeur={prixCession}
            onChange={(v) => {
              setPrixCession(v);
              setSauvegardee(false);
            }}
            placeholder="16 000"
          />
        </Champ>
        {anneesConnues == null ? (
          <Champ
            id="rev-annees"
            label="Années de détention"
            aide="La date d'acquisition n'est pas renseignée sur la fiche."
          >
            <ChampMontant
              id="rev-annees"
              valeur={anneesSaisies}
              onChange={(v) => setAnneesSaisies(v)}
              suffixe="ans"
              placeholder="8"
            />
          </Champ>
        ) : (
          <Champ
            id="rev-forfait"
            label="Forfait travaux de 15 % ?"
            aide="Sans justificatif, pour un bien détenu depuis au moins 5 ans. Presque toujours avantageux."
          >
            <ChoixOuiNon
              idBase="rev-forfait"
              valeur={forfaitTravaux}
              onChange={setForfaitTravaux}
            />
          </Champ>
        )}
      </div>

      {valeurEntree == null && (
        <p className="mt-4 text-sm text-muted-foreground">
          Renseignez d&apos;abord le prix d&apos;achat (ou la valeur de
          transmission) sur la fiche du bien : c&apos;est la base du calcul de
          plus-value.
        </p>
      )}

      {resultat && pret && (
        <>
          <dl className="mt-6 space-y-2 border-t border-border pt-4">
            <Ligne libelle="Prix de cession" valeur={eur(prix)} />
            <Ligne
              libelle={`Prix de revient (entrée ${eur(valeurEntree)} + frais ${eur(
                resultat.fraisRetenus
              )}${
                resultat.forfaitTravauxRetenu > 0
                  ? ` + forfait travaux ${eur(resultat.forfaitTravauxRetenu)}`
                  : ""
              }${
                resultat.amortissementsReintegres > 0
                  ? ` − amortissements ${eur(resultat.amortissementsReintegres)}`
                  : ""
              })`}
              valeur={eur(resultat.prixRevient)}
              soustrait
            />
            <Ligne libelle="Plus-value brute" valeur={eur(resultat.plusValueBrute)} />
            {resultat.exonere15k ? (
              <p className="rounded-lg border border-border bg-[#0f0f0f] px-3.5 py-2.5 text-sm">
                Prix de cession inférieur ou égal à 15 000 € :{" "}
                <span className="font-semibold">
                  plus-value totalement exonérée
                </span>
                , aucun impôt.
              </p>
            ) : resultat.moinsValue ? (
              <p className="rounded-lg border border-border bg-[#0f0f0f] px-3.5 py-2.5 text-sm text-muted-foreground">
                Moins-value : aucun impôt à payer (et rien à imputer
                ailleurs).
              </p>
            ) : (
              <>
                <Ligne
                  libelle={`Impôt sur le revenu 19 % (abattement ${Math.round(
                    resultat.abattementIRPct * 100
                  )} % après ${annees} ans)`}
                  valeur={eur(resultat.impotIR)}
                  soustrait
                />
                <Ligne
                  libelle={`Prélèvements sociaux 17,2 % (abattement ${Math.round(
                    resultat.abattementPSPct * 100
                  )} %)`}
                  valeur={eur(resultat.impotPS)}
                  soustrait
                />
                {resultat.surtaxe > 0 && (
                  <Ligne
                    libelle="Surtaxe plus-value élevée (2 à 6 %)"
                    valeur={eur(resultat.surtaxe)}
                    soustrait
                  />
                )}
              </>
            )}
            <div className="border-t border-border pt-2.5">
              <Ligne libelle="Net vendeur" valeur={eur(resultat.netVendeur)} fort />
            </div>
          </dl>

          {resultat.surtaxePossible && (
            <p className="mt-3 text-xs text-muted-foreground">
              Votre plus-value imposable dépasse 50 000 € : la surtaxe
              progressive (art. 1609 nonies G) est incluse ci-dessus.
            </p>
          )}

          {resultat.amortissementsReintegres > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Meublé (LMNP) : environ {eur(resultat.amortissementsReintegres)}{" "}
              d&apos;amortissements déduits sont réintégrés au prix de revient
              (réforme 2025), ce qui augmente la plus-value. Estimation
              (amortissement annuel × années). Les biens en résidences-services
              n&apos;y sont pas soumis.
            </p>
          )}

          {/* Et si vous gardez ? */}
          <div className="mt-5 rounded-xl border border-border bg-[#0f0f0f] p-4 text-sm leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">
              Et en gardant ce bien ?
            </span>{" "}
            {cashFlowAnnuel != null
              ? `Il dégage ${formatEuros(cashFlowAnnuel, {
                  signe: true,
                })} par an de cash-flow avant impôts. `
              : ""}
            {annees < 22
              ? `L'exonération d'impôt sur la plus-value arrive dans ${
                  22 - annees
                } ans, celle des prélèvements sociaux dans ${30 - annees} ans : chaque année de détention réduit l'impôt de sortie.`
              : annees < 30
                ? `La plus-value est déjà exonérée d'impôt ; l'exonération des prélèvements sociaux arrive dans ${
                    30 - annees
                  } ans.`
                : "La plus-value est totalement exonérée : la fiscalité ne pousse plus à attendre."}
          </div>

          <button
            type="button"
            onClick={sauvegarder}
            disabled={enCours || sauvegardee}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
          >
            {enCours ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : sauvegardee ? (
              <Check className="h-4 w-4" />
            ) : null}
            {sauvegardee ? "Simulation enregistrée" : "Enregistrer cette simulation"}
          </button>
        </>
      )}
    </section>
  );
}
