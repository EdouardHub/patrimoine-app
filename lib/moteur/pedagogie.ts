import type { Bien } from "../types";
import type { Comparaison } from "./comparateur";
import type { ComparaisonBic } from "./comparateur-bic";
import { nomType } from "./famille";

/*
  Contenu pédagogique de la checklist, à deux niveaux (retour Edouard :
  "termes hyper avancés et réduits... plus détaillé, avec des exemples").
  - enClair : zéro jargon, pour quelqu'un qui n'a jamais investi
  - exemple : chiffré avec LES DONNÉES DU BIEN quand elles existent,
    générique sinon
  - concretement : les étapes à faire, dans l'ordre
  - pourAllerPlusLoin : la subtilité niveau expert
  Les faits viennent du référentiel sourcé (docs/fiscalite-parking.md).
*/

export interface ContenuPedagogique {
  enClair: string;
  exemple: string;
  concretement: string[];
  pourAllerPlusLoin: string;
}

const EUROS = (v: number) => `${Math.round(v).toLocaleString("fr-FR")} €`;

function anneesEntre(dateIso: string): number {
  const d = new Date(dateIso);
  const maintenant = new Date();
  let annees = maintenant.getFullYear() - d.getFullYear();
  const anniversaire = new Date(d);
  anniversaire.setFullYear(d.getFullYear() + annees);
  if (anniversaire.getTime() > maintenant.getTime()) annees -= 1;
  return Math.max(0, annees);
}

export function pedagogiePourLevier(
  slug: string,
  ctx: { bien: Bien; comparaison: Comparaison }
): ContenuPedagogique | null {
  const { bien, comparaison: c } = ctx;
  const detention = bien.date_achat ? anneesEntre(bien.date_achat) : null;

  switch (slug) {
    case "choix-micro-vs-reel":
      return {
        enClair:
          "L'État vous laisse choisir entre deux façons d'être imposé sur vos loyers. Le micro-foncier : simple, il retire forfaitairement 30 % de vos loyers, vous êtes imposé sur le reste. Le régime réel : vous déduisez vos vraies dépenses, une par une. Si vos dépenses réelles dépassent 30 % des loyers, le réel vous fait payer moins d'impôt. Sinon, le micro gagne.",
        exemple: c.applicable
          ? `Votre bien : ${EUROS(c.loyers)} de loyers par an. Au micro, vous êtes imposé sur ${EUROS(
              c.micro.assiette
            )} (70 %). Au réel, sur ${EUROS(c.reel.assiette)} après déduction de ${EUROS(
              c.totalCharges
            )} de charges.${
              c.economieAnnuelle != null && c.economieAnnuelle > 0
                ? ` Écart : environ ${EUROS(c.economieAnnuelle)} d'impôt par an.`
                : ""
            }`
          : "Un parking loué 1 020 €/an avec 740 € de charges (crédit compris) : au micro vous êtes imposé sur 714 €, au réel sur 280 €. À TMI 30 %, le réel économise environ 205 € par an.",
        concretement: [
          "Regardez le comparateur ci-dessus : il désigne le gagnant avec vos montants.",
          "Pour passer au réel : déposez une déclaration n° 2044 avec votre déclaration de revenus au printemps. C'est tout, l'option est prise.",
          "Pour revenir au micro : cessez simplement de déposer la 2044, possible seulement après 3 ans d'option.",
        ],
        pourAllerPlusLoin:
          "L'option s'applique à TOUS les revenus fonciers du foyer, pas bien par bien. Et le réel ouvre deux avantages ignorés des comparaisons simplistes : la CSG déductible de 6,8 % l'année suivante, et le déficit foncier si vos charges explosent une année (travaux).",
      };

    case "charges-deductibles-reel":
      return {
        enClair:
          "Au régime réel, chaque euro dépensé pour le bien réduit vos loyers imposables. L'administration ne vous rappellera jamais une charge oubliée : c'est à vous de tout lister, chaque oubli est de l'impôt payé en trop.",
        exemple:
          c.applicable && bien.regime_actuel === "reel"
            ? `Sur ce bien, ${EUROS(
                c.totalCharges
              )} de charges sont comptées cette année — dont le forfait de gestion de 20 € que presque tout le monde oublie.`
            : "Taxe foncière 150 € + copropriété 120 € + assurance 60 € + intérêts d'emprunt 350 € + forfait 20 € : 700 € qui réduisent vos loyers imposables, soit environ 330 € d'impôt en moins à TMI 30 % (prélèvements sociaux compris).",
        concretement: [
          "Reportez chaque charge dans la 2044, chacune a sa ligne (taxe foncière, intérêts, assurances, gestion).",
          "Ajoutez systématiquement le forfait de 20 € par local (frais de gestion courants), aucun justificatif demandé.",
          "Conservez factures et avis 3 ans au moins : c'est le délai pendant lequel l'administration peut contrôler.",
        ],
        pourAllerPlusLoin:
          "Les provisions de copropriété se déduisent l'année de leur versement puis se régularisent l'année suivante (lignes 229-230 de la 2044). Les frais de procédure contre un locataire et les honoraires de gestion sont également déductibles pour leur montant réel.",
      };

    case "deficit-foncier":
      return {
        enClair:
          "Si vos dépenses dépassent vos loyers, la perte (le « déficit foncier ») ne se perd pas : elle vient réduire vos AUTRES revenus imposables (salaire compris), jusqu'à 10 700 € par an. Ce qui dépasse s'utilise sur vos loyers des 10 années suivantes.",
        exemple:
          c.applicable && c.deficit
            ? `Votre cas cette année : ${EUROS(c.deficit.total)} de déficit, dont ${EUROS(
                c.deficit.imputableRevenuGlobal
              )} imputés sur votre revenu global${
                c.deficit.economieIR != null
                  ? ` (≈ ${EUROS(c.deficit.economieIR)} d'impôt rendus)`
                  : ""
              }${
                c.deficit.reportable > 0
                  ? ` et ${EUROS(c.deficit.reportable)} reportés sur vos loyers futurs`
                  : ""
              }.`
            : "1 020 € de loyers mais 2 500 € de charges et travaux : 1 480 € de déficit. Imputé sur votre salaire imposable, il rend environ 444 € à TMI 30 %.",
        concretement: [
          "Rien à demander : le déficit se constate automatiquement en remplissant la 2044.",
          "La part venant des intérêts d'emprunt ne va jamais sur le revenu global : elle se reporte sur vos loyers futurs.",
          "Condition à connaître : continuer à louer le bien pendant les 3 ans qui suivent l'imputation, sinon elle est reprise.",
        ],
        pourAllerPlusLoin:
          "Le plafond de 10 700 € est ANNUEL : le calendrier de paiement des gros travaux devient un levier en soi (voir « Regrouper les gros travaux »). L'imputation joue sur l'impôt, pas sur les prélèvements sociaux : un revenu foncier négatif n'en génère simplement pas.",
      };

    case "franchise-tva": {
      const stockage =
        bien.type !== "parking" && bien.usage_principal === "stockage";
      if (stockage) {
        return {
          enClair:
            "La TVA d'un box dépend de ce qu'on y fait. Loué pour STATIONNER un véhicule, il est dans le champ de la TVA comme un parking. Loué NU pour STOCKER des affaires, c'est une location de local nu : exonérée de TVA par nature, sans seuil ni démarche. Votre bien est dans ce second cas.",
          exemple:
            "Deux box identiques côte à côte : l'un loué 120 €/mois à un automobiliste (champ TVA, couvert par la franchise), l'autre loué 120 €/mois comme garde-meubles nu (exonéré, hors de tout seuil). Même local, deux régimes de TVA.",
          concretement: [
            "Écrivez l'usage « stockage, à l'exclusion du stationnement » dans le bail : c'est lui qui fixe le régime.",
            "Ces loyers ne comptent pas dans le seuil de 37 500 € de vos éventuels stationnements.",
            "Ne fournissez aucun service (manutention, surveillance dédiée) : le self-storage bascule en activité commerciale, TVA et BIC.",
          ],
          pourAllerPlusLoin:
            "La frontière est l'objet du contrat : si le bail permet aussi le stationnement (usage mixte), la doctrine range prudemment la location dans le champ de la TVA. Un usage réellement exclusif de stockage doit se lire dans le bail ET dans les faits.",
        };
      }
      return {
        enClair: `Surprise du ${nomType(
          bien.type
        )} loué pour du stationnement : sa location est en principe soumise à la TVA (contrairement à un logement). En pratique presque personne n'en paie, grâce à la « franchise en base » : sous 37 500 € de loyers de stationnement par an, vous êtes dispensé de tout.`,
        exemple: c.applicable
          ? `Vos locations de stationnement : environ ${EUROS(
              c.loyers
            )} par an pour ce bien. Le seuil est à 37 500 € : vous avez une marge considérable avant que la TVA ne devienne un sujet.`
          : "Avec 3 places louées 85 €/mois chacune, vous encaissez 3 060 €/an : à moins de 10 % du seuil de 37 500 €, la TVA n'est pas un sujet.",
        concretement: [
          "Rien à faire tant que vous restez sous le seuil : pas de facture avec TVA, pas de déclaration.",
          "Surveillez le TOTAL de vos locations de stationnement (parkings, garages, box confondus) ; celles louées avec un logement ou en stockage nu ne comptent pas.",
          "En cas de dépassement, la TVA est due dès le premier jour du mois de dépassement : anticipez avec votre SIE.",
        ],
        pourAllerPlusLoin:
          "Le seuil 2026 reste à 37 500 € (la réforme à 25 000 € votée fin 2024 a été abandonnée). Un garage/box loué nu pour du stockage est exonéré par nature (location de local nu) et sort à la fois du champ et du seuil : l'usage écrit au bail fait le régime.",
      };
    }

    case "plus-value-15k":
      return {
        enClair:
          "Règle méconnue : vendez un bien immobilier 15 000 € ou moins, et le gain est totalement exonéré d'impôt, quel qu'il soit. Sur un parking, c'est fréquent — c'est une vraie stratégie de sortie, pas une anecdote.",
        exemple:
          bien.prix_achat != null && bien.prix_achat <= 15_000
            ? `Votre bien est entré à ${EUROS(
                bien.prix_achat
              )} : s'il se revend sous 15 000 €, la totalité du gain sera nette d'impôt, quelle que soit la durée de détention.`
            : "Acheté 8 000 €, revendu 14 500 € : 6 500 € de gain, zéro impôt. Revendu 15 500 € : toute la plus-value devient imposable (le seuil n'est pas une franchise, on bascule en entier).",
        concretement: [
          "Le seuil s'apprécie PAR VENTE : deux parkings vendus séparément 14 000 € chacun font deux exonérations.",
          "En indivision, chaque indivisaire a son propre seuil de 15 000 € apprécié sur sa quote-part.",
          "Rien à déclarer : le notaire applique l'exonération automatiquement dans l'acte.",
        ],
        pourAllerPlusLoin:
          "Vendre un lot de parkings à l'unité plutôt qu'en bloc peut faire passer chaque cession sous le seuil : parfaitement légal si les ventes sont réelles et distinctes. Des cessions très nombreuses et rapprochées peuvent en revanche faire requalifier l'activité (marchand de biens).",
      };

    case "abattements-detention":
      return {
        enClair:
          "Plus vous gardez un bien longtemps, moins sa plus-value est taxée à la revente. L'impôt (19 %) disparaît totalement après 22 ans de détention ; les prélèvements sociaux (17,2 %) après 30 ans. Chaque année compte, littéralement.",
        exemple:
          detention != null
            ? `Votre bien est détenu depuis ${detention} an${detention > 1 ? "s" : ""} : ${
                detention >= 30
                  ? "plus-value totalement exonérée, la fiscalité ne pousse plus à attendre."
                  : detention >= 22
                    ? `l'impôt est déjà effacé, les prélèvements sociaux le seront dans ${30 - detention} ans.`
                    : `l'impôt s'efface dans ${22 - detention} ans, les prélèvements sociaux dans ${
                        30 - detention
                      } ans. À un an d'un seuil, patienter peut valoir des centaines d'euros.`
              }`
            : "Un parking détenu 21 ans et revendu avec 6 000 € de plus-value : environ 1 060 € de prélèvements. Le même vendu un an plus tard (22 ans) : l'impôt disparaît, il ne reste que ~740 € de prélèvements sociaux.",
        concretement: [
          "Avant toute mise en vente, vérifiez vos compteurs (ils sont sur cette fiche et dans la simulation « Garder ou revendre »).",
          "La durée court de date d'acte à date d'acte : un compromis signé plus tard peut changer une année entière d'abattement.",
          "Chiffrez le scénario exact avec le bouton Simuler.",
        ],
        pourAllerPlusLoin:
          "Les abattements ne sont pas linéaires : 6 %/an de la 6e à la 21e année pour l'impôt, mais seulement 1,65 %/an pour les prélèvements sociaux jusqu'à 21 ans, puis 9 %/an de la 23e à la 30e. D'où des fenêtres de vente optimales juste après un anniversaire d'acquisition.",
      };

    case "hors-cfe":
      return {
        enClair: `La CFE est l'impôt des activités professionnelles. Louer un ${nomType(
          bien.type
        )} nu, en longue durée et sans services, c'est de la gestion de patrimoine privé : vous n'y êtes pas soumis. C'est une situation à protéger, pas un acquis automatique.`,
        exemple:
          bien.services_fournis || bien.location_courte_duree
            ? `Votre situation (services ou courte durée) est exactement celle qui peut déclencher la CFE : un ${nomType(
                bien.type
              )} avec services ou en location à la journée est regardé comme une activité professionnelle${
                bien.type !== "parking"
                  ? " — c'est le modèle du self-storage"
                  : ""
              }.`
            : "Votre bien coche les bonnes cases : location nue, longue durée, aucun service. Un propriétaire qui ajouterait des services (lavage, manutention, surveillance dédiée) basculerait dans le champ de la CFE (plusieurs centaines d'euros par an selon la commune).",
        concretement: [
          "Ne fournissez ni lavage, ni carburant, ni gardiennage ou manutention dédiés.",
          "Privilégiez des locations d'un mois et plus.",
          "Si vous recevez un avis de CFE à tort : réclamation simple auprès du service des impôts des entreprises, en rappelant la location nue longue durée.",
        ],
        pourAllerPlusLoin:
          "L'administration raisonne en faisceau d'indices : services, courte durée répétée, moyens mis en œuvre, volume. Au-delà d'environ 100 000 € de recettes, l'activité est souvent regardée comme professionnelle même sans services.",
      };

    case "parking-accessoire":
      return {
        enClair: `Un ${nomType(
          bien.type
        )} loué AVEC un logement (même locataire, même bail) n'a pas de fiscalité propre : il suit entièrement celle du logement, exonération de TVA comprise. Loué séparément, il a ses propres règles.`,
        exemple: bien.loue_avec_logement
          ? `C'est votre cas : ce ${nomType(
              bien.type
            )} suit le régime du logement auquel il est rattaché. Ses loyers se déclarent avec ceux du logement, et la TVA ne le concerne pas.`
          : `Un studio loué 500 €/mois avec son ${nomType(
              bien.type
            )} : un seul bail, les 500 € se déclarent en bloc, aucune TVA. Le même ${nomType(
              bien.type
            )} loué à un voisin : bail séparé, fiscalité propre.`,
        concretement: [
          `Pour rattacher un ${nomType(
            bien.type
          )} à un logement : un seul bail couvrant les deux, même locataire.`,
          "Le bien doit être proche du logement (même immeuble ou proximité immédiate).",
          "Déclarez l'ensemble des loyers comme revenus du logement, sans distinction.",
        ],
        pourAllerPlusLoin:
          "Si le logement est loué MEUBLÉ (LMNP), le parking accessoire bascule avec lui dans les BIC, avec amortissements : un tout autre monde fiscal. Dissocier les baux redonne au parking sa fiscalité foncière propre — un vrai choix à faire, pas un détail.",
      };

    case "seuil-ifi":
      return {
        enClair:
          "L'impôt sur la fortune immobilière ne concerne que les foyers dont le patrimoine immobilier NET (valeur des biens moins les crédits restants) dépasse 1,3 million d'euros. Vos parkings comptent dans ce total, comme tout l'immobilier.",
        exemple:
          "Un foyer avec une résidence principale de 900 000 € (abattue de 30 % → 630 000 €), 500 000 € de locatif et 200 000 € de crédits restants : patrimoine IFI de 930 000 €, sous le seuil. Le même sans crédit : 1 130 000 €, toujours sous le seuil mais à surveiller.",
        concretement: [
          "Comptez la valeur de marché de tout l'immobilier du foyer au 1er janvier, moins les crédits restants dus.",
          "Appliquez l'abattement de 30 % sur la résidence principale.",
          "Au-dessus de 1,3 M€ : déclaration annexe 2042-IFI avec votre déclaration de revenus.",
        ],
        pourAllerPlusLoin:
          "Une fois le seuil de 1,3 M€ franchi, le barème s'applique dès 800 000 € (de 0,5 % à 1,5 %). Les parts de SCI comptent au prorata de l'immobilier détenu ; la nue-propriété est en principe hors assiette, l'usufruitier déclarant la pleine propriété.",
      };

    case "charges-recuperables":
      return {
        enClair:
          "Certaines dépenses que vous payez peuvent être refacturées au locataire : ce sont les « charges récupérables » (entretien des parties communes, électricité du parking...). Bien les prévoir dans le bail, c'est du cash-flow récupéré sans toucher au loyer affiché.",
        exemple:
          bien.en_copropriete && (bien.charges_copro_annuelles ?? 0) > 0
            ? `Votre parking est en copropriété avec ${EUROS(
                bien.charges_copro_annuelles ?? 0
              )} de charges annuelles : une partie (entretien courant, électricité des communs) est probablement récupérable sur le locataire si le bail le prévoit.`
            : "120 € de charges de copropriété par an, dont 40 € d'entretien courant récupérables : prévus au bail, c'est 40 € de cash-flow récupérés chaque année, et une déduction fiscale plus propre.",
        concretement: [
          "Listez explicitement dans le bail les charges refacturées au locataire.",
          "En copropriété, demandez au syndic la ventilation récupérable / non récupérable (il la connaît).",
          "Référence : le décret du 26 août 1987 fixe la liste des charges récupérables.",
        ],
        pourAllerPlusLoin:
          "Au régime réel, seule la part NON récupérable est déductible : refacturer proprement évite à la fois de perdre du cash-flow et de déduire à tort (motif de redressement). Le bail de parking relevant du Code civil (pas de la loi de 1989), la répartition est purement contractuelle : profitez de cette liberté.",
      };

    case "donation-avant-cession":
      return {
        enClair:
          "Vous comptez vendre le parking et donner l'argent à un enfant ? Faites l'inverse : donnez le parking d'abord, il le vendra ensuite. Toute la plus-value accumulée disparaît, car la valeur au jour de la donation devient son nouveau prix d'acquisition.",
        exemple:
          bien.prix_achat != null && detention != null && detention < 22
            ? `Votre bien, entré à ${EUROS(bien.prix_achat)} il y a ${detention} an${
                detention > 1 ? "s" : ""
              } : donné aujourd'hui à sa valeur de marché puis revendu à ce prix par le donataire, la plus-value accumulée depuis l'achat n'est jamais taxée.`
            : "Parking acheté 8 000 € en 2010, valant 16 000 € aujourd'hui : vendu directement, environ 1 800 € d'impôt de plus-value. Donné à votre enfant (valeur déclarée 16 000 €) qui le revend 16 000 € : plus-value nulle, zéro impôt — et zéro droits de donation sous l'abattement de 100 000 € par enfant.",
        concretement: [
          "La donation passe devant notaire AVANT tout compromis ou engagement de vente.",
          "Le prix de vente doit revenir au donataire, pas à vous : c'est le point que l'administration vérifie.",
          "Utilisez l'abattement de 100 000 € par parent et par enfant, renouvelable tous les 15 ans.",
        ],
        pourAllerPlusLoin:
          "L'abus de droit (art. L64 LPF) sanctionne les donations « fictives » : vente déjà négociée avant la donation, prix réencaissé par le donateur. Chronologie et flux bancaires doivent être irréprochables. Combinable avec un démembrement (donner la nue-propriété, garder l'usufruit et les loyers).",
      };

    case "csg-deductible":
      return {
        enClair:
          "Sur vos loyers imposés au barème (micro-foncier COMME réel), vous payez 17,2 % de prélèvements sociaux. Ce qu'on dit rarement : 6,8 points sur les 17,2 reviennent l'année suivante, en déduction de votre revenu imposable. Cette CSG déductible n'est donc pas un avantage propre au réel — elle existe aussi au micro, sur 70 % des loyers.",
        exemple:
          c.applicable && bien.regime_actuel === "reel" && c.reel.assiette > 0
            ? `Sur ce bien au réel : 6,8 % × ${EUROS(c.reel.assiette)} = ${EUROS(
                c.reel.assiette * 0.068
              )} déduits de votre revenu imposable l'an prochain${
                c.tmi != null
                  ? `, soit environ ${EUROS(
                      c.reel.assiette * 0.068 * c.tmi
                    )} d'impôt en moins`
                  : ""
              }. Au micro, le même calcul porterait sur 70 % des loyers.`
            : "1 000 € de revenu foncier net imposable : 172 € de prélèvements sociaux, mais 68 € déduits du revenu imposable l'année suivante — soit ~20 € récupérés à TMI 30 %. Ce mécanisme joue au micro comme au réel : l'assiette micro (70 % des loyers) est souvent la plus grosse, donc y renoncer surestime l'avantage du réel.",
        concretement: [
          "Rien à faire : la CSG déductible est normalement pré-remplie l'année suivante (ligne 6DE de la déclaration).",
          "Vérifiez simplement cette ligne 6DE, les erreurs de pré-remplissage existent.",
          "Comptez-la des DEUX côtés pour votre choix micro / réel : au micro elle porte sur 70 % des loyers, au réel sur le résultat net — ce n'est pas un avantage réservé au réel.",
        ],
        pourAllerPlusLoin:
          "À TMI 30 %, la CSG déductible réduit le coût effectif du régime concerné d'environ 2 points de prélèvements (6,8 % × 30 %), micro comme réel. Elle n'est déductible que si les revenus ont été soumis au barème progressif — c'est le cas des revenus fonciers, pas de ceux au prélèvement forfaitaire (PFU).",
      };

    case "etalement-travaux-deficit":
      return {
        enClair:
          "Le déficit foncier s'impute sur vos autres revenus dans la limite de 10 700 € PAR AN. Conséquence directe : pour de gros travaux, la date de PAIEMENT devient un levier fiscal. Saturer le plafond une année vaut mieux que le déborder.",
        exemple:
          "18 000 € de travaux payés sur une seule année : 10 700 € imputés (≈ 3 200 € d'impôt rendus à TMI 30 %), le reste attend vos loyers futurs. Les mêmes travaux payés 9 000 € en décembre et 9 000 € en janvier : deux années d'imputation, ≈ 5 400 € rendus au total.",
        concretement: [
          "C'est la date de paiement qui compte fiscalement, pas la date des travaux.",
          "Gros chantier (> 10 700 € de déficit prévisible) : négociez un échéancier à cheval sur deux années civiles.",
          "Petits travaux : groupez-les au contraire sur une même année pour faire basculer le comparatif micro / réel.",
        ],
        pourAllerPlusLoin:
          "Seuls comptent les travaux d'entretien, de réparation et d'amélioration — jamais la construction ou l'agrandissement. Sur un parking : étanchéité, porte de box, électricité, reprise de sol. Et l'imputation suppose de louer encore 3 ans après.",
      };

    case "option-tva-recuperation":
      return {
        enClair:
          "La franchise de TVA vous simplifie la vie, mais elle a un coût invisible : la TVA payée sur vos achats (parking neuf, gros travaux) est perdue. Y renoncer volontairement permet de la récupérer. Réservé aux situations où l'enjeu est significatif.",
        exemple:
          "Parking neuf acheté 24 000 € TTC : 4 000 € de TVA récupérables en sortant de la franchise. En contrepartie, vos loyers deviennent TTC : un locataire particulier paie 20 % de plus (ou vous rognez votre marge), un locataire professionnel récupère lui-même cette TVA et ne sent rien.",
        concretement: [
          "Option par courrier au service des impôts des entreprises (renonciation à la franchise), effet au 1er du mois.",
          "Pesez sur la durée : TVA récupérée une fois contre TVA collectée sur les loyers pendant des années.",
          "Le cas idéal : parkings neufs loués à des entreprises (elles déduisent la TVA, personne ne la supporte).",
        ],
        pourAllerPlusLoin:
          "La TVA récupérée sur une immobilisation se régularise par vingtièmes sur 20 ans : revendre ou revenir en franchise avant ce terme oblige à en reverser une partie. C'est le levier le plus engageant de cette liste — à modéliser sérieusement, idéalement avec un professionnel, avant d'opter.",
      };

    /* ---- Leviers propres à l'appartement loué nu ---- */

    case "annexes-logement":
      return {
        enClair:
          "Si votre appartement a une cave ou un parking, la façon de les louer change leur fiscalité. Dans le même bail que le logement, ils disparaissent fiscalement dans celui-ci : mêmes loyers fonciers, aucune TVA. Loués séparément, ils reprennent leurs propres règles.",
        exemple:
          "Un T2 loué 700 €/mois avec sa cave : un seul bail, 700 € déclarés en revenus fonciers, rien de plus. La même cave louée 40 €/mois à un voisin : bail distinct, à suivre comme un bien à part.",
        concretement: [
          "Pour rattacher une annexe : un seul bail couvrant le logement et l'annexe, même locataire.",
          "Un parking loué avec le logement échappe aussi à la TVA (il suit l'habitation).",
          "Déclarez l'ensemble comme les revenus du logement, sans ventilation.",
        ],
        pourAllerPlusLoin:
          "Détacher une annexe pour la louer à un tiers augmente le rendement global, mais lui redonne sa fiscalité propre (un parking repasse dans le champ de la TVA, avec sa franchise). À arbitrer selon la demande locale.",
      };

    case "dpe-interdiction-location":
      return {
        enClair:
          "Depuis la loi Climat, les logements les plus énergivores sortent progressivement du marché locatif. Le DPE, noté de A (économe) à G (passoire), commande le droit de louer. G est déjà interdit, F et E le seront à leur tour. Et un logement F ou G a son loyer gelé.",
        exemple:
          bien.classe_dpe != null
            ? `Votre logement est classé ${bien.classe_dpe}. ${
                bien.classe_dpe === "G"
                  ? "Il est interdit à la location depuis 2025 : le louer vous expose."
                  : bien.classe_dpe === "F"
                    ? "Il sera interdit au 1er janvier 2028, et son loyer est déjà gelé."
                    : bien.classe_dpe === "E"
                      ? "Il sera interdit au 1er janvier 2034, mais son loyer n'est pas gelé."
                      : "Il est au-dessus des seuils : vous louez et révisez librement."
              }`
            : "Un appartement classé F ne peut plus voir son loyer augmenter depuis 2022, et deviendra illouable en 2028. Un même appartement classé C n'a aucune de ces contraintes.",
        concretement: [
          "Retrouvez la classe sur le DPE (valable 10 ans), obligatoire et annexé au bail.",
          "Classe F ou G : aucune hausse ni indexation de loyer possible tant que le bien reste une passoire.",
          "Anticipez la rénovation avant l'échéance de votre classe pour ne pas perdre le droit de louer.",
        ],
        pourAllerPlusLoin:
          "Le calendrier est décalé en outre-mer (G en 2028). À la vente d'un F/G en monopropriété, un audit énergétique est obligatoire en plus du DPE. Et sortir le bien de la classe passoire débloque le déficit foncier à 21 400 € (levier suivant).",
      };

    case "renovation-energetique-deficit":
      return {
        enClair:
          "Normalement, les travaux qui creusent un déficit foncier s'imputent sur votre revenu global à hauteur de 10 700 € par an. Pour une passoire thermique qu'on rénove jusqu'à la sortir de ce statut, ce plafond est DOUBLÉ à 21 400 €. L'obligation de rénover devient une opportunité fiscale.",
        exemple:
          "30 000 € de travaux qui font passer un logement de F à C : au lieu d'imputer 10 700 € sur votre revenu global, vous en imputez 21 400 € (le reste se reportant sur vos loyers). À TMI 30 %, c'est environ 3 200 € d'impôt rendus en plus, la même année.",
        concretement: [
          "Les travaux doivent faire passer le bien d'une classe E, F ou G à une classe A, B, C ou D (DPE avant/après à conserver).",
          "Dépenses à payer avant le 31 décembre 2027 (dispositif prolongé par la loi de finances 2026).",
          "Au régime réel uniquement ; conservez toutes les factures.",
        ],
        pourAllerPlusLoin:
          "Le surplus au-delà de 21 400 € reste reportable 10 ans sur les seuls revenus fonciers. Combiné à l'obligation de décence énergétique, ce levier fait de la rénovation d'une passoire l'un des rares cas où fiscalité et réglementation poussent dans le même sens.",
      };

    case "encadrement-loyers":
      return {
        enClair:
          "Dans les grandes villes en tension, on ne fixe pas son loyer librement : il existe un loyer maximum au m², fixé par arrêté. Le dépasser sans raison valable expose à devoir rembourser le trop-perçu et à une amende.",
        exemple:
          "Un T2 de 40 m² dans un secteur plafonné à 25 €/m² ne peut être loué plus de 1 000 € par mois hors charges. Le proposer à 1 200 € sans caractéristique exceptionnelle est illégal, même si le marché le permettrait.",
        concretement: [
          "Vérifiez le loyer de référence majoré de votre secteur sur le simulateur officiel de la commune (il varie par quartier, époque, nombre de pièces).",
          "Un « complément de loyer » est possible pour un vrai plus (terrasse, vue exceptionnelle), à justifier et mentionner au bail.",
          "Affichez le loyer de référence dans l'annonce et le bail : c'est obligatoire dans ces communes.",
        ],
        pourAllerPlusLoin:
          "L'encadrement (loi Elan puis 3DS) court jusqu'à fin novembre 2026 et sera vraisemblablement reconduit ; la liste des communes s'étend (Marseille, Annemasse attendues). À ne pas confondre avec le simple « encadrement de l'évolution » des loyers, plus large, applicable en zone tendue.",
      };

    case "irl-revision":
      return {
        enClair:
          "Votre loyer peut être augmenté une fois par an, mais seulement dans la limite d'un indice officiel (l'IRL, publié par l'INSEE) et seulement si le bail le prévoit. Point crucial : si vous oubliez une année, elle est perdue, on ne rattrape pas le passé au-delà d'un an.",
        exemple:
          "Loyer de 700 €, IRL en hausse de 2,5 % : vous pouvez passer à 717,50 €. Si vous oubliez de le faire à la date anniversaire et vous en apercevez 18 mois plus tard, vous ne récupérez pas les mois écoulés au-delà d'un an.",
        concretement: [
          "Vérifiez que le bail contient bien une clause de révision (sans elle, aucune hausse possible).",
          "Révisez à la date anniversaire, avec le dernier IRL connu à cette date.",
          "Mettez-vous un rappel annuel : c'est un gain récurrent souvent oublié.",
        ],
        pourAllerPlusLoin:
          "Pour les passoires F et G, la révision est totalement gelée jusqu'à rénovation. Et dans les zones d'encadrement, la hausse IRL ne peut pas porter le loyer au-delà du plafond de référence.",
      };

    case "regularisation-charges":
      return {
        enClair:
          "Quand le locataire paie des charges par avance chaque mois (les « provisions »), vous devez, une fois par an, comparer ces avances aux dépenses réelles et ajuster : lui rembourser le trop-perçu ou lui réclamer le complément. C'est une obligation, pas une option.",
        exemple:
          "50 €/mois de provisions, soit 600 € encaissés dans l'année, pour 720 € de charges réelles récupérables : vous réclamez 120 € au locataire. Sans régularisation, ces 120 € restent à votre charge.",
        concretement: [
          "Une fois par an, totalisez les charges récupérables réelles (décret de 1987) et comparez aux provisions encaissées.",
          "Tenez les justificatifs à disposition du locataire pendant 6 mois.",
          "Au réel, ne déduisez que la part NON récupérable : la part refacturée n'est pas une charge pour vous.",
        ],
        pourAllerPlusLoin:
          "La régularisation ne peut porter que sur les 3 dernières années. Une provision manifestement sous-évaluée année après année finit par vous coûter en trésorerie ; réévaluez-la à la hausse plutôt que d'accumuler des rattrapages douloureux pour le locataire.",
      };

    case "dispositif-defiscalisation":
      return {
        enClair:
          "Certains dispositifs (Pinel, Denormandie, Loc'Avantages) offrent une réduction d'impôt en échange d'un loyer plafonné et d'un locataire aux revenus limités, pour plusieurs années. L'avantage est réel, mais les règles sont strictes : les enfreindre, c'est devoir tout rembourser.",
        exemple:
          bien.dispositif_fiscal !== "aucun"
            ? "Vous avez déclaré un dispositif en cours : louer au-dessus du plafond réglementaire, ou à un locataire dont les revenus dépassent le seuil, suffit à faire perdre l'avantage acquis depuis le début, avec rappel d'impôt."
            : "Un investisseur en Denormandie qui, pour gagner un peu, loue 30 € au-dessus du plafond : il risque la reprise de plusieurs milliers d'euros de réduction. Le respect strict prime toujours sur l'optimisation du loyer.",
        concretement: [
          "Vérifiez chaque année que votre loyer reste sous le plafond du dispositif (révisé annuellement).",
          "Contrôlez les ressources du locataire à l'entrée, pièces justificatives à l'appui.",
          "Tenez le compte de votre durée d'engagement : la sortie anticipée reprend l'avantage.",
        ],
        pourAllerPlusLoin:
          "Le Pinel est clos aux nouveaux investissements depuis fin 2024 (les engagements en cours continuent). Denormandie et Loc'Avantages restent ouverts jusqu'à fin 2027. Ces dispositifs ne se cumulent pas entre eux sur un même bien, et leur réduction s'impute dans le plafonnement global des niches fiscales (10 000 €/an).",
      };

    case "tlv-logement-vacant":
      return {
        enClair:
          "Laisser un logement vide n'est pas neutre : dans les villes en tension, un bien inoccupé depuis un an est taxé, justement pour décourager la rétention. La vacance vous coûte alors deux fois, en loyers non perçus et en taxe.",
        exemple:
          "Un appartement vide depuis 14 mois en zone tendue, valeur locative 8 000 € : environ 1 360 € de taxe la première année (17 %), puis 34 % les suivantes. À quoi s'ajoutent les loyers perdus.",
        concretement: [
          "Un logement compte comme vacant s'il est inoccupé depuis au moins un an au 1er janvier et habitable en l'état.",
          "Relouez, ou documentez une vacance involontaire (recherche active de locataire, travaux lourds > 25 % de la valeur) qui exonère.",
          "Un logement meublé soumis à la taxe d'habitation n'est pas concerné.",
        ],
        pourAllerPlusLoin:
          "La TLV et la THLV fusionnent en une taxe unique (TVLH) à compter de 2027, et les communes en zone tendue pourront majorer les taux. Autant reluer sans tarder un bien entre deux locataires.",
      };

    case "gli-securisation":
      return {
        enClair:
          "Se prémunir contre un locataire qui ne paie plus, c'est possible de deux façons : une assurance (la GLI), qui a un coût mais se déduit, ou Visale, une caution publique gratuite. Le bon choix dépend de votre situation, mais ne rien prévoir est le vrai risque.",
        exemple:
          "Pour un loyer de 700 €, une GLI à 3 % coûte environ 250 €/an, déductibles au réel : nets d'impôt à TMI 30 %, ~175 €. En face, un impayé de plusieurs mois plus une procédure se chiffrent vite en milliers d'euros.",
        concretement: [
          "GLI : vérifiez les conditions d'éligibilité du locataire (taux d'effort, CDI souvent exigé) avant de signer le bail.",
          "La GLI ne se cumule pas avec une caution d'une personne physique (sauf locataire étudiant ou apprenti) : choisissez l'une ou l'autre.",
          "Visale (Action Logement) : caution gratuite, à demander par le locataire avant l'entrée.",
        ],
        pourAllerPlusLoin:
          "La GLI n'est déductible qu'au régime réel ; au micro-foncier, son coût est absorbé dans l'abattement forfaitaire. Un point de plus à verser au dossier micro vs réel quand vous sécurisez un bien à risque.",
      };

    case "statut-bailleur-prive": {
      const prix = bien.prix_achat;
      const exemplePerso =
        prix != null && prix > 0
          ? `Votre bien : sur ${EUROS(prix)}, la base amortissable est de ${EUROS(
              prix * 0.8
            )} (80 %). En neuf à loyer intermédiaire (3,5 %/an), l'amortissement vaut ${EUROS(
              Math.min(prix * 0.8 * 0.035, 8_000)
            )} par an (plafond 8 000 €)${
              c.tmi != null
                ? `, soit environ ${EUROS(
                    Math.min(prix * 0.8 * 0.035, 8_000) * (c.tmi + 0.172)
                  )} d'impôt et prélèvements sociaux en moins`
                : ""
            }. En très social (5,5 %), le plafond monte à 12 000 €.`
          : "Un appartement neuf de 200 000 € : base amortissable 160 000 €. À loyer intermédiaire (3,5 %/an), 5 600 € se déduisent chaque année de vos revenus fonciers ; à TMI 30 %, c'est environ 2 640 € d'impôt et prélèvements sociaux en moins par an.";
      return {
        enClair:
          "Grande nouveauté 2026 : pour la première fois, la location vide permet d'amortir le logement, c'est-à-dire de déduire chaque année une fraction de son prix d'achat de vos loyers imposables, comme le font les loueurs en meublé. En échange, vous louez sous le prix du marché, à des locataires sous plafonds de ressources, pendant au moins 9 ans.",
        exemple: exemplePerso,
        concretement: [
          "Vérifiez les conditions : achat entre le 21/02/2026 et le 31/12/2028, immeuble collectif, classe DPE A ou B (neuf, ou ancien avec travaux d'au moins 30 % du prix).",
          "Choisissez le niveau de loyer (intermédiaire, social, très social) : plus le loyer est bas, plus l'amortissement et son plafond sont élevés.",
          "Passez au régime réel (obligatoire avec ce statut) et déclarez l'engagement de location de 9 ans.",
          "Dans l'app : sélectionnez « Statut du bailleur privé » comme dispositif du bien, puis précisez niveau de loyer et neuf/réhabilité pour un chiffrage exact.",
        ],
        pourAllerPlusLoin:
          "À la revente, les amortissements déduits sont réintégrés dans le calcul de la plus-value (comme en LMNP depuis 2025) : l'avantage annuel se rembourse en partie à la sortie, sauf détention longue où les abattements (22/30 ans) gomment la plus-value. L'articulation avec le déficit foncier n'est pas encore tranchée par la doctrine : l'app retient l'hypothèse prudente (l'amortissement ne crée pas de déficit). Aucun décret n'est attendu, les paramètres sont dans l'art. 47 de la LF 2026.",
      };
    }

    default:
      return null;
  }
}

/**
 * Pédagogie du meublé (LMNP, BIC). Contenu à deux niveaux, exemples chiffrés
 * sur la ComparaisonBic quand elle est applicable. Sources : docs/fiscalite-meuble.md.
 */
export function pedagogiePourLevierMeuble(
  slug: string,
  ctx: { bien: Bien; comparaison: ComparaisonBic }
): ContenuPedagogique | null {
  const { bien, comparaison: c } = ctx;
  const detention = bien.date_achat ? anneesEntre(bien.date_achat) : null;

  switch (slug) {
    case "choix-micro-bic-vs-reel":
      return {
        enClair:
          "En meublé, vous n'êtes pas dans les revenus fonciers mais dans les BIC. Deux régimes : le micro-BIC, qui retire forfaitairement 50 % (30 % en tourisme non classé) de vos loyers ; le réel, qui déduit vos vraies charges ET l'usure du bien et des meubles (l'amortissement). Dès qu'on amortit, le réel gagne presque toujours.",
        exemple: c.applicable
          ? `Vos ${EUROS(c.recettes)} de recettes : au micro-BIC, imposé sur ${EUROS(
              c.micro.assiette
            )} ; au réel, sur ${EUROS(c.reel.assiette)} après charges et amortissements.${
              c.economieAnnuelle != null && c.economieAnnuelle > 0
                ? ` Écart : environ ${EUROS(c.economieAnnuelle)} d'impôt par an.`
                : ""
            }`
          : "Un studio meublé loué 9 600 €/an : au micro-BIC (50 %), imposé sur 4 800 €. Au réel, l'amortissement de l'appartement et des meubles ramène souvent le résultat imposable à zéro pendant des années.",
        concretement: [
          "Regardez le comparateur ci-dessus : il calcule les deux régimes sur vos montants.",
          "Le micro-BIC est automatique tant que vous êtes sous le plafond ; le réel se choisit en déposant une liasse 2031/2033, en général avec un expert-comptable.",
          "Comparez l'impôt économisé au réel au coût de la comptabilité (lui-même déductible).",
        ],
        pourAllerPlusLoin:
          "L'option pour le réel BIC est reconductible tacitement et se dénonce ; elle n'a pas l'engagement de 3 ans du foncier. Attention : les amortissements déduits au réel seront réintégrés au calcul de la plus-value à la revente (réforme 2025).",
      };

    case "amortissement-lmnp":
      return {
        enClair:
          "Un bien et des meubles s'usent. Le fisc vous laisse déduire chaque année une part de leur valeur, comme une charge, sans que vous ayez rien à débourser : c'est l'amortissement. C'est ce qui rend le meublé au réel si efficace : il gomme le loyer imposable.",
        exemple:
          c.applicable && c.detailReel.amortTheorique > 0
            ? `Sur votre bien : environ ${EUROS(
                c.detailReel.amortImmeuble
              )} d'immeuble (hors terrain) + ${EUROS(
                c.detailReel.amortMobilier
              )} de mobilier par an, soit ${EUROS(
                c.detailReel.amortTheorique
              )} d'amortissement théorique. Il ramène votre résultat imposable à ${EUROS(
                c.detailReel.resultat
              )}.`
            : "Un appartement à 200 000 € (dont 15 % de terrain non amortissable) amorti sur 30 ans, plus 15 000 € de meubles sur 7 ans : environ 8 200 €/an d'amortissement, souvent de quoi effacer le loyer imposable.",
        concretement: [
          "Renseignez la valeur du mobilier et, si vous la connaissez, la part du terrain (défaut 15 %).",
          "L'amortissement se calcule par composants dans une vraie compta ; l'app en donne une estimation simplifiée.",
          "Règle d'or : un amortissement ne peut jamais créer de déficit. Ce qui n'est pas utilisé une année est reporté sans limite de durée.",
        ],
        pourAllerPlusLoin:
          "Le déficit BIC ne peut venir que des charges (pas de l'amortissement), et il ne s'impute pas sur votre revenu global : il se reporte 10 ans sur vos seuls revenus meublés. C'est une différence majeure avec le déficit foncier de la location nue.",
      };

    case "seuil-micro-bic":
      return {
        enClair:
          "Le micro-BIC est réservé aux recettes modestes. Au-dessus d'un plafond, vous basculez obligatoirement au régime réel. Le plafond et l'abattement dépendent du type de meublé.",
        exemple: `Votre cas : plafond de ${EUROS(
          c.plafondMicro
        )} avec un abattement de ${Math.round(
          c.abattementMicro * 100
        )} %.${
          c.applicable ? ` Vous encaissez ${EUROS(c.recettes)}.` : ""
        } Longue durée et tourisme classé : 77 700 € / 50 %. Tourisme non classé : 15 000 € / 30 %.`,
        concretement: [
          "Le seuil s'apprécie sur l'ensemble de vos locations meublées, pas seulement ce bien.",
          "Classer un meublé de tourisme (démarche auprès d'un organisme agréé) fait passer le plafond de 15 000 à 77 700 € et l'abattement de 30 à 50 %.",
          "Au-delà du plafond deux années de suite, le réel devient obligatoire.",
        ],
        pourAllerPlusLoin:
          "La loi Le Meur (nov. 2024) a durci le régime des meublés de tourisme non classés (15 000 € / 30 %) pour rééquilibrer avec la location longue durée. Le classement redevient un vrai levier fiscal.",
      };

    case "cfe-meuble":
      return {
        enClair:
          "Louer en meublé est considéré comme une activité commerciale. Vous devez donc payer la CFE, un impôt local des entreprises, même sans local professionnel. C'est une différence nette avec la location nue, qui n'en paie pas.",
        exemple:
          "La CFE dépend d'une base minimum fixée par la commune, souvent quelques centaines d'euros par an. Au régime réel, elle est déductible de vos recettes.",
        concretement: [
          "La première année, déclarez le début d'activité (formulaire 1447-C) auprès du service des impôts des entreprises.",
          "Vérifiez l'exonération : recettes annuelles inférieures ou égales à 5 000 € = pas de cotisation minimum.",
          "Gardez l'avis de CFE : c'est une charge à reporter dans votre comptabilité au réel.",
        ],
        pourAllerPlusLoin:
          "Certaines locations sont exonérées (une partie de la résidence principale louée meublée, sous conditions). La CFE de la première année est calculée sur une base réduite.",
      };

    case "plus-value-15k":
      return {
        enClair:
          "Si vous revendez pour un petit prix, la plus-value est totalement exonérée. Le seuil est de 15 000 € par cession et par vendeur : rare pour un logement, mais possible en indivision sur un petit bien.",
        exemple:
          bien.prix_achat != null && bien.prix_achat <= 15_000
            ? `Votre prix d'entrée (${EUROS(
                bien.prix_achat
              )}) est déjà sous le seuil : si vous revendez sous 15 000 €, aucune plus-value imposable.`
            : "Deux indivisaires à parts égales vendant un bien 28 000 € : chacun cède pour 14 000 €, sous le seuil — plus-value exonérée pour les deux.",
        concretement: [
          "Le seuil s'apprécie sur le prix de cession, pas sur la plus-value.",
          "En indivision, il joue par quote-part de chaque cédant.",
          "Au-delà, ce sont les abattements pour durée de détention qui réduisent l'impôt.",
        ],
        pourAllerPlusLoin:
          "En meublé, même sous ce seuil, gardez en tête que la réintégration des amortissements (réforme 2025) ne s'applique qu'aux plus-values imposables : une cession exonérée n'est pas concernée.",
      };

    case "abattements-detention":
      return {
        enClair:
          "Plus vous gardez longtemps, moins vous payez d'impôt sur la plus-value. L'exonération d'impôt sur le revenu arrive à 22 ans de détention, celle des prélèvements sociaux à 30 ans. La plus-value du meublé LMNP suit ce régime des particuliers.",
        exemple:
          detention != null
            ? `Détenu depuis ${detention} an${
                detention > 1 ? "s" : ""
              } : exonération d'impôt dans ${Math.max(
                0,
                22 - detention
              )} ans, de prélèvements sociaux dans ${Math.max(0, 30 - detention)} ans.`
            : "À 22 ans, plus d'impôt sur le revenu sur la plus-value ; à 30 ans, plus rien du tout, prélèvements sociaux compris.",
        concretement: [
          "Renseignez la date d'acquisition pour suivre vos deux compteurs (22 et 30 ans).",
          "Visualisez-les avant toute décision de revente : attendre quelques mois peut changer l'impôt.",
        ],
        pourAllerPlusLoin:
          "Attention au piège du meublé : depuis 2025, la plus-value réintègre les amortissements déduits. Les abattements pour durée de détention s'appliquent, mais sur une plus-value de départ plus élevée.",
      };

    case "frais-comptabilite":
      return {
        enClair:
          "Au régime réel, tenir une comptabilité est obligatoire. La bonne nouvelle : le coût de l'expert-comptable est déductible, et l'État accorde même une réduction d'impôt si vous adhérez à un organisme de gestion agréé.",
        exemple:
          "Un expert-comptable spécialisé LMNP coûte souvent 300 à 700 €/an. Déductible au réel, et une partie peut ouvrir une réduction d'impôt via un OGA, sous conditions de revenus.",
        concretement: [
          "Comparez ce coût à l'impôt que le réel vous fait économiser (grâce aux amortissements) : le solde est presque toujours positif dès qu'il y a du crédit et des meubles.",
          "Adhérez à un organisme de gestion agréé (OGA) dans les délais pour la réduction d'impôt frais de comptabilité.",
        ],
        pourAllerPlusLoin:
          "La réduction d'impôt pour frais de comptabilité et d'adhésion à un OGA est plafonnée et réservée aux contribuables dont les recettes n'excèdent pas les limites du micro : un cas fréquent en LMNP débutant.",
      };

    case "dpe-interdiction-location":
      return {
        enClair:
          "Le meublé reste un logement d'habitation : il est soumis au même calendrier d'interdiction des passoires thermiques que la location nue. G interdit depuis 2025, F en 2028, E en 2034, avec gel du loyer pour les F et G.",
        exemple:
          bien.classe_dpe != null
            ? `Votre logement est classé ${bien.classe_dpe}.`
            : "Un meublé classé F ne pourra plus être remis en location à partir de 2028 sans rénovation, et son loyer est déjà gelé.",
        concretement: [
          "Renseignez la classe DPE pour savoir où vous en êtes du calendrier.",
          "Un logement F ou G ne peut pas augmenter son loyer, même à la relocation.",
          "Planifiez la rénovation avant l'échéance pour ne pas perdre le droit de louer.",
        ],
        pourAllerPlusLoin:
          "Contrairement à la location nue, le déficit de rénovation en meublé ne s'impute pas sur le revenu global : les travaux se déduisent des BIC (ou s'amortissent). Le levier « déficit foncier énergie 21 400 € » ne concerne donc pas le meublé.",
      };

    case "encadrement-loyers":
      return {
        enClair:
          "Dans certaines grandes villes, le loyer est plafonné. Les meublés ont leur propre grille (loyer de référence majoré), un peu plus élevée que le nu pour tenir compte de l'ameublement.",
        exemple:
          bien.loyer_mensuel != null &&
          bien.surface_m2 != null &&
          bien.surface_m2 > 0
            ? `Votre loyer est de ${(
                bien.loyer_mensuel / bien.surface_m2
              ).toLocaleString("fr-FR", {
                maximumFractionDigits: 1,
              })} €/m². Comparez-le au plafond meublé de votre secteur.`
            : "Le plafond s'exprime en €/m² selon le secteur, l'époque de construction et le nombre de pièces.",
        concretement: [
          "Vérifiez si votre commune est en zone d'encadrement (la liste s'étend).",
          "Utilisez le simulateur officiel de la commune, en choisissant bien la grille meublée.",
          "Un complément de loyer reste possible pour des caractéristiques exceptionnelles, encadré et justifiable.",
        ],
        pourAllerPlusLoin:
          "Un dépassement non justifié expose à une mise en demeure et à la restitution du trop-perçu. L'encadrement se cumule avec le gel des loyers des passoires F/G : dans ce cas, aucune hausse n'est possible.",
      };

    case "plus-value-lmnp-2025":
      return {
        enClair:
          "C'est LE piège du meublé au réel. Chaque année, l'amortissement réduit votre impôt. Mais depuis 2025, à la revente, ces amortissements sont « rendus » : ils viennent gonfler la plus-value imposable. L'avantage n'est donc pas gratuit, il est en partie différé.",
        exemple:
          "Un bien acheté 200 000 €, amorti de 40 000 € sur la durée de détention : à la revente, le prix d'acquisition retenu tombe à 160 000 €. La plus-value imposable augmente d'autant, avant abattements pour durée de détention.",
        concretement: [
          "Anticipez : si vous prévoyez de revendre à moyen terme, chiffrez le coût de sortie, pas seulement le gain annuel.",
          "Les abattements pour durée de détention (22/30 ans) s'appliquent toujours, sur cette plus-value majorée.",
          "Vérifiez l'exception : les biens en résidences-services (étudiantes, seniors, handicap) ne sont pas concernés par la réintégration.",
        ],
        pourAllerPlusLoin:
          "La réintégration ne vise pas les amortissements correspondant à des travaux déjà pris en compte au titre du prix de revient (pour éviter une double peine). Le simulateur de revente de l'app applique cette réintégration en meublé, avec les hypothèses affichées.",
      };

    case "bascule-lmp":
      return {
        enClair:
          "Tant que vos recettes meublées restent modestes, vous êtes non professionnel (LMNP), le régime simple. Au-delà, vous pouvez devenir professionnel (LMP), avec des règles et des cotisations très différentes, parfois défavorables.",
        exemple: c.lmpAlerte
          ? `Vos recettes meublées (${EUROS(
              c.recettes
            )}) dépassent 23 000 € : vérifiez la seconde condition (dépasser la moitié des revenus professionnels du foyer) pour savoir si vous basculez en LMP.`
          : "La bascule en LMP suppose plus de 23 000 € de recettes meublées ET qu'elles dépassent la moitié des revenus professionnels du foyer. Les deux conditions doivent être réunies.",
        concretement: [
          "Surveillez vos recettes meublées totales, tous biens confondus.",
          "En LMP : cotisations sociales SSI (≈ 30-40 %) au lieu des prélèvements sociaux de 17,2 %, mais déficits imputables sur le revenu global et plus-value professionnelle.",
          "Une baisse de vos autres revenus (retraite, chômage) peut vous faire basculer en LMP sans changer vos loyers : à surveiller chaque année.",
        ],
        pourAllerPlusLoin:
          "Le statut LMP peut, dans certains cas, exonérer les biens d'IFI (biens professionnels) et la plus-value après 5 ans d'activité (art. 151 septies). Ce module détecte le franchissement du seuil mais ne calcule pas le régime LMP.",
      };

    case "csg-deductible":
      return {
        enClair:
          "Sur un résultat imposable positif, une partie de la CSG que vous payez (6,8 %) se déduit de votre revenu de l'année suivante. En meublé, c'est souvent sans effet : les amortissements ramènent le résultat à zéro, donc pas de CSG à déduire.",
        exemple:
          c.applicable && c.reel.assiette > 0
            ? `Votre résultat réel imposable est de ${EUROS(
                c.reel.assiette
              )} : environ ${EUROS(
                c.reel.assiette * 0.068
              )} de CSG déductibles l'an prochain.`
            : "Si vos amortissements effacent le résultat, l'impôt est nul et il n'y a pas de CSG à récupérer : l'avantage est déjà dans l'amortissement.",
        concretement: [
          "Ce levier ne joue qu'au réel, et seulement si le résultat après amortissements reste positif.",
          "La déduction est automatique via la ligne pré-remplie de votre déclaration l'année suivante.",
        ],
        pourAllerPlusLoin:
          "Un résultat positif malgré les amortissements signale un bien peu endetté ou fortement rentable : c'est justement là que la CSG déductible commence à compter. Sur les premières années d'un achat à crédit, elle est souvent nulle.",
      };

    default:
      return null;
  }
}
