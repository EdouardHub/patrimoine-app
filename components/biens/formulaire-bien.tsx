"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { enregistrerBien } from "@/app/app/biens/actions";
import {
  MAQUETTES,
  ORDRE_MAQUETTES,
  maquetteDe,
  type MaquetteId,
} from "@/components/etabli/maquettes";
import type { Batiment } from "@/lib/quartier";
import { Volet } from "@/components/suivi/tableau";
import {
  Case,
  DateSaisie,
  Liste,
  Montant,
  Texte,
} from "@/components/suivi/champs";
import { useEnvoi } from "@/components/suivi/soumission";
import {
  DUREE_BATI_ANS,
  DUREE_MOBILIER_ANS,
  PART_TERRAIN_DEFAUT,
} from "@/lib/moteur/fiscal";
import type {
  Bien,
  DispositifFiscal,
  ModeAcquisition,
  ModeDetention,
  TypeLocationMeublee,
} from "@/lib/types";

/*
  La fiche d'un bien, d'un seul tenant : seul le nom est exigé, tout le reste
  se complète quand on a le document sous la main. Un champ qui ne concerne pas
  le type choisi n'est pas affiché.
*/

/** La miniature de chaque choix. */
const BATIMENT: Record<MaquetteId, Batiment> = {
  parking: "parking",
  garage: "garage",
  box: "box",
  appartement: "immeuble",
  meuble: "residence",
};

const GRILLE = "grid items-start gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4";

export function FormulaireBien({
  bien,
  jour,
}: {
  bien?: Bien;
  jour: string;
}) {
  const router = useRouter();
  const [modele, setModele] = useState<MaquetteId>(
    bien ? maquetteDe(bien).id : "parking"
  );
  const [detention, setDetention] = useState<ModeDetention>(
    bien?.mode_detention ?? "direct"
  );
  const [acquisition, setAcquisition] = useState<ModeAcquisition>(
    bien?.mode_acquisition ?? "achat"
  );
  const [credit, setCredit] = useState(bien?.credit ?? false);
  const [loue, setLoue] = useState(bien?.actuellement_loue ?? true);
  const [dispositif, setDispositif] = useState<DispositifFiscal>(
    bien?.dispositif_fiscal ?? "aucun"
  );
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    enregistrerBien,
    ({ id }) => router.push(`/app/biens/${id}?toast=bien-enregistre`)
  );

  const meuble = modele === "meuble";
  const logement = meuble || modele === "appartement";
  const [sorte, setSorte] = useState<TypeLocationMeublee>(
    bien?.type_location_meublee ?? "longue_duree"
  );
  // Des séjours, pas de bail : ses champs n'ont rien à y faire.
  const tourisme = meuble && sorte !== "longue_duree";
  const local = modele === "garage" || modele === "box";
  const achat = acquisition === "achat";
  const retour = bien ? `/app/biens/${bien.id}` : "/app";

  return (
    <form onSubmit={envoyer} noValidate className="mt-6 space-y-6">
      {bien && <input type="hidden" name="id" value={bien.id} />}

      <Volet
        titre="Bien"
        detail={
          detention === "indivision"
            ? "Tous les montants de cette fiche : votre part seulement."
            : undefined
        }
      >
        <div className="space-y-5 px-5 py-5">
          <fieldset>
            <legend className="mb-1.5 text-[0.9375rem] font-semibold">
              Type
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {ORDRE_MAQUETTES.map((id) => {
                const m = MAQUETTES[id];
                return (
                  <label
                    key={id}
                    className="flex min-h-16 cursor-pointer items-center gap-2 rounded-coin border-[1.5px] border-input bg-white py-1.5 pr-3 pl-1.5 leading-tight max-sm:flex-col max-sm:pr-1.5 max-sm:text-center font-semibold transition-colors hover:border-encre has-checked:border-encre has-checked:bg-muted has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring"
                  >
                    <input
                      type="radio"
                      name="modele"
                      value={id}
                      defaultChecked={modele === id}
                      onChange={() => setModele(id)}
                      className="sr-only"
                    />
                    <Image
                      src={`/miniatures/${BATIMENT[id]}-plein.webp`}
                      width={640}
                      height={640}
                      sizes="96px"
                      alt=""
                      className="-my-1 size-16 flex-none"
                    />
                    {m.titre}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className={GRILLE}>
            <Texte
              nom="nom"
              libelle="Nom"
              defaut={bien?.nom}
              requis
              erreur={champs.nom}
              className="lg:col-span-2"
            />
            <Texte
              nom="adresse"
              libelle="Adresse"
              defaut={bien?.adresse}
              className="lg:col-span-2"
            />
            <Texte nom="code_postal" libelle="Code postal" defaut={bien?.code_postal} />
            <Texte nom="ville" libelle="Ville" defaut={bien?.ville} />
            <Liste
              nom="mode_detention"
              libelle="Détention"
              defaut={detention}
              onChange={(v) => setDetention(v as ModeDetention)}
              options={[
                ["direct", "En nom propre"],
                ["indivision", "Indivision"],
                ["societe", "Société"],
              ]}
            />
            {detention === "indivision" && (
              <Montant
                nom="quote_part"
                libelle="Votre part"
                suffixe="%"
                defaut={bien?.quote_part}
                erreur={champs.quote_part}
              />
            )}
            {local && (
              <Liste
                nom="usage_principal"
                libelle="Usage"
                defaut={bien?.usage_principal ?? "stationnement"}
                options={[
                  ["stationnement", "Stationnement"],
                  ["stockage", "Stockage"],
                  ["mixte", "Mixte"],
                ]}
              />
            )}
            {logement && (
              <>
                <Montant
                  nom="surface_m2"
                  libelle="Surface"
                  suffixe="m²"
                  defaut={bien?.surface_m2}
                  erreur={champs.surface_m2}
                />
                <Liste
                  nom="classe_dpe"
                  libelle="DPE"
                  defaut={bien?.classe_dpe}
                  options={[
                    ["", "Non renseigné"],
                    ...["A", "B", "C", "D", "E", "F", "G"].map(
                      (c) => [c, c] as const
                    ),
                  ]}
                />
                <DateSaisie
                  nom="dpe_date"
                  libelle="Date du DPE"
                  defaut={bien?.dpe_date}
                  erreur={champs.dpe_date}
                />
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-x-8">
            <Case
              nom="en_copropriete"
              libelle="En copropriété"
              defaut={bien?.en_copropriete}
            />
            {logement && (
              <Case
                nom="zone_encadrement"
                libelle="Loyer encadré"
                defaut={bien?.zone_encadrement}
              />
            )}
          </div>
        </div>
      </Volet>

      <Volet titre="Acquisition">
        <div className={`${GRILLE} px-5 py-5`}>
          <Liste
            nom="mode_acquisition"
            libelle="Origine"
            defaut={acquisition}
            onChange={(v) => setAcquisition(v as ModeAcquisition)}
            options={[
              ["achat", "Achat"],
              ["succession", "Succession"],
              ["donation", "Donation"],
            ]}
          />
          <DateSaisie
            nom="date_achat"
            libelle="Date"
            defaut={bien?.date_achat}
            erreur={champs.date_achat}
          />
          <Montant
            nom="prix_achat"
            libelle={achat ? "Prix hors frais" : "Valeur déclarée dans l'acte"}
            defaut={bien?.prix_achat}
            erreur={champs.prix_achat}
          />
          <Montant
            nom="frais_notaire"
            libelle={achat ? "Frais de notaire" : "Droits et frais payés"}
            defaut={bien?.frais_notaire}
            erreur={champs.frais_notaire}
          />
          {achat && (
            <Montant
              nom="frais_agence"
              libelle="Frais d'agence"
              aide="S'ils s'ajoutent au prix."
              defaut={bien?.frais_agence}
              erreur={champs.frais_agence}
            />
          )}
        </div>
      </Volet>

      <Volet
        id="pret"
        titre="Prêt"
        action={
          <Case
            nom="credit"
            libelle="Un prêt est en cours"
            defaut={credit}
            onChange={setCredit}
          />
        }
      >
        {credit ? (
          <div className="space-y-5 px-5 py-5">
            <div className={GRILLE}>
              <Montant
                nom="credit_montant"
                libelle="Montant emprunté"
                defaut={bien?.credit_montant}
                erreur={champs.credit_montant}
              />
              <Montant
                nom="credit_taux"
                libelle="Taux hors assurance"
                suffixe="%"
                defaut={bien?.credit_taux}
                erreur={champs.credit_taux}
              />
              <Montant
                nom="credit_duree_annees"
                libelle="Durée"
                suffixe="ans"
                defaut={
                  bien?.credit_duree_mois != null
                    ? Math.round((bien.credit_duree_mois / 12) * 100) / 100
                    : null
                }
                erreur={champs.credit_duree_annees}
              />
              <DateSaisie
                nom="credit_date_debut"
                libelle="Première échéance"
                defaut={bien?.credit_date_debut}
                erreur={champs.credit_date_debut}
              />
              <Montant
                nom="credit_mensualite"
                libelle="Mensualité hors assurance"
                aide="Vide : calculée."
                defaut={bien?.credit_mensualite}
                erreur={champs.credit_mensualite}
              />
              <Montant
                nom="credit_assurance_annuelle"
                libelle="Assurance emprunteur"
                suffixe="€/an"
                defaut={bien?.credit_assurance_annuelle}
                erreur={champs.credit_assurance_annuelle}
              />
              <Montant
                nom="credit_crd"
                libelle="Capital restant dû relevé"
                defaut={bien?.credit_crd}
                erreur={champs.credit_crd}
              />
              <DateSaisie
                nom="credit_crd_date"
                libelle="Relevé au"
                defaut={bien?.credit_crd_date}
                erreur={champs.credit_crd_date}
              />
              <Texte
                nom="credit_preteur"
                libelle="Prêteur"
                aide="Nom et adresse, pour la déclaration au réel."
                defaut={bien?.credit_preteur}
                className="lg:col-span-2"
              />
              <DateSaisie
                nom="credit_signe_le"
                libelle="Date du contrat de prêt"
                defaut={bien?.credit_signe_le}
                erreur={champs.credit_signe_le}
              />
            </div>
            <p className="text-[0.9375rem] text-muted-foreground">
              Le relevé de la banque recale l&apos;échéancier : à renseigner après
              une renégociation, un report ou un remboursement anticipé.
            </p>
          </div>
        ) : (
          <p className="px-5 py-4 text-muted-foreground">Aucun prêt.</p>
        )}
      </Volet>

      <Volet
        id="location"
        titre="Location"
        action={
          <Case
            nom="actuellement_loue"
            libelle="Loué actuellement"
            defaut={loue}
            onChange={setLoue}
          />
        }
      >
        <div className={`${GRILLE} px-5 py-5`}>
          {meuble && (
            <Liste
              nom="type_location_meublee"
              libelle="Durée"
              defaut={sorte}
              onChange={(v) => setSorte(v as TypeLocationMeublee)}
              options={[
                ["longue_duree", "Longue durée"],
                ["tourisme_classe", "Tourisme, classé"],
                ["tourisme_non_classe", "Tourisme, non classé"],
              ]}
            />
          )}
          <Montant
            nom="loyer_mensuel"
            libelle={
              tourisme
                ? "Recette mensuelle moyenne"
                : loue
                  ? "Loyer hors charges"
                  : "Loyer envisagé"
            }
            aide={tourisme ? "Remplacée par les séjours, une fois notés." : undefined}
            suffixe="€/mois"
            defaut={bien?.loyer_mensuel}
            erreur={champs.loyer_mensuel}
          />
          {!tourisme && (
            <Montant
              nom="charges_recuperables_mensuelles"
              libelle="Provisions pour charges"
              suffixe="€/mois"
              defaut={bien?.charges_recuperables_mensuelles}
              erreur={champs.charges_recuperables_mensuelles}
            />
          )}
          {!loue && !tourisme && bien?.actuellement_loue && bien.bail_debut && (
            <DateSaisie
              nom="depart_le"
              libelle="Départ le"
              aide="Le locataire et son dépôt passent au calendrier."
              defaut={jour}
              erreur={champs.depart_le}
            />
          )}
          {loue && !tourisme && (
            <>
              <Texte
                nom="bail_locataire"
                libelle="Locataire"
                defaut={bien?.bail_locataire}
              />
              <Montant
                nom="bail_depot"
                libelle="Dépôt de garantie"
                defaut={bien?.bail_depot}
                erreur={champs.bail_depot}
              />
              <DateSaisie
                nom="bail_debut"
                libelle="Début du bail"
                defaut={bien?.bail_debut}
                erreur={champs.bail_debut}
              />
              <DateSaisie
                nom="bail_fin"
                libelle="Terme"
                defaut={bien?.bail_fin}
                erreur={champs.bail_fin}
              />
              <Texte
                nom="bail_irl"
                libelle="IRL de référence"
                placeholder="T2 2026"
                aide="Vide : pas de rappel de révision."
                defaut={bien?.bail_irl}
              />
            </>
          )}
        </div>
      </Volet>

      <Volet
        titre="Charges d'une année ordinaire"
        detail="Le calcul fiscal s'en sert tant qu'aucune dépense n'est enregistrée dans l'année."
      >
        <div className={`${GRILLE} px-5 py-5`}>
          <Montant
            nom="taxe_fonciere"
            libelle="Taxe foncière"
            aide="Hors ordures ménagères."
            defaut={bien?.taxe_fonciere}
            erreur={champs.taxe_fonciere}
          />
          <Montant
            nom="charges_copro_annuelles"
            libelle="Copropriété"
            aide="Part non récupérable sur le locataire."
            defaut={bien?.charges_copro_annuelles}
            erreur={champs.charges_copro_annuelles}
          />
          <Montant
            nom="assurance_pno_annuelle"
            libelle="Assurance PNO"
            defaut={bien?.assurance_pno_annuelle}
            erreur={champs.assurance_pno_annuelle}
          />
          {logement && (
            <Montant
              nom="assurance_gli_annuelle"
              libelle="Assurance loyers impayés"
              defaut={bien?.assurance_gli_annuelle}
              erreur={champs.assurance_gli_annuelle}
            />
          )}
          <Montant
            nom="frais_gestion_annuels"
            libelle="Gestion"
            defaut={bien?.frais_gestion_annuels}
            erreur={champs.frais_gestion_annuels}
          />
          <Montant
            nom="travaux_annuels"
            libelle="Entretien"
            defaut={bien?.travaux_annuels}
            erreur={champs.travaux_annuels}
          />
        </div>
      </Volet>

      <Volet id="fiscalite" titre="Fiscalité">
        <div className="space-y-5 px-5 py-5">
          {meuble && (
            <>
              <div className={GRILLE}>
                <Montant
                  nom="amortissement_annuel"
                  libelle="Dotation annuelle"
                  aide="Celle de votre liasse."
                  defaut={bien?.amortissement_annuel}
                  erreur={champs.amortissement_annuel}
                />
                <Montant
                  nom="amortissements_deduits"
                  libelle="Amortissements déjà déduits"
                  aide="Cumul, repris à la revente."
                  defaut={bien?.amortissements_deduits}
                  erreur={champs.amortissements_deduits}
                />
              </div>
              <div className={GRILLE}>
                <Montant
                  nom="part_terrain_pct"
                  libelle="Part du terrain"
                  suffixe="%"
                  aide={`Vide : ${PART_TERRAIN_DEFAUT} %.`}
                  defaut={bien?.part_terrain_pct}
                  erreur={champs.part_terrain_pct}
                />
                <Montant
                  nom="valeur_mobilier"
                  libelle="Mobilier"
                  defaut={bien?.valeur_mobilier}
                  erreur={champs.valeur_mobilier}
                />
                <p className="self-center text-[0.9375rem] text-muted-foreground sm:col-span-2">
                  Sans dotation, elle est estimée : bâti sur {DUREE_BATI_ANS}{" "}
                  ans, mobilier sur {DUREE_MOBILIER_ANS} ans, en linéaire.
                </p>
              </div>
            </>
          )}
          {modele === "appartement" && (
            <div className={GRILLE}>
              <Liste
                nom="dispositif_fiscal"
                libelle="Dispositif"
                defaut={dispositif}
                onChange={(v) => setDispositif(v as DispositifFiscal)}
                options={[
                  ["aucun", "Aucun"],
                  ["pinel", "Pinel"],
                  ["denormandie", "Denormandie"],
                  ["loc_avantages", "Loc'Avantages"],
                  ["bailleur_prive", "Bailleur privé (2026)"],
                ]}
              />
              {dispositif === "bailleur_prive" && (
                <>
                  <Liste
                    nom="bp_etat_logement"
                    libelle="Logement"
                    defaut={bien?.bp_etat_logement}
                    options={[
                      ["", "À préciser"],
                      ["neuf", "Neuf"],
                      ["ancien_rehabilite", "Ancien réhabilité"],
                    ]}
                  />
                  <Liste
                    nom="bp_niveau_loyer"
                    libelle="Niveau de loyer"
                    defaut={bien?.bp_niveau_loyer}
                    options={[
                      ["", "À préciser"],
                      ["intermediaire", "Intermédiaire"],
                      ["social", "Social"],
                      ["tres_social", "Très social"],
                    ]}
                  />
                  <Montant
                    nom="amortissements_deduits"
                    libelle="Amortissements déjà déduits"
                    aide="Cumul, repris à la revente."
                    defaut={bien?.amortissements_deduits}
                    erreur={champs.amortissements_deduits}
                  />
                </>
              )}
            </div>
          )}
          {!logement && (
            <Case
              nom="services_fournis"
              libelle="Loué avec des services (gardiennage, lavage) : relève des BIC, hors du calcul"
              defaut={bien?.services_fournis}
            />
          )}
        </div>
      </Volet>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="bouton" disabled={enCours}>
          {bien ? "Enregistrer" : "Ajouter ce bien"}
        </button>
        <Link href={retour} className="bouton-2">
          Annuler
        </Link>
        {erreur && (
          <p role="alert" className="font-semibold text-destructive">
            {erreur}
          </p>
        )}
      </div>
    </form>
  );
}
