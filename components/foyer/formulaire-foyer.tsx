"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Plus, Trash2 } from "lucide-react";
import type { Profil, StatutEnfant } from "@/lib/types";
import { parseMontant } from "@/lib/format";
import {
  Champ,
  ChampMontant,
  ChampTexte,
  ChoixOuiNon,
  SelecteurCartes,
  NoteFiscale,
} from "@/components/biens/champs";
import {
  enregistrerProfilFoyer,
  type PayloadProfilFoyer,
} from "@/app/app/foyer/actions";

/*
  Formulaire du profil foyer enrichi (P-B) : un seul écran, cinq sections,
  tout facultatif. Chaque information débloque des évaluations de stratégies ;
  rien n'est estimé à la place de l'utilisateur.
*/

interface LigneEnfant {
  annee: string;
  statut: StatutEnfant;
  etudiant: boolean;
}

const PROJETS: { cle: keyof EtatProjets; libelle: string }[] = [
  { cle: "vendre", libelle: "Vendre un bien" },
  { cle: "acheter", libelle: "Acheter un bien" },
  { cle: "demenager", libelle: "Déménager" },
  { cle: "transmettre", libelle: "Transmettre" },
  { cle: "retraite", libelle: "Préparer la retraite" },
];

interface EtatProjets {
  vendre: boolean;
  acheter: boolean;
  demenager: boolean;
  transmettre: boolean;
  retraite: boolean;
}

function entier(v: string): number | null {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

export function FormulaireFoyer({ profil }: { profil: Profil | null }) {
  const [situation, setSituation] = useState<"" | "seul" | "couple">(
    profil?.situation_familiale ?? ""
  );
  const [anneeNaissance, setAnneeNaissance] = useState(
    profil?.annee_naissance != null ? String(profil.annee_naissance) : ""
  );
  const [anneeConjoint, setAnneeConjoint] = useState(
    profil?.annee_naissance_conjoint != null
      ? String(profil.annee_naissance_conjoint)
      : ""
  );
  const [enfants, setEnfants] = useState<LigneEnfant[]>(
    (Array.isArray(profil?.enfants) ? profil.enfants : []).map((e) => ({
      annee: e.annee_naissance != null ? String(e.annee_naissance) : "",
      statut: e.statut,
      etudiant: e.etudiant,
    }))
  );

  const [patrimoine, setPatrimoine] = useState(
    profil?.patrimoine_immo_total != null
      ? String(profil.patrimoine_immo_total)
      : ""
  );
  const [rpStatut, setRpStatut] = useState<"" | "proprietaire" | "locataire">(
    profil?.rp_statut ?? ""
  );
  const [pieceLibre, setPieceLibre] = useState(profil?.rp_piece_libre ?? false);
  const [zone, setZone] = useState<"idf" | "province" | "nsp">(
    profil?.rp_zone_idf === true
      ? "idf"
      : profil?.rp_zone_idf === false
        ? "province"
        : "nsp"
  );
  const [surface, setSurface] = useState(
    profil?.rp_piece_surface_m2 != null
      ? String(profil.rp_piece_surface_m2)
      : ""
  );

  const [projets, setProjets] = useState<EtatProjets>({
    vendre: profil?.projet_vendre ?? false,
    acheter: profil?.projet_acheter ?? false,
    demenager: profil?.projet_demenager ?? false,
    transmettre: profil?.projet_transmettre ?? false,
    retraite: profil?.projet_retraite ?? false,
  });

  const [ambition, setAmbition] = useState<
    "" | "securiser" | "optimiser" | "structurer"
  >(profil?.ambition ?? "");
  const [temps, setTemps] = useState<
    "" | "minimal" | "quelques_heures" | "investi"
  >(profil?.temps_disponible ?? "");
  const [tolerance, setTolerance] = useState<
    "" | "reversible" | "engagements_ok" | "structures_ok"
  >(profil?.tolerance_engagement ?? "");

  const [tmi, setTmi] = useState(
    profil?.tmi != null ? String(profil.tmi) : ""
  );
  const [revenuImposable, setRevenuImposable] = useState(
    profil?.revenu_imposable_foyer != null
      ? String(profil.revenu_imposable_foyer)
      : ""
  );
  const [revenusFonciers, setRevenusFonciers] = useState(
    profil?.revenus_fonciers_foyer != null
      ? String(profil.revenus_fonciers_foyer)
      : ""
  );

  const [enCours, demarrer] = useTransition();
  const [enregistre, setEnregistre] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const soumettre = () => {
    setErreur(null);
    setEnregistre(false);
    const payload: PayloadProfilFoyer = {
      situation_familiale: situation === "" ? null : situation,
      annee_naissance: entier(anneeNaissance),
      annee_naissance_conjoint:
        situation === "couple" ? entier(anneeConjoint) : null,
      enfants: enfants.map((e) => ({
        annee_naissance: entier(e.annee),
        statut: e.statut,
        etudiant: e.etudiant,
      })),
      revenu_imposable_foyer: parseMontant(revenuImposable),
      rp_statut: rpStatut === "" ? null : rpStatut,
      rp_piece_libre: pieceLibre,
      rp_zone_idf: pieceLibre ? (zone === "nsp" ? null : zone === "idf") : null,
      rp_piece_surface_m2: pieceLibre ? parseMontant(surface) : null,
      projet_vendre: projets.vendre,
      projet_acheter: projets.acheter,
      projet_demenager: projets.demenager,
      projet_transmettre: projets.transmettre,
      projet_retraite: projets.retraite,
      ambition: ambition === "" ? null : ambition,
      temps_disponible: temps === "" ? null : temps,
      tolerance_engagement: tolerance === "" ? null : tolerance,
      tmi: tmi === "" ? null : Number(tmi),
      revenus_fonciers_foyer: parseMontant(revenusFonciers),
      patrimoine_immo_total: parseMontant(patrimoine),
    };
    demarrer(async () => {
      const r = await enregistrerProfilFoyer(payload);
      if (r.ok) setEnregistre(true);
      else setErreur(r.erreur);
    });
  };

  const majEnfant = (i: number, maj: Partial<LigneEnfant>) => {
    setEnfants((prev) => prev.map((e, j) => (j === i ? { ...e, ...maj } : e)));
  };

  return (
    <div className="space-y-10">
      <NoteFiscale>
        Tout est facultatif. Chaque information débloque des évaluations de
        stratégies pour votre foyer — rien n&apos;est estimé à votre place :
        sans donnée, le moteur le dit plutôt que de deviner.
      </NoteFiscale>

      {/* ── Famille ── */}
      <section className="space-y-5">
        <h2 className="text-sm font-semibold">Famille</h2>
        <Champ id="situation" label="Votre situation" facultatif>
          <SelecteurCartes
            valeur={situation}
            onChange={setSituation}
            ariaLabel="Situation familiale"
            options={[
              {
                v: "seul",
                titre: "Seul(e)",
                description: "Célibataire, divorcé(e), veuf(ve).",
              },
              {
                v: "couple",
                titre: "En couple",
                description: "Marié(e) ou pacsé(e) : imposition commune.",
              },
            ]}
          />
        </Champ>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Sert au calcul des parts fiscales (hors cas particuliers type parent
          isolé) et double les abattements de donation : 100 000 € par parent
          et par enfant tous les 15 ans.
        </p>

        <div className="grid gap-5 sm:grid-cols-2">
          <Champ
            id="annee_naissance"
            label="Votre année de naissance"
            facultatif
            aide="Le barème de l'usufruit (art. 669 CGI) change à 61 et 71 ans : l'âge pilote le calendrier de transmission."
          >
            <ChampTexte
              id="annee_naissance"
              valeur={anneeNaissance}
              onChange={setAnneeNaissance}
              placeholder="1975"
              inputMode="numeric"
            />
          </Champ>
          {situation === "couple" && (
            <Champ
              id="annee_conjoint"
              label="Année de naissance du conjoint"
              facultatif
            >
              <ChampTexte
                id="annee_conjoint"
                valeur={anneeConjoint}
                onChange={setAnneeConjoint}
                placeholder="1978"
                inputMode="numeric"
              />
            </Champ>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium">
            Enfants
            <span className="text-xs font-normal text-zinc-600">
              facultatif
            </span>
          </div>
          <div className="space-y-2">
            {enfants.map((e, i) => (
              <div
                key={i}
                className="grid grid-cols-[6.5rem_1fr_auto_auto] items-center gap-2"
              >
                <ChampTexte
                  id={`enfant-annee-${i}`}
                  valeur={e.annee}
                  onChange={(v) => majEnfant(i, { annee: v })}
                  placeholder="2005"
                  inputMode="numeric"
                />
                <select
                  aria-label={`Statut de l'enfant ${i + 1}`}
                  value={e.statut}
                  onChange={(ev) =>
                    majEnfant(i, { statut: ev.target.value as StatutEnfant })
                  }
                  className="champ-input"
                >
                  <option value="mineur">Mineur</option>
                  <option value="majeur_rattache">
                    Majeur rattaché à votre foyer
                  </option>
                  <option value="majeur_detache">
                    Majeur détaché (déclare seul)
                  </option>
                </select>
                <label className="flex h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={e.etudiant}
                    onChange={(ev) =>
                      majEnfant(i, { etudiant: ev.target.checked })
                    }
                    className="h-4 w-4"
                  />
                  Étudiant·e
                </label>
                <button
                  type="button"
                  aria-label={`Retirer l'enfant ${i + 1}`}
                  onClick={() =>
                    setEnfants((prev) => prev.filter((_, j) => j !== i))
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-white/15 hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {enfants.length < 10 && (
              <button
                type="button"
                onClick={() =>
                  setEnfants((prev) => [
                    ...prev,
                    { annee: "", statut: "mineur", etudiant: false },
                  ])
                }
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground transition-colors hover:border-white/15 hover:text-foreground"
              >
                <Plus className="h-4 w-4" />
                Ajouter un enfant
              </button>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Chaque enfant ouvre des abattements et des arbitrages :
            rattachement, pension déductible, usufruit temporaire d&apos;un
            bien loué.
          </p>
        </div>
      </section>

      {/* ── Patrimoine et résidence principale ── */}
      <section className="space-y-5">
        <h2 className="text-sm font-semibold">
          Patrimoine et résidence principale
        </h2>
        <Champ
          id="patrimoine"
          label="Patrimoine immobilier net du foyer"
          facultatif
          aide="Valeur de l'immobilier du foyer, dettes déduites. L'IFI commence à 1,3 million d'euros ; plusieurs stratégies en dépendent."
        >
          <ChampMontant
            id="patrimoine"
            valeur={patrimoine}
            onChange={setPatrimoine}
            placeholder="250 000"
          />
        </Champ>
        <Champ id="rp_statut" label="Votre résidence principale" facultatif>
          <SelecteurCartes
            valeur={rpStatut}
            onChange={setRpStatut}
            ariaLabel="Statut de la résidence principale"
            options={[
              {
                v: "proprietaire",
                titre: "Propriétaire",
                description: "Vous possédez votre résidence principale.",
              },
              {
                v: "locataire",
                titre: "Locataire",
                description: "Vous louez votre résidence principale.",
              },
            ]}
          />
        </Champ>
        <Champ
          id="piece_libre"
          label="Une pièce libre chez vous ?"
          facultatif
          aide="Louer meublée une chambre de sa résidence principale peut être totalement exonéré d'impôt (art. 35 bis CGI, jusqu'à fin 2026) — possible aussi en étant locataire."
        >
          <ChoixOuiNon
            idBase="piece_libre"
            valeur={pieceLibre}
            onChange={setPieceLibre}
          />
        </Champ>
        {pieceLibre && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Champ id="zone" label="Où se situe votre logement ?">
              <select
                id="zone"
                value={zone}
                onChange={(e) =>
                  setZone(e.target.value as "idf" | "province" | "nsp")
                }
                className="champ-input"
              >
                <option value="province">Hors Île-de-France</option>
                <option value="idf">Île-de-France</option>
                <option value="nsp">Je ne sais pas</option>
              </select>
            </Champ>
            <Champ
              id="surface"
              label="Surface de la pièce"
              facultatif
              aide="Le plafond de loyer exonéré est par m² : 215 €/m²/an en Île-de-France, 159 € ailleurs (2026)."
            >
              <ChampMontant
                id="surface"
                valeur={surface}
                onChange={setSurface}
                suffixe="m²"
                placeholder="12"
              />
            </Champ>
          </div>
        )}
      </section>

      {/* ── Projets ── */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold">Vos projets à 5 ans</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Projets">
          {PROJETS.map((p) => {
            const actif = projets[p.cle];
            return (
              <button
                key={p.cle}
                type="button"
                aria-pressed={actif}
                onClick={() =>
                  setProjets((prev) => ({ ...prev, [p.cle]: !prev[p.cle] }))
                }
                className={`h-11 rounded-full border px-4 text-sm transition-colors ${
                  actif
                    ? "border-white/30 bg-white/10 font-medium text-foreground"
                    : "border-border text-muted-foreground hover:border-white/15 hover:text-foreground"
                }`}
              >
                {p.libelle}
              </button>
            );
          })}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Un projet coché fait apparaître les stratégies qui s&apos;y
          préparent : timing de cession, donation avant vente, transmission.
        </p>
      </section>

      {/* ── Préférences ── */}
      <section className="space-y-5">
        <h2 className="text-sm font-semibold">Votre façon de gérer</h2>
        <Champ id="ambition" label="Votre ambition" facultatif>
          <SelecteurCartes
            valeur={ambition}
            onChange={setAmbition}
            ariaLabel="Ambition"
            options={[
              {
                v: "securiser",
                titre: "Sécuriser",
                description: "Ne rien rater d'important, sans démarche.",
              },
              {
                v: "optimiser",
                titre: "Optimiser",
                description: "Quelques heures par an pour payer juste.",
              },
              {
                v: "structurer",
                titre: "Structurer",
                description: "Notaire ou société ne me font pas peur.",
              },
            ]}
          />
        </Champ>
        <Champ id="temps" label="Temps disponible" facultatif>
          <SelecteurCartes
            valeur={temps}
            onChange={setTemps}
            ariaLabel="Temps disponible"
            options={[
              {
                v: "minimal",
                titre: "Minimal",
                description: "Le strict nécessaire.",
              },
              {
                v: "quelques_heures",
                titre: "Quelques heures par an",
                description: "Déclaration et arbitrages annuels.",
              },
              {
                v: "investi",
                titre: "Investi",
                description: "Suivi régulier, projets actifs.",
              },
            ]}
          />
        </Champ>
        <Champ id="tolerance" label="Engagements acceptés" facultatif>
          <SelecteurCartes
            valeur={tolerance}
            onChange={setTolerance}
            ariaLabel="Tolérance à l'engagement"
            options={[
              {
                v: "reversible",
                titre: "Réversible uniquement",
                description: "Pouvoir revenir en arrière chaque année.",
              },
              {
                v: "engagements_ok",
                titre: "Engagements OK",
                description: "3 à 9 ans si le jeu en vaut la chandelle.",
              },
              {
                v: "structures_ok",
                titre: "Structures OK",
                description: "Société, actes notariés : pourquoi pas.",
              },
            ]}
          />
        </Champ>
      </section>

      {/* ── Revenus ── */}
      <section className="space-y-5">
        <h2 className="text-sm font-semibold">Revenus du foyer</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ
            id="tmi"
            label="Tranche marginale d'imposition (TMI)"
            facultatif
            aide="Elle figure sur votre avis d'imposition. Utilisée si le revenu imposable n'est pas renseigné."
          >
            <select
              id="tmi"
              value={tmi}
              onChange={(e) => setTmi(e.target.value)}
              className="champ-input"
            >
              <option value="">Je ne sais pas</option>
              <option value="0">0 % (non imposable)</option>
              <option value="0.11">11 %</option>
              <option value="0.3">30 %</option>
              <option value="0.41">41 %</option>
              <option value="0.45">45 %</option>
            </select>
          </Champ>
          <Champ
            id="revenu_imposable"
            label="Revenu imposable du foyer"
            facultatif
            aide="Ligne « revenu imposable » de votre avis. S'il est renseigné, votre taux marginal est calculé au barème réel (2026) et prime sur la tranche choisie."
          >
            <ChampMontant
              id="revenu_imposable"
              valeur={revenuImposable}
              onChange={setRevenuImposable}
              suffixe="€/an"
              placeholder="60 000"
            />
          </Champ>
        </div>
        <Champ
          id="revenus_fonciers"
          label="Revenus fonciers annuels du foyer"
          facultatif
          aide="Total des loyers nus perçus par le foyer, tous biens confondus. Le micro-foncier s'arrête à 15 000 €."
        >
          <ChampMontant
            id="revenus_fonciers"
            valeur={revenusFonciers}
            onChange={setRevenusFonciers}
            suffixe="€/an"
            placeholder="3 000"
          />
        </Champ>
      </section>

      {/* ── Enregistrer ── */}
      <div className="space-y-4 border-t border-border pt-6">
        {erreur && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-red-400"
          >
            {erreur}
          </p>
        )}
        {enregistre && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-3 rounded-lg border border-secondary/30 bg-secondary/10 px-3.5 py-2.5 text-sm"
          >
            <Check className="h-4 w-4 text-secondary" />
            <span>Profil du foyer enregistré.</span>
            <Link
              href="/app#strategies-foyer"
              className="inline-flex items-center gap-1 font-medium text-secondary underline-offset-4 hover:underline"
            >
              Voir les stratégies du foyer
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={soumettre}
          disabled={enCours}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105 disabled:scale-100 disabled:opacity-60"
        >
          {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
          Enregistrer le profil
        </button>
      </div>
    </div>
  );
}
