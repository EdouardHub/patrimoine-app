import { bienVierge } from "../bien";
import type { Bien, Depense, Evenement, Loyer, Suivi, Valeur } from "../types";

/* Un bien valide par défaut, surchargeable : les tests ne montrent que ce qui compte. */

export function bien(o: Partial<Bien> = {}): Bien {
  return bienVierge({
    id: "b1",
    user_id: "u",
    nom: "Test",
    prix_achat: 20_000,
    date_achat: "2020-01-15",
    loyer_mensuel: 100,
    created_at: "2026-01-05T10:00:00Z",
    updated_at: "2026-01-05T10:00:00Z",
    ...o,
  });
}

export const loyer = (mois: string, o: Partial<Loyer> = {}): Loyer => ({
  id: `l-${o.bien_id ?? "b1"}-${mois}`,
  bien_id: "b1",
  mois,
  loyer: 100,
  charges: 0,
  recu: 100,
  recu_le: null,
  ...o,
});

export const depense = (o: Partial<Depense> = {}): Depense => ({
  id: "d",
  bien_id: "b1",
  date: "2026-10-15",
  nature: "taxe_fonciere",
  montant: 150,
  libelle: null,
  chantier: null,
  fournisseur: null,
  ordures_menageres: null,
  ...o,
});

export const valeur = (date: string, montant: number, bien_id = "b1"): Valeur => ({
  id: `v-${bien_id}-${date}`,
  bien_id,
  date,
  montant,
  origine: "personnelle",
});

export const evenement = (o: Partial<Evenement> = {}): Evenement => ({
  id: `e-${o.type ?? "sejour"}-${o.debut ?? ""}`,
  bien_id: "b1",
  type: "sejour",
  debut: "2026-12-01",
  fin: null,
  personne: null,
  libelle: null,
  montant: null,
  fait: false,
  repete_mois: null,
  depense_id: null,
  ...o,
});

export const suivi = (o: Partial<Suivi> = {}): Suivi => ({
  valeurs: [],
  loyers: [],
  depenses: [],
  evenements: [],
  pieces: [],
  ...o,
});
