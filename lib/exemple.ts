import type { Bien, Depense, Evenement, Piece, Suivi, TraitsLogement } from "./types";
import { bienVierge } from "./bien";
import { avecSejours } from "./calendrier";
import { moisDeLAnnee } from "./dates";

/*
  Le dossier montré sur l'accueil : trois biens inventés, passés dans les mêmes
  fonctions que ceux d'un compte. Aucun chiffre de la page n'est écrit à la main.
*/

export const JOUR_EXEMPLE = "2026-11-30";

export const BIENS_EXEMPLE: Bien[] = [
  bienVierge({
    id: "t2",
    type: "appartement",
    nom: "T2 rue Pasteur",
    ville: "Rennes",
    prix_achat: 148_000,
    date_achat: "2021-04-12",
    frais_notaire: 11_200,
    credit: true,
    credit_montant: 120_000,
    credit_taux: 1.35,
    credit_duree_mois: 240,
    credit_date_debut: "2021-05-05",
    credit_assurance_annuelle: 216,
    loyer_mensuel: 690,
    charges_recuperables_mensuelles: 60,
    bail_debut: "2024-02-01",
    bail_fin: "2027-01-31",
    bail_irl: "T4 2025",
    classe_dpe: "D",
  }),
  bienVierge({
    id: "studio",
    type: "appartement",
    location_meublee: true,
    type_location_meublee: "tourisme_non_classe",
    nom: "Studio Saint-Hélier",
    ville: "Rennes",
    prix_achat: 92_000,
    date_achat: "2023-09-01",
    frais_notaire: 7_100,
    credit: true,
    credit_montant: 70_000,
    credit_taux: 3.9,
    credit_duree_mois: 180,
    credit_date_debut: "2023-10-05",
    loyer_mensuel: 640,
    classe_dpe: "C",
  }),
  bienVierge({
    id: "box",
    type: "box",
    nom: "Box 14",
    ville: "Cesson-Sévigné",
    prix_achat: 14_500,
    date_achat: "2019-06-20",
    frais_notaire: 1_900,
    loyer_mensuel: 85,
  }),
];

const mois = moisDeLAnnee(2026).slice(0, 11);

const SAISI: Suivi = {
  valeurs: [
    { id: "v1", bien_id: "t2", date: "2026-03-10", montant: 163_000, origine: "agence" },
    { id: "v2", bien_id: "studio", date: "2026-03-10", montant: 95_000, origine: "ventes_comparables" },
  ],
  loyers: [
    ...mois.map((m) => ({
      id: `t2-${m}`,
      bien_id: "t2",
      mois: m,
      loyer: 690,
      charges: 60,
      recu: 750,
      recu_le: null,
    })),
    // Avant novembre, le total du mois ; depuis, les séjours du calendrier.
    ...mois.slice(0, 10).map((m, i) => {
      const recu = [310, 285, 420, 610, 745, 830, 1_140, 1_265, 690, 505][i];
      return {
        id: `studio-${m}`,
        bien_id: "studio",
        mois: m,
        loyer: recu,
        charges: 0,
        recu,
        recu_le: null,
      };
    }),
    ...mois.map((m) => ({
      id: `box-${m}`,
      bien_id: "box",
      mois: m,
      loyer: 85,
      charges: 0,
      recu: m === "2026-10-01" ? 0 : 85,
      recu_le: null,
    })),
  ],
  depenses: [
    depense("t2", "2026-10-15", "taxe_fonciere", 1_012, { ordures_menageres: 142 }),
    ...["2026-01-05", "2026-04-05", "2026-07-05", "2026-10-05"].map((d) =>
      depense("t2", d, "copropriete", 365)
    ),
    depense("t2", "2026-01-08", "assurance", 138),
    depense("t2", "2026-05-22", "travaux", 1_460, { libelle: "Chauffe-eau" }),
    depense("studio", "2026-10-15", "taxe_fonciere", 604),
    depense("studio", "2026-03-31", "copropriete", 388),
    depense("box", "2026-10-15", "taxe_fonciere", 118, { ordures_menageres: 0 }),
  ],
  evenements: [
    sejour("2026-10-30", "2026-11-03", "Mme Arnaud", null),
    sejour("2026-11-05", "2026-11-08", "M. Fabre", 174),
    sejour("2026-11-08", "2026-11-12", "Famille Diallo", 236),
    sejour("2026-11-20", "2026-11-23", "Mme Petit", 171),
    sejour("2026-11-27", "2026-12-01", "M. Keller", 228),
    ...["2026-11-03", "2026-11-08", "2026-11-12", "2026-11-23"].map((d) =>
      evenement("menage", d, { personne: "Nadia", fait: true })
    ),
    evenement("achat", "2026-11-13", { libelle: "Linge de lit" }),
    evenement("entretien", "2026-11-17", {
      libelle: "Robinet de la douche",
      fait: true,
    }),
  ],
  pieces: [],
};

function depense(
  bien_id: string,
  date: string,
  nature: Depense["nature"],
  montant: number,
  d: Partial<Depense> = {}
): Depense {
  return {
    id: `${bien_id}-${nature}-${date}`,
    bien_id,
    date,
    nature,
    montant,
    libelle: null,
    chantier: null,
    fournisseur: null,
    ordures_menageres: null,
    ...d,
  };
}

function evenement(
  type: Evenement["type"],
  debut: string,
  e: Partial<Evenement> = {}
): Evenement {
  return {
    id: `${type}-${debut}`,
    bien_id: "studio",
    type,
    debut,
    fin: null,
    personne: null,
    libelle: null,
    montant: null,
    fait: false,
    repete_mois: null,
    depense_id: null,
    ...e,
  };
}

function sejour(
  debut: string,
  fin: string,
  personne: string,
  montant: number | null
): Evenement {
  return evenement("sejour", debut, { fin, personne, montant });
}

/** Le suivi tel que l'application le lit : séjours payés portés aux loyers. */
export const SUIVI_EXEMPLE: Suivi = {
  ...SAISI,
  loyers: avecSejours(SAISI.loyers, SAISI.evenements, JOUR_EXEMPLE),
};

/** Le dossier de location du T2 : son âge, sa commune, et les pièces déjà datées. */
export const LOCATION_EXEMPLE: { traits: TraitsLogement; pieces: Piece[] } = {
  traits: {
    annee_construction: 1935,
    annee_electricite: 1998,
    gaz: false,
    annee_gaz: null,
    zone_risques: true,
    zone_bruit: false,
    permis_louer: "non",
  },
  pieces: (
    [
      ["dpe", "2023-11-14"],
      ["plomb", "2023-11-14"],
      ["electricite", "2023-11-14"],
      ["amiante", "2023-11-14"],
      ["risques", "2024-01-15"],
      ["bail", "2024-01-22"],
      ["notice", "2024-01-22"],
      ["reglement", "2024-01-22"],
      ["etat_des_lieux", "2024-02-01"],
      ["assurance_locataire", "2025-02-03"],
      ["titre", "2019-06-12"],
      ["assurance", "2026-01-05"],
    ] as const
  ).map(([nature, etablie_le]) => ({
    id: nature,
    bien_id: "t2",
    nature,
    libelle: null,
    etablie_le,
    sans_limite: false,
    chemin: null,
    fichier: null,
    created_at: `${etablie_le}T12:00:00Z`,
  })),
};
