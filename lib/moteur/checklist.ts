import type { Bien, Profil } from "../types";
import {
  type Comparaison,
  SEUIL_FRANCHISE_TVA,
  SEUIL_FRANCHISE_TVA_MAJORE,
  PLAFOND_DEFICIT_GLOBAL,
} from "./comparateur";
import { dansLeChampTva, statutDpe } from "./famille";
import type { ComparaisonBic } from "./comparateur-bic";
import {
  eligibiliteBailleurPrive,
  effetBailleurPrive,
  libelleEtatLogement,
  libelleNiveauLoyer,
  BP_ENGAGEMENT_ANS,
} from "./bailleur-prive";

/** Formate un plafond de déficit en euros compacts ("10 700 €"). */
const PLAFOND = (v: number) => `${v.toLocaleString("fr-FR")} €`;

/**
 * Estimation indicative de l'IFI à partir du patrimoine immobilier net déclaré.
 * Barème progressif (art. 977 CGI) : le barème s'applique dès 800 000 € une
 * fois le seuil d'assujettissement de 1,3 M€ franchi, avec décote d'entrée
 * entre 1,3 et 1,4 M€. N'intègre pas l'abattement de 30 % sur la résidence
 * principale (le patrimoine saisi est supposé déjà net) : c'est un ordre de
 * grandeur, pas un calcul opposable.
 */
export function estimerIfi(patrimoineNet: number): number {
  if (patrimoineNet < 1_300_000) return 0;
  const tranches: [number, number, number][] = [
    [800_000, 1_300_000, 0.005],
    [1_300_000, 2_570_000, 0.007],
    [2_570_000, 5_000_000, 0.01],
    [5_000_000, 10_000_000, 0.0125],
    [10_000_000, Infinity, 0.015],
  ];
  let ifi = 0;
  for (const [de, a, taux] of tranches) {
    if (patrimoineNet > de) ifi += (Math.min(patrimoineNet, a) - de) * taux;
  }
  // Décote d'entrée entre 1,3 M€ et 1,4 M€ : 17 500 − 1,25 % × patrimoine.
  if (patrimoineNet <= 1_400_000) ifi -= 17_500 - 0.0125 * patrimoineNet;
  return Math.max(0, Math.round(ifi));
}

/*
  Checklist d'optimisation : les 10 leviers du référentiel, évalués un par un
  sur les données du bien. Les titres, résumés et sources viennent de la table
  regles_fiscales (base sourcée) ; ce module ne fait que calculer le statut et
  le détail contextualisé. Un levier qui ne s'applique pas reste AFFICHÉ :
  l'exhaustivité visible fait partie du produit.
*/

export interface RegleFiscale {
  slug: string;
  titre: string;
  resume: string;
  source_label: string | null;
  source_url: string | null;
  ordre: number;
  niveau: "base" | "avance";
}

export type StatutLevier =
  | "action" // quelque chose à faire, gain possible (ambre)
  | "ok" // en place / rien à faire
  | "attention" // point de vigilance légal
  | "info" // bon à savoir dans votre situation
  | "na"; // ne s'applique pas à ce bien

export interface ItemChecklist {
  slug: string;
  titre: string;
  resume: string;
  sourceLabel: string | null;
  sourceUrl: string | null;
  statut: StatutLevier;
  detail: string;
  gain: number | null;
  niveau: "base" | "avance";
}

const EUROS = (v: number) => `${Math.round(v).toLocaleString("fr-FR")} €`;

function anneesEntre(dateIso: string, maintenant: Date): number {
  const d = new Date(dateIso);
  let annees = maintenant.getFullYear() - d.getFullYear();
  const anniversaire = new Date(d);
  anniversaire.setFullYear(d.getFullYear() + annees);
  if (anniversaire.getTime() > maintenant.getTime()) annees -= 1;
  return Math.max(0, annees);
}

/**
 * Recettes annuelles dans le champ de la TVA : les locations de STATIONNEMENT
 * uniquement (parkings + garages/box à usage stationnement), hors accessoire
 * d'un logement. Le stockage nu est exonéré et ne compte pas dans le seuil.
 */
function recettesStationnementTva(biens: Bien[]): number {
  return biens.reduce((s, b) => {
    if (!dansLeChampTva(b) || !b.actuellement_loue || b.loyer_mensuel == null)
      return s;
    return s + b.loyer_mensuel * 12;
  }, 0);
}

export function evaluerChecklist(entree: {
  bien: Bien;
  biensParking: Bien[];
  profil: Profil | null;
  regles: RegleFiscale[];
  comparaison: Comparaison;
  maintenant?: Date;
}): ItemChecklist[] {
  const { bien, biensParking, profil, regles, comparaison } = entree;
  const maintenant = entree.maintenant ?? new Date();
  const reel = bien.regime_actuel === "reel";

  const evaluer = (slug: string): { statut: StatutLevier; detail: string; gain: number | null } => {
    switch (slug) {
      case "choix-micro-vs-reel": {
        if (!comparaison.applicable) {
          return {
            statut: "info",
            detail: comparaison.motifNonApplicable ?? "Comparaison indisponible.",
            gain: null,
          };
        }
        if (!comparaison.microPossible) {
          return {
            statut: reel ? "ok" : "attention",
            detail: reel
              ? "Le régime réel est obligatoire pour votre foyer (plus de 15 000 € de revenus fonciers) : vous y êtes."
              : (comparaison.motifMicroImpossible ?? "") +
                " Vérifiez votre déclaration : ce bien est marqué au micro.",
            gain: null,
          };
        }
        if (comparaison.dejaOptimal) {
          const marge =
            comparaison.economieAnnuelle != null && comparaison.economieAnnuelle > 0
              ? ` Vous économisez ${EUROS(comparaison.economieAnnuelle)} par an par rapport à l'autre régime.`
              : "";
          return {
            statut: "ok",
            detail:
              (bien.regime_actuel === "micro"
                ? "Le micro-foncier est le bon choix cette année : l'abattement de 30 % dépasse vos charges réelles."
                : "Le régime réel est le bon choix cette année : vos charges réelles dépassent l'abattement de 30 % du micro.") +
              marge,
            gain: null,
          };
        }
        const cible = comparaison.gagnant === "reel" ? "au régime réel" : "au micro-foncier";
        const gainTexte =
          comparaison.economieAnnuelle != null
            ? `environ ${EUROS(comparaison.economieAnnuelle)} par an`
            : `au moins ${EUROS(comparaison.economiePSSeuls)} de prélèvements sociaux par an (renseignez votre TMI pour le chiffrage complet)`;
        const engagement =
          comparaison.gagnant === "micro" &&
          comparaison.engagement.concerne &&
          comparaison.engagement.sortiePossible === false
            ? ` Attention : votre option pour le réel court jusqu'au ${comparaison.engagement.finEngagement}.`
            : comparaison.gagnant === "reel"
              ? " L'option pour le réel engage 3 ans et s'applique à tous vos revenus fonciers."
              : "";
        return {
          statut: "action",
          detail: `D'après vos montants, passer ${cible} vous ferait gagner ${gainTexte}.${engagement}`,
          gain: comparaison.economieAnnuelle,
        };
      }

      case "charges-deductibles-reel": {
        if (!reel) {
          return {
            statut: "info",
            detail:
              "Sans objet au micro-foncier : l'abattement de 30 % remplace toute déduction. Ce levier compte si vous passez au réel.",
            gain: null,
          };
        }
        const manquantes: string[] = [];
        if (bien.taxe_fonciere == null) manquantes.push("taxe foncière");
        if (bien.en_copropriete && bien.charges_copro_annuelles == null)
          manquantes.push("charges de copropriété non récupérables");
        if (bien.assurance_pno_annuelle == null) manquantes.push("assurance PNO");
        if (bien.credit && bien.credit_interets_annuels == null)
          manquantes.push("intérêts d'emprunt");
        if (manquantes.length > 0) {
          return {
            statut: "attention",
            detail: `Des charges probablement déductibles ne sont pas renseignées : ${manquantes.join(
              ", "
            )}. Chaque charge oubliée est de l'impôt payé en trop.`,
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail: `${EUROS(
            comparaison.totalCharges
          )} de charges déduites cette année, forfait de gestion de 20 € inclus.`,
          gain: null,
        };
      }

      case "deficit-foncier": {
        const majore = comparaison.plafondDeficit > PLAFOND_DEFICIT_GLOBAL;
        if (comparaison.applicable && comparaison.deficit) {
          const d = comparaison.deficit;
          const eco =
            d.economieIR != null
              ? ` soit environ ${EUROS(d.economieIR)} d'impôt en moins`
              : "";
          const noteMajore = majore
            ? ` Plafond porté à ${PLAFOND(
                comparaison.plafondDeficit
              )} grâce à vos travaux de rénovation énergétique.`
            : "";
          return {
            statut: reel ? "ok" : "action",
            detail: `Vos charges dépassent vos loyers de ${EUROS(d.total)}. Au réel : ${EUROS(
              d.imputableRevenuGlobal
            )} imputables sur votre revenu global${eco}, ${EUROS(
              d.reportable
            )} reportables 10 ans sur vos revenus fonciers.${noteMajore}`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `Ne joue pas cette année : vos loyers couvrent vos charges. À garder en tête si de gros travaux arrivent (imputation jusqu'à ${PLAFOND(
            comparaison.plafondDeficit
          )} par an${majore ? ", plafond majoré pour la rénovation énergétique" : ""}).`,
          gain: null,
        };
      }

      case "franchise-tva": {
        // Appartement d'habitation loué nu : exonéré de TVA par nature, aucune option.
        if (bien.type === "appartement") {
          return {
            statut: "ok",
            detail:
              "La location nue d'un logement d'habitation est exonérée de TVA par nature, sans option possible (art. 261 D du CGI). Aucun seuil, aucune démarche : la TVA n'est jamais un sujet pour ce bien.",
            gain: null,
          };
        }
        if (bien.loue_avec_logement) {
          return {
            statut: "ok",
            detail:
              "Loué avec un logement : la location est exonérée de TVA comme le logement. Rien à faire.",
            gain: null,
          };
        }
        // Garage/box loué nu pour du stockage : location de local nu, exonérée.
        if (bien.type !== "parking" && bien.usage_principal === "stockage") {
          return {
            statut: "ok",
            detail:
              "Loué nu pour du stockage : ce n'est pas un emplacement de stationnement mais une location de local nu, exonérée de TVA par nature (art. 261 D du CGI). Aucun seuil à surveiller, aucune démarche — et ces loyers ne comptent pas dans la franchise de vos stationnements.",
            gain: null,
          };
        }
        const recettes = recettesStationnementTva(biensParking);
        const avertissementMixte =
          bien.type !== "parking" && bien.usage_principal === "mixte"
            ? " Usage mixte : dès que le stationnement est permis par le bail, prudence commande de compter la location dans le champ de la TVA."
            : "";
        if (recettes > SEUIL_FRANCHISE_TVA_MAJORE) {
          return {
            statut: "attention",
            detail: `Vos locations de stationnement (parkings, garages, box) encaissent ${EUROS(
              recettes
            )} par an, au-dessus du seuil majoré de ${PLAFOND(
              SEUIL_FRANCHISE_TVA_MAJORE
            )} : la franchise tombe et la TVA devient exigible. Faites le point avec votre SIE ou un professionnel.${avertissementMixte}`,
            gain: null,
          };
        }
        if (recettes > SEUIL_FRANCHISE_TVA) {
          return {
            statut: "attention",
            detail: `Vos locations de stationnement encaissent ${EUROS(
              recettes
            )} par an, entre la franchise de ${PLAFOND(
              SEUIL_FRANCHISE_TVA
            )} et le seuil majoré de ${PLAFOND(
              SEUIL_FRANCHISE_TVA_MAJORE
            )} : la franchise reste applicable cette année (tolérance de dépassement), mais un dépassement deux années de suite, ou du seuil majoré, y met fin. À surveiller.${avertissementMixte}`,
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail: `${EUROS(
            recettes
          )} de recettes de stationnement sur ${PLAFOND(
            SEUIL_FRANCHISE_TVA
          )} de franchise : aucune TVA à facturer, aucune démarche.${avertissementMixte}`,
          gain: null,
        };
      }

      case "plus-value-15k": {
        const prix = bien.prix_achat;
        const parIndivisaire =
          bien.mode_detention === "indivision"
            ? " En indivision, le seuil s'apprécie sur votre quote-part."
            : "";
        if (prix != null && prix <= 15_000) {
          return {
            statut: "info",
            detail: `Votre ${
              bien.mode_acquisition === "achat" ? "prix d'achat" : "valeur d'entrée"
            } est de ${EUROS(
              prix
            )} : si le prix de cession reste sous 15 000 €, la plus-value sera totalement exonérée.${parIndivisaire}`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `L'exonération joue si le prix de cession ne dépasse pas 15 000 € (par cession${
            bien.mode_detention === "indivision" ? ", appréciée sur votre quote-part" : ""
          }). Au-delà, les abattements de détention s'appliquent.`,
          gain: null,
        };
      }

      case "abattements-detention": {
        if (!bien.date_achat) {
          return {
            statut: "info",
            detail:
              "Renseignez la date d'acquisition pour suivre vos compteurs : exonération d'impôt sur la plus-value à 22 ans de détention, de prélèvements sociaux à 30 ans.",
            gain: null,
          };
        }
        const annees = anneesEntre(bien.date_achat, maintenant);
        if (annees >= 30) {
          return {
            statut: "ok",
            detail: `Détenu depuis ${annees} ans : plus-value totalement exonérée (impôt et prélèvements sociaux).`,
            gain: null,
          };
        }
        if (annees >= 22) {
          return {
            statut: "info",
            detail: `Détenu depuis ${annees} ans : plus-value déjà exonérée d'impôt sur le revenu. Exonération des prélèvements sociaux dans ${
              30 - annees
            } ans.`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `Détenu depuis ${annees} an${
            annees > 1 ? "s" : ""
          } : exonération d'impôt sur la plus-value dans ${
            22 - annees
          } ans, des prélèvements sociaux dans ${30 - annees} ans. À visualiser avant toute revente.`,
          gain: null,
        };
      }

      case "hors-cfe": {
        if (bien.services_fournis || bien.location_courte_duree) {
          const selfStorage =
            bien.type !== "parking" && bien.usage_principal !== "stationnement";
          const cause = bien.services_fournis
            ? selfStorage
              ? "du stockage avec services, le schéma du self-storage"
              : "des services sont fournis"
            : "la location est de courte durée";
          return {
            statut: "attention",
            detail: `Votre situation (${cause}) peut déclencher la CFE, voire un basculement en BIC. Vérifiez auprès de votre service des impôts des entreprises.`,
            gain: null,
          };
        }
        // Au-delà de 100 000 € de recettes de location de locaux nus, l'activité
        // entre dans le champ de la CFE même sans services (appréciation N-2).
        const recettesLocatives = biensParking.reduce(
          (s, b) =>
            b.actuellement_loue && b.loyer_mensuel != null
              ? s + b.loyer_mensuel * 12
              : s,
          0
        );
        if (recettesLocatives >= 100_000) {
          return {
            statut: "attention",
            detail: `Vos recettes de location de locaux nus atteignent ${EUROS(
              recettesLocatives
            )} par an : au-delà de 100 000 €, la location nue entre dans le champ de la CFE même sans services. Faites le point avec votre service des impôts des entreprises.`,
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail:
            "Location nue de longue durée sans services : gestion de patrimoine privé, hors du champ de la CFE (et sous 5 000 € de recettes, la cotisation minimum ne serait de toute façon pas due). Rien à payer, rien à déclarer.",
          gain: null,
        };
      }

      case "parking-accessoire": {
        if (bien.loue_avec_logement) {
          return {
            statut: "info",
            detail:
              "Votre cas : loué avec un logement, le parking suit son régime fiscal (TVA exonérée incluse). Déclarez l'ensemble comme un tout.",
            gain: null,
          };
        }
        return {
          statut: "na",
          detail: "Ne s'applique pas : ce parking est loué séparément d'un logement.",
          gain: null,
        };
      }

      case "annexes-logement": {
        // Levier appartement : rattacher une cave/parking au bail du logement.
        return {
          statut: "info",
          detail:
            "Si votre appartement a une cave ou un parking, louez-les dans le MÊME bail : ils suivent alors le régime du logement (revenus fonciers, exonération de TVA) et se déclarent avec lui, sans complication. Loués à part, ils reprennent leur fiscalité propre.",
          gain: null,
        };
      }

      case "seuil-ifi": {
        const patrimoine = profil?.patrimoine_immo_total;
        if (patrimoine == null) {
          return {
            statut: "info",
            detail:
              "Renseignez votre patrimoine immobilier net (étape « Votre foyer ») pour vérifier le seuil IFI de 1,3 million d'euros.",
            gain: null,
          };
        }
        if (patrimoine >= 1_300_000) {
          const ifi = estimerIfi(patrimoine);
          return {
            statut: "attention",
            detail: `Patrimoine immobilier déclaré de ${EUROS(
              patrimoine
            )} : au-dessus du seuil de 1,3 M€, vos biens entrent dans l'assiette de l'IFI. IFI estimé à environ ${EUROS(
              ifi
            )} (barème appliqué dès 800 000 €, décote d'entrée incluse) — ordre de grandeur hors abattement de 30 % sur une éventuelle résidence principale, à affiner.`,
            gain: null,
          };
        }
        if (patrimoine >= 1_000_000) {
          return {
            statut: "info",
            detail: `Patrimoine immobilier déclaré de ${EUROS(
              patrimoine
            )}, sous le seuil IFI de 1,3 M€ mais pas très loin : à surveiller, l'IFI se déclenche au-dessus (et le barème s'applique alors dès 800 000 €).`,
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail: `Patrimoine immobilier déclaré de ${EUROS(
            patrimoine
          )}, sous le seuil IFI de 1,3 M€ : non concerné à ce jour.`,
          gain: null,
        };
      }

      case "charges-recuperables": {
        if (!bien.actuellement_loue) {
          return {
            statut: "info",
            detail:
              "À prévoir au moment de louer : distinguer dans le bail les charges récupérables sur le locataire de celles qui restent à votre charge.",
            gain: null,
          };
        }
        if (
          bien.en_copropriete &&
          (bien.charges_recuperables_mensuelles == null ||
            bien.charges_recuperables_mensuelles === 0) &&
          (bien.charges_copro_annuelles ?? 0) > 0
        ) {
          return {
            statut: "action",
            detail:
              "En copropriété, une partie des charges est souvent récupérable sur le locataire (entretien des parties communes, électricité). Rien n'est prévu dans votre saisie : vérifiez votre bail.",
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail:
            bien.charges_recuperables_mensuelles != null &&
            bien.charges_recuperables_mensuelles > 0
              ? `Répartition en place : ${EUROS(
                  bien.charges_recuperables_mensuelles
                )} par mois récupérés auprès du locataire.`
              : "Peu de charges récupérables attendues sur ce parking. Rien à signaler.",
          gain: null,
        };
      }

      /* ---- Leviers avancés (référentiel section 10, leviers 11-14) ---- */

      case "donation-avant-cession": {
        if (bien.mode_acquisition !== "achat") {
          return {
            statut: "info",
            detail:
              "Vous avez déjà reçu ce bien par transmission : son prix de revient a été rafraîchi à cette occasion. Le levier redevient pertinent si une nouvelle transmission familiale est envisagée avant une vente.",
            gain: null,
          };
        }
        const detention = bien.date_achat
          ? anneesEntre(bien.date_achat, maintenant)
          : null;
        if (detention != null && detention >= 22) {
          return {
            statut: "na",
            detail:
              "Détenu depuis plus de 22 ans : la plus-value est déjà exonérée d'impôt, la donation avant cession n'apporte plus grand-chose fiscalement (elle reste un outil de transmission).",
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `Si une vente est envisagée ET que le produit doit revenir à un proche : donner le bien d'abord purge la plus-value accumulée${
            detention != null ? ` depuis ${detention} an${detention > 1 ? "s" : ""}` : ""
          } (la valeur de donation devient son prix de revient). La donation doit être réelle et précéder tout engagement de vente.`,
          gain: null,
        };
      }

      case "csg-deductible": {
        if (!comparaison.applicable) {
          return {
            statut: "info",
            detail:
              "6,8 points de la CSG payée sur vos loyers (imposés au barème) se déduisent de votre revenu imposable l'année suivante — au micro-foncier comme au réel. Sans loyers déclarés cette année, rien à compter.",
            gain: null,
          };
        }
        const baseMicroCsg = comparaison.micro.assiette * 0.068;
        const baseReelCsg = comparaison.reel.assiette * 0.068;
        const ecoMicroCsg =
          comparaison.tmi != null ? baseMicroCsg * comparaison.tmi : null;
        const ecoReelCsg =
          comparaison.tmi != null ? baseReelCsg * comparaison.tmi : null;
        if (baseMicroCsg <= 0 && baseReelCsg <= 0) {
          return {
            statut: "info",
            detail:
              "6,8 points de la CSG se déduisent du revenu global l'année suivante, au micro comme au réel — mais seulement sur un revenu foncier net positif. Ici l'assiette est nulle des deux côtés : rien à déduire cette année.",
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `Idée reçue à corriger : la CSG déductible (6,8 %) n'est pas réservée au réel, elle joue aussi au micro-foncier. Elle suit l'assiette imposable : ${EUROS(
            baseMicroCsg
          )} au micro (70 % des loyers)${
            ecoMicroCsg != null ? ` ≈ ${EUROS(ecoMicroCsg)} d'impôt en moins` : ""
          }, contre ${EUROS(baseReelCsg)} au réel (résultat net)${
            ecoReelCsg != null ? ` ≈ ${EUROS(ecoReelCsg)} d'impôt en moins` : ""
          } l'an prochain. ${
            baseMicroCsg > baseReelCsg
              ? "Ici elle est plus élevée au micro : ne la comptez pas comme un avantage du réel."
              : "Comptez-la des deux côtés pour un choix micro / réel honnête."
          } Ligne 6DE, normalement pré-remplie.`,
          gain: null,
        };
      }

      case "etalement-travaux-deficit": {
        if (comparaison.applicable && comparaison.deficit) {
          const d = comparaison.deficit;
          return {
            statut: d.reportable > 0 ? "action" : "info",
            detail:
              d.reportable > 0
                ? `Votre déficit dépasse le plafond annuel : ${EUROS(
                    d.reportable
                  )} ne seront utilisables que sur vos loyers futurs. Pour les prochains gros travaux, étalez les paiements sur deux années civiles pour saturer deux fois le plafond de ${PLAFOND(
                    comparaison.plafondDeficit
                  )}.`
                : `Votre déficit de ${EUROS(
                    d.total
                  )} tient sous le plafond annuel de ${PLAFOND(
                    comparaison.plafondDeficit
                  )} : imputation optimale cette année. Pour de futurs gros chantiers, gardez le réflexe calendrier (la date de PAIEMENT fait foi).`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail:
            "À dégainer avant de gros travaux : le déficit s'impute sur le revenu global à hauteur de 10 700 € PAR AN. Grouper de petits travaux sur une année (ou étaler un gros chantier sur deux) change directement l'économie d'impôt. La date de paiement fait foi.",
          gain: null,
        };
      }

      case "option-tva-recuperation": {
        if (bien.type !== "parking" && bien.usage_principal === "stockage") {
          return {
            statut: "na",
            detail:
              "Sans objet pour un local loué nu en stockage : la location est exonérée de TVA par nature, il n'y a pas de franchise à laquelle renoncer par cette voie. Le levier redevient pertinent si l'usage bascule vers le stationnement.",
            gain: null,
          };
        }
        const recettes = recettesStationnementTva(biensParking);
        if (recettes < 10_000) {
          return {
            statut: "na",
            detail:
              "Pertinent pour les portefeuilles conséquents ou l'achat d'un parking neuf (récupération des 20 % de TVA sur le prix). À votre échelle actuelle, la franchise en base reste le bon choix : simplicité totale, zéro déclaration.",
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `Avec ${EUROS(
            recettes
          )} de recettes annuelles de parkings, la question mérite d'être posée avant un achat neuf ou de gros travaux : renoncer à la franchise permet de récupérer la TVA payée, en contrepartie d'une TVA facturée aux locataires et de déclarations. À modéliser avant d'opter (engagement long, régularisations sur 20 ans).`,
          gain: null,
        };
      }

      /* ---- Leviers propres à l'appartement loué nu ---- */

      case "dpe-interdiction-location": {
        if (bien.classe_dpe == null) {
          return {
            statut: "info",
            detail:
              "Renseignez la classe DPE de votre logement (Modifier) : elle détermine si vous pouvez encore le louer. G est interdit depuis 2025, F le sera en 2028, E en 2034, et les logements F et G ont leur loyer gelé.",
            gain: null,
          };
        }
        const s = statutDpe(bien.classe_dpe);
        if (s.interdit) {
          return {
            statut: "attention",
            detail: `Classe G : ce logement est interdit à la location depuis 2025. Poursuivre la location vous expose ; seule une rénovation le remet en conformité (et le déficit foncier de la rénovation est plafonné à 21 400 €, voir ci-dessous).`,
            gain: null,
          };
        }
        if (bien.classe_dpe === "F") {
          return {
            statut: "attention",
            detail:
              "Classe F : location interdite au 1er janvier 2028, et loyer déjà gelé (aucune hausse ni indexation IRL possible). Planifiez la rénovation avant l'échéance pour ne pas perdre le droit de louer.",
            gain: null,
          };
        }
        if (bien.classe_dpe === "E") {
          return {
            statut: "info",
            detail:
              "Classe E : encore louable, mais interdiction au 1er janvier 2034. Le loyer n'est pas gelé (le gel ne vise que F et G). Anticiper la rénovation reste prudent.",
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail: `Classe ${bien.classe_dpe} : au-dessus des seuils d'interdiction, vous pouvez louer librement et réviser le loyer. Rien à craindre du calendrier des passoires thermiques.`,
          gain: null,
        };
      }

      case "renovation-energetique-deficit": {
        const passoire =
          bien.classe_dpe === "E" ||
          bien.classe_dpe === "F" ||
          bien.classe_dpe === "G";
        const travauxReno = bien.travaux_renovation_energetique ?? 0;
        if (passoire && travauxReno > 0) {
          return {
            statut: "ok",
            detail: `Plafond majoré appliqué : vos ${EUROS(
              travauxReno
            )} de travaux de rénovation énergétique portent le plafond d'imputation du déficit foncier à 21 400 € par an (au lieu de 10 700 €), pour les dépenses payées jusqu'à fin 2027. Condition : les travaux doivent faire sortir le logement du statut de passoire (vers A, B, C ou D) — à confirmer avec votre DPE après travaux.`,
            gain: null,
          };
        }
        if (passoire) {
          return {
            statut: "action",
            detail: `Votre logement (classe ${bien.classe_dpe}) est éligible : des travaux qui le font passer en A, B, C ou D doublent le plafond d'imputation du déficit foncier, de 10 700 € à 21 400 € par an, pour les dépenses payées jusqu'à fin 2027. Renseignez le montant des travaux de rénovation énergétique (Modifier) pour l'appliquer au calcul. Rénover résout l'interdiction ET double l'avantage fiscal.`,
            gain: null,
          };
        }
        if (bien.classe_dpe == null) {
          return {
            statut: "info",
            detail:
              "Réservé aux passoires : si votre logement est classé E, F ou G, des travaux le sortant du statut de passoire portent le plafond du déficit foncier à 21 400 €/an (jusqu'à fin 2027). Renseignez le DPE pour savoir si vous y avez droit.",
            gain: null,
          };
        }
        return {
          statut: "na",
          detail: `Sans objet : ce logement (classe ${bien.classe_dpe}) n'est pas une passoire, il n'y a pas de sortie de passoire à financer. Le déficit foncier reste plafonné à 10 700 €/an.`,
          gain: null,
        };
      }

      case "encadrement-loyers": {
        if (!bien.zone_encadrement) {
          return {
            statut: "info",
            detail:
              "Votre commune n'est pas marquée en encadrement des loyers : le loyer se fixe librement (dans la limite du gel des passoires F/G). Si vous louez dans une grande agglomération, vérifiez tout de même : la liste s'étend.",
            gain: null,
          };
        }
        const loyerM2 =
          bien.loyer_mensuel != null &&
          bien.surface_m2 != null &&
          bien.surface_m2 > 0
            ? bien.loyer_mensuel / bien.surface_m2
            : null;
        return {
          statut: "attention",
          detail: `Commune en encadrement des loyers : votre loyer ne peut dépasser le loyer de référence majoré fixé par arrêté préfectoral (en €/m²).${
            loyerM2 != null
              ? ` Votre loyer actuel est de ${loyerM2.toLocaleString("fr-FR", {
                  maximumFractionDigits: 1,
                })} €/m².`
              : " Renseignez la surface et le loyer pour afficher votre loyer au m²."
          } Comparez-le au plafond de votre secteur sur le simulateur officiel de la commune ; un dépassement non justifié par un complément de loyer est sanctionnable.`,
          gain: null,
        };
      }

      case "irl-revision": {
        if (!bien.actuellement_loue) {
          return {
            statut: "info",
            detail:
              "À la prochaine mise en location, pensez à inscrire une clause de révision annuelle au bail : sans elle, le loyer reste figé toute la durée du bail.",
            gain: null,
          };
        }
        if (bien.classe_dpe === "F" || bien.classe_dpe === "G") {
          return {
            statut: "info",
            detail: `Loyer gelé : classé ${bien.classe_dpe}, ce logement ne peut faire l'objet d'aucune révision ni indexation tant qu'il reste une passoire. La révision IRL redeviendra possible après rénovation.`,
            gain: null,
          };
        }
        return {
          statut: "action",
          detail:
            "Pensez à réviser le loyer chaque année selon l'IRL, si le bail le prévoit : c'est souvent oublié, et la révision n'est pas rétroactive au-delà d'un an. Chaque année sautée est définitivement perdue.",
          gain: null,
        };
      }

      case "regularisation-charges": {
        if (
          bien.actuellement_loue &&
          (bien.charges_recuperables_mensuelles ?? 0) > 0
        ) {
          return {
            statut: "action",
            detail:
              "Vous percevez des provisions pour charges : la régularisation annuelle sur charges réelles est obligatoire, justificatifs à l'appui. L'oublier revient à sous-facturer (ou trop facturer) le locataire, et fausse votre déclaration au réel.",
            gain: null,
          };
        }
        return {
          statut: "info",
          detail:
            "Si vous passez à des provisions pour charges, prévoyez la régularisation annuelle obligatoire : comparer provisions encaissées et charges réelles, puis ajuster. Seule la part non récupérable est déductible au réel.",
          gain: null,
        };
      }

      case "dispositif-defiscalisation": {
        if (bien.dispositif_fiscal === "pinel") {
          return {
            statut: "attention",
            detail:
              "Engagement Pinel en cours : respectez scrupuleusement les plafonds de loyer et de ressources du locataire, ainsi que la durée d'engagement (6, 9 ou 12 ans). Tout manquement entraîne la reprise de la réduction d'impôt déjà obtenue. (Le Pinel est clos aux nouveaux investissements depuis fin 2024.)",
            gain: null,
          };
        }
        if (bien.dispositif_fiscal === "denormandie") {
          return {
            statut: "attention",
            detail:
              "Engagement Denormandie : plafonds de loyer et de ressources à respecter sur toute la durée d'engagement, sous peine de reprise de l'avantage. Le dispositif reste ouvert aux nouveaux investissements jusqu'à fin 2027.",
            gain: null,
          };
        }
        if (bien.dispositif_fiscal === "loc_avantages") {
          return {
            statut: "attention",
            detail:
              "Convention Loc'Avantages : le loyer doit rester sous le plafond conventionné et le locataire respecter les plafonds de ressources, pour toute la durée de la convention Anah. La réduction (15 à 65 %) est proportionnée à la décote consentie.",
            gain: null,
          };
        }
        return {
          statut: "info",
          detail:
            "Aucun dispositif de défiscalisation déclaré. Deux sont encore ouverts jusqu'à fin 2027 pour de futurs projets : Denormandie (ancien à rénover) et Loc'Avantages (loyer abordable conventionné). Ils imposent des plafonds de loyer et de ressources.",
          gain: null,
        };
      }

      case "tlv-logement-vacant": {
        if (!bien.actuellement_loue) {
          return {
            statut: "attention",
            detail:
              "Logement vacant : en zone tendue, la taxe sur les logements vacants frappe les biens inoccupés depuis un an (17 % de la valeur locative la 1re année, 34 % ensuite). La vacance coûte donc doublement, en loyers perdus et en taxe. Reluez ou justifiez la vacance (travaux lourds, recherche active de locataire).",
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail:
            "Logement loué : pas de taxe sur les logements vacants. Elle ne vise que les biens inoccupés depuis au moins un an en zone tendue.",
          gain: null,
        };
      }

      case "gli-securisation": {
        if ((bien.assurance_gli_annuelle ?? 0) > 0) {
          return {
            statut: "ok",
            detail: `Garantie loyers impayés en place (${EUROS(
              bien.assurance_gli_annuelle ?? 0
            )}/an), déductible au régime réel. Rappel : elle ne se cumule pas avec une caution d'une personne physique (sauf locataire étudiant ou apprenti).`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail:
            "Aucune garantie contre les impayés déclarée. Deux options : une assurance GLI (2 à 4 % du loyer, déductible au réel) ou Visale, la caution gratuite d'Action Logement. Sécuriser sans forcément payer.",
          gain: null,
        };
      }

      case "statut-bailleur-prive": {
        // Amortissement en location nue, art. 47 LF 2026 (« dispositif
        // Jeanbrun »). Paramètres DÉFINITIFS, aucun décret attendu
        // (confirmation ministérielle du 20/03/2026) : taux 3-5,5 % sur 80 %
        // du prix, plafonds 8 000/10 000/12 000 € (neuf) et 10 700 € (ancien
        // réhabilité). Logique dans lib/moteur/bailleur-prive.ts.
        if (bien.location_meublee) {
          return {
            statut: "info",
            detail:
              "Ce dispositif ne concerne que la location NUE. Ce bien est loué meublé (régime BIC), qui a son propre amortissement.",
            gain: null,
          };
        }

        const elig = eligibiliteBailleurPrive(bien);
        const detailConditions =
          "En contrepartie : loyers plafonnés (15 à 45 % sous le marché selon le niveau), plafonds de ressources du locataire, engagement de location nue 9 ans en résidence principale, passage obligatoire au régime réel, location à la famille interdite, et amortissements réintégrés dans la plus-value à la revente. Aucun décret n'est attendu : les paramètres sont fixés par l'art. 47 de la LF 2026 (la doctrine BOFiP consolidée reste à surveiller).";

        // Statut déclaré sur le bien : rappeler les obligations, chiffrer.
        if (elig.opte) {
          const effet = effetBailleurPrive({
            bien,
            assietteReel: comparaison.reel.assiette,
            tmi: comparaison.tmi,
          });
          const cadre =
            bien.bp_niveau_loyer != null && bien.bp_etat_logement != null
              ? `logement ${libelleEtatLogement(
                  bien.bp_etat_logement
                )}, loyer ${libelleNiveauLoyer(bien.bp_niveau_loyer)}`
              : "précisez le niveau de loyer et l'état du logement (neuf / ancien réhabilité) dans la fiche pour un chiffrage exact";
          const chiffres =
            effet.deduction == null
              ? "Renseignez le prix d'achat pour chiffrer l'amortissement."
              : `Amortissement déductible retenu : ${
                  effet.deduction.min === effet.deduction.max
                    ? `${EUROS(effet.deduction.min)}/an`
                    : `${EUROS(effet.deduction.min)} à ${EUROS(effet.deduction.max)}/an`
                }${
                  effet.borneParResultat
                    ? " (borné par le résultat foncier du bien : hypothèse prudente, l'articulation avec le déficit foncier n'est pas tranchée par la doctrine)"
                    : ""
                }${
                  effet.economie != null
                    ? `, soit ${
                        effet.economie.min === effet.economie.max
                          ? EUROS(effet.economie.min)
                          : `${EUROS(effet.economie.min)} à ${EUROS(effet.economie.max)}`
                      } d'impôt et prélèvements sociaux en moins par an`
                    : " (économie = amortissement × votre TMI + 17,2 %)"
                }.`;
          if (!elig.eligible) {
            return {
              statut: "attention",
              detail: `Statut du bailleur privé déclaré sur ce bien, mais certaines conditions ne semblent pas réunies d'après la fiche : ${elig.motifs.join(
                " ; "
              )}. Corrigez la fiche si c'est une erreur de saisie — sinon, attention : un manquement fait perdre l'avantage. ${chiffres} ${detailConditions}`,
              gain: null,
            };
          }
          return {
            statut: "ok",
            detail: `Statut du bailleur privé déclaré (${cadre}). ${chiffres} Engagement en cours : ${BP_ENGAGEMENT_ANS} ans de location nue à loyer plafonné. ${detailConditions}`,
            gain: null,
          };
        }

        // Non déclaré : détecter l'éligibilité et chiffrer l'opportunité.
        if (bien.mode_acquisition !== "achat" || bien.date_achat == null) {
          return {
            statut: "info",
            detail:
              "Nouveau (art. 47 LF 2026) : un amortissement en location nue, réservé aux appartements ACHETÉS neufs ou réhabilités entre le 21/02/2026 et le 31/12/2028, en immeuble collectif, loués à loyer plafonné 9 ans. Renseignez la date et le mode d'acquisition pour savoir si ce bien est concerné.",
            gain: null,
          };
        }
        if (elig.fenetre === false) {
          return {
            statut: "info",
            detail: `L'amortissement du « statut du bailleur privé » (LF 2026) ne vise que les acquisitions entre le 21/02/2026 et le 31/12/2028. Ce bien acheté le ${new Date(
              bien.date_achat
            ).toLocaleDateString(
              "fr-FR"
            )} n'y est pas éligible, mais gardez-le en tête pour un futur achat dans le neuf ou l'ancien réhabilité.`,
            gain: null,
          };
        }
        if (!elig.eligible) {
          return {
            statut: "info",
            detail: `Acquisition dans la bonne fenêtre, mais des conditions du statut du bailleur privé ne semblent pas réunies : ${elig.motifs.join(
              " ; "
            )}. Si elles le sont en réalité, corrigez la fiche du bien : le dispositif permet un amortissement déductible de vos revenus fonciers.`,
            gain: null,
          };
        }

        const effet = effetBailleurPrive({
          bien,
          assietteReel: comparaison.reel.assiette,
          tmi: comparaison.tmi,
        });
        if (effet.amortissement.annuel == null) {
          return {
            statut: "action",
            detail: `Ce bien coche les critères du statut du bailleur privé (appartement nu, collectif, classe ${bien.classe_dpe}, acheté dans la fenêtre 21/02/2026 - 31/12/2028). Renseignez le prix d'achat pour estimer l'amortissement (3 à 5,5 %/an sur 80 % du prix, plafonné à 8 000-12 000 € dans le neuf et 10 700 € dans l'ancien réhabilité). ${detailConditions}`,
            gain: null,
          };
        }
        const a = effet.amortissement.annuel;
        const chiffrageEco =
          effet.economie != null
            ? `, soit environ ${EUROS(effet.economie.min)} à ${EUROS(
                effet.economie.max
              )} d'impôt et prélèvements sociaux en moins par an`
            : " (économie = amortissement × votre TMI + 17,2 %)";
        return {
          statut: "action",
          detail: `Éligible a priori : appartement nu en copropriété, classe ${
            bien.classe_dpe
          }, acheté dans la fenêtre 21/02/2026 - 31/12/2028. Amortissement estimé entre ${EUROS(
            a.min
          )} et ${EUROS(
            a.max
          )} par an selon le niveau de loyer et l'état (3,5-5,5 % de 80 % du prix dans le neuf, plafonné à 8 000/10 000/12 000 € ; 3-4 % dans l'ancien réhabilité, plafonné à 10 700 €)${chiffrageEco}. Pour l'activer : sélectionnez « Statut du bailleur privé » comme dispositif dans la fiche du bien. ${detailConditions}`,
          gain: null,
        };
      }

      default:
        return { statut: "info", detail: "", gain: null };
    }
  };

  return regles
    .slice()
    .sort((a, b) => a.ordre - b.ordre)
    .map((regle) => {
      const r = evaluer(regle.slug);
      return {
        slug: regle.slug,
        titre: regle.titre,
        resume: regle.resume,
        sourceLabel: regle.source_label,
        sourceUrl: regle.source_url,
        statut: r.statut,
        detail: r.detail,
        gain: r.gain,
        niveau: regle.niveau,
      };
    });
}

/**
 * Checklist du meublé (LMNP, BIC). Moteur distinct du foncier : il consomme une
 * ComparaisonBic (micro-BIC vs réel avec amortissements). Un slug sans `case`
 * s'affiche vide, donc chaque levier du seed 'meuble' est traité ici.
 */
export function evaluerChecklistMeuble(entree: {
  bien: Bien;
  profil: Profil | null;
  regles: RegleFiscale[];
  comparaison: ComparaisonBic;
  maintenant?: Date;
}): ItemChecklist[] {
  const { bien, regles, comparaison: c } = entree;
  const maintenant = entree.maintenant ?? new Date();
  const reel = bien.regime_actuel === "reel";

  const evaluer = (
    slug: string
  ): { statut: StatutLevier; detail: string; gain: number | null } => {
    switch (slug) {
      case "choix-micro-bic-vs-reel": {
        if (!c.applicable) {
          return { statut: "info", detail: c.motifNonApplicable ?? "", gain: null };
        }
        if (!c.microPossible) {
          return {
            statut: reel ? "ok" : "attention",
            detail: reel
              ? "Vos recettes dépassent le plafond micro-BIC : le régime réel est obligatoire, vous y êtes."
              : `${c.motifMicroImpossible ?? ""} Votre bien est pourtant marqué au micro : vérifiez votre situation.`,
            gain: null,
          };
        }
        if (c.dejaOptimal) {
          const marge =
            c.economieAnnuelle != null && c.economieAnnuelle > 0
              ? ` Vous économisez ${EUROS(c.economieAnnuelle)} par an par rapport à l'autre régime.`
              : "";
          return {
            statut: "ok",
            detail:
              (bien.regime_actuel === "reel"
                ? "Le régime réel est le bon choix : les amortissements et charges dépassent l'abattement du micro-BIC."
                : "Le micro-BIC est le bon choix cette année : l'abattement forfaitaire dépasse vos charges et amortissements.") +
              marge,
            gain: null,
          };
        }
        const cible = c.gagnant === "reel" ? "au régime réel" : "au micro-BIC";
        const gainTexte =
          c.economieAnnuelle != null
            ? `environ ${EUROS(c.economieAnnuelle)} par an`
            : `au moins ${EUROS(c.economiePSSeuls)} de prélèvements sociaux par an (renseignez votre TMI pour le chiffrage complet)`;
        const noteReel =
          c.gagnant === "reel"
            ? " Le réel suppose une comptabilité (liasse 2031/2033), souvent via un expert-comptable, dont le coût est lui-même déductible."
            : "";
        return {
          statut: "action",
          detail: `D'après vos montants, passer ${cible} vous ferait gagner ${gainTexte}.${noteReel}`,
          gain: c.economieAnnuelle,
        };
      }

      case "amortissement-lmnp": {
        if (!c.applicable) {
          return {
            statut: "info",
            detail:
              "L'amortissement de l'immeuble et du mobilier est l'atout du régime réel en meublé : il efface souvent le résultat imposable. Renseignez le loyer pour le chiffrer.",
            gain: null,
          };
        }
        const d = c.detailReel;
        if (reel) {
          const report =
            d.amortDiffere > 0
              ? ` ${EUROS(d.amortDiffere)} d'amortissement non utilisé cette année sont reportés sans limite de durée.`
              : "";
          return {
            statut: "ok",
            detail: `Vous amortissez ${EUROS(
              d.amortImmeuble
            )} d'immeuble et ${EUROS(
              d.amortMobilier
            )} de mobilier par an. ${EUROS(
              d.amortUtilise
            )} viennent en déduction cette année, ramenant votre résultat imposable à ${EUROS(
              d.resultat
            )}.${report}`,
            gain: null,
          };
        }
        return {
          statut: "action",
          detail: `Au réel, vous pourriez amortir environ ${EUROS(
            d.amortTheorique
          )} par an (immeuble hors terrain + mobilier), ce qui ramènerait votre résultat imposable de ${EUROS(
            d.resultatAvantAmort
          )} à ${EUROS(
            d.resultat
          )}. C'est le principal levier du meublé, absent du micro-BIC.`,
          gain: null,
        };
      }

      case "seuil-micro-bic": {
        if (!c.applicable) {
          return {
            statut: "info",
            detail: `Le micro-BIC s'applique sous ${PLAFOND(
              c.plafondMicro
            )} de recettes (${Math.round(
              c.abattementMicro * 100
            )} % d'abattement). Au-delà, le régime réel devient obligatoire.`,
            gain: null,
          };
        }
        if (!c.microPossible) {
          return {
            statut: "attention",
            detail: `Vos recettes (${EUROS(
              c.recettes
            )}) dépassent le plafond micro-BIC de ${PLAFOND(
              c.plafondMicro
            )} : régime réel obligatoire.`,
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail: `${EUROS(c.recettes)} de recettes sur ${PLAFOND(
            c.plafondMicro
          )} de plafond micro-BIC (abattement ${Math.round(
            c.abattementMicro * 100
          )} %). Vous pouvez opter pour l'un ou l'autre régime.`,
          gain: null,
        };
      }

      case "cfe-meuble": {
        return {
          statut: "attention",
          detail:
            "La location meublée est une activité commerciale : elle est soumise à la CFE (cotisation foncière des entreprises), à déclarer la première année (formulaire 1447-C). Exonération si vos recettes restent sous 5 000 €. Au réel, la CFE est déductible.",
          gain: null,
        };
      }

      case "frais-comptabilite": {
        return {
          statut: reel ? "ok" : "info",
          detail: reel
            ? "Au réel, les honoraires d'expert-comptable sont déductibles, et l'adhésion à un organisme de gestion agréé (OGA) ouvre une réduction d'impôt pour frais de comptabilité (sous conditions de revenus)."
            : "Si vous passez au réel, l'expert-comptable qui tient votre liasse est déductible, et une réduction d'impôt existe via un organisme de gestion agréé. À intégrer dans l'arbitrage micro / réel.",
          gain: null,
        };
      }

      case "plus-value-lmnp-2025": {
        return {
          statut: reel ? "attention" : "info",
          detail: reel
            ? "Depuis la loi de finances 2025, la revente d'un meublé au réel réintègre les amortissements que vous avez déduits : ils minorent le prix de revient, donc augmentent la plus-value imposable. À anticiper avant de vendre. Exception : les biens en résidences-services (étudiantes, seniors) n'y sont pas soumis."
            : "Bon à savoir avant d'opter pour le réel : à la revente, les amortissements déduits sont désormais réintégrés dans le calcul de la plus-value (loi de finances 2025). L'avantage annuel des amortissements se paie en partie à la sortie.",
          gain: null,
        };
      }

      case "bascule-lmp": {
        if (c.lmpAlerte) {
          return {
            statut: "attention",
            detail:
              "Vos recettes meublées dépassent 23 000 € par an : si elles dépassent aussi la moitié des revenus professionnels de votre foyer, vous basculez en loueur professionnel (LMP). Conséquences lourdes (cotisations sociales SSI, plus-value professionnelle). Vérifiez votre situation ; ce module ne calcule pas le LMP.",
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail:
            "Vos recettes meublées restent sous 23 000 € par an : vous êtes en meublé non professionnel (LMNP), le régime le plus simple. La bascule en LMP suppose de dépasser ce seuil ET la moitié des revenus professionnels du foyer.",
          gain: null,
        };
      }

      case "csg-deductible": {
        if (!c.applicable) {
          return {
            statut: "info",
            detail:
              "6,8 points de la CSG se déduisent du revenu global l'année suivante, au micro-BIC comme au réel, sur le résultat imposable. Sans recettes déclarées, rien à compter.",
            gain: null,
          };
        }
        const baseMicroCsg = c.micro.assiette * 0.068;
        const baseReelCsg = c.reel.assiette * 0.068;
        const ecoMicroCsg = c.tmi != null ? baseMicroCsg * c.tmi : null;
        const ecoReelCsg = c.tmi != null ? baseReelCsg * c.tmi : null;
        return {
          statut: "info",
          detail: `La CSG déductible (6,8 %) joue au micro-BIC comme au réel, sur le résultat imposable : ${EUROS(
            baseMicroCsg
          )} au micro-BIC${
            ecoMicroCsg != null ? ` ≈ ${EUROS(ecoMicroCsg)} d'impôt en moins` : ""
          }, contre ${EUROS(baseReelCsg)} au réel${
            ecoReelCsg != null ? ` ≈ ${EUROS(ecoReelCsg)} d'impôt en moins` : ""
          } l'an prochain. Nuance meublé : au réel, les amortissements ramènent souvent le résultat — et donc la CSG déductible — à zéro, alors que le micro-BIC conserve une assiette (et une petite CSG déductible).`,
          gain: null,
        };
      }

      case "plus-value-15k": {
        const prix = bien.prix_achat;
        if (prix != null && prix <= 15_000) {
          return {
            statut: "info",
            detail: `Prix d'entrée de ${EUROS(
              prix
            )} : si le prix de cession reste sous 15 000 €, la plus-value est totalement exonérée.`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail:
            "Exonération totale de plus-value si le prix de cession ne dépasse pas 15 000 € (rare pour un logement). Au-delà, les abattements de détention s'appliquent.",
          gain: null,
        };
      }

      case "abattements-detention": {
        if (!bien.date_achat) {
          return {
            statut: "info",
            detail:
              "Renseignez la date d'acquisition pour suivre vos compteurs : exonération d'impôt sur la plus-value à 22 ans, de prélèvements sociaux à 30 ans.",
            gain: null,
          };
        }
        const annees = anneesEntre(bien.date_achat, maintenant);
        if (annees >= 30) {
          return {
            statut: "ok",
            detail: `Détenu depuis ${annees} ans : plus-value totalement exonérée.`,
            gain: null,
          };
        }
        if (annees >= 22) {
          return {
            statut: "info",
            detail: `Détenu depuis ${annees} ans : plus-value exonérée d'impôt sur le revenu, exonération des prélèvements sociaux dans ${
              30 - annees
            } ans.`,
            gain: null,
          };
        }
        return {
          statut: "info",
          detail: `Détenu depuis ${annees} an${
            annees > 1 ? "s" : ""
          } : exonération d'impôt dans ${22 - annees} ans, de prélèvements sociaux dans ${
            30 - annees
          } ans. Rappel : en meublé, les amortissements déduits seront réintégrés à la revente.`,
          gain: null,
        };
      }

      case "dpe-interdiction-location": {
        if (bien.classe_dpe == null) {
          return {
            statut: "info",
            detail:
              "Renseignez la classe DPE : le meublé d'habitation reste soumis au calendrier des passoires (G interdit depuis 2025, F en 2028, E en 2034, loyer gelé pour F et G).",
            gain: null,
          };
        }
        const s = statutDpe(bien.classe_dpe);
        if (s.interdit) {
          return {
            statut: "attention",
            detail: "Classe G : ce logement est interdit à la location depuis 2025, meublé compris. Une rénovation est nécessaire pour le remettre en conformité.",
            gain: null,
          };
        }
        if (bien.classe_dpe === "F") {
          return {
            statut: "attention",
            detail: "Classe F : location interdite au 1er janvier 2028 et loyer déjà gelé. Anticipez la rénovation.",
            gain: null,
          };
        }
        if (bien.classe_dpe === "E") {
          return {
            statut: "info",
            detail: "Classe E : encore louable, interdiction au 1er janvier 2034. Loyer non gelé.",
            gain: null,
          };
        }
        return {
          statut: "ok",
          detail: `Classe ${bien.classe_dpe} : au-dessus des seuils d'interdiction, vous louez librement.`,
          gain: null,
        };
      }

      case "encadrement-loyers": {
        if (!bien.zone_encadrement) {
          return {
            statut: "info",
            detail:
              "Commune non marquée en encadrement des loyers. Si vous louez dans une grande agglomération, vérifiez : la liste s'étend, et les meublés ont leur propre grille de loyers de référence.",
            gain: null,
          };
        }
        const loyerM2 =
          bien.loyer_mensuel != null &&
          bien.surface_m2 != null &&
          bien.surface_m2 > 0
            ? bien.loyer_mensuel / bien.surface_m2
            : null;
        return {
          statut: "attention",
          detail: `Commune en encadrement : le loyer meublé ne peut dépasser le loyer de référence majoré (grille meublée) fixé par arrêté préfectoral.${
            loyerM2 != null
              ? ` Votre loyer est de ${loyerM2.toLocaleString("fr-FR", {
                  maximumFractionDigits: 1,
                })} €/m².`
              : " Renseignez la surface et le loyer pour l'afficher au m²."
          } Comparez-le au plafond de votre secteur sur le simulateur officiel de la commune.`,
          gain: null,
        };
      }

      default:
        return { statut: "info", detail: "", gain: null };
    }
  };

  return regles
    .slice()
    .sort((a, b) => a.ordre - b.ordre)
    .map((regle) => {
      const r = evaluer(regle.slug);
      return {
        slug: regle.slug,
        titre: regle.titre,
        resume: regle.resume,
        sourceLabel: regle.source_label,
        sourceUrl: regle.source_url,
        statut: r.statut,
        detail: r.detail,
        gain: r.gain,
        niveau: regle.niveau,
      };
    });
}
