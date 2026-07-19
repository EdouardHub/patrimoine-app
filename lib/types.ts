/** Types miroirs du schéma Supabase (0001_init.sql). */

export type RegimeFiscal = "micro" | "reel";
export type ModeAcquisition = "achat" | "succession" | "donation";
export type ModeDetention = "direct" | "indivision" | "societe";
export type TypeBien = "parking" | "garage" | "box" | "appartement";
/** Pour garage/box : conditionne la TVA (stationnement = champ TVA, stockage nu = exonéré). */
export type UsageBien = "stationnement" | "stockage" | "mixte";
export type ClasseDpe = "A" | "B" | "C" | "D" | "E" | "F" | "G";
export type DispositifFiscal =
  | "aucun"
  | "pinel"
  | "denormandie"
  | "loc_avantages"
  | "bailleur_prive";

/* Statut du bailleur privé (art. 47 LF 2026) — miroirs des CHECK de 0011. */
export const VALEURS_BP_NIVEAU_LOYER = [
  "intermediaire",
  "social",
  "tres_social",
] as const;
export type BpNiveauLoyer = (typeof VALEURS_BP_NIVEAU_LOYER)[number];

export const VALEURS_BP_ETAT_LOGEMENT = ["neuf", "ancien_rehabilite"] as const;
export type BpEtatLogement = (typeof VALEURS_BP_ETAT_LOGEMENT)[number];
/** Sous-type de meublé (LMNP), conditionne le plafond et l'abattement micro-BIC. */
export type TypeLocationMeublee =
  | "longue_duree"
  | "tourisme_classe"
  | "tourisme_non_classe";

/* ── Profil foyer enrichi (0009) ─────────────────────────────────────────────
   Les tableaux VALEURS_* sont la source unique côté app (formulaire + action)
   et le miroir des CHECK SQL de 0009_profil_foyer.sql : toute évolution se
   fait dans les deux fichiers. */

export const VALEURS_SITUATION_FAMILIALE = ["seul", "couple"] as const;
export type SituationFamiliale = (typeof VALEURS_SITUATION_FAMILIALE)[number];

export const VALEURS_STATUT_ENFANT = [
  "mineur",
  "majeur_rattache",
  "majeur_detache",
] as const;
export type StatutEnfant = (typeof VALEURS_STATUT_ENFANT)[number];

export interface EnfantProfil {
  annee_naissance: number | null;
  statut: StatutEnfant;
  etudiant: boolean;
}

export const VALEURS_RP_STATUT = ["proprietaire", "locataire"] as const;
export type RpStatut = (typeof VALEURS_RP_STATUT)[number];

export const VALEURS_AMBITION = [
  "securiser",
  "optimiser",
  "structurer",
] as const;
export type Ambition = (typeof VALEURS_AMBITION)[number];

export const VALEURS_TEMPS_DISPONIBLE = [
  "minimal",
  "quelques_heures",
  "investi",
] as const;
export type TempsDisponible = (typeof VALEURS_TEMPS_DISPONIBLE)[number];

export const VALEURS_TOLERANCE_ENGAGEMENT = [
  "reversible",
  "engagements_ok",
  "structures_ok",
] as const;
export type ToleranceEngagement =
  (typeof VALEURS_TOLERANCE_ENGAGEMENT)[number];

export interface Bien {
  id: string;
  user_id: string;
  type: TypeBien;
  usage_principal: UsageBien;
  nom: string | null;
  adresse: string | null;
  ville: string | null;
  code_postal: string | null;
  en_copropriete: boolean;
  mode_acquisition: ModeAcquisition;
  mode_detention: ModeDetention;
  /** Convention : les montants saisis sont la part de l'utilisateur. */
  quote_part: number;
  actuellement_loue: boolean;

  prix_achat: number | null;
  date_achat: string | null;
  frais_notaire: number | null;
  frais_agence: number | null;

  credit: boolean;
  credit_montant: number | null;
  credit_taux: number | null;
  credit_duree_mois: number | null;
  credit_mensualite: number | null;
  credit_interets_annuels: number | null;
  credit_assurance_annuelle: number | null;

  loyer_mensuel: number | null;
  charges_recuperables_mensuelles: number | null;
  regime_actuel: RegimeFiscal;
  regime_reel_depuis: string | null;
  loue_avec_logement: boolean;
  services_fournis: boolean;
  location_courte_duree: boolean;

  taxe_fonciere: number | null;
  charges_copro_annuelles: number | null;
  assurance_pno_annuelle: number | null;
  travaux_annuels: number | null;
  frais_gestion_annuels: number | null;

  // Appartement (loué nu)
  surface_m2: number | null;
  classe_dpe: ClasseDpe | null;
  zone_encadrement: boolean;
  dispositif_fiscal: DispositifFiscal;
  location_meublee: boolean;
  assurance_gli_annuelle: number | null;
  /** Travaux de rénovation énergétique de l'année : déficit + plafond majoré 21 400 €. */
  travaux_renovation_energetique: number | null;
  /** Statut du bailleur privé (0011) : renseignés si dispositif_fiscal = 'bailleur_prive'. */
  bp_niveau_loyer: BpNiveauLoyer | null;
  bp_etat_logement: BpEtatLogement | null;

  // Meublé (LMNP, régime BIC) — actif quand location_meublee = true
  type_location_meublee: TypeLocationMeublee | null;
  valeur_mobilier: number | null;
  part_terrain_pct: number | null;

  created_at: string;
  updated_at: string;
}

export interface Profil {
  user_id: string;
  tmi: number | null;
  revenus_fonciers_foyer: number | null;
  patrimoine_immo_total: number | null;
  mode_avance: boolean;
  /** Gate « Optimisation personnalisée » (0010). Défaut false ; phase 3 = abonnement. */
  premium: boolean;

  // ── Profil foyer enrichi (0009), tout facultatif ──
  situation_familiale: SituationFamiliale | null;
  annee_naissance: number | null;
  annee_naissance_conjoint: number | null;
  /** jsonb : re-normaliser à l'exécution avant usage (le CHECK SQL ne garantit que le type array). */
  enfants: EnfantProfil[];
  /** Revenu imposable de l'avis : s'il est renseigné, la TMI marginale au barème PRIME sur `tmi`. */
  revenu_imposable_foyer: number | null;
  rp_statut: RpStatut | null;
  rp_piece_libre: boolean;
  /** null = « je ne sais pas » → le moteur affiche la fourchette 159-215 €/m². */
  rp_zone_idf: boolean | null;
  rp_piece_surface_m2: number | null;
  projet_vendre: boolean;
  projet_acheter: boolean;
  projet_demenager: boolean;
  projet_transmettre: boolean;
  projet_retraite: boolean;
  ambition: Ambition | null;
  temps_disponible: TempsDisponible | null;
  tolerance_engagement: ToleranceEngagement | null;

  created_at: string;
  updated_at: string;
}
