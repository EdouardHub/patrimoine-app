"use client";

import { useState } from "react";
import {
  Champ,
  ChampMontant,
  ChoixOuiNon,
} from "@/components/simulateur/champs";
import { RangeeMaquettes } from "@/components/etabli/choix-maquette";
import type { MaquetteId } from "@/components/etabli/maquettes";
import { Feuille } from "@/components/etabli/matieres";
import { notesFoncier, notesMeuble } from "@/components/fiscal/regimes";
import { Vide } from "@/components/suivi/tableau";
import { formatEuros, formatPourcent, insecables } from "@/lib/format";
import {
  SAISIE_VIDE,
  simuler,
  type Famille,
  type ResultatSimulation,
  type Saisie,
} from "@/lib/simulation";
import type { TypeLocationMeublee } from "@/lib/types";

/*
  Simulateur public : une première année pleine, calculée dans le navigateur.
  Cinq maquettes au choix, mais trois familles fiscales seulement : parking,
  garage et box donnent le même calcul.
*/

const FAMILLE: Record<MaquetteId, Famille> = {
  parking: "stationnement",
  garage: "stationnement",
  box: "stationnement",
  appartement: "appartement",
  meuble: "meuble",
};

export function SimulateurAchat({ depart }: { depart: MaquetteId }) {
  const [maquette, setMaquette] = useState<MaquetteId>(depart);
  const [s, setS] = useState<Saisie>({
    ...SAISIE_VIDE,
    famille: FAMILLE[depart],
  });
  const maj = <K extends keyof Saisie>(champ: K, valeur: Saisie[K]) =>
    setS((prev) => ({ ...prev, [champ]: valeur }));
  const r = simuler(s);

  const montant = (
    champ: Exclude<keyof Saisie, "credit" | "famille" | "type_meuble" | "tmi">,
    label: string,
    suffixe = "€"
  ) => (
    <Champ id={`sim-${champ}`} label={label}>
      <ChampMontant
        id={`sim-${champ}`}
        valeur={s[champ]}
        onChange={(v) => maj(champ, v)}
        suffixe={suffixe}
      />
    </Champ>
  );

  return (
    <div>
      <RangeeMaquettes
        ariaLabel="Type de bien"
        valeur={maquette}
        onChange={(id) => {
          setMaquette(id);
          maj("famille", FAMILLE[id]);
        }}
      />

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-10">
        <Feuille as="section" aria-label="Projet" className="space-y-7 sm:p-8">
          <Groupe>
            {montant("prix", "Prix")}
            {montant("frais", "Frais d'acquisition")}
            {montant("loyer", "Loyer hors charges", "€/mois")}
            {montant("vacance", "Vacance", "mois/an")}
          </Groupe>
          <Groupe>
            {montant("taxe_fonciere", "Taxe foncière", "€/an")}
            {montant("copropriete", "Copropriété non récup.", "€/an")}
            {montant("assurance", "Assurance PNO", "€/an")}
            {montant("entretien", "Entretien", "€/an")}
          </Groupe>
          {s.famille === "meuble" && (
            <Groupe>
              {montant("mobilier", "Mobilier")}
              <Champ id="sim-type" label="Location">
                <select
                  id="sim-type"
                  value={s.type_meuble}
                  onChange={(e) =>
                    maj("type_meuble", e.target.value as TypeLocationMeublee)
                  }
                  className="champ-input"
                >
                  <option value="longue_duree">Longue durée</option>
                  <option value="tourisme_classe">Tourisme, classé</option>
                  <option value="tourisme_non_classe">Tourisme, non classé</option>
                </select>
              </Champ>
            </Groupe>
          )}
          <Groupe>
            <Champ id="sim-tmi" label="Tranche marginale">
              <select
                id="sim-tmi"
                value={s.tmi}
                onChange={(e) => maj("tmi", e.target.value)}
                className="champ-input"
              >
                <option value="">Non renseignée</option>
                <option value="0">0 %</option>
                <option value="0.11">11 %</option>
                <option value="0.3">30 %</option>
                <option value="0.41">41 %</option>
                <option value="0.45">45 %</option>
              </select>
            </Champ>
            <Champ id="sim-credit" label="Prêt">
              <ChoixOuiNon
                idBase="sim-credit"
                valeur={s.credit}
                onChange={(v) => maj("credit", v)}
              />
            </Champ>
          </Groupe>
          {s.credit && (
            <Groupe>
              {montant("credit_montant", "Montant emprunté")}
              {montant("credit_taux", "Taux hors assurance", "%")}
              {montant("credit_duree", "Durée", "ans")}
              {montant("credit_assurance", "Assurance emprunteur", "€/an")}
            </Groupe>
          )}
        </Feuille>

        <div className="min-w-0 lg:sticky lg:top-26" aria-live="polite">
          {r ? (
            <Resultat r={r} />
          ) : (
            <Feuille>
              <p className="text-muted-foreground">
                Il manque le prix ou le loyer.
              </p>
            </Feuille>
          )}
        </div>
      </div>
    </div>
  );
}

function Groupe({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid items-end gap-x-4 gap-y-5 sm:grid-cols-2">
      {children}
    </div>
  );
}

function Resultat({ r }: { r: ResultatSimulation }) {
  const micro = r.microFerme == null;
  const avant = r.loyers - r.charges - r.interets;
  const moins = (v: number | null) => (v == null ? null : v === 0 ? 0 : -v);
  const net = (impot: number | null) => (impot == null ? null : avant - impot);
  const reste = (impot: number | null) =>
    impot == null ? null : avant - impot - r.capital;

  const lignes: [string, number | null, number | null, boolean?][] = [
    ["Loyers", r.loyers, r.loyers],
    ["Charges", moins(r.charges), moins(r.charges)],
    ...(r.interets
      ? ([["Intérêts et assurance", -r.interets, -r.interets]] as [
          string,
          number,
          number,
        ][])
      : []),
    ["Impôt et prélèvements", moins(r.impotMicro), moins(r.impotReel)],
    ["Résultat après impôt", net(r.impotMicro), net(r.impotReel), true],
    ...(r.capital
      ? ([
          ["Capital remboursé", -r.capital, -r.capital],
          ["Trésorerie", reste(r.impotMicro), reste(r.impotReel), true],
        ] as [string, number | null, number | null, boolean][])
      : []),
  ];
  const cellule = (v: number | null) => (v == null ? <Vide /> : formatEuros(v));
  const rendement = (impot: number | null) =>
    impot == null
      ? null
      : formatPourcent(((r.loyers - r.charges - impot) / r.cout) * 100);
  const rMicro = micro ? rendement(r.impotMicro) : null;
  const rReel = rendement(r.impotReel);
  const notes = r.foncier
    ? notesFoncier(r.foncier, r.annee)
    : r.meuble
      ? notesMeuble(r.meuble)
      : [];

  return (
    <Feuille as="section" aria-labelledby="sim-resultat" className="!p-0">
      <h2 id="sim-resultat" className="px-5 py-4 text-lg font-bold">
        Première année pleine
      </h2>
      <table className="tableau border-t border-border">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Poste</span>
            </th>
            {micro && (
              <th scope="col" className="n">
                Micro
              </th>
            )}
            <th scope="col" className="n">
              Réel
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(([libelle, m, reel, fort]) => (
            <tr key={libelle} className={fort ? "font-bold" : undefined}>
              <td>{libelle}</td>
              {micro && <td className="n">{cellule(m)}</td>}
              <td className="n">{cellule(reel)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-2 border-t border-border px-5 py-4 text-[0.9375rem] text-muted-foreground">
        {r.pretIncomplet && (
          <p className="font-semibold text-destructive">
            Prêt incomplet : montant, taux et durée sont nécessaires. Rien
            n&apos;est compté.
          </p>
        )}
        <p>
          {insecables(
            [
              `Rendement sur ${formatEuros(r.cout)} : ${formatPourcent(r.rendementBrut)} brut`,
              rMicro && `${rMicro} net d'impôt au micro`,
              rReel && `${rReel}${rMicro ? " au réel" : " net d'impôt au réel"}`,
            ]
              .filter(Boolean)
              .join(", ")
          )}
          , hors coût du prêt.
        </p>
        {notes.map((n) => (
          <p key={n}>{insecables(n)}</p>
        ))}
        <p>
          Règles {r.annee}. Le bien est supposé le seul du foyer dans sa
          catégorie ; ni revalorisation du loyer, ni gros travaux.
        </p>
      </div>
    </Feuille>
  );
}
