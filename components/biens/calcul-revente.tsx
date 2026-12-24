"use client";

import { useState } from "react";
import { Defilant } from "@/components/suivi/tableau";
import { enSaisie } from "@/components/suivi/champs";
import { formatEuros, formatPourcent, parseMontant } from "@/lib/format";
import {
  abattementIR,
  abattementPS,
  calculerPlusValue,
  FORFAIT_FRAIS_ACQUISITION,
  FORFAIT_TRAVAUX,
  SEUIL_EXONERATION_CESSION,
  TAUX_IR_PV,
  TAUX_PS_PV,
} from "@/lib/moteur/plusvalue";

/*
  L'impôt de plus-value à une date de vente, puis la même vente décalée d'année
  en année : les abattements avancent seuls, c'est la seule variable qui bouge.
*/

export interface DepartRevente {
  prix: number | null;
  annees: number | null;
  acquisition: number;
  frais: number;
  titreOnereux: boolean;
  /** null : bien qui ne s'amortit pas, le champ n'a pas lieu d'être. */
  amortissements: number | null;
  /** Capital restant dû aujourd'hui ; null : inconnu. */
  dette: number | null;
}

const lire = (s: string) => {
  const v = parseMontant(s);
  return v == null || Number.isNaN(v) || v < 0 ? null : v;
};

export function CalculRevente({ depart }: { depart: DepartRevente }) {
  const [prix, setPrix] = useState(enSaisie(depart.prix));
  const [annees, setAnnees] = useState(enSaisie(depart.annees));
  const [amortis, setAmortis] = useState(enSaisie(depart.amortissements));
  const [travaux, setTravaux] = useState(true);

  const p = lire(prix);
  const a = lire(annees);
  const calculer = (duree: number) =>
    calculerPlusValue({
      prixCession: p ?? 0,
      prixAcquisition: depart.acquisition,
      fraisAcquisitionReels: depart.frais || null,
      acquisitionTitreOnereux: depart.titreOnereux,
      anneesDetention: Math.floor(duree),
      appliquerForfaitTravaux: travaux,
      amortissementsReintegres: lire(amortis) ?? 0,
    });
  const r = p != null && p > 0 && a != null ? calculer(a) : null;

  const lignes: [string, number, boolean?][] = r
    ? [
        ["Prix de vente", p!],
        ["Prix d'acquisition", -depart.acquisition],
        [
          depart.titreOnereux &&
          r.fraisRetenus > depart.frais
            ? `Frais d'acquisition, forfait ${formatPourcent(FORFAIT_FRAIS_ACQUISITION * 100)}`
            : "Frais d'acquisition réels",
          -r.fraisRetenus,
        ],
        ...(r.forfaitTravauxRetenu
          ? ([
              [
                `Travaux, forfait ${formatPourcent(FORFAIT_TRAVAUX * 100, 0)}`,
                -r.forfaitTravauxRetenu,
              ],
            ] as [string, number][])
          : []),
        ...(r.amortissementsReintegres
          ? ([["Amortissements réintégrés", r.amortissementsReintegres]] as [
              string,
              number,
            ][])
          : []),
        [r.moinsValue ? "Moins-value" : "Plus-value brute", p! - r.prixRevient, true],
      ]
    : [];

  return (
    <div>
      <div className="grid items-end gap-x-4 gap-y-4 px-5 py-5 sm:grid-cols-2 lg:grid-cols-4">
        <Entree libelle="Prix de vente net vendeur" suffixe="€" valeur={prix} onChange={setPrix} />
        <Entree libelle="Années révolues à la vente" suffixe="ans" valeur={annees} onChange={setAnnees} />
        {depart.amortissements != null && (
          <Entree
            libelle="Amortissements déduits"
            suffixe="€"
            valeur={amortis}
            onChange={setAmortis}
          />
        )}
        <label className="flex min-h-12 cursor-pointer items-center gap-2.5 font-semibold">
          <input
            type="checkbox"
            checked={travaux}
            onChange={(e) => setTravaux(e.target.checked)}
            className="size-5 flex-none accent-secondary"
          />
          Travaux au forfait, {formatPourcent(FORFAIT_TRAVAUX * 100, 0)}
        </label>
      </div>

      {r ? (
        <>
          <div className="grid border-t border-border lg:grid-cols-2 lg:divide-x lg:divide-border">
            <table className="tableau self-start" aria-live="polite">
              <tbody>
                {lignes.map(([l, v, fort]) => (
                  <tr key={l} className={fort ? "font-bold" : undefined}>
                    <td>{l}</td>
                    <td className="n">{formatEuros(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="tableau self-start max-lg:border-t max-lg:border-border">
              <tbody>
                {r.exonere15k ? (
                  <tr>
                    <td colSpan={2}>
                      Exonérée : prix de vente de{" "}
                      {formatEuros(SEUIL_EXONERATION_CESSION)} au plus.
                    </td>
                  </tr>
                ) : (
                  <>
                    <tr>
                      <td>
                        Impôt sur le revenu, {formatPourcent(TAUX_IR_PV * 100, 0)}
                        <Abattement v={r.abattementIRPct} />
                      </td>
                      <td className="n">{formatEuros(r.impotIR)}</td>
                    </tr>
                    <tr>
                      <td>
                        Prélèvements sociaux, {formatPourcent(TAUX_PS_PV * 100)}
                        <Abattement v={r.abattementPSPct} />
                      </td>
                      <td className="n">{formatEuros(r.impotPS)}</td>
                    </tr>
                    {r.surtaxe > 0 && (
                      <tr>
                        <td>Surtaxe au-delà de 50 000 €</td>
                        <td className="n">{formatEuros(r.surtaxe)}</td>
                      </tr>
                    )}
                  </>
                )}
                <tr>
                  <td>Capital restant dû aujourd&apos;hui</td>
                  <td className="n">
                    {depart.dette == null ? "—" : formatEuros(depart.dette)}
                  </td>
                </tr>
                <tr className="font-bold">
                  <td>
                    {depart.dette
                      ? "Net après impôt et remboursement"
                      : "Net après impôt"}
                  </td>
                  <td className="n">
                    {formatEuros(r.netVendeur - (depart.dette ?? 0))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {!r.exonere15k && !r.moinsValue && a! < 30 && (
            <div className="border-t border-border">
              <h3 className="px-5 pt-4 pb-1 font-bold">
                Au même prix, plus tard
              </h3>
              <Defilant libelle="Impôt selon l'année de vente">
                <table className="tableau min-w-[34rem]">
                  <thead>
                    <tr>
                      <th scope="col">Détention</th>
                      <th scope="col" className="n">Abattement IR</th>
                      <th scope="col" className="n">Abattement PS</th>
                      <th scope="col" className="n">Impôt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jalons(Math.floor(a!)).map((d) => (
                      <tr key={d}>
                        <th scope="row">{d} ans</th>
                        <td className="n">
                          {formatPourcent(abattementIR(d) * 100, 0)}
                        </td>
                        <td className="n">
                          {formatPourcent(
                            abattementPS(d) * 100,
                            d < 6 || d >= 30 ? 0 : 1
                          )}
                        </td>
                        <td className="n font-semibold">
                          {formatEuros(calculer(d).impotTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Defilant>
            </div>
          )}
        </>
      ) : (
        <p className="border-t border-border px-5 py-4 text-muted-foreground">
          Il manque le prix de vente ou la durée de détention.
        </p>
      )}
    </div>
  );
}

/** Durées qui changent quelque chose : la durée saisie, les suivantes, puis 22 et 30 ans. */
function jalons(a: number): number[] {
  return [...new Set([a, a + 1, a + 2, a + 5, a + 10, 22, 30])]
    .filter((d) => d >= a && d <= 30)
    .sort((x, y) => x - y);
}

function Abattement({ v }: { v: number }) {
  return v > 0 ? (
    <span className="legende block text-muted-foreground">
      après abattement de {formatPourcent(v * 100, v * 100 === Math.round(v * 100) ? 0 : 1)}
    </span>
  ) : null;
}

function Entree({
  libelle,
  suffixe,
  valeur,
  onChange,
}: {
  libelle: string;
  suffixe: string;
  valeur: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="min-w-0">
      <span className="mb-1 block text-[0.9375rem] font-semibold">{libelle}</span>
      <span className="relative block">
        <input
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          className={
            suffixe.length > 2
              ? "champ-input !pr-12 tabular-nums"
              : "champ-input !pr-9 tabular-nums"
          }
        />
        <span className="legende pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
          {suffixe}
        </span>
      </span>
    </label>
  );
}
