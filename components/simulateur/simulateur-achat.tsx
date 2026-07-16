"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Bien, TypeBien } from "@/lib/types";
import { parseMontant, formatEuros, formatPourcent } from "@/lib/format";
import { comparerRegimes } from "@/lib/moteur/comparateur";
import { comparerBic } from "@/lib/moteur/comparateur-bic";

// Le simulateur ajoute un choix synthétique "meuble" (= appartement loué meublé).
type TypeSaisie = TypeBien | "meuble";
const LIBELLE_TYPE: Record<TypeSaisie, string> = {
  parking: "Parking",
  garage: "Garage",
  box: "Box",
  appartement: "Appartement",
  meuble: "Meublé",
};
import {
  Champ,
  ChampMontant,
  ChoixOuiNon,
} from "@/components/biens/champs";

/*
  Simulateur public d'achat de parking : sans compte, calcul immédiat dans le
  navigateur (le même moteur que l'app, rien n'est envoyé à un serveur).
  Résultat : rentabilité brute, nette, et nette après impôts selon le régime
  le plus avantageux.
*/

interface Saisie {
  type: TypeSaisie;
  prix: string;
  frais_notaire: string;
  loyer: string;
  taxe_fonciere: string;
  charges_copro: string;
  assurance_pno: string;
  credit: boolean;
  credit_montant: string;
  credit_taux: string;
  credit_duree: string;
  tmi: string;
}

const DEFAUTS: Saisie = {
  type: "parking",
  prix: "",
  frais_notaire: "",
  loyer: "",
  taxe_fonciere: "",
  charges_copro: "",
  assurance_pno: "",
  credit: false,
  credit_montant: "",
  credit_taux: "",
  credit_duree: "",
  tmi: "0.3",
};

function n(s: string): number | null {
  const v = parseMontant(s);
  return v == null || Number.isNaN(v) ? null : v;
}

/** Bien fictif pour alimenter le moteur avec la saisie du simulateur. */
function bienFictif(s: Saisie): Bien {
  const meuble = s.type === "meuble";
  const montantCredit = n(s.credit_montant);
  const taux = n(s.credit_taux);
  const dureeAnnees = n(s.credit_duree);
  const nbMois =
    dureeAnnees != null && dureeAnnees > 0 ? Math.round(dureeAnnees * 12) : null;
  let mensualite: number | null = null;
  let interets: number | null = null;
  if (s.credit && montantCredit != null && taux != null && nbMois != null) {
    const tm = taux / 100 / 12;
    mensualite =
      tm === 0
        ? montantCredit / nbMois
        : (montantCredit * tm) / (1 - Math.pow(1 + tm, -nbMois));
    interets = Math.round(montantCredit * (taux / 100)); // 1re année, estimation
  }
  return {
    id: "simulation",
    user_id: "simulation",
    type: s.type === "meuble" ? "appartement" : s.type,
    usage_principal: "stationnement",
    nom: "Simulation",
    adresse: null,
    ville: null,
    code_postal: null,
    en_copropriete: (n(s.charges_copro) ?? 0) > 0,
    mode_acquisition: "achat",
    mode_detention: "direct",
    quote_part: 100,
    actuellement_loue: true,
    prix_achat: n(s.prix),
    date_achat: null,
    frais_notaire: n(s.frais_notaire),
    frais_agence: null,
    credit: s.credit,
    credit_montant: montantCredit,
    credit_taux: taux,
    credit_duree_mois: nbMois,
    credit_mensualite: mensualite,
    credit_interets_annuels: interets,
    credit_assurance_annuelle: null,
    loyer_mensuel: n(s.loyer),
    charges_recuperables_mensuelles: null,
    regime_actuel: "micro",
    regime_reel_depuis: null,
    loue_avec_logement: false,
    services_fournis: false,
    location_courte_duree: false,
    taxe_fonciere: n(s.taxe_fonciere),
    charges_copro_annuelles: n(s.charges_copro),
    assurance_pno_annuelle: n(s.assurance_pno),
    travaux_annuels: null,
    frais_gestion_annuels: null,
    surface_m2: null,
    classe_dpe: null,
    zone_encadrement: false,
    dispositif_fiscal: "aucun",
    location_meublee: meuble,
    assurance_gli_annuelle: null,
    travaux_renovation_energetique: null,
    type_location_meublee: meuble ? "longue_duree" : null,
    valeur_mobilier: null,
    part_terrain_pct: null,
    created_at: "",
    updated_at: "",
  };
}

function LigneResultat({
  libelle,
  valeur,
  detail,
  fort = false,
  negatif = false,
}: {
  libelle: string;
  valeur: string;
  detail?: string;
  fort?: boolean;
  negatif?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <div>
        <div className={`text-sm ${fort ? "font-semibold" : "text-muted-foreground"}`}>
          {libelle}
        </div>
        {detail && (
          <div className="text-xs text-muted-foreground">{detail}</div>
        )}
      </div>
      <div
        className={`text-right tabular-nums ${
          fort ? "text-xl font-bold" : "text-sm font-medium"
        } ${negatif ? "text-red-400" : ""}`}
      >
        {valeur}
      </div>
    </div>
  );
}

export function SimulateurAchat() {
  const [s, setS] = useState<Saisie>(DEFAUTS);
  const maj = <K extends keyof Saisie>(champ: K, valeur: Saisie[K]) =>
    setS((prev) => ({ ...prev, [champ]: valeur }));

  const prix = n(s.prix);
  const loyer = n(s.loyer);
  const pret = prix != null && prix > 0 && loyer != null && loyer > 0;

  const bien = bienFictif(s);
  const meuble = s.type === "meuble";
  const tmi = s.tmi === "" ? null : Number(s.tmi);
  // Profil minimal du simulateur public : seuls la TMI compte ici, le reste
  // (profil foyer enrichi 0009) est neutre.
  const profil = {
    user_id: "simulation",
    tmi,
    revenus_fonciers_foyer: null,
    patrimoine_immo_total: null,
    mode_avance: false,
    situation_familiale: null,
    annee_naissance: null,
    annee_naissance_conjoint: null,
    enfants: [],
    revenu_imposable_foyer: null,
    rp_statut: null,
    rp_piece_libre: false,
    rp_zone_idf: null,
    rp_piece_surface_m2: null,
    projet_vendre: false,
    projet_acheter: false,
    projet_demenager: false,
    projet_transmettre: false,
    projet_retraite: false,
    ambition: null,
    temps_disponible: null,
    tolerance_engagement: null,
    created_at: "",
    updated_at: "",
  };

  let resultats: React.ReactNode = null;
  if (pret) {
    const cout = (prix ?? 0) + (n(s.frais_notaire) ?? 0);
    const loyersAn = (loyer ?? 0) * 12;
    const chargesAn =
      (n(s.taxe_fonciere) ?? 0) +
      (n(s.charges_copro) ?? 0) +
      (n(s.assurance_pno) ?? 0);
    const mensualite = bien.credit_mensualite ?? 0;
    const cashFlowMensuel = loyer! - chargesAn / 12 - mensualite;

    const rentaBrute = cout > 0 ? (loyersAn / cout) * 100 : null;
    const rentaNette = cout > 0 ? ((loyersAn - chargesAn) / cout) * 100 : null;

    // Régime : foncier (parking/garage/box/appartement nu) ou BIC (meublé).
    let impotOptimal: number | null;
    let regimeConseille: string;
    let detailRegime: string;
    if (meuble) {
      const cb = comparerBic({ bien, profil });
      const coutMicro =
        cb.microPossible && cb.micro.total != null ? cb.micro.total : null;
      const coutReel = cb.reel.total;
      impotOptimal =
        coutMicro != null && coutReel != null
          ? Math.min(coutMicro, coutReel)
          : (coutReel ?? coutMicro);
      regimeConseille = cb.gagnant === "reel" ? "régime réel (LMNP)" : "micro-BIC";
      detailRegime =
        cb.gagnant === "reel"
          ? "charges et amortissements dépassent l'abattement forfaitaire"
          : `l'abattement de ${Math.round(
              cb.abattementMicro * 100
            )} % dépasse charges et amortissements`;
    } else {
      const c = comparerRegimes({ bien, profil, biensParking: [bien] });
      const coutMicro =
        c.microPossible && c.micro.total != null ? c.micro.total : null;
      const coutReel =
        c.reel.total != null
          ? c.reel.total - (c.deficit?.economieIR ?? 0)
          : null;
      impotOptimal =
        coutMicro != null && coutReel != null
          ? Math.min(coutMicro, coutReel)
          : (coutReel ?? coutMicro);
      regimeConseille = c.gagnant === "reel" ? "régime réel" : "micro-foncier";
      detailRegime =
        c.gagnant === "reel"
          ? "vos charges dépassent l'abattement de 30 %"
          : "l'abattement de 30 % dépasse vos charges";
    }
    const rentaNetteNette =
      impotOptimal != null && cout > 0
        ? ((loyersAn - chargesAn - impotOptimal) / cout) * 100
        : null;

    resultats = (
      <div className="divide-y divide-border">
        <LigneResultat
          libelle="Rentabilité brute"
          valeur={rentaBrute != null ? formatPourcent(rentaBrute) : "—"}
          detail="loyers / coût d'acquisition"
        />
        <LigneResultat
          libelle="Rentabilité nette de charges"
          valeur={rentaNette != null ? formatPourcent(rentaNette) : "—"}
        />
        <LigneResultat
          libelle="Cash-flow mensuel"
          valeur={formatEuros(cashFlowMensuel, { signe: true })}
          detail={s.credit ? "après charges et mensualité" : "après charges"}
          negatif={cashFlowMensuel < 0}
        />
        <LigneResultat
          libelle="Régime conseillé"
          valeur={regimeConseille}
          detail={detailRegime}
        />
        <LigneResultat
          libelle={`Impôt annuel estimé (${regimeConseille})`}
          valeur={impotOptimal != null ? formatEuros(impotOptimal) : "—"}
          detail={
            tmi != null
              ? `TMI ${Math.round(tmi * 100)} % + prélèvements sociaux 17,2 %`
              : "sélectionnez votre TMI pour l'estimation"
          }
        />
        <LigneResultat
          libelle="Rentabilité nette après impôts"
          valeur={rentaNetteNette != null ? formatPourcent(rentaNetteNette) : "—"}
          detail="après charges, crédit et fiscalité"
          fort
        />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Saisie */}
      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold">Votre projet</h2>
        <div className="mt-5 space-y-4">
          <div
            className="flex flex-wrap gap-1.5"
            role="radiogroup"
            aria-label="Type de bien"
          >
            {(
              ["parking", "garage", "box", "appartement", "meuble"] as const
            ).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={s.type === t}
                onClick={() => maj("type", t)}
                className={`h-9 rounded-full border px-4 text-sm transition-colors ${
                  s.type === t
                    ? "border-white/30 bg-white/10 font-medium text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {LIBELLE_TYPE[t]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Champ id="sim-prix" label="Prix d'achat">
              <ChampMontant
                id="sim-prix"
                valeur={s.prix}
                onChange={(v) => maj("prix", v)}
                placeholder={
                  s.type === "parking"
                    ? "12 000"
                    : s.type === "appartement"
                      ? "150 000"
                      : "22 000"
                }
              />
            </Champ>
            <Champ
              id="sim-notaire"
              label="Frais de notaire"
              aide={
                s.type === "appartement"
                  ? "Environ 7 à 8 % du prix dans l'ancien."
                  : `Souvent 8 à 20 % du prix sur un ${s.type} ancien.`
              }
            >
              <ChampMontant
                id="sim-notaire"
                valeur={s.frais_notaire}
                onChange={(v) => maj("frais_notaire", v)}
                placeholder={
                  s.type === "parking"
                    ? "1 800"
                    : s.type === "appartement"
                      ? "11 000"
                      : "2 500"
                }
              />
            </Champ>
          </div>
          <Champ id="sim-loyer" label="Loyer mensuel espéré">
            <ChampMontant
              id="sim-loyer"
              valeur={s.loyer}
              onChange={(v) => maj("loyer", v)}
              placeholder={
                s.type === "parking"
                  ? "85"
                  : s.type === "appartement"
                    ? "650"
                    : "130"
              }
            />
          </Champ>
          <div className="grid grid-cols-3 gap-3">
            <Champ id="sim-tf" label="Taxe foncière">
              <ChampMontant
                id="sim-tf"
                valeur={s.taxe_fonciere}
                onChange={(v) => maj("taxe_fonciere", v)}
                suffixe="€/an"
                placeholder="150"
              />
            </Champ>
            <Champ id="sim-copro" label="Copropriété">
              <ChampMontant
                id="sim-copro"
                valeur={s.charges_copro}
                onChange={(v) => maj("charges_copro", v)}
                suffixe="€/an"
                placeholder="120"
              />
            </Champ>
            <Champ id="sim-pno" label="Assurance">
              <ChampMontant
                id="sim-pno"
                valeur={s.assurance_pno}
                onChange={(v) => maj("assurance_pno", v)}
                suffixe="€/an"
                placeholder="60"
              />
            </Champ>
          </div>
          <Champ id="sim-credit" label="Achat à crédit ?">
            <ChoixOuiNon
              idBase="sim-credit"
              valeur={s.credit}
              onChange={(v) => maj("credit", v)}
            />
          </Champ>
          {s.credit && (
            <div className="grid grid-cols-3 gap-3">
              <Champ id="sim-cm" label="Emprunté">
                <ChampMontant
                  id="sim-cm"
                  valeur={s.credit_montant}
                  onChange={(v) => maj("credit_montant", v)}
                  placeholder="10 000"
                />
              </Champ>
              <Champ id="sim-ct" label="Taux">
                <ChampMontant
                  id="sim-ct"
                  valeur={s.credit_taux}
                  onChange={(v) => maj("credit_taux", v)}
                  suffixe="%"
                  placeholder="3,5"
                />
              </Champ>
              <Champ id="sim-cd" label="Durée">
                <ChampMontant
                  id="sim-cd"
                  valeur={s.credit_duree}
                  onChange={(v) => maj("credit_duree", v)}
                  suffixe="ans"
                  placeholder="10"
                />
              </Champ>
            </div>
          )}
          <Champ
            id="sim-tmi"
            label="Votre tranche d'imposition (TMI)"
            aide="Sur votre avis d'imposition. Nécessaire pour estimer l'impôt."
          >
            <select
              id="sim-tmi"
              value={s.tmi}
              onChange={(e) => maj("tmi", e.target.value)}
              className="champ-input appearance-none"
            >
              <option value="">Je ne sais pas</option>
              <option value="0">0 % (non imposable)</option>
              <option value="0.11">11 %</option>
              <option value="0.3">30 %</option>
              <option value="0.41">41 %</option>
              <option value="0.45">45 %</option>
            </select>
          </Champ>
        </div>
      </div>

      {/* Résultats */}
      <div className="flex flex-col rounded-2xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold">Résultat</h2>
        {pret ? (
          <>
            <div className="mt-3 flex-1">{resultats}</div>
            <div className="mt-5 rounded-xl border border-secondary/20 bg-secondary/5 p-4">
              <p className="text-sm">
                Un compte (gratuit) permet de suivre ce {s.type} dans le
                temps : comparateur micro / réel détaillé, checklist des
                leviers, simulation de revente.
              </p>
              <Link
                href="/inscription"
                className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
              >
                Créer mon compte
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        ) : (
          <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
            Renseignez au moins le prix d&apos;achat et le loyer espéré : le
            calcul se fait instantanément, dans votre navigateur. Aucune
            donnée n&apos;est envoyée ni conservée.
          </p>
        )}
      </div>
    </div>
  );
}
