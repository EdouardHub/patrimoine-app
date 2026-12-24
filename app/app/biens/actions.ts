"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Lecteur, type Resultat } from "@/lib/saisie";
import { ajouterMois, aujourdhui } from "@/lib/dates";
import { formatEuros } from "@/lib/format";
import { estCourteDuree } from "@/lib/moteur/famille";
import {
  VALEURS_BP_ETAT_LOGEMENT,
  VALEURS_BP_NIVEAU_LOYER,
  type Bien,
  type Evenement,
} from "@/lib/types";

const DPE = ["A", "B", "C", "D", "E", "F", "G"] as const;
const DISPOSITIFS = [
  "aucun",
  "pinel",
  "denormandie",
  "loc_avantages",
  "bailleur_prive",
] as const;
const MEUBLES = [
  "longue_duree",
  "tourisme_classe",
  "tourisme_non_classe",
] as const;

/** Crée ou met à jour une fiche. Seul le nom est exigé ; les colonnes écrites sont listées une à une. */
export async function enregistrerBien(
  donnees: FormData
): Promise<Resultat<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, erreur: "Session expirée. Reconnectez-vous." };

  const l = new Lecteur(donnees);
  const modele =
    l.choix("modele", ["parking", "garage", "box", "appartement", "meuble"]) ??
    "parking";
  const meuble = modele === "meuble";
  const appartement = meuble || modele === "appartement";
  const type = meuble ? "appartement" : modele;
  const detention =
    l.choix("mode_detention", ["direct", "indivision", "societe"]) ?? "direct";
  const acquisition =
    l.choix("mode_acquisition", ["achat", "succession", "donation"]) ?? "achat";
  const credit = l.coche("credit");
  const loue = l.coche("actuellement_loue");
  const dispositif = appartement && !meuble
    ? (l.choix("dispositif_fiscal", DISPOSITIFS) ?? "aucun")
    : "aucun";
  const bailleurPrive = dispositif === "bailleur_prive";
  const duree = credit ? l.montant("credit_duree_annees", 50) : null;

  const ligne = {
    type,
    location_meublee: meuble,
    nom: l.texte("nom"),
    adresse: l.texte("adresse"),
    ville: l.texte("ville", 100),
    code_postal: l.texte("code_postal", 10),
    en_copropriete: l.coche("en_copropriete"),
    mode_detention: detention,
    quote_part:
      detention === "indivision" ? (l.montant("quote_part", 100) || 100) : 100,
    usage_principal:
      type === "garage" || type === "box"
        ? (l.choix("usage_principal", ["stationnement", "stockage", "mixte"]) ??
          "stationnement")
        : "stationnement",
    surface_m2: appartement ? l.montant("surface_m2", 10_000) : null,
    classe_dpe: appartement ? l.choix("classe_dpe", DPE) : null,
    dpe_date: appartement ? l.date("dpe_date") : null,
    zone_encadrement: appartement && l.coche("zone_encadrement"),

    mode_acquisition: acquisition,
    prix_achat: l.montant("prix_achat"),
    date_achat: l.date("date_achat"),
    frais_notaire: l.montant("frais_notaire"),
    frais_agence: acquisition === "achat" ? l.montant("frais_agence") : null,

    credit,
    credit_montant: credit ? l.montant("credit_montant") : null,
    credit_taux: credit ? l.montant("credit_taux", 30) : null,
    credit_duree_mois: duree ? Math.round(duree * 12) : null,
    credit_date_debut: credit ? l.date("credit_date_debut") : null,
    credit_mensualite: credit ? l.montant("credit_mensualite") : null,
    credit_assurance_annuelle: credit
      ? l.montant("credit_assurance_annuelle")
      : null,
    credit_crd: credit ? l.montant("credit_crd") : null,
    credit_crd_date: credit ? l.date("credit_crd_date") : null,
    credit_preteur: credit ? l.texte("credit_preteur") : null,
    credit_signe_le: credit ? l.date("credit_signe_le") : null,

    actuellement_loue: loue,
    loyer_mensuel: l.montant("loyer_mensuel", 1_000_000),
    charges_recuperables_mensuelles: l.montant(
      "charges_recuperables_mensuelles",
      1_000_000
    ),
    bail_locataire: loue ? l.texte("bail_locataire") : null,
    bail_debut: loue ? l.date("bail_debut") : null,
    bail_fin: loue ? l.date("bail_fin") : null,
    bail_depot: loue ? l.montant("bail_depot") : null,
    bail_irl: loue ? l.texte("bail_irl", 20) : null,

    taxe_fonciere: l.montant("taxe_fonciere"),
    charges_copro_annuelles: l.montant("charges_copro_annuelles"),
    assurance_pno_annuelle: l.montant("assurance_pno_annuelle"),
    assurance_gli_annuelle: appartement
      ? l.montant("assurance_gli_annuelle")
      : null,
    travaux_annuels: l.montant("travaux_annuels"),
    frais_gestion_annuels: l.montant("frais_gestion_annuels"),

    dispositif_fiscal: dispositif,
    bp_niveau_loyer: bailleurPrive
      ? l.choix("bp_niveau_loyer", VALEURS_BP_NIVEAU_LOYER)
      : null,
    bp_etat_logement: bailleurPrive
      ? l.choix("bp_etat_logement", VALEURS_BP_ETAT_LOGEMENT)
      : null,
    services_fournis: !appartement && l.coche("services_fournis"),
    type_location_meublee: meuble
      ? (l.choix("type_location_meublee", MEUBLES) ?? "longue_duree")
      : null,
    valeur_mobilier: meuble ? l.montant("valeur_mobilier") : null,
    part_terrain_pct: meuble ? l.montant("part_terrain_pct", 100) : null,
    amortissement_annuel: meuble ? l.montant("amortissement_annuel") : null,
    amortissements_deduits:
      meuble || bailleurPrive ? l.montant("amortissements_deduits") : null,
  };

  l.exiger("nom", ligne.nom, "Donnez un nom à ce bien.");
  if ((ligne.credit_crd == null) !== (ligne.credit_crd_date == null)) {
    l.erreurs[ligne.credit_crd == null ? "credit_crd" : "credit_crd_date"] =
      "Le capital relevé va avec sa date.";
  }
  if (ligne.bail_debut && ligne.bail_fin && ligne.bail_fin < ligne.bail_debut) {
    l.erreurs.bail_fin = "Le terme précède le début du bail.";
  }
  if (!l.valide) return l.refus();

  const id = l.texte("id");
  const { data: avant } = id
    ? await supabase.from("biens").select("*").eq("id", id).maybeSingle()
    : { data: null };

  const { data, error } = await (id
    ? supabase.from("biens").update(ligne).eq("id", id)
    : supabase.from("biens").insert({ ...ligne, user_id: user.id })
  )
    .select("id")
    .single();
  if (error || !data) {
    console.error(error?.message);
    return { ok: false, erreur: "L'enregistrement n'a pas abouti. Réessayez." };
  }
  const depart: Depart[] | null =
    avant && departDe(avant as Bien, ligne, l.date("depart_le"));
  if (depart) {
    const { error: e } = await supabase
      .from("evenements")
      .insert(depart.map((x) => ({ ...x, bien_id: data.id, user_id: user.id })));
    // La fiche est enregistrée : une ligne de calendrier perdue ne l'annule pas.
    if (e) console.error(e.message);
  }
  revalidatePath("/app", "layout");
  return { ok: true, id: data.id };
}

/**
 * Le locataire change ou s'en va : la fiche ne garde que l'actuel, le calendrier
 * garde le précédent et date la restitution de son dépôt. Une simple correction
 * de nom ou de date n'est pas un départ.
 */
type Depart = Pick<
  Evenement,
  "type" | "debut" | "fin" | "personne" | "libelle"
>;

function departDe(
  avant: Bien,
  apres: Pick<Bien, "actuellement_loue" | "bail_debut" | "bail_locataire">,
  /** Saisi quand la case « Loué actuellement » vient d'être décochée. */
  departLe: string | null
): Depart[] | null {
  if (!avant.actuellement_loue || !avant.bail_debut || estCourteDuree(avant)) {
    return null;
  }
  const parti = !apres.actuellement_loue;
  const remplace =
    apres.bail_debut != null &&
    apres.bail_debut > avant.bail_debut &&
    apres.bail_locataire !== avant.bail_locataire;
  if (!parti && !remplace) return null;

  const fin = remplace ? apres.bail_debut! : (departLe ?? aujourdhui());
  if (fin <= avant.bail_debut) return null;
  const vide = { fin: null, personne: null, libelle: null };
  return [
    {
      ...vide,
      type: "sejour" as const,
      debut: avant.bail_debut,
      fin,
      personne: avant.bail_locataire,
    },
    // Loi du 6 juillet 1989, art. 22 : un mois, deux si l'état des lieux diffère.
    ...(avant.type === "appartement" && avant.bail_depot
      ? [
          {
            ...vide,
            type: "echeance" as const,
            debut: ajouterMois(fin, 1),
            personne: avant.bail_locataire,
            libelle: `Dépôt de garantie à rendre, ${formatEuros(avant.bail_depot)} (un mois de plus si l'état des lieux de sortie diffère)`,
          },
        ]
      : []),
  ];
}

export async function supprimerBien(id: string): Promise<Resultat> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  // RLS : ne touche que les biens du propriétaire. Le suivi part avec la fiche.
  const { data, error } = await supabase
    .from("biens")
    .delete()
    .eq("id", String(id))
    .select("id");
  if (error || !data?.length) {
    console.error(error?.message);
    return { ok: false, erreur: "La suppression n'a pas abouti. Réessayez." };
  }
  revalidatePath("/app", "layout");
  redirect("/app?toast=bien-supprime");
}
