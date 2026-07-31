import type { Bien, Profil } from "../../types";

/*
  Fabriques de test : un Bien / Profil valides par défaut, surchargeables champ
  par champ. Évite de répéter les ~40 champs du schéma dans chaque test et garde
  les tests lisibles (on ne montre que ce qui compte pour le cas).
*/

export function bienParDefaut(overrides: Partial<Bien> = {}): Bien {
  return {
    id: "bien-test",
    user_id: "user-test",
    type: "parking",
    usage_principal: "stationnement",
    nom: null,
    adresse: null,
    ville: null,
    code_postal: null,
    en_copropriete: false,
    mode_acquisition: "achat",
    mode_detention: "direct",
    quote_part: 100,
    actuellement_loue: true,

    prix_achat: 20_000,
    date_achat: null,
    frais_notaire: null,
    frais_agence: null,

    credit: false,
    credit_montant: null,
    credit_taux: null,
    credit_duree_mois: null,
    credit_mensualite: null,
    credit_interets_annuels: null,
    credit_assurance_annuelle: null,

    loyer_mensuel: 100,
    charges_recuperables_mensuelles: null,
    regime_actuel: "micro",
    regime_reel_depuis: null,
    loue_avec_logement: false,
    services_fournis: false,
    location_courte_duree: false,

    taxe_fonciere: null,
    charges_copro_annuelles: null,
    assurance_pno_annuelle: null,
    travaux_annuels: null,
    frais_gestion_annuels: null,

    surface_m2: null,
    classe_dpe: null,
    zone_encadrement: false,
    dispositif_fiscal: "aucun",
    location_meublee: false,
    assurance_gli_annuelle: null,
    travaux_renovation_energetique: null,
    bp_niveau_loyer: null,
    bp_etat_logement: null,

    type_location_meublee: null,
    valeur_mobilier: null,
    part_terrain_pct: null,

    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function profilParDefaut(overrides: Partial<Profil> = {}): Profil {
  return {
    user_id: "user-test",
    tmi: 0.3,
    revenus_fonciers_foyer: null,
    patrimoine_immo_total: null,
    mode_avance: false,
    premium: false,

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

    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}
