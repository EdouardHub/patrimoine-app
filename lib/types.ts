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
  | "loc_avantages";
/** Sous-type de meublé (LMNP), conditionne le plafond et l'abattement micro-BIC. */
export type TypeLocationMeublee =
  | "longue_duree"
  | "tourisme_classe"
  | "tourisme_non_classe";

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
  created_at: string;
  updated_at: string;
}
