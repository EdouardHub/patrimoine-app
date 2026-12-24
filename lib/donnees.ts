import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { avecSejours } from "@/lib/calendrier";
import { aujourdhui } from "@/lib/dates";
import type { Bail } from "@/lib/location/bail";
import type {
  Bien,
  Complement,
  Depense,
  Evenement,
  Loyer,
  Piece,
  Profil,
  Suivi,
  TraitsLogement,
  Valeur,
} from "@/lib/types";

const PAGE = 1000;

/**
 * Lit une table entière. L'API plafonne chaque réponse à mille lignes sans le
 * dire : quinze biens suivis six ans la dépassent, et les totaux seraient faux.
 */
async function tout<T>(table: string, ordre: string): Promise<T[]> {
  const supabase = await createClient();
  const lignes: T[] = [];
  for (let debut = 0; ; debut += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(ordre, { ascending: true })
      .order("id", { ascending: true })
      .range(debut, debut + PAGE - 1);
    // Une lecture qui échoue n'est pas un compte vide : error.tsx prend la main.
    if (error) throw new Error(`Lecture de ${table} : ${error.message}`);
    lignes.push(...(data as T[]));
    if (data.length < PAGE) return lignes;
  }
}

export interface Dossier {
  biens: Bien[];
  suivi: Suivi;
  complements: Complement[];
  profil: Profil | null;
}

/** Tout le dossier de l'utilisateur (la RLS borne à ses lignes), lu une fois par requête. */
export const lireDossier = cache(async (): Promise<Dossier> => {
  const supabase = await createClient();
  const [
    biens,
    valeurs,
    loyers,
    depenses,
    evenements,
    pieces,
    complements,
    profil,
  ] = await Promise.all([
    tout<Bien>("biens", "created_at"),
    tout<Valeur>("valeurs", "date"),
    tout<Loyer>("loyers", "mois"),
    tout<Depense>("depenses", "date"),
    tout<Evenement>("evenements", "debut"),
    tout<Piece>("pieces", "created_at"),
    tout<Complement>("complements_fiscaux", "annee"),
    supabase
      .from("profils")
      .select(
        "user_id, tmi, revenus_fonciers_foyer, regime_foncier, regime_foncier_depuis, regime_meuble, regime_meuble_depuis, regime_foncier_garde, regime_meuble_garde"
      )
      .maybeSingle(),
  ]);
  if (profil.error) {
    throw new Error(`Lecture du profil : ${profil.error.message}`);
  }
  return {
    biens,
    suivi: {
      valeurs,
      loyers: avecSejours(loyers, evenements, aujourdhui()),
      depenses,
      evenements,
      pieces,
    },
    complements,
    profil: profil.data as Profil | null,
  };
});

export type DossierLocation = TraitsLogement & { bien_id: string; bail: Bail };

/** Ce que chaque bien garde de sa mise en location ; lu par ses seuls écrans. */
export const lireDossiersLocation = cache(
  async (): Promise<Map<string, DossierLocation>> => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("dossiers_location")
      .select(
        "bien_id, annee_construction, annee_electricite, gaz, annee_gaz, zone_risques, zone_bruit, permis_louer, bail"
      );
    if (error) throw new Error(`Lecture de dossiers_location : ${error.message}`);
    return new Map((data as DossierLocation[]).map((d) => [d.bien_id, d]));
  }
);

/** Année demandée dans l'URL, sinon celle par défaut. */
export function anneeDemandee(
  v: string | string[] | undefined,
  defaut: number
): number {
  const n = typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 1990 && n <= defaut + 1 ? n : defaut;
}
