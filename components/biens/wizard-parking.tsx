"use client";

import * as React from "react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Wand2 } from "lucide-react";
import type {
  Bien,
  Profil,
  RegimeFiscal,
  ModeAcquisition,
  ModeDetention,
  TypeBien,
  UsageBien,
  ClasseDpe,
  DispositifFiscal,
  TypeLocationMeublee,
  BpNiveauLoyer,
  BpEtatLogement,
} from "@/lib/types";
import { nomType, libelleType } from "@/lib/moteur/famille";
import { parseMontant, formatEuros } from "@/lib/format";
import {
  enregistrerBien,
  type PayloadBien,
} from "@/app/app/biens/actions";
import {
  Champ,
  ChampTexte,
  ChampMontant,
  ChampDate,
  ChoixOuiNon,
  SelecteurRegime,
  SelecteurCartes,
  NoteFiscale,
} from "./champs";
import { CoverflowTypes } from "./coverflow-types";

// Cartes du choix de type. Les images 3D viennent de public/types (Fluent
// Emoji, MIT, cf. LICENCE.md à côté). Le meublé n'est pas un type physique :
// c'est un appartement loué meublé (LMNP, régime BIC), d'où l'id synthétique
// "meuble" qui pose type='appartement' + location_meublee=true à la sélection.
type CarteTypeId = TypeBien | "meuble";
const CARTES_TYPE: {
  id: CarteTypeId;
  titre: string;
  description: string;
  image: string;
  // "contain" pour les icônes 3D à fond transparent, "cover" pour les rendus
  // paysage à fond intégré (logements).
  imageFit: "cover" | "contain";
}[] = [
  {
    id: "parking",
    titre: "Parking",
    description: "Place de stationnement, couverte ou non.",
    image: "/types/parking.png",
    imageFit: "contain",
  },
  {
    id: "garage",
    titre: "Garage",
    description: "Local fermé attenant ou indépendant.",
    image: "/types/garage.png",
    imageFit: "contain",
  },
  {
    id: "box",
    titre: "Box",
    description: "Local fermé en sous-sol ou en batterie.",
    image: "/types/box.png",
    imageFit: "contain",
  },
  {
    id: "appartement",
    titre: "Appartement",
    description: "Logement loué vide (nu).",
    image: "/types/appartement.webp",
    imageFit: "cover",
  },
  {
    id: "meuble",
    titre: "Logement meublé",
    description: "Loué meublé (LMNP, régime BIC).",
    image: "/types/meuble.webp",
    imageFit: "cover",
  },
];

/*
  Wizard d'ajout / modification d'un parking, 6 étapes.
  Principe "saisie assistée" : chaque champ est expliqué, presque tout est
  facultatif (complétable plus tard), les montants se saisissent à la
  française ("1 250,50"). Champs = section 11 de docs/fiscalite-parking.md.
*/

interface FormEtat {
  type: TypeBien;
  usage_principal: UsageBien;
  nom: string;
  adresse: string;
  ville: string;
  code_postal: string;
  en_copropriete: boolean;
  mode_detention: ModeDetention;
  quote_part: string;
  mode_acquisition: ModeAcquisition;
  actuellement_loue: boolean;

  // Appartement (loué nu)
  surface_m2: string;
  classe_dpe: ClasseDpe | "";
  zone_encadrement: boolean;
  dispositif_fiscal: DispositifFiscal;
  bp_niveau_loyer: BpNiveauLoyer | "";
  bp_etat_logement: BpEtatLogement | "";
  location_meublee: boolean;
  assurance_gli_annuelle: string;
  travaux_renovation_energetique: string;

  // Meublé (LMNP)
  type_location_meublee: TypeLocationMeublee;
  valeur_mobilier: string;
  part_terrain_pct: string;

  prix_achat: string;
  date_achat: string;
  frais_notaire: string;
  frais_agence: string;

  credit: boolean;
  credit_montant: string;
  credit_taux: string;
  credit_duree_annees: string;
  credit_mensualite: string;
  credit_interets_annuels: string;
  credit_assurance_annuelle: string;

  loyer_mensuel: string;
  charges_recuperables_mensuelles: string;
  regime_actuel: RegimeFiscal;
  regime_reel_depuis: string;
  loue_avec_logement: boolean;
  services_fournis: boolean;
  location_courte_duree: boolean;

  taxe_fonciere: string;
  charges_copro_annuelles: string;
  assurance_pno_annuelle: string;
  travaux_annuels: string;
  frais_gestion_annuels: string;

  tmi: string;
  revenus_fonciers_foyer: string;
  patrimoine_immo_total: string;
}

// Les étapes sont identifiées par un id stable : on peut en insérer ou en
// réordonner sans décaler toutes les conditions du formulaire.
const ETAPES = [
  {
    id: "type",
    titre: "Type de bien",
    description:
      "Chaque type a son propre référentiel fiscal. Choisissez celui qui correspond.",
  },
  {
    id: "identite",
    titre: "Le bien",
    description: "De quoi l'identifier parmi les vôtres.",
  },
  {
    id: "acquisition",
    titre: "Acquisition",
    description:
      "Le coût d'acquisition complet sert de base à la rentabilité et, plus tard, au calcul de plus-value.",
  },
  {
    id: "financement",
    titre: "Financement",
    description:
      "Comptant ou à crédit. Les intérêts d'emprunt comptent dans la fiscalité au régime réel.",
  },
  {
    id: "exploitation",
    titre: "Exploitation",
    description:
      "Le loyer, le régime d'imposition et les situations particulières qui changent les règles.",
  },
  {
    id: "charges",
    titre: "Charges annuelles",
    description:
      "Ces montants alimenteront le comparateur micro-foncier / régime réel.",
  },
  {
    id: "foyer",
    titre: "Votre foyer",
    description:
      "Trois informations, uniquement pour vérifier les seuils qui s'appliquent à votre situation. Facultatives, modifiables à tout moment.",
  },
] as const;

type IdEtape = (typeof ETAPES)[number]["id"];

function versSaisie(v: number | null | undefined): string {
  return v == null ? "" : String(v).replace(".", ",");
}

function etatInitial(bien?: Bien | null, profil?: Profil | null): FormEtat {
  return {
    type: bien?.type ?? "parking",
    usage_principal: bien?.usage_principal ?? "stationnement",
    nom: bien?.nom ?? "",
    adresse: bien?.adresse ?? "",
    ville: bien?.ville ?? "",
    code_postal: bien?.code_postal ?? "",
    en_copropriete: bien?.en_copropriete ?? false,
    mode_detention: bien?.mode_detention ?? "direct",
    quote_part: versSaisie(bien?.quote_part ?? 100),
    mode_acquisition: bien?.mode_acquisition ?? "achat",
    actuellement_loue: bien?.actuellement_loue ?? true,

    surface_m2: versSaisie(bien?.surface_m2),
    classe_dpe: bien?.classe_dpe ?? "",
    zone_encadrement: bien?.zone_encadrement ?? false,
    dispositif_fiscal: bien?.dispositif_fiscal ?? "aucun",
    bp_niveau_loyer: bien?.bp_niveau_loyer ?? "",
    bp_etat_logement: bien?.bp_etat_logement ?? "",
    location_meublee: bien?.location_meublee ?? false,
    assurance_gli_annuelle: versSaisie(bien?.assurance_gli_annuelle),
    travaux_renovation_energetique: versSaisie(
      bien?.travaux_renovation_energetique
    ),
    type_location_meublee: bien?.type_location_meublee ?? "longue_duree",
    valeur_mobilier: versSaisie(bien?.valeur_mobilier),
    part_terrain_pct: versSaisie(bien?.part_terrain_pct),

    prix_achat: versSaisie(bien?.prix_achat),
    date_achat: bien?.date_achat ?? "",
    frais_notaire: versSaisie(bien?.frais_notaire),
    frais_agence: versSaisie(bien?.frais_agence),

    credit: bien?.credit ?? false,
    credit_montant: versSaisie(bien?.credit_montant),
    credit_taux: versSaisie(bien?.credit_taux),
    credit_duree_annees:
      bien?.credit_duree_mois != null
        ? versSaisie(Math.round((bien.credit_duree_mois / 12) * 10) / 10)
        : "",
    credit_mensualite: versSaisie(bien?.credit_mensualite),
    credit_interets_annuels: versSaisie(bien?.credit_interets_annuels),
    credit_assurance_annuelle: versSaisie(bien?.credit_assurance_annuelle),

    loyer_mensuel: versSaisie(bien?.loyer_mensuel),
    charges_recuperables_mensuelles: versSaisie(
      bien?.charges_recuperables_mensuelles
    ),
    regime_actuel: bien?.regime_actuel ?? "micro",
    regime_reel_depuis: bien?.regime_reel_depuis ?? "",
    loue_avec_logement: bien?.loue_avec_logement ?? false,
    services_fournis: bien?.services_fournis ?? false,
    location_courte_duree: bien?.location_courte_duree ?? false,

    taxe_fonciere: versSaisie(bien?.taxe_fonciere),
    charges_copro_annuelles: versSaisie(bien?.charges_copro_annuelles),
    assurance_pno_annuelle: versSaisie(bien?.assurance_pno_annuelle),
    travaux_annuels: versSaisie(bien?.travaux_annuels),
    frais_gestion_annuels: versSaisie(bien?.frais_gestion_annuels),

    tmi: profil?.tmi != null ? String(profil.tmi) : "",
    revenus_fonciers_foyer: versSaisie(profil?.revenus_fonciers_foyer),
    patrimoine_immo_total: versSaisie(profil?.patrimoine_immo_total),
  };
}

/** null si vide ou invalide (la validation par étape a déjà bloqué l'invalide). */
function versNombre(saisie: string): number | null {
  const v = parseMontant(saisie);
  return v == null || Number.isNaN(v) ? null : v;
}

export function WizardParking({
  bien,
  profil,
}: {
  bien?: Bien | null;
  profil?: Profil | null;
}) {
  const router = useRouter();
  const [etape, setEtape] = useState(0);
  const [d, setD] = useState<FormEtat>(() => etatInitial(bien, profil));
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [erreurServeur, setErreurServeur] = useState<string | null>(null);
  const [enCours, startTransition] = useTransition();

  const modeEdition = Boolean(bien);

  function maj<K extends keyof FormEtat>(champ: K, valeur: FormEtat[K]) {
    setD((prev) => ({ ...prev, [champ]: valeur }));
    setErreurs((prev) => {
      if (!(champ in prev)) return prev;
      const suivantes = { ...prev };
      delete suivantes[champ];
      return suivantes;
    });
  }

  function validerEtape(index: number): Record<string, string> {
    const e: Record<string, string> = {};
    const id: IdEtape = ETAPES[index].id;
    const invalide = (s: string) =>
      s.trim() !== "" && Number.isNaN(parseMontant(s));
    const verifierMontants = (champs: (keyof FormEtat)[]) => {
      champs.forEach((c) => {
        if (invalide(d[c] as string)) e[c] = "Montant invalide.";
      });
    };

    // "type" : rien à valider, un type est toujours sélectionné.
    if (id === "identite") {
      if (d.nom.trim() === "") {
        e.nom = "Donnez un nom à ce bien, par exemple « Parking Wilson ».";
      }
      if (d.mode_detention === "indivision") {
        const qp = parseMontant(d.quote_part);
        if (qp == null || Number.isNaN(qp) || qp <= 0 || qp > 100) {
          e.quote_part = "Indiquez votre quote-part, entre 1 et 100 %.";
        }
      }
      if (d.type === "appartement") verifierMontants(["surface_m2"]);
    }
    if (id === "acquisition") {
      // À l'achat, le prix est la base de tout. Reçu en succession ou
      // donation, la valeur peut être inconnue : on n'exige rien.
      if (d.mode_acquisition === "achat" && d.prix_achat.trim() === "") {
        e.prix_achat =
          "Le prix d'achat est nécessaire pour calculer la rentabilité.";
      }
      verifierMontants(["prix_achat", "frais_notaire", "frais_agence"]);
    }
    if (id === "financement" && d.credit) {
      verifierMontants([
        "credit_montant",
        "credit_taux",
        "credit_duree_annees",
        "credit_mensualite",
        "credit_interets_annuels",
        "credit_assurance_annuelle",
      ]);
    }
    if (id === "exploitation") {
      // Bien vacant : pas de loyer à exiger, un loyer envisagé suffit.
      if (d.actuellement_loue && d.loyer_mensuel.trim() === "") {
        e.loyer_mensuel =
          "Le loyer est la base de tous les calculs de rentabilité et de fiscalité.";
      }
      verifierMontants([
        "loyer_mensuel",
        "charges_recuperables_mensuelles",
        "valeur_mobilier",
        "part_terrain_pct",
      ]);
    }
    if (id === "charges") {
      verifierMontants([
        "taxe_fonciere",
        "charges_copro_annuelles",
        "assurance_pno_annuelle",
        "assurance_gli_annuelle",
        "travaux_annuels",
        "travaux_renovation_energetique",
        "frais_gestion_annuels",
      ]);
    }
    if (id === "foyer") {
      verifierMontants(["revenus_fonciers_foyer", "patrimoine_immo_total"]);
    }
    return e;
  }

  function continuer() {
    const e = validerEtape(etape);
    setErreurs(e);
    const premierChamp = Object.keys(e)[0];
    if (premierChamp) {
      document.getElementById(premierChamp)?.focus();
      return;
    }
    if (etape < ETAPES.length - 1) {
      setEtape(etape + 1);
      window.scrollTo({ top: 0 });
    } else {
      soumettre();
    }
  }

  function retour() {
    if (etape > 0) {
      setEtape(etape - 1);
      window.scrollTo({ top: 0 });
    }
  }

  function soumettre() {
    setErreurServeur(null);
    const dureeAnnees = versNombre(d.credit_duree_annees);

    const payload: PayloadBien = {
      id: bien?.id,
      bien: {
        type: d.type,
        usage_principal:
          d.type === "parking" || d.type === "appartement"
            ? "stationnement"
            : d.usage_principal,
        nom: d.nom.trim(),
        adresse: d.adresse.trim() || null,
        ville: d.ville.trim() || null,
        code_postal: d.code_postal.trim() || null,
        en_copropriete: d.en_copropriete,
        mode_acquisition: d.mode_acquisition,
        mode_detention: d.mode_detention,
        quote_part:
          d.mode_detention === "indivision" ? versNombre(d.quote_part) : 100,
        actuellement_loue: d.actuellement_loue,

        surface_m2: d.type === "appartement" ? versNombre(d.surface_m2) : null,
        classe_dpe: d.type === "appartement" && d.classe_dpe ? d.classe_dpe : null,
        zone_encadrement: d.type === "appartement" ? d.zone_encadrement : false,
        dispositif_fiscal:
          d.type === "appartement" ? d.dispositif_fiscal : "aucun",
        bp_niveau_loyer:
          d.type === "appartement" &&
          d.dispositif_fiscal === "bailleur_prive" &&
          d.bp_niveau_loyer !== ""
            ? d.bp_niveau_loyer
            : null,
        bp_etat_logement:
          d.type === "appartement" &&
          d.dispositif_fiscal === "bailleur_prive" &&
          d.bp_etat_logement !== ""
            ? d.bp_etat_logement
            : null,
        location_meublee: d.type === "appartement" ? d.location_meublee : false,
        assurance_gli_annuelle:
          d.type === "appartement" ? versNombre(d.assurance_gli_annuelle) : null,
        travaux_renovation_energetique:
          d.type === "appartement"
            ? versNombre(d.travaux_renovation_energetique)
            : null,
        type_location_meublee:
          d.type === "appartement" && d.location_meublee
            ? d.type_location_meublee
            : null,
        valeur_mobilier:
          d.type === "appartement" && d.location_meublee
            ? versNombre(d.valeur_mobilier)
            : null,
        part_terrain_pct:
          d.type === "appartement" && d.location_meublee
            ? versNombre(d.part_terrain_pct)
            : null,

        prix_achat: versNombre(d.prix_achat),
        date_achat: d.date_achat || null,
        frais_notaire: versNombre(d.frais_notaire),
        frais_agence: versNombre(d.frais_agence),

        credit: d.credit,
        credit_montant: versNombre(d.credit_montant),
        credit_taux: versNombre(d.credit_taux),
        credit_duree_mois:
          dureeAnnees == null ? null : Math.round(dureeAnnees * 12),
        credit_mensualite: versNombre(d.credit_mensualite),
        credit_interets_annuels: versNombre(d.credit_interets_annuels),
        credit_assurance_annuelle: versNombre(d.credit_assurance_annuelle),

        loyer_mensuel: versNombre(d.loyer_mensuel),
        charges_recuperables_mensuelles: versNombre(
          d.charges_recuperables_mensuelles
        ),
        regime_actuel: d.regime_actuel,
        regime_reel_depuis: d.regime_reel_depuis || null,
        loue_avec_logement: d.loue_avec_logement,
        services_fournis: d.services_fournis,
        location_courte_duree: d.location_courte_duree,

        taxe_fonciere: versNombre(d.taxe_fonciere),
        charges_copro_annuelles: versNombre(d.charges_copro_annuelles),
        assurance_pno_annuelle: versNombre(d.assurance_pno_annuelle),
        travaux_annuels: versNombre(d.travaux_annuels),
        frais_gestion_annuels: versNombre(d.frais_gestion_annuels),
      },
      profil: {
        tmi: d.tmi === "" ? null : Number(d.tmi),
        revenus_fonciers_foyer: versNombre(d.revenus_fonciers_foyer),
        patrimoine_immo_total: versNombre(d.patrimoine_immo_total),
      },
    };

    startTransition(async () => {
      const resultat = await enregistrerBien(payload);
      if (resultat.ok) {
        router.push(`/app/biens/${resultat.id}?toast=bien-enregistre`);
      } else {
        setErreurServeur(resultat.erreur);
      }
    });
  }

  /* Pré-remplissages : proposés, toujours ajustables. */
  function calculerMensualite() {
    const montantCredit = versNombre(d.credit_montant);
    const taux = versNombre(d.credit_taux);
    const annees = versNombre(d.credit_duree_annees);
    if (montantCredit == null || taux == null || annees == null || annees <= 0)
      return;
    const tauxMensuel = taux / 100 / 12;
    const nbMois = Math.round(annees * 12);
    const mensualite =
      tauxMensuel === 0
        ? montantCredit / nbMois
        : (montantCredit * tauxMensuel) /
          (1 - Math.pow(1 + tauxMensuel, -nbMois));
    maj("credit_mensualite", versSaisieNombre(mensualite, 2));
  }

  function estimerInterets() {
    const montantCredit = versNombre(d.credit_montant);
    const taux = versNombre(d.credit_taux);
    if (montantCredit == null || taux == null) return;
    maj(
      "credit_interets_annuels",
      versSaisieNombre(Math.round(montantCredit * (taux / 100)), 0)
    );
  }

  const peutCalculerMensualite =
    versNombre(d.credit_montant) != null &&
    versNombre(d.credit_taux) != null &&
    (versNombre(d.credit_duree_annees) ?? 0) > 0;

  const peutEstimerInterets =
    versNombre(d.credit_montant) != null && versNombre(d.credit_taux) != null;

  const estAchat = d.mode_acquisition === "achat";
  const libelleValeur = estAchat
    ? "Prix d'achat"
    : d.mode_acquisition === "succession"
      ? "Valeur retenue dans la succession"
      : "Valeur retenue dans la donation";

  const idEtape: IdEtape = ETAPES[etape].id;

  // Boutons Retour / Continuer, communs à l'écran type et au panneau.
  const navigation = (
    <div className="mt-8 flex items-center justify-between gap-3">
      {etape > 0 ? (
        <button
          type="button"
          onClick={retour}
          className="h-11 rounded-lg border border-border px-5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Retour
        </button>
      ) : (
        <Link
          href={modeEdition ? `/app/biens/${bien!.id}` : "/app/biens"}
          className="flex h-11 items-center rounded-lg border border-border px-5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Annuler
        </Link>
      )}
      <button
        type="button"
        onClick={continuer}
        disabled={enCours}
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-100 disabled:opacity-60"
      >
        {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
        {etape < ETAPES.length - 1
          ? "Continuer"
          : modeEdition
            ? "Enregistrer les modifications"
            : "Enregistrer le bien"}
      </button>
    </div>
  );

  return (
    <div
      className={`mx-auto ${
        idEtape === "type" ? "max-w-4xl" : "max-w-xl"
      }`}
    >
      <Link
        href={modeEdition ? `/app/biens/${bien!.id}` : "/app/biens"}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {modeEdition ? "Retour à la fiche" : "Mes biens"}
      </Link>

      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {modeEdition
          ? `Modifier « ${bien!.nom ?? "ce bien"} »`
          : idEtape === "type"
            ? "Ajouter un bien"
            : d.location_meublee
              ? "Ajouter un logement meublé"
              : `Ajouter un ${libelleType(d.type).toLowerCase()}`}
      </h1>

      {/* Progression */}
      <div className="mt-6 mb-5">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium text-secondary tabular-nums">
            Étape {etape + 1} sur {ETAPES.length}
          </span>
          <span className="text-xs text-muted-foreground">
            {ETAPES[etape].titre}
          </span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-secondary transition-all duration-300"
            style={{ width: `${((etape + 1) / ETAPES.length) * 100}%` }}
          />
        </div>
      </div>

      {idEtape === "type" ? (
        /* Écran dédié au choix du type : les cartes vivent directement sur
           le fond de page, sans panneau de formulaire. */
        <div>
          <h2 className="text-lg font-semibold">{ETAPES[etape].titre}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {ETAPES[etape].description}
          </p>

          {/* Coverflow : le type choisi net au centre, ses deux voisins
             floutés aux bords. Naviguer recentre et sélectionne. */}
          <div className="mt-8">
            <CoverflowTypes
              items={CARTES_TYPE}
              selectedId={
                d.type === "appartement" && d.location_meublee
                  ? "meuble"
                  : d.type
              }
              onSelect={(id) => {
                if (id === "meuble") {
                  maj("type", "appartement");
                  maj("location_meublee", true);
                } else {
                  maj("type", id as TypeBien);
                  maj("location_meublee", false);
                }
              }}
            />
            <p className="mt-6 text-center text-xs text-muted-foreground">
              D&apos;autres types bientôt : cave, local commercial, terrain…
            </p>
          </div>

          {navigation}
        </div>
      ) : (
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h2 className="text-lg font-semibold">{ETAPES[etape].titre}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {ETAPES[etape].description}
        </p>

        <div className="mt-6 space-y-5">
          {idEtape === "identite" && (
            <>
              {d.type !== "parking" && d.type !== "appartement" && (
                <Champ
                  id="usage_principal"
                  label="À quoi sert-il, d'après le bail ?"
                  aide="Ce choix change la TVA : le stationnement est dans son champ (couvert par la franchise), le stockage nu en est exonéré par nature."
                >
                  <SelecteurCartes
                    valeur={d.usage_principal}
                    onChange={(v) => maj("usage_principal", v)}
                    ariaLabel="Usage principal"
                    options={[
                      {
                        v: "stationnement",
                        titre: "Stationnement",
                        description: "Un véhicule y est garé.",
                      },
                      {
                        v: "stockage",
                        titre: "Stockage",
                        description: "Loué nu comme garde-meubles.",
                      },
                      {
                        v: "mixte",
                        titre: "Mixte",
                        description: "Véhicule et affaires stockées.",
                      },
                    ]}
                  />
                </Champ>
              )}
              <Champ
                id="nom"
                label="Nom du bien"
                aide="Un libellé pour vous y retrouver."
                erreur={erreurs.nom}
              >
                <ChampTexte
                  id="nom"
                  valeur={d.nom}
                  onChange={(v) => maj("nom", v)}
                  placeholder={
                    d.type === "parking"
                      ? "Parking Wilson"
                      : d.type === "garage"
                        ? "Garage Capitole"
                        : d.type === "appartement"
                          ? "T2 Saint-Cyprien"
                          : "Box Carmes"
                  }
                  erreur={Boolean(erreurs.nom)}
                />
              </Champ>
              <Champ id="adresse" label="Adresse" facultatif>
                <ChampTexte
                  id="adresse"
                  valeur={d.adresse}
                  onChange={(v) => maj("adresse", v)}
                  placeholder="12 rue du Président Wilson"
                  autoComplete="street-address"
                />
              </Champ>
              <div className="grid grid-cols-[1fr_8rem] gap-3">
                <Champ id="ville" label="Ville" facultatif>
                  <ChampTexte
                    id="ville"
                    valeur={d.ville}
                    onChange={(v) => maj("ville", v)}
                    placeholder="Toulouse"
                  />
                </Champ>
                <Champ id="code_postal" label="Code postal" facultatif>
                  <ChampTexte
                    id="code_postal"
                    valeur={d.code_postal}
                    onChange={(v) => maj("code_postal", v)}
                    placeholder="31000"
                    inputMode="numeric"
                    autoComplete="postal-code"
                  />
                </Champ>
              </div>
              {d.type === "appartement" && (
                <Champ
                  id="surface_m2"
                  label="Surface"
                  facultatif
                  aide="Utile pour situer le loyer au m², notamment en zone d'encadrement des loyers."
                >
                  <ChampMontant
                    id="surface_m2"
                    valeur={d.surface_m2}
                    onChange={(v) => maj("surface_m2", v)}
                    suffixe="m²"
                    placeholder="45"
                  />
                </Champ>
              )}
              <Champ
                id="en_copropriete"
                label={`Le ${nomType(d.type)} est-il en copropriété ?`}
                aide="Si oui, la part de charges non récupérable sur le locataire sera déductible au régime réel."
              >
                <ChoixOuiNon
                  idBase="en_copropriete"
                  valeur={d.en_copropriete}
                  onChange={(v) => maj("en_copropriete", v)}
                />
              </Champ>
              <Champ id="mode_detention" label="Comment détenez-vous ce bien ?">
                <SelecteurCartes
                  valeur={d.mode_detention}
                  onChange={(v) => maj("mode_detention", v)}
                  ariaLabel="Mode de détention"
                  options={[
                    {
                      v: "direct",
                      titre: "En direct",
                      description:
                        "Seul ou en couple, sur la même déclaration.",
                    },
                    {
                      v: "indivision",
                      titre: "En indivision",
                      description:
                        "Plusieurs propriétaires, chacun sa quote-part.",
                    },
                    {
                      v: "societe",
                      titre: "Via une société",
                      description: "SCI ou autre société.",
                    },
                  ]}
                />
              </Champ>
              {d.mode_detention === "indivision" && (
                <Champ
                  id="quote_part"
                  label="Votre quote-part"
                  aide="Renseignez ensuite tous les montants à hauteur de votre part : votre part du prix, du loyer, des charges."
                  erreur={erreurs.quote_part}
                >
                  <ChampMontant
                    id="quote_part"
                    valeur={d.quote_part}
                    onChange={(v) => maj("quote_part", v)}
                    suffixe="%"
                    placeholder="50"
                    erreur={Boolean(erreurs.quote_part)}
                  />
                </Champ>
              )}
              {d.mode_detention === "societe" && (
                <NoteFiscale>
                  Cette première version traite la détention en direct ou en
                  indivision. Une société (SCI à l&apos;IR ou à l&apos;IS)
                  obéit à des règles sensiblement différentes : les montants
                  et optimisations affichés ne s&apos;appliqueront pas tels
                  quels. Vous pouvez tout de même suivre le bien ici.
                </NoteFiscale>
              )}
            </>
          )}

          {idEtape === "acquisition" && (
            <>
              <Champ
                id="mode_acquisition"
                label="Comment ce bien est-il entré dans votre patrimoine ?"
              >
                <SelecteurCartes
                  valeur={d.mode_acquisition}
                  onChange={(v) => maj("mode_acquisition", v)}
                  ariaLabel="Mode d'acquisition"
                  options={[
                    {
                      v: "achat",
                      titre: "Achat",
                      description: "Acquis à titre onéreux, neuf ou ancien.",
                    },
                    {
                      v: "succession",
                      titre: "Succession",
                      description: "Reçu lors d'un héritage.",
                    },
                    {
                      v: "donation",
                      titre: "Donation",
                      description: "Reçu de votre vivant d'un donateur.",
                    },
                  ]}
                />
              </Champ>
              <Champ
                id="prix_achat"
                label={libelleValeur}
                facultatif={!estAchat}
                aide={
                  estAchat
                    ? undefined
                    : "La valeur déclarée à la transmission sert de prix de revient pour la plus-value à la revente. Complétez plus tard si vous ne l'avez pas sous la main."
                }
                erreur={erreurs.prix_achat}
              >
                <ChampMontant
                  id="prix_achat"
                  valeur={d.prix_achat}
                  onChange={(v) => maj("prix_achat", v)}
                  placeholder={d.type === "parking" ? "12 000" : "22 000"}
                  erreur={Boolean(erreurs.prix_achat)}
                />
              </Champ>
              <Champ
                id="date_achat"
                label={estAchat ? "Date d'achat" : "Date de la transmission"}
                facultatif
                aide="Utile pour la plus-value : exonération d'impôt après 22 ans de détention, de prélèvements sociaux après 30 ans."
              >
                <ChampDate
                  id="date_achat"
                  valeur={d.date_achat}
                  onChange={(v) => maj("date_achat", v)}
                />
              </Champ>
              <Champ
                id="frais_notaire"
                label={
                  estAchat ? "Frais de notaire" : "Frais d'acte et droits payés"
                }
                facultatif
                aide={
                  estAchat
                    ? `Sur un ${nomType(
                        d.type
                      )} ancien, souvent 8 à 20 % du prix : les émoluments fixes pèsent proportionnellement plus que sur un logement.`
                    : "Frais de notaire et droits réglés lors de la transmission : ils majorent le prix de revient pour la plus-value."
                }
                erreur={erreurs.frais_notaire}
              >
                <ChampMontant
                  id="frais_notaire"
                  valeur={d.frais_notaire}
                  onChange={(v) => maj("frais_notaire", v)}
                  placeholder="1 800"
                  erreur={Boolean(erreurs.frais_notaire)}
                />
              </Champ>
              {estAchat && (
                <Champ
                  id="frais_agence"
                  label="Frais d'agence"
                  facultatif
                  erreur={erreurs.frais_agence}
                >
                  <ChampMontant
                    id="frais_agence"
                    valeur={d.frais_agence}
                    onChange={(v) => maj("frais_agence", v)}
                    placeholder="0"
                    erreur={Boolean(erreurs.frais_agence)}
                  />
                </Champ>
              )}
            </>
          )}

          {idEtape === "financement" && (
            <>
              <Champ id="credit" label="Achat financé à crédit ?">
                <ChoixOuiNon
                  idBase="credit"
                  valeur={d.credit}
                  onChange={(v) => maj("credit", v)}
                />
              </Champ>

              {d.credit && (
                <>
                  <Champ
                    id="credit_montant"
                    label="Montant emprunté"
                    erreur={erreurs.credit_montant}
                  >
                    <ChampMontant
                      id="credit_montant"
                      valeur={d.credit_montant}
                      onChange={(v) => maj("credit_montant", v)}
                      placeholder="10 000"
                      erreur={Boolean(erreurs.credit_montant)}
                    />
                  </Champ>
                  <div className="grid grid-cols-2 gap-3">
                    <Champ
                      id="credit_taux"
                      label="Taux annuel"
                      erreur={erreurs.credit_taux}
                    >
                      <ChampMontant
                        id="credit_taux"
                        valeur={d.credit_taux}
                        onChange={(v) => maj("credit_taux", v)}
                        suffixe="%"
                        placeholder="3,5"
                        erreur={Boolean(erreurs.credit_taux)}
                      />
                    </Champ>
                    <Champ
                      id="credit_duree_annees"
                      label="Durée"
                      erreur={erreurs.credit_duree_annees}
                    >
                      <ChampMontant
                        id="credit_duree_annees"
                        valeur={d.credit_duree_annees}
                        onChange={(v) => maj("credit_duree_annees", v)}
                        suffixe="ans"
                        placeholder="10"
                        erreur={Boolean(erreurs.credit_duree_annees)}
                      />
                    </Champ>
                  </div>
                  <Champ
                    id="credit_mensualite"
                    label="Mensualité (hors assurance)"
                    facultatif
                    erreur={erreurs.credit_mensualite}
                  >
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <ChampMontant
                          id="credit_mensualite"
                          valeur={d.credit_mensualite}
                          onChange={(v) => maj("credit_mensualite", v)}
                          placeholder="98,90"
                          erreur={Boolean(erreurs.credit_mensualite)}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={calculerMensualite}
                        disabled={!peutCalculerMensualite}
                        className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Calculer
                      </button>
                    </div>
                  </Champ>
                  <Champ
                    id="credit_interets_annuels"
                    label="Intérêts d'emprunt annuels"
                    facultatif
                    aide="Estimation en première année. Le montant exact figure sur votre tableau d'amortissement, il diminue chaque année."
                    erreur={erreurs.credit_interets_annuels}
                  >
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <ChampMontant
                          id="credit_interets_annuels"
                          valeur={d.credit_interets_annuels}
                          onChange={(v) => maj("credit_interets_annuels", v)}
                          placeholder="350"
                          erreur={Boolean(erreurs.credit_interets_annuels)}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={estimerInterets}
                        disabled={!peutEstimerInterets}
                        className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Estimer
                      </button>
                    </div>
                  </Champ>
                  <Champ
                    id="credit_assurance_annuelle"
                    label="Assurance emprunteur annuelle"
                    facultatif
                    erreur={erreurs.credit_assurance_annuelle}
                  >
                    <ChampMontant
                      id="credit_assurance_annuelle"
                      valeur={d.credit_assurance_annuelle}
                      onChange={(v) => maj("credit_assurance_annuelle", v)}
                      placeholder="40"
                      erreur={Boolean(erreurs.credit_assurance_annuelle)}
                    />
                  </Champ>
                  <NoteFiscale source="Notice du formulaire 2044">
                    Les intérêts d&apos;emprunt et l&apos;assurance emprunteur
                    sont déductibles au régime réel uniquement, jamais au
                    micro-foncier. Le comparateur en tiendra compte.
                  </NoteFiscale>
                </>
              )}
            </>
          )}

          {idEtape === "exploitation" && (
            <>
              <Champ
                id="actuellement_loue"
                label={`Ce ${nomType(d.type)} est-il actuellement loué ?`}
                aide="Un bien vacant se suit aussi : vous verrez ce qu'il vous coûte tant qu'il n'est pas loué."
              >
                <ChoixOuiNon
                  idBase="actuellement_loue"
                  valeur={d.actuellement_loue}
                  onChange={(v) => maj("actuellement_loue", v)}
                />
              </Champ>
              <Champ
                id="loyer_mensuel"
                label={
                  d.actuellement_loue
                    ? "Loyer mensuel (hors charges)"
                    : "Loyer envisagé (hors charges)"
                }
                facultatif={!d.actuellement_loue}
                aide={
                  d.actuellement_loue
                    ? undefined
                    : "Sert d'hypothèse pour estimer la rentabilité. Laissez vide si vous ne savez pas encore."
                }
                erreur={erreurs.loyer_mensuel}
              >
                <ChampMontant
                  id="loyer_mensuel"
                  valeur={d.loyer_mensuel}
                  onChange={(v) => maj("loyer_mensuel", v)}
                  placeholder={
                    d.type === "parking"
                      ? "85"
                      : d.type === "appartement"
                        ? "650"
                        : "130"
                  }
                  erreur={Boolean(erreurs.loyer_mensuel)}
                />
              </Champ>
              {d.actuellement_loue && (
                <Champ
                  id="charges_recuperables_mensuelles"
                  label="Charges récupérables mensuelles"
                  facultatif
                  aide="Charges refacturées au locataire en plus du loyer."
                  erreur={erreurs.charges_recuperables_mensuelles}
                >
                  <ChampMontant
                    id="charges_recuperables_mensuelles"
                    valeur={d.charges_recuperables_mensuelles}
                    onChange={(v) =>
                      maj("charges_recuperables_mensuelles", v)
                    }
                    placeholder="0"
                    erreur={Boolean(erreurs.charges_recuperables_mensuelles)}
                  />
                </Champ>
              )}
              <Champ
                id="regime_actuel"
                label="Régime d'imposition actuel"
                aide="Si vous n'avez jamais opté pour le réel, vous êtes au micro-foncier par défaut."
              >
                <SelecteurRegime
                  valeur={d.regime_actuel}
                  onChange={(v) => maj("regime_actuel", v)}
                />
              </Champ>
              {d.regime_actuel === "reel" && (
                <Champ
                  id="regime_reel_depuis"
                  label="Au régime réel depuis"
                  facultatif
                  aide="L'option pour le réel engage 3 ans. Cette date permet de suivre votre engagement."
                >
                  <ChampDate
                    id="regime_reel_depuis"
                    valeur={d.regime_reel_depuis}
                    onChange={(v) => maj("regime_reel_depuis", v)}
                  />
                </Champ>
              )}
              {d.location_meublee ? (
                <NoteFiscale source="impots.gouv.fr — location meublée">
                  Loué meublé (LMNP) : vos loyers relèvent des BIC. Le
                  comparateur chiffrera le micro-BIC (abattement 50 %, ou 30 %
                  en tourisme non classé) face au régime réel avec
                  amortissements.
                </NoteFiscale>
              ) : (
                <NoteFiscale source="impots.gouv.fr — revenus fonciers">
                  Le micro-foncier s&apos;applique tant que l&apos;ensemble des
                  revenus fonciers de votre foyer reste sous 15 000 € par an. Le
                  comparateur chiffrera les deux régimes sur vos montants réels.
                </NoteFiscale>
              )}

              {/* ---- Champs propres au meublé (LMNP) ---- */}
              {d.location_meublee && (
                <>
                  <Champ
                    id="type_location_meublee"
                    label="Type de location meublée"
                    aide="Il fixe le plafond et l'abattement du micro-BIC."
                  >
                    <SelecteurCartes
                      valeur={d.type_location_meublee}
                      onChange={(v) => maj("type_location_meublee", v)}
                      ariaLabel="Type de location meublée"
                      options={[
                        {
                          v: "longue_duree",
                          titre: "Longue durée",
                          description:
                            "Résidence principale du locataire (77 700 €, 50 %).",
                        },
                        {
                          v: "tourisme_classe",
                          titre: "Tourisme classé",
                          description: "Meublé de tourisme classé (77 700 €, 50 %).",
                        },
                        {
                          v: "tourisme_non_classe",
                          titre: "Tourisme non classé",
                          description: "Courte durée non classé (15 000 €, 30 %).",
                        },
                      ]}
                    />
                  </Champ>
                  <div className="grid grid-cols-2 gap-3">
                    <Champ
                      id="valeur_mobilier"
                      label="Valeur du mobilier"
                      facultatif
                      aide="Meubles, électroménager, literie... Base de leur amortissement (~7 ans) au réel."
                      erreur={erreurs.valeur_mobilier}
                    >
                      <ChampMontant
                        id="valeur_mobilier"
                        valeur={d.valeur_mobilier}
                        onChange={(v) => maj("valeur_mobilier", v)}
                        placeholder="15 000"
                        erreur={Boolean(erreurs.valeur_mobilier)}
                      />
                    </Champ>
                    <Champ
                      id="part_terrain_pct"
                      label="Part du terrain"
                      facultatif
                      aide="Fraction non amortissable du bien (défaut 15 %)."
                      erreur={erreurs.part_terrain_pct}
                    >
                      <ChampMontant
                        id="part_terrain_pct"
                        valeur={d.part_terrain_pct}
                        onChange={(v) => maj("part_terrain_pct", v)}
                        suffixe="%"
                        placeholder="15"
                        erreur={Boolean(erreurs.part_terrain_pct)}
                      />
                    </Champ>
                  </div>
                </>
              )}

              {/* ---- Champs propres à l'appartement (nu ou meublé) ---- */}
              {d.type === "appartement" && (
                <>
                  <Champ
                    id="classe_dpe"
                    label="Classe DPE"
                    facultatif
                    aide="La lettre du diagnostic énergétique. Elle détermine votre droit de louer (G interdit, F en 2028) et le gel éventuel du loyer."
                  >
                    <select
                      id="classe_dpe"
                      value={d.classe_dpe}
                      onChange={(e) =>
                        maj("classe_dpe", e.target.value as ClasseDpe | "")
                      }
                      className="champ-input appearance-none"
                    >
                      <option value="">Je ne sais pas</option>
                      {(["A", "B", "C", "D", "E", "F", "G"] as const).map(
                        (c) => (
                          <option key={c} value={c}>
                            {c}
                            {c === "G"
                              ? " — interdit à la location"
                              : c === "F"
                                ? " — interdit en 2028, loyer gelé"
                                : c === "E"
                                  ? " — interdit en 2034"
                                  : ""}
                          </option>
                        )
                      )}
                    </select>
                  </Champ>
                  <Champ
                    id="zone_encadrement"
                    label="Commune en encadrement des loyers ?"
                    aide="Paris, Lyon, Villeurbanne, Lille, Bordeaux, Montpellier, Grenoble, Est Ensemble, Plaine Commune, Pays Basque... (liste 2026, en extension). Dans le doute, vérifiez sur service-public.fr."
                  >
                    <ChoixOuiNon
                      idBase="zone_encadrement"
                      valeur={d.zone_encadrement}
                      onChange={(v) => maj("zone_encadrement", v)}
                    />
                  </Champ>
                  <Champ
                    id="dispositif_fiscal"
                    label="Dispositif de défiscalisation en cours ?"
                    facultatif
                    aide="Un engagement Pinel, Denormandie, Loc'Avantages ou le statut du bailleur privé (amortissement, LF 2026) impose des plafonds de loyer et de ressources à respecter."
                  >
                    <select
                      id="dispositif_fiscal"
                      value={d.dispositif_fiscal}
                      onChange={(e) =>
                        maj(
                          "dispositif_fiscal",
                          e.target.value as DispositifFiscal
                        )
                      }
                      className="champ-input appearance-none"
                    >
                      <option value="aucun">Aucun</option>
                      <option value="pinel">Pinel (engagement en cours)</option>
                      <option value="denormandie">Denormandie</option>
                      <option value="loc_avantages">Loc&apos;Avantages</option>
                      <option value="bailleur_prive">
                        Statut du bailleur privé (amortissement, LF 2026)
                      </option>
                    </select>
                  </Champ>
                  {d.dispositif_fiscal === "bailleur_prive" && (
                    <>
                      <NoteFiscale>
                        Réservé aux appartements nus achetés en immeuble
                        collectif entre le 21/02/2026 et le 31/12/2028, classe
                        DPE A ou B (neuf, ou ancien avec travaux d&apos;au
                        moins 30 % du prix), loués 9 ans minimum sous plafonds
                        de loyer et de ressources. Passage obligatoire au
                        régime réel. Les deux champs ci-dessous précisent le
                        chiffrage de l&apos;amortissement.
                      </NoteFiscale>
                      <Champ
                        id="bp_niveau_loyer"
                        label="Niveau de loyer conventionné"
                        facultatif
                        aide="Intermédiaire ≈ 15 % sous le marché (plafond 8 000 €/an en neuf), social ≈ 30 % (10 000 €), très social ≈ 45 % (12 000 €). L'ancien réhabilité est plafonné à 10 700 €/an quel que soit le niveau."
                      >
                        <select
                          id="bp_niveau_loyer"
                          value={d.bp_niveau_loyer}
                          onChange={(e) =>
                            maj(
                              "bp_niveau_loyer",
                              e.target.value as BpNiveauLoyer | ""
                            )
                          }
                          className="champ-input appearance-none"
                        >
                          <option value="">Je ne sais pas encore</option>
                          <option value="intermediaire">
                            Intermédiaire (amortissement 3,5 % neuf / 3 %
                            ancien)
                          </option>
                          <option value="social">
                            Social (4,5 % neuf / 3,5 % ancien)
                          </option>
                          <option value="tres_social">
                            Très social (5,5 % neuf / 4 % ancien)
                          </option>
                        </select>
                      </Champ>
                      <Champ
                        id="bp_etat_logement"
                        label="Neuf ou ancien réhabilité ?"
                        facultatif
                        aide="Neuf : achevé récemment, normes environnementales (classe A/B par construction). Ancien réhabilité : travaux d'au moins 30 % du prix d'acquisition atteignant la classe A ou B."
                      >
                        <select
                          id="bp_etat_logement"
                          value={d.bp_etat_logement}
                          onChange={(e) =>
                            maj(
                              "bp_etat_logement",
                              e.target.value as BpEtatLogement | ""
                            )
                          }
                          className="champ-input appearance-none"
                        >
                          <option value="">Je ne sais pas encore</option>
                          <option value="neuf">Neuf</option>
                          <option value="ancien_rehabilite">
                            Ancien réhabilité
                          </option>
                        </select>
                      </Champ>
                    </>
                  )}
                </>
              )}

              {/* ---- Champs propres au stationnement/stockage ---- */}
              {d.type !== "appartement" && (
                <>
                  <Champ
                    id="loue_avec_logement"
                    label="Loué avec un logement, au même locataire ?"
                    aide={`Le ${nomType(
                      d.type
                    )} suit alors le régime fiscal du logement, exonération de TVA incluse.`}
                  >
                    <ChoixOuiNon
                      idBase="loue_avec_logement"
                      valeur={d.loue_avec_logement}
                      onChange={(v) => maj("loue_avec_logement", v)}
                    />
                  </Champ>
                  <Champ
                    id="services_fournis"
                    label="Des services sont-ils fournis ? (lavage, carburant, gardiennage...)"
                    aide="Des services peuvent faire basculer les revenus en BIC et déclencher la CFE."
                  >
                    <ChoixOuiNon
                      idBase="services_fournis"
                      valeur={d.services_fournis}
                      onChange={(v) => maj("services_fournis", v)}
                    />
                  </Champ>
                  <Champ
                    id="location_courte_duree"
                    label="Location de courte durée (moins d'un mois) ?"
                    aide="La location courte répétée peut également déclencher la CFE."
                  >
                    <ChoixOuiNon
                      idBase="location_courte_duree"
                      valeur={d.location_courte_duree}
                      onChange={(v) => maj("location_courte_duree", v)}
                    />
                  </Champ>
                </>
              )}
            </>
          )}

          {idEtape === "charges" && (
            <>
              <Champ
                id="taxe_fonciere"
                label="Taxe foncière"
                facultatif
                erreur={erreurs.taxe_fonciere}
              >
                <ChampMontant
                  id="taxe_fonciere"
                  valeur={d.taxe_fonciere}
                  onChange={(v) => maj("taxe_fonciere", v)}
                  suffixe="€/an"
                  placeholder="150"
                  erreur={Boolean(erreurs.taxe_fonciere)}
                />
              </Champ>
              {d.en_copropriete && (
                <Champ
                  id="charges_copro_annuelles"
                  label="Charges de copropriété"
                  facultatif
                  aide="Uniquement la part qui reste à votre charge (non récupérable sur le locataire)."
                  erreur={erreurs.charges_copro_annuelles}
                >
                  <ChampMontant
                    id="charges_copro_annuelles"
                    valeur={d.charges_copro_annuelles}
                    onChange={(v) => maj("charges_copro_annuelles", v)}
                    suffixe="€/an"
                    placeholder="120"
                    erreur={Boolean(erreurs.charges_copro_annuelles)}
                  />
                </Champ>
              )}
              <Champ
                id="assurance_pno_annuelle"
                label="Assurance propriétaire non occupant (PNO)"
                facultatif
                erreur={erreurs.assurance_pno_annuelle}
              >
                <ChampMontant
                  id="assurance_pno_annuelle"
                  valeur={d.assurance_pno_annuelle}
                  onChange={(v) => maj("assurance_pno_annuelle", v)}
                  suffixe="€/an"
                  placeholder="60"
                  erreur={Boolean(erreurs.assurance_pno_annuelle)}
                />
              </Champ>
              {d.type === "appartement" && (
                <Champ
                  id="assurance_gli_annuelle"
                  label="Garantie loyers impayés (GLI)"
                  facultatif
                  aide="Assurance contre les impayés, 2 à 4 % du loyer annuel, déductible au réel. Laissez vide si vous n'en avez pas (ou utilisez Visale, gratuit)."
                  erreur={erreurs.assurance_gli_annuelle}
                >
                  <ChampMontant
                    id="assurance_gli_annuelle"
                    valeur={d.assurance_gli_annuelle}
                    onChange={(v) => maj("assurance_gli_annuelle", v)}
                    suffixe="€/an"
                    placeholder="250"
                    erreur={Boolean(erreurs.assurance_gli_annuelle)}
                  />
                </Champ>
              )}
              <Champ
                id="travaux_annuels"
                label="Travaux et entretien"
                facultatif
                aide="Moyenne annuelle des réparations et de l'entretien."
                erreur={erreurs.travaux_annuels}
              >
                <ChampMontant
                  id="travaux_annuels"
                  valeur={d.travaux_annuels}
                  onChange={(v) => maj("travaux_annuels", v)}
                  suffixe="€/an"
                  placeholder="0"
                  erreur={Boolean(erreurs.travaux_annuels)}
                />
              </Champ>
              {d.type === "appartement" && (
                <Champ
                  id="travaux_renovation_energetique"
                  label="dont travaux de rénovation énergétique"
                  facultatif
                  aide="Montant payé cette année pour des travaux qui font sortir le logement de passoire (E, F ou G vers A à D). À ne pas recompter dans « Travaux et entretien ». Il porte le plafond du déficit foncier à 21 400 € (jusqu'à fin 2027)."
                  erreur={erreurs.travaux_renovation_energetique}
                >
                  <ChampMontant
                    id="travaux_renovation_energetique"
                    valeur={d.travaux_renovation_energetique}
                    onChange={(v) => maj("travaux_renovation_energetique", v)}
                    suffixe="€/an"
                    placeholder="0"
                    erreur={Boolean(erreurs.travaux_renovation_energetique)}
                  />
                </Champ>
              )}
              <Champ
                id="frais_gestion_annuels"
                label="Frais de gestion"
                facultatif
                aide="Agence, plateforme de gestion locative, commissions."
                erreur={erreurs.frais_gestion_annuels}
              >
                <ChampMontant
                  id="frais_gestion_annuels"
                  valeur={d.frais_gestion_annuels}
                  onChange={(v) => maj("frais_gestion_annuels", v)}
                  suffixe="€/an"
                  placeholder="0"
                  erreur={Boolean(erreurs.frais_gestion_annuels)}
                />
              </Champ>
              <NoteFiscale source="impots.gouv.fr — revenus fonciers">
                Au régime réel, chacune de ces charges réduit votre revenu
                imposable. Si elles dépassent vos loyers, le déficit
                s&apos;impute sur le revenu global jusqu&apos;à 10 700 € par
                an.
              </NoteFiscale>
            </>
          )}

          {idEtape === "foyer" && (
            <>
              <Champ
                id="tmi"
                label="Tranche marginale d'imposition (TMI)"
                facultatif
                aide="Elle figure sur votre avis d'imposition. C'est le taux appliqué à chaque euro de loyer imposable."
              >
                <select
                  id="tmi"
                  value={d.tmi}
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
              <Champ
                id="revenus_fonciers_foyer"
                label="Revenus fonciers annuels du foyer"
                facultatif
                aide="Total des loyers nus perçus par votre foyer, tous biens confondus. Le micro-foncier s'arrête à 15 000 €."
                erreur={erreurs.revenus_fonciers_foyer}
              >
                <ChampMontant
                  id="revenus_fonciers_foyer"
                  valeur={d.revenus_fonciers_foyer}
                  onChange={(v) => maj("revenus_fonciers_foyer", v)}
                  suffixe="€/an"
                  placeholder="3 000"
                  erreur={Boolean(erreurs.revenus_fonciers_foyer)}
                />
              </Champ>
              <Champ
                id="patrimoine_immo_total"
                label="Patrimoine immobilier net du foyer"
                facultatif
                aide="Valeur de l'immobilier du foyer, dettes déduites. L'IFI commence à 1,3 million d'euros."
                erreur={erreurs.patrimoine_immo_total}
              >
                <ChampMontant
                  id="patrimoine_immo_total"
                  valeur={d.patrimoine_immo_total}
                  onChange={(v) => maj("patrimoine_immo_total", v)}
                  placeholder="250 000"
                  erreur={Boolean(erreurs.patrimoine_immo_total)}
                />
              </Champ>

              {/* Récapitulatif avant enregistrement */}
              <div className="rounded-xl border border-border bg-[#0f0f0f] p-4">
                <div className="text-xs font-medium text-muted-foreground">
                  Récapitulatif
                </div>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Bien</dt>
                    <dd className="text-right font-medium">
                      {d.nom.trim() || "—"}
                      {d.ville.trim() ? ` · ${d.ville.trim()}` : ""}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">
                      {estAchat ? "Prix d'achat" : "Valeur retenue"}
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {versNombre(d.prix_achat) != null
                        ? formatEuros(versNombre(d.prix_achat)!)
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Loyer</dt>
                    <dd className="font-medium tabular-nums">
                      {versNombre(d.loyer_mensuel) != null
                        ? `${formatEuros(versNombre(d.loyer_mensuel)!)}/mois${
                            d.actuellement_loue ? "" : " (envisagé)"
                          }`
                        : d.actuellement_loue
                          ? "—"
                          : "Vacant"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Régime</dt>
                    <dd className="font-medium">
                      {d.regime_actuel === "micro"
                        ? "Micro-foncier"
                        : "Régime réel"}
                    </dd>
                  </div>
                </dl>
              </div>
            </>
          )}
        </div>

        {erreurServeur && (
          <p
            role="alert"
            className="mt-6 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-red-400"
          >
            {erreurServeur}
          </p>
        )}

        {navigation}
      </div>
      )}

      <p className="mt-5 text-center text-xs text-muted-foreground">
        Presque tout est facultatif : vous pourrez compléter ou corriger
        chaque information plus tard depuis la fiche du bien.
      </p>
    </div>
  );
}

function versSaisieNombre(v: number, decimales: number): string {
  return v.toFixed(decimales).replace(".", ",").replace(/,00$/, "");
}
