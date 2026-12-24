/** Types miroirs du schéma Supabase (supabase/migrations). */

export type RegimeFiscal = "micro" | "reel";
/** « aucun » : première déclaration à venir, le choix reste à faire. */
export type ChoixRegime = RegimeFiscal | "aucun";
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
  /** Première échéance ; à défaut, l'échéancier part de la date d'achat. */
  credit_date_debut: string | null;
  /** Capital restant dû relevé sur le tableau de la banque, et sa date. */
  credit_crd: number | null;
  credit_crd_date: string | null;
  /** Nom et adresse de la banque, et date du contrat : la 2044 les demande. */
  credit_preteur: string | null;
  credit_signe_le: string | null;

  bail_debut: string | null;
  bail_fin: string | null;
  bail_locataire: string | null;
  bail_depot: number | null;
  bail_irl: string | null;

  loyer_mensuel: number | null;
  charges_recuperables_mensuelles: number | null;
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
  dpe_date: string | null;
  zone_encadrement: boolean;
  dispositif_fiscal: DispositifFiscal;
  location_meublee: boolean;
  assurance_gli_annuelle: number | null;
  /** Travaux énergétiques sortant le logement de E, F ou G : relèvent le plafond du déficit foncier. */
  travaux_renovation_energetique: number | null;
  /** Statut du bailleur privé (0011) : renseignés si dispositif_fiscal = 'bailleur_prive'. */
  bp_niveau_loyer: BpNiveauLoyer | null;
  bp_etat_logement: BpEtatLogement | null;

  // Meublé (LMNP, régime BIC) — actif quand location_meublee = true
  type_location_meublee: TypeLocationMeublee | null;
  valeur_mobilier: number | null;
  part_terrain_pct: number | null;
  /** Dotation annuelle de la liasse ; à défaut, le moteur l'estime. */
  amortissement_annuel: number | null;
  /** Cumul déjà déduit au réel, réintégré à la plus-value. */
  amortissements_deduits: number | null;

  created_at: string;
  updated_at: string;
}

/** Ce que le calcul fiscal a besoin de savoir du foyer. La table en contient davantage. */
export interface Profil {
  user_id: string;
  tmi: number | null;
  /** Loyers nus de tout le foyer, biens non suivis ici compris. */
  revenus_fonciers_foyer: number | null;
  /** null : jamais renseigné. L'option vaut pour tous les biens de la catégorie. */
  regime_foncier: ChoixRegime | null;
  /** Première année de revenus à ce régime ; avant elle, l'autre s'appliquait. */
  regime_foncier_depuis: number | null;
  regime_meuble: ChoixRegime | null;
  regime_meuble_depuis: number | null;
  /** Année de revenus pour laquelle le régime est gardé malgré l'écart signalé. */
  regime_foncier_garde: number | null;
  regime_meuble_garde: number | null;
}

/* ── Suivi (0012) ─────────────────────────────────────────────────────────── */

export const ORIGINES_VALEUR = [
  "personnelle",
  "agence",
  "notaire",
  "ventes_comparables",
  "expertise",
] as const;
export type OrigineValeur = (typeof ORIGINES_VALEUR)[number];

export interface Valeur {
  id: string;
  bien_id: string;
  date: string;
  montant: number;
  origine: OrigineValeur;
}

/** Un mois de loyer pointé : ce qui était dû, ce qui est arrivé. */
export interface Loyer {
  id: string;
  bien_id: string;
  /** Premier jour du mois. */
  mois: string;
  loyer: number;
  charges: number;
  recu: number;
  recu_le: string | null;
  /** Somme des séjours du mois, pas un pointage : n'existe pas en base. */
  calcule?: true;
}

export const NATURES_DEPENSE = [
  "taxe_fonciere",
  "copropriete",
  "assurance",
  "gestion",
  "travaux",
  "travaux_energie",
  "fonctionnement",
  "cfe",
  "autre",
] as const;
export type NatureDepense = (typeof NATURES_DEPENSE)[number];

export interface Depense {
  id: string;
  bien_id: string;
  date: string;
  nature: NatureDepense;
  montant: number;
  libelle: string | null;
  /** Même nom sur un même bien : des achats qui se déclarent en une ligne. */
  chantier: string | null;
  /** Entreprise ou magasin. */
  fournisseur: string | null;
  /** Taxe foncière seulement. null : pas renseignée. */
  ordures_menageres: number | null;
}

/** Ce qui se regroupe en chantier. */
export const NATURES_CHANTIER = [
  "travaux",
  "travaux_energie",
  "fonctionnement",
] as const satisfies readonly NatureDepense[];

/* ── Déclaration (0015) ───────────────────────────────────────────────────── */

export const LIGNES_COMPLEMENT = ["213", "225", "226", "230", "250"] as const;
export type LigneComplement = (typeof LIGNES_COMPLEMENT)[number];

/** Une ligne de la 2044 qu'aucun mouvement enregistré ne donne. */
export interface Complement {
  bien_id: string;
  annee: number;
  ligne: LigneComplement;
  montant: number;
}

/* ── Calendrier (0013) ────────────────────────────────────────────────────── */

export const TYPES_EVENEMENT = [
  "sejour",
  "menage",
  "entretien",
  "achat",
  "visite",
  "etat_des_lieux",
  "echeance",
  "autre",
] as const;
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number];

export interface Evenement {
  id: string;
  bien_id: string;
  type: TypeEvenement;
  debut: string;
  /** Séjour : jour du départ. */
  fin: string | null;
  /** Occupant ou prestataire. */
  personne: string | null;
  libelle: string | null;
  /** Séjour seulement. Pour le reste, la dépense liée fait foi. */
  montant: number | null;
  fait: boolean;
  repete_mois: number | null;
  depense_id: string | null;
}

/* ── Mise en location (0016) ──────────────────────────────────────────────── */

export const NATURES_PIECE = [
  "dpe",
  "plomb",
  "electricite",
  "gaz",
  "amiante",
  "risques",
  "bruit",
  "permis_louer",
  "enregistrement",
  "bail",
  "notice",
  "reglement",
  "caution",
  "etat_des_lieux",
  "inventaire",
  "assurance_locataire",
  "titre",
  "assurance",
  "immatriculation",
  "autre",
] as const;
export type NaturePiece = (typeof NATURES_PIECE)[number];

export interface Piece {
  id: string;
  bien_id: string;
  nature: NaturePiece;
  /** Nature « autre » seulement. */
  libelle: string | null;
  etablie_le: string | null;
  /** Plomb : absence constatée, le constat ne se refait pas. */
  sans_limite: boolean;
  /** Dans le stockage privé. null : la pièce est gardée ailleurs. */
  chemin: string | null;
  fichier: string | null;
  created_at: string;
}

/** Ce qui décide des pièces exigées. null : pas renseigné. */
export interface TraitsLogement {
  annee_construction: number | null;
  /** Dernière réfection ; à défaut, l'installation a l'âge du bâtiment. */
  annee_electricite: number | null;
  gaz: boolean | null;
  annee_gaz: number | null;
  zone_risques: boolean | null;
  zone_bruit: boolean | null;
  permis_louer: "non" | "autorisation" | "declaration" | null;
}

export interface Suivi {
  valeurs: Valeur[];
  loyers: Loyer[];
  depenses: Depense[];
  evenements: Evenement[];
  pieces: Piece[];
}
