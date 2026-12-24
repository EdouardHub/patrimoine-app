import Link from "next/link";

/*
  Les guides publics : rédigés depuis le référentiel sourcé
  (docs/fiscalite-parking.md), ton factuel, zéro promesse.
  Chaque guide = sections ancrées + sources + maillage interne.
  La mise en forme vient de .redaction (globals.css).
*/

export interface SectionGuide {
  id: string;
  titre: string;
  contenu: React.ReactNode;
}

export interface CategorieGuide {
  slug: string;
  nom: string;
  description: string;
}

/** Les catégories suivent les types de biens couverts par l'app. */
export const CATEGORIES: CategorieGuide[] = [
  {
    slug: "parking",
    nom: "Parking",
    description:
      "Fiscalité, déclaration, revente et bail d'une place de stationnement.",
  },
  {
    slug: "garage-box",
    nom: "Garage & box",
    description:
      "Les règles propres aux locaux fermés : TVA selon l'usage, bail de stockage, frontière du self-storage.",
  },
  {
    slug: "appartement",
    nom: "Appartement",
    description:
      "Louer vide : fiscalité foncière, bail loi 1989, DPE et interdictions, encadrement des loyers.",
  },
  {
    slug: "meuble",
    nom: "Location meublée (LMNP)",
    description:
      "Le régime BIC du meublé : micro-BIC ou réel, amortissements, plus-value LMNP après la réforme 2025.",
  },
];

export interface Guide {
  slug: string;
  categorie: string;
  titre: string;
  titreCourt: string;
  description: string;
  majLe: string;
  sections: SectionGuide[];
}

function P({ children }: { children: React.ReactNode }) {
  return <p>{children}</p>;
}

function Liste({ items }: { items: React.ReactNode[] }) {
  return (
    <ul>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function Source({ children }: { children: React.ReactNode }) {
  return (
    <p className="source">Source : {children}</p>
  );
}

function LienInterne({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href}>{children}</Link>
  );
}

export const GUIDES: Guide[] = [
  {
    slug: "fiscalite-parking-2026",
    categorie: "parking",
    titre: "La fiscalité d'une place de parking en location : le guide 2026",
    titreCourt: "Fiscalité du parking 2026",
    description:
      "Impôt sur les loyers, TVA, CFE, taxe foncière, revente : tout ce qu'un propriétaire de parking doit savoir, règles 2026 sourcées.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "ce-que-vous-payez",
        titre: "Ce que vous payez sur les loyers d'un parking",
        contenu: (
          <>
            <P>
              Les loyers d&apos;un parking loué nu (sans service) sont des{" "}
              <strong>revenus fonciers</strong>, comme ceux d&apos;un
              appartement loué vide. Ils supportent deux prélèvements : votre
              impôt sur le revenu, au taux de votre tranche marginale (0, 11,
              30, 41 ou 45 %), et les prélèvements sociaux, au taux fixe de
              17,2 %.
            </P>
            <P>
              Ce qui est imposé n&apos;est pas le loyer brut : selon votre
              régime (micro-foncier ou réel), un abattement forfaitaire de
              30 % ou vos charges réelles viennent d&apos;abord réduire la
              base. C&apos;est là que se joue l&apos;essentiel de
              l&apos;optimisation.
            </P>
            <Source>
              impots.gouv.fr, rubrique revenus fonciers ; art. 14 et suivants
              du CGI.
            </Source>
          </>
        ),
      },
      {
        id: "micro-ou-reel",
        titre: "Micro-foncier ou régime réel : le choix qui compte",
        contenu: (
          <>
            <P>
              Le <strong>micro-foncier</strong>{" "}
              s&apos;applique par défaut si
              les revenus fonciers de votre foyer restent sous 15 000 € par
              an : abattement forfaitaire de 30 %, aucune charge à détailler,
              une seule case à remplir. Le <strong>régime réel</strong>{" "}
              déduit vos charges réelles une à une (taxe foncière, intérêts
              d&apos;emprunt, assurances, copropriété, travaux) : plus de
              travail, mais souvent moins d&apos;impôt dès que vos charges
              dépassent 30 % des loyers, ce qui est fréquent avec un crédit.
            </P>
            <P>
              La comparaison mérite d&apos;être refaite chaque année : nous
              lui avons consacré{" "}
              <LienInterne href="/guides/parking/micro-foncier-ou-reel-parking">
                un guide complet avec exemples chiffrés
              </LienInterne>
              .
            </P>
          </>
        ),
      },
      {
        id: "tva",
        titre: "TVA : un faux problème pour presque tout le monde",
        contenu: (
          <>
            <P>
              Particularité méconnue : la location de parking est en principe{" "}
              <strong>soumise à la TVA</strong>{" "}
              (art. 261 D-2° du CGI),
              contrairement à la location d&apos;un logement. En pratique, la{" "}
              <strong>franchise en base</strong> dispense de la facturer tant
              que vos recettes annuelles de locations de parkings restent
              sous <strong>37 500 €</strong>{" "}
              (seuil 2026, la réforme à
              25 000 € ayant été abandonnée). À 85 € par mois de loyer, il
              faudrait plus de 36 parkings pour l&apos;atteindre.
            </P>
            <P>
              Exception dans l&apos;autre sens : un parking loué{" "}
              <strong>avec un logement</strong>{" "}
              (même bail, même locataire)
              suit l&apos;exonération du logement et ne compte pas dans le
              seuil.
            </P>
            <Source>
              BOFiP, TVA et locations immobilières (BOI-TVA-CHAMP) ;
              economie.gouv.fr, franchise en base.
            </Source>
          </>
        ),
      },
      {
        id: "cfe",
        titre: "CFE : hors champ si vous louez nu, longue durée",
        contenu: (
          <>
            <P>
              La cotisation foncière des entreprises vise les activités
              professionnelles. Louer un ou plusieurs parkings nus, en longue
              durée et sans services (lavage, carburant, gardiennage), relève
              de la <strong>gestion de patrimoine privé</strong>{" "}
              : pas de
              CFE. Elle ne devient un sujet qu&apos;en cas de location de
              courte durée répétée, de services fournis, ou de recettes très
              importantes.
            </P>
            <Source>BOFiP, champ de la CFE (BOI-IF-CFE).</Source>
          </>
        ),
      },
      {
        id: "taxe-fonciere",
        titre: "Taxe foncière : toujours pour le propriétaire",
        contenu: (
          <>
            <P>
              La taxe foncière sur les propriétés bâties reste à votre charge
              (souvent 100 à 300 € par an pour une place selon la commune).
              Elle n&apos;est pas récupérable sur le locataire, mais elle est{" "}
              <strong>déductible au régime réel</strong>, ce qui pèse dans le
              choix de régime. Seule la taxe d&apos;enlèvement des ordures
              ménagères, rarement pertinente pour un parking, se refacture.
            </P>
          </>
        ),
      },
      {
        id: "revente",
        titre: "Et à la revente ?",
        contenu: (
          <>
            <P>
              La plus-value d&apos;un parking suit le régime immobilier
              classique, avec deux règles très favorables aux petites
              surfaces : une <strong>exonération totale</strong>{" "}
              si le prix
              de cession ne dépasse pas 15 000 €, et des abattements qui
              effacent l&apos;impôt après 22 ans de détention (30 ans pour
              les prélèvements sociaux). Le détail, avec exemples, est dans{" "}
              <LienInterne href="/guides/parking/revendre-parking-plus-value">
                notre guide de la revente
              </LienInterne>
              .
            </P>
          </>
        ),
      },
    ],
  },
  {
    slug: "micro-foncier-ou-reel-parking",
    categorie: "parking",
    titre:
      "Micro-foncier ou régime réel pour un parking : comment choisir en 2026",
    titreCourt: "Micro-foncier ou réel",
    description:
      "La règle des 30 %, un exemple chiffré complet, les pièges de l'engagement de 3 ans, le vrai atout du réel (le déficit foncier) et l'idée reçue sur la CSG déductible.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "les-deux-regimes",
        titre: "Les deux régimes en une minute",
        contenu: (
          <>
            <P>
              <em>
                Ce guide vaut à l&apos;identique pour un garage, un box ou un
                appartement loué nu : le choix micro-foncier / réel obéit aux
                mêmes règles.
              </em>
            </P>
            <P>
              <strong>Micro-foncier</strong>{" "}
              : accessible si l&apos;ensemble
              des revenus fonciers de votre foyer reste sous 15 000 € par an.
              L&apos;administration retire forfaitairement 30 % de vos
              loyers, vous êtes imposé sur les 70 % restants. Une case à
              remplir (4BE), aucune facture à garder.
            </P>
            <P>
              <strong>Régime réel</strong>{" "}
              : vous déclarez loyers et charges
              réelles sur le formulaire 2044. Tout ce qui est lié au bien se
              déduit : taxe foncière, intérêts d&apos;emprunt et assurance
              emprunteur, assurance propriétaire non occupant, part de
              copropriété non récupérable, frais de gestion, travaux
              d&apos;entretien, plus un forfait de 20 € par local.
            </P>
          </>
        ),
      },
      {
        id: "regle-des-30",
        titre: "La règle des 30 % : le seul arbitrage qui compte",
        contenu: (
          <>
            <P>
              Tout se résume à une question :{" "}
              <strong>
                vos charges réelles dépassent-elles 30 % de vos loyers ?
              </strong>{" "}
              Si oui, le réel gagne. Si non, le micro gagne. Un parking payé
              comptant avec peu de charges penche vers le micro ; un parking
              à crédit penche presque toujours vers le réel, les intérêts
              d&apos;emprunt faisant rapidement dépasser le seuil.
            </P>
            <P>
              Le sens de la comparaison ne dépend pas de votre tranche
              d&apos;imposition — seule l&apos;ampleur de l&apos;économie en
              dépend. Notre{" "}
              <LienInterne href="/simulateur">simulateur</LienInterne> fait
              le calcul avec vos montants en quelques secondes.
            </P>
          </>
        ),
      },
      {
        id: "exemple-chiffre",
        titre: "Un exemple chiffré complet",
        contenu: (
          <>
            <P>
              Un parking loué 85 € par mois, soit 1 020 € par an, financé à
              crédit, à TMI 30 % :
            </P>
            <Liste
              items={[
                <>
                  Charges réelles : taxe foncière 150 € + copropriété non
                  récupérable 120 € + assurance 60 € + intérêts
                  d&apos;emprunt 350 € + assurance emprunteur 40 € + forfait
                  20 € = <strong>740 €</strong>.
                </>,
                <>
                  Au micro : imposé sur 714 € (70 % de 1 020 €) →
                  impôt + prélèvements ≈ <strong>337 €</strong>.
                </>,
                <>
                  Au réel : imposé sur 280 € (1 020 − 740) →{" "}
                  <strong>132 €</strong>.
                </>,
                <>
                  Écart : <strong>environ 205 € par an</strong>, chaque
                  année, pour un formulaire de plus au printemps.
                </>,
              ]}
            />
            <Source>
              Calculs aux règles 2026 : abattement micro 30 %, prélèvements
              sociaux 17,2 %, notice du formulaire 2044.
            </Source>
          </>
        ),
      },
      {
        id: "les-pieges",
        titre: "Les deux pièges à connaître",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  <strong>L&apos;option engage 3 ans.</strong> Une fois passé
                  au réel, impossible de revenir au micro avant trois ans.
                  Si vos grosses charges sont ponctuelles (travaux une
                  année), faites le calcul sur trois ans, pas sur un.
                </>,
                <>
                  <strong>
                    Le choix vaut pour tout le foyer, pas bien par bien.
                  </strong>{" "}
                  L&apos;option couvre l&apos;ensemble de vos revenus
                  fonciers : si vous avez aussi un appartement loué nu, le
                  calcul doit intégrer tous les biens.
                </>,
              ]}
            />
          </>
        ),
      },
      {
        id: "bonus-du-reel",
        titre: "L'avantage du réel que les comparateurs oublient (et une idée reçue)",
        contenu: (
          <>
            <P>
              Le vrai atout du réel au-delà de la règle des 30 %, c&apos;est le{" "}
              <strong>déficit foncier</strong>{" "}
              : si vos charges dépassent vos
              loyers, la perte s&apos;impute sur vos autres revenus jusqu&apos;à
              10 700 € par an — précieux l&apos;année de gros travaux. À ne pas
              confondre avec la <strong>CSG déductible</strong>{" "}
              (6,8 points des
              17,2 % de prélèvements payés se déduisent de votre revenu imposable
              l&apos;année suivante) : celle-ci existe au{" "}
              <strong>micro-foncier comme au réel</strong>, sur l&apos;assiette
              imposable de chaque régime. Ce n&apos;est donc pas un avantage
              propre au réel, et l&apos;assiette micro (70 % des loyers) est
              souvent la plus grosse : la compter seulement au réel fausse la
              comparaison.
            </P>
            <Source>
              impots.gouv.fr : CSG déductible (art. 154 quinquies CGI) et
              déficit foncier (revenus fonciers).
            </Source>
          </>
        ),
      },
    ],
  },
  {
    slug: "declarer-loyers-parking",
    categorie: "parking",
    titre: "Déclarer les loyers d'un parking : 2042 ou 2044, pas à pas",
    titreCourt: "Déclarer ses loyers",
    description:
      "Où déclarer les loyers d'une place de parking, case par case : le micro-foncier sur la 2042, le régime réel sur la 2044, le calendrier et les erreurs fréquentes.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "ou-declarer",
        titre: "Où se déclarent les loyers d'un parking ?",
        contenu: (
          <>
            <P>
              <em>
                Ce guide vaut aussi pour un garage, un box ou un appartement
                loué nu : mêmes formulaires, mêmes cases.
              </em>
            </P>
            <P>
              Un parking loué nu produit des revenus fonciers, déclarés
              chaque printemps avec vos autres revenus. Deux chemins selon
              votre régime : au <strong>micro-foncier</strong>, une seule
              case de la déclaration principale (2042) ; au{" "}
              <strong>régime réel</strong>, l&apos;annexe 2044 détaille
              loyers et charges, et son résultat bascule automatiquement dans
              la 2042.
            </P>
            <P>
              Cas à part : un parking loué <strong>avec un logement</strong>{" "}
              (même bail) se déclare avec les loyers du logement, sans
              distinction. Et si vous fournissez des services (lavage,
              carburant), vous n&apos;êtes probablement plus en foncier mais
              en BIC : ce guide ne couvre pas ce cas.
            </P>
          </>
        ),
      },
      {
        id: "micro-pas-a-pas",
        titre: "Au micro-foncier : une case, deux minutes",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  Additionnez les loyers encaissés dans l&apos;année,{" "}
                  <strong>hors charges refacturées</strong> au locataire.
                </>,
                <>
                  Reportez le total en <strong>case 4BE</strong>{" "}
                  de la 2042
                  (« recettes brutes »). N&apos;appliquez pas vous-même
                  l&apos;abattement de 30 % : l&apos;administration s&apos;en
                  charge.
                </>,
                <>
                  C&apos;est tout. Aucun justificatif à joindre, aucune
                  charge à détailler.
                </>,
              ]}
            />
          </>
        ),
      },
      {
        id: "reel-pas-a-pas",
        titre: "Au régime réel : la 2044, lignes essentielles",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  <strong>Ligne 211</strong> : loyers bruts encaissés.
                </>,
                <>
                  <strong>Lignes 221 à 227</strong>{" "}
                  : vos charges — frais de
                  gestion et forfait de 20 € par local (221-222), primes
                  d&apos;assurance (223), travaux d&apos;entretien et
                  réparation (224), taxe foncière (227).
                </>,
                <>
                  <strong>Lignes 229-230</strong>{" "}
                  : provisions de copropriété
                  versées, puis régularisation de celles de l&apos;année
                  précédente.
                </>,
                <>
                  <strong>Ligne 250</strong>{" "}
                  : intérêts d&apos;emprunt et
                  assurance emprunteur (montants sur votre tableau
                  d&apos;amortissement).
                </>,
                <>
                  Le formulaire calcule le résultat : bénéfice imposable ou
                  déficit, reporté dans la 2042.
                </>,
              ]}
            />
            <Source>
              Notice du formulaire 2044, impots.gouv.fr. La première 2044
              déposée vaut option pour le réel, pour 3 ans.
            </Source>
          </>
        ),
      },
      {
        id: "calendrier",
        titre: "Le calendrier",
        contenu: (
          <>
            <P>
              La déclaration se fait en mai-juin (dates par département).
              L&apos;impôt correspondant est prélevé à la source via des
              acomptes mensuels ou trimestriels calculés sur la dernière
              déclaration : un changement de régime ou de loyers se répercute
              donc avec un an de décalage, sauf à moduler vos acomptes dans
              votre espace en ligne.
            </P>
          </>
        ),
      },
      {
        id: "erreurs-frequentes",
        titre: "Les erreurs les plus fréquentes",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  Déclarer les loyers <strong>charges comprises</strong> :
                  seules les recettes hors charges récupérables comptent.
                </>,
                <>
                  Appliquer soi-même l&apos;abattement de 30 % en 4BE (il
                  serait appliqué deux fois).
                </>,
                <>
                  Oublier le <strong>forfait de 20 €</strong>{" "}
                  par local et
                  l&apos;<strong>assurance emprunteur</strong> au réel.
                </>,
                <>
                  Déposer une 2044 « pour voir » : c&apos;est une option de 3
                  ans, pas un brouillon.
                </>,
              ]}
            />
          </>
        ),
      },
    ],
  },
  {
    slug: "revendre-parking-plus-value",
    categorie: "parking",
    titre: "Revendre un parking : plus-value, abattements et exonérations",
    titreCourt: "Revendre : la plus-value",
    description:
      "Le calcul exact de la plus-value d'un parking : exonération sous 15 000 €, abattements à 22 et 30 ans, forfaits de 7,5 % et 15 %, cas de la succession et de l'indivision.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "le-calcul",
        titre: "Comment se calcule la plus-value",
        contenu: (
          <>
            <P>
              <em>
                Ce guide vaut aussi pour un garage, un box ou un appartement
                locatif : la plus-value immobilière suit exactement les mêmes
                règles (la résidence principale, elle, est exonérée).
              </em>
            </P>
            <P>
              La plus-value brute est la différence entre le prix de vente et
              le <strong>prix de revient</strong>{" "}
              : prix d&apos;achat, majoré
              des frais d&apos;acquisition (montant réel ou forfait de
              7,5 % du prix, au choix le plus favorable) et, si vous détenez
              le bien depuis au moins 5 ans, d&apos;un{" "}
              <strong>forfait travaux de 15 %</strong>{" "}
              sans le moindre
              justificatif. Sur la plus-value nette, l&apos;impôt est de
              19 % et les prélèvements sociaux de 17,2 %, chacun réduit par
              ses propres abattements de durée.
            </P>
            <Source>
              service-public.fr, fiche F10864 (plus-value immobilière) ; CGI
              art. 150 U et suivants.
            </Source>
          </>
        ),
      },
      {
        id: "exoneration-15000",
        titre: "L'exonération magique des 15 000 €",
        contenu: (
          <>
            <P>
              Si le <strong>prix de cession</strong>{" "}
              ne dépasse pas
              15 000 €, la plus-value est totalement exonérée — impôt et
              prélèvements sociaux. C&apos;est la règle qui change tout pour
              les parkings : un bien acheté 8 000 € et revendu 14 500 €
              dégage 6 500 € nets d&apos;impôt, quelle que soit la durée de
              détention. Le seuil s&apos;apprécie <strong>par vente</strong>{" "}
              (deux parkings vendus séparément = deux seuils) et, en
              indivision, <strong>par indivisaire</strong> sur sa quote-part.
            </P>
            <P>
              Attention : ce n&apos;est pas une franchise. Vendu 15 500 €,
              le bien redevient imposable sur toute sa plus-value.
            </P>
          </>
        ),
      },
      {
        id: "abattements",
        titre: "Les abattements : 22 ans pour l'impôt, 30 pour le social",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  <strong>Impôt (19 %)</strong> : abattement de 6 % par an de
                  la 6e à la 21e année, 4 % la 22e —{" "}
                  <strong>exonération totale après 22 ans</strong>.
                </>,
                <>
                  <strong>Prélèvements sociaux (17,2 %)</strong> : 1,65 % par
                  an de la 6e à la 21e année, 1,60 % la 22e, puis 9 % par an
                  — <strong>exonération après 30 ans</strong>.
                </>,
                <>
                  Conséquence pratique : les abattements sociaux restent
                  faibles jusqu&apos;à 22 ans (28 %), puis accélèrent
                  brutalement. Vendre juste après un anniversaire
                  d&apos;acquisition peut valoir des centaines d&apos;euros.
                </>,
              ]}
            />
          </>
        ),
      },
      {
        id: "cas-particuliers",
        titre: "Succession, donation, indivision",
        contenu: (
          <>
            <P>
              Un parking <strong>reçu par succession ou donation</strong>{" "}
              prend comme prix de revient la valeur déclarée lors de la
              transmission (majorée des frais d&apos;acte réels — le forfait
              de 7,5 % ne s&apos;applique qu&apos;aux achats). C&apos;est ce
              qui rend la <strong>donation avant cession</strong> si
              efficace : donner le bien à un enfant qui le revend aussitôt
              purge la plus-value accumulée, à condition que la donation soit
              réelle et précède tout engagement de vente.
            </P>
            <P>
              Pour chiffrer votre cas précis, la simulation « Garder ou
              revendre » de l&apos;application applique ces règles à vos
              données, année par année.
            </P>
            <Source>
              BOFiP, prix d&apos;acquisition à titre gratuit
              (BOI-RFPI-PVI-20-10-20-10) ; abus de droit : art. L64 du LPF.
            </Source>
          </>
        ),
      },
    ],
  },
  {
    slug: "louer-parking-bail-charges",
    categorie: "parking",
    titre: "Louer une place de parking : bail, dépôt de garantie et charges",
    titreCourt: "Louer : bail et charges",
    description:
      "Le bail d'un parking loué seul est libre (Code civil) : ce qu'il faut y écrire, dépôt de garantie, préavis, charges récupérables et cas de la copropriété.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "bail-libre",
        titre: "Un bail libre, et c'est une chance",
        contenu: (
          <>
            <P>
              Un parking loué <strong>indépendamment d&apos;un logement</strong>{" "}
              ne relève pas de la loi de 1989 sur les baux
              d&apos;habitation, mais du <strong>Code civil</strong>{" "}
              :
              durée, loyer, préavis, dépôt de garantie, résiliation — tout
              est contractuel. Vous pouvez augmenter le loyer comme convenu
              au bail, récupérer la place rapidement, louer au mois. Cette
              liberté est l&apos;un des grands atouts de
              l&apos;investissement en parking… à condition d&apos;écrire un
              bail complet.
            </P>
            <P>
              À l&apos;inverse, un parking loué <strong>avec</strong>{" "}
              un
              logement suit le bail d&apos;habitation du logement : mêmes
              règles, même préavis, même encadrement.
            </P>
          </>
        ),
      },
      {
        id: "contenu-du-bail",
        titre: "Ce que le bail doit contenir",
        contenu: (
          <>
            <Liste
              items={[
                "Identité des parties et description précise de l'emplacement (numéro, niveau, adresse).",
                "Loyer, périodicité, mode de paiement et clause de révision (indice choisi librement).",
                "Durée (déterminée ou indéterminée) et préavis de résiliation pour chaque partie.",
                "Dépôt de garantie (librement fixé, un à deux mois de loyer en pratique).",
                "Charges récupérables prévues explicitement, et usage autorisé (stationnement uniquement).",
                "État des risques (ERP) en annexe, si le bien est dans une zone à risques.",
              ]}
            />
            <P>
              Un écrit en deux exemplaires n&apos;est pas obligatoire mais
              indispensable en pratique : sans bail écrit, c&apos;est votre
              parole contre celle du locataire.
            </P>
          </>
        ),
      },
      {
        id: "charges-recuperables",
        titre: "Charges récupérables : à prévoir au bail",
        contenu: (
          <>
            <P>
              En copropriété, une partie des charges que vous payez
              (entretien des parties communes, électricité du parking) peut
              être <strong>refacturée au locataire</strong> — mais seulement
              si le bail le prévoit. La liste du décret du 26 août 1987 sert
              de référence. Bien ventiler sert deux fois : les charges sont
              remboursées, et la déclaration est juste, puisque seule la
              part <strong>non récupérable</strong> est déductible au régime
              réel.
            </P>
          </>
        ),
      },
      {
        id: "impayes-et-fin",
        titre: "Impayés et fin de bail",
        contenu: (
          <>
            <P>
              Le régime du Code civil joue aussi en cas d&apos;impayé : pas
              de trêve hivernale ni de procédure d&apos;expulsion
              d&apos;habitation pour un parking loué seul. Une mise en
              demeure puis, au besoin, une procédure simple suffisent
              généralement. Prévoyez tout de même une clause résolutoire au
              bail : elle accélère nettement les choses.
            </P>
            <P>
              Pour mesurer ce qu&apos;un parking peut rapporter avant de vous
              lancer, notre{" "}
              <LienInterne href="/simulateur">
                simulateur de rentabilité
              </LienInterne>{" "}
              intègre loyer, charges et fiscalité.
            </P>
            <Source>
              Code civil, art. 1713 et suivants (louage de choses) ;
              service-public.fr, location de garage ou de parking.
            </Source>
          </>
        ),
      },
    ],
  },

  /* ==================== Catégorie garage & box ==================== */
  {
    slug: "fiscalite-garage-box-2026",
    categorie: "garage-box",
    titre: "La fiscalité d'un garage ou d'un box en location : le guide 2026",
    titreCourt: "Fiscalité du garage/box 2026",
    description:
      "Un garage ou box loué suit la fiscalité du parking, à une exception près qui change tout : la TVA dépend de l'usage, stationnement ou stockage. Le guide complet, règles 2026 sourcées.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "socle-commun",
        titre: "Le socle : la même fiscalité qu'un parking",
        contenu: (
          <>
            <P>
              Loué nu et sans services, un garage ou un box produit des{" "}
              <strong>revenus fonciers</strong>, exactement comme une place de
              parking : impôt sur le revenu à votre tranche marginale +
              prélèvements sociaux de 17,2 %, avec le choix entre{" "}
              <strong>micro-foncier</strong> (abattement forfaitaire de 30 %
              si les revenus fonciers du foyer restent sous 15 000 €) et{" "}
              <strong>régime réel</strong> (déduction des charges réelles,
              engagement de 3 ans). Le raisonnement complet est dans{" "}
              <LienInterne href="/guides/parking/micro-foncier-ou-reel-parking">
                notre guide micro-foncier ou réel
              </LienInterne>
              , valable à l&apos;identique.
            </P>
            <P>
              Le réel est souvent pertinent pour un box : porte motorisée,
              serrurerie, étanchéité, les travaux d&apos;entretien sont plus
              fréquents que sur une simple place et se déduisent tous.
            </P>
            <Source>
              impots.gouv.fr, revenus fonciers ; notice du formulaire 2044.
            </Source>
          </>
        ),
      },
      {
        id: "tva-usage",
        titre: "TVA : tout dépend de ce qu'on y range",
        contenu: (
          <>
            <P>
              C&apos;est LA règle propre aux garages et box, presque toujours
              ignorée. Loué pour <strong>stationner un véhicule</strong>, le
              box est un emplacement de stationnement : location{" "}
              <strong>dans le champ de la TVA</strong> (art. 261 D-2° du
              CGI), couverte en pratique par la franchise en base tant que
              vos recettes de stationnement restent sous 37 500 € par an.
              Loué <strong>nu comme garde-meubles</strong>, le même box
              devient une location de local nu :{" "}
              <strong>exonérée de TVA par nature</strong>, sans seuil, sans
              démarche.
            </P>
            <Liste
              items={[
                <>
                  Deux box identiques, deux régimes : celui de
                  l&apos;automobiliste compte dans le seuil de franchise,
                  celui du garde-meubles n&apos;y entre jamais.
                </>,
                <>
                  <strong>C&apos;est le bail qui fixe le régime</strong>{" "}
                  :
                  écrivez l&apos;usage (« stationnement », « stockage à
                  l&apos;exclusion du stationnement », ou mixte).
                </>,
                <>
                  Usage mixte : dès que le stationnement est permis, la
                  prudence commande de traiter la location comme du
                  stationnement (champ TVA + franchise).
                </>,
              ]}
            />
            <Source>
              BOFiP, BOI-TVA-CHAMP-10-10-30 (emplacements de stationnement)
              et locations de locaux nus exonérées ; art. 261 D du CGI.
            </Source>
          </>
        ),
      },
      {
        id: "cfe-self-storage",
        titre: "CFE : attention à la frontière du self-storage",
        contenu: (
          <>
            <P>
              Comme pour un parking, la location nue de longue durée sans
              services relève de la gestion de patrimoine privé :{" "}
              <strong>pas de CFE</strong>. La frontière à ne pas franchir
              avec un box : les <strong>services</strong>. Surveillance
              dédiée, manutention, vente de cartons, accès 24/7
              commercialisé... c&apos;est le modèle du self-storage, une
              activité commerciale : CFE, TVA de plein droit et revenus
              imposés en BIC. Un particulier qui loue son box nu n&apos;y est
              pas, et doit y rester.
            </P>
            <Source>BOFiP, champ de la CFE (BOI-IF-CFE).</Source>
          </>
        ),
      },
      {
        id: "revente",
        titre: "À la revente : mêmes règles, seuil moins fréquent",
        contenu: (
          <>
            <P>
              La plus-value suit le régime immobilier classique, détaillé
              dans{" "}
              <LienInterne href="/guides/parking/revendre-parking-plus-value">
                notre guide de la revente
              </LienInterne>{" "}
              : exonération totale si le prix de cession ne dépasse pas
              15 000 €, abattements effaçant l&apos;impôt après 22 ans et
              les prélèvements sociaux après 30 ans, forfaits de 7,5 %
              (frais) et 15 % (travaux, dès 5 ans de détention). Un box
              valant souvent 15 000 à 40 000 €, l&apos;exonération des
              15 000 € est moins automatique que pour une place simple,
              mais elle reste très utile en <strong>indivision</strong>{" "}
              : le
              seuil s&apos;apprécie sur la quote-part de chaque vendeur.
            </P>
          </>
        ),
      },
      {
        id: "en-pratique",
        titre: "En pratique : les ordres de grandeur",
        contenu: (
          <>
            <P>
              Un box fermé en ville s&apos;achète entre 15 000 et 40 000 €
              selon la commune et se loue de 100 à 200 € par mois, pour une
              rentabilité brute typique de 6 à 10 %. Les frais de notaire
              pèsent 8 à 15 % du prix (les émoluments fixes pèsent
              proportionnellement plus que sur un logement). Pour chiffrer un
              projet précis, notre{" "}
              <LienInterne href="/simulateur">simulateur</LienInterne>{" "}
              calcule la rentabilité nette après impôts avec le régime le
              plus avantageux.
            </P>
          </>
        ),
      },
    ],
  },
  {
    slug: "louer-box-bail-stockage",
    categorie: "garage-box",
    titre: "Louer un garage ou un box : bail, clause d'usage et stockage",
    titreCourt: "Louer un box : le bail",
    description:
      "Le bail d'un garage ou box loué seul est libre (Code civil), mais la clause d'usage y est capitale : elle fixe la TVA, l'assurance et vos responsabilités. Modèle de raisonnement complet.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "bail-libre",
        titre: "Un bail libre, comme pour un parking",
        contenu: (
          <>
            <P>
              Loué indépendamment d&apos;un logement, un garage ou box relève
              du <strong>Code civil</strong>, pas de la loi de 1989 : durée,
              loyer, préavis, dépôt de garantie et résiliation sont
              contractuels. Loué <strong>avec</strong> un logement (même
              bail), il en suit le régime, y compris fiscalement. Les
              fondamentaux du bail sont les mêmes que pour une place de
              parking (
              <LienInterne href="/guides/parking/louer-parking-bail-charges">
                notre guide dédié
              </LienInterne>
              ) ; ce qui suit est le supplément propre aux locaux fermés.
            </P>
          </>
        ),
      },
      {
        id: "clause-usage",
        titre: "La clause d'usage : la plus importante du bail",
        contenu: (
          <>
            <P>
              Pour un local fermé, l&apos;usage autorisé n&apos;est pas un
              détail administratif : il fixe le régime de TVA (stationnement
              = champ TVA, stockage nu = exonéré — voir{" "}
              <LienInterne href="/guides/garage-box/fiscalite-garage-box-2026">
                le guide fiscal
              </LienInterne>
              ), l&apos;assurance applicable et vos responsabilités en cas de
              sinistre.
            </P>
            <Liste
              items={[
                "Écrivez l'usage précis : « stationnement de véhicule », « stockage de biens mobiliers à l'exclusion du stationnement », ou mixte.",
                "Interdisez expressément : matières dangereuses ou inflammables, denrées périssables, occupation à titre d'habitation, exercice d'une activité commerciale ou artisanale.",
                "Prévoyez un droit de visite périodique : un box fermé se contrôle, un local dont on ignore le contenu est un risque.",
              ]}
            />
          </>
        ),
      },
      {
        id: "copropriete-assurance",
        titre: "Copropriété et assurance : deux vérifications avant de louer",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  <strong>Règlement de copropriété</strong>{" "}
                  : certains
                  interdisent le stockage, l&apos;usage commercial ou la
                  location des boxes à des personnes extérieures à
                  l&apos;immeuble. À vérifier avant de signer quoi que ce
                  soit.
                </>,
                <>
                  <strong>Votre assurance PNO</strong> : elle couvre le local
                  (incendie, dégât des eaux), pas le contenu du locataire.
                </>,
                <>
                  <strong>L&apos;assurance du locataire</strong> : exigez une
                  attestation couvrant les biens stockés — son contenu
                  relève de son assurance, jamais de la vôtre, et le bail
                  doit le dire.
                </>,
              ]}
            />
          </>
        ),
      },
      {
        id: "impayes-et-fin",
        titre: "Impayés, abandon de biens et fin de bail",
        contenu: (
          <>
            <P>
              Régime Code civil : pas de trêve hivernale, une procédure
              simple en cas d&apos;impayé, à condition d&apos;avoir prévu une{" "}
              <strong>clause résolutoire</strong>. Particularité du box : le
              locataire parti peut laisser des affaires. Vous ne pouvez pas
              en disposer librement — prévoyez au bail le sort des biens
              abandonnés (mise en demeure, délai, puis procédure) pour ne pas
              rester bloqué avec un local plein.
            </P>
            <Source>
              Code civil, art. 1713 et suivants ; service-public.fr, location
              de garage ou de parking.
            </Source>
          </>
        ),
      },
    ],
  },

  /* ==================== Catégorie appartement ==================== */
  {
    slug: "fiscalite-appartement-nu-2026",
    categorie: "appartement",
    titre: "La fiscalité d'un appartement loué vide : le guide 2026",
    titreCourt: "Fiscalité de l'appartement nu",
    description:
      "Revenus fonciers, micro ou réel, déficit foncier, TVA, taxe sur les logements vacants : tout ce qu'un bailleur d'appartement loué vide doit savoir en 2026, sources officielles à l'appui.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "revenus-fonciers",
        titre: "Des revenus fonciers, comme un parking en plus grand",
        contenu: (
          <>
            <P>
              Un appartement loué <strong>vide</strong> (non meublé) produit
              des <strong>revenus fonciers</strong> : mêmes règles que pour
              un parking ou un garage loué nu, à une échelle supérieure. Vous
              êtes imposé à votre tranche marginale plus 17,2 % de
              prélèvements sociaux, après un abattement de 30 %
              (micro-foncier) ou déduction de vos charges réelles (régime
              réel).
            </P>
            <P>
              Attention à ne pas confondre avec la location{" "}
              <strong>meublée</strong>, qui relève d&apos;un tout autre
              régime (les BIC, statut LMNP, avec amortissements) : ce guide ne
              traite que du vide.
            </P>
            <Source>
              impots.gouv.fr, revenus fonciers ; art. 14 et suivants du CGI.
            </Source>
          </>
        ),
      },
      {
        id: "micro-ou-reel",
        titre: "Micro ou réel : souvent le réel pour un appartement",
        contenu: (
          <>
            <P>
              La règle est la même que partout : le régime réel gagne dès que
              vos charges dépassent 30 % des loyers. Pour un appartement,
              c&apos;est fréquent : la taxe foncière est plus lourde, les
              intérêts d&apos;emprunt et l&apos;assurance sont là, et les
              travaux d&apos;un logement (ravalement, chaudière, fenêtres)
              pèsent vite. Le mécanisme complet, avec exemple chiffré, est
              dans{" "}
              <LienInterne href="/guides/parking/micro-foncier-ou-reel-parking">
                notre guide micro-foncier ou réel
              </LienInterne>
              , valable à l&apos;identique.
            </P>
          </>
        ),
      },
      {
        id: "deficit-travaux",
        titre: "Le déficit foncier, arme des travaux",
        contenu: (
          <>
            <P>
              Quand vos charges dépassent vos loyers (année de gros travaux),
              le déficit s&apos;impute sur votre revenu global (salaire
              compris) jusqu&apos;à <strong>10 700 € par an</strong>, le
              surplus se reportant dix ans. Et pour une passoire thermique
              qu&apos;on rénove jusqu&apos;à la sortir de ce statut, ce
              plafond est <strong>doublé à 21 400 €</strong>{" "}
              jusqu&apos;à fin
              2027 : l&apos;obligation de rénover devient un levier fiscal.
              C&apos;est détaillé dans{" "}
              <LienInterne href="/guides/appartement/dpe-location-calendrier-interdictions">
                notre guide sur le DPE
              </LienInterne>
              .
            </P>
            <Source>
              impots.gouv.fr, déficit foncier ; loi de finances 2026
              (prolongation du plafond majoré).
            </Source>
          </>
        ),
      },
      {
        id: "tva-vacance",
        titre: "TVA nulle, mais gare à la vacance",
        contenu: (
          <>
            <P>
              Bonne nouvelle : la location nue d&apos;un logement est{" "}
              <strong>exonérée de TVA par nature</strong>, sans seuil ni
              démarche. Mauvaise nouvelle si vous laissez le bien vide : dans
              les zones tendues, un logement inoccupé depuis un an subit la{" "}
              <strong>taxe sur les logements vacants</strong> (17 % de la
              valeur locative la première année, 34 % ensuite). La vacance
              coûte donc deux fois, en loyers perdus et en taxe.
            </P>
            <Source>
              art. 261 D et 232 du CGI ; impots.gouv.fr, logements vacants.
            </Source>
          </>
        ),
      },
      {
        id: "revente",
        titre: "À la revente",
        contenu: (
          <>
            <P>
              La plus-value suit le régime immobilier classique (exonération
              après 22 ans pour l&apos;impôt, 30 ans pour les prélèvements
              sociaux), détaillé dans{" "}
              <LienInterne href="/guides/parking/revendre-parking-plus-value">
                notre guide de la revente
              </LienInterne>
              . Rappel majeur : votre <strong>résidence principale</strong>,
              elle, est totalement exonérée de plus-value. Ces règles ne
              concernent que le logement locatif.
            </P>
          </>
        ),
      },
    ],
  },
  {
    slug: "louer-appartement-nu-bail-1989",
    categorie: "appartement",
    titre: "Louer un appartement vide : bail loi 1989, dépôt, préavis, IRL",
    titreCourt: "Louer vide : le bail 1989",
    description:
      "Le bail d'un logement vide obéit à la loi de 1989, protectrice : durée, dépôt de garantie plafonné, préavis, diagnostics, révision IRL et régularisation des charges. Le mode d'emploi complet.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "loi-1989",
        titre: "Un bail très encadré (et ce n'est pas un détail)",
        contenu: (
          <>
            <P>
              Contrairement à un parking (Code civil, liberté totale), un
              logement loué vide relève de la <strong>loi du 6 juillet
              1989</strong>, protectrice du locataire. Bail écrit conforme au
              contrat-type, durée minimale de <strong>3 ans</strong> (bailleur
              particulier), reconduction tacite : on ne fixe pas les règles
              comme on veut.
            </P>
          </>
        ),
      },
      {
        id: "depot-preavis",
        titre: "Dépôt de garantie et préavis",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  <strong>Dépôt de garantie</strong> : plafonné à{" "}
                  <strong>1 mois</strong> de loyer hors charges pour un vide
                  (contre 2 mois en meublé). À restituer sous 1 mois (ou 2 si
                  retenues justifiées).
                </>,
                <>
                  <strong>Préavis du locataire</strong> : 3 mois, réduit à{" "}
                  <strong>1 mois</strong> en zone tendue.
                </>,
                <>
                  <strong>Préavis du bailleur</strong> : 6 mois avant le
                  terme, et seulement pour un motif légitime (reprise pour
                  habiter, vente, motif sérieux).
                </>,
              ]}
            />
          </>
        ),
      },
      {
        id: "diagnostics",
        titre: "Les diagnostics à annexer",
        contenu: (
          <>
            <P>
              Le bail doit être accompagné d&apos;un dossier de diagnostics :
              DPE, état des risques (ERP), constat de risque
              d&apos;exposition au plomb (avant 1949), amiante, et états des
              installations électriques et de gaz de plus de 15 ans. Dans
              certaines communes, un <strong>permis de louer</strong>{" "}
              (autorisation préalable) est même exigé.
            </P>
            <Source>loi n° 89-462 du 6 juillet 1989 ; service-public.fr.</Source>
          </>
        ),
      },
      {
        id: "irl",
        titre: "Réviser le loyer : l'IRL, à ne pas oublier",
        contenu: (
          <>
            <P>
              Le loyer ne peut être augmenté qu&apos;une fois par an, si le
              bail contient une clause de révision, dans la limite de
              l&apos;<strong>indice de référence des loyers</strong>{" "}
              publié
              par l&apos;INSEE. Point crucial : la révision{" "}
              <strong>n&apos;est pas rétroactive</strong>{" "}
              au-delà d&apos;un
              an. Une année oubliée est définitivement perdue, alors mettez-vous
              un rappel. Et pour une passoire classée F ou G, la révision est
              tout simplement <strong>gelée</strong>.
            </P>
            <Source>loi 1989 art. 17-1 ; INSEE (IRL).</Source>
          </>
        ),
      },
      {
        id: "charges",
        titre: "Charges : provisions et régularisation obligatoire",
        contenu: (
          <>
            <P>
              Vous refacturez au locataire les charges récupérables de la
              liste du décret de 1987 (eau, chauffage collectif, ascenseur,
              ordures ménagères...). Si vous fonctionnez par provisions
              mensuelles, la <strong>régularisation annuelle est
              obligatoire</strong>{" "}
              : comparer les provisions encaissées aux
              dépenses réelles, justificatifs à l&apos;appui, et ajuster.
              Au régime réel, seule la part non récupérable est déductible.
            </P>
            <Source>
              décret n° 87-713 du 26 août 1987 ; service-public.fr.
            </Source>
          </>
        ),
      },
      {
        id: "encadrement",
        titre: "Encadrement des loyers en zone tendue",
        contenu: (
          <>
            <P>
              Dans une soixantaine de communes (Paris, Lyon, Lille, Bordeaux,
              Montpellier, Grenoble, Pays Basque...), le loyer ne peut
              dépasser un <strong>loyer de référence majoré</strong> fixé par
              arrêté, en €/m². Un dépassement non justifié par un complément
              de loyer expose à une action du locataire et à une amende.
              Vérifiez le plafond de votre secteur sur le simulateur officiel
              de la commune avant de fixer votre loyer.
            </P>
            <Source>
              loi Elan (art. 140), loi 3DS ; service-public.fr,
              encadrement des loyers.
            </Source>
          </>
        ),
      },
    ],
  },
  {
    slug: "dpe-location-calendrier-interdictions",
    categorie: "appartement",
    titre: "DPE et location : le calendrier des interdictions (2025-2034)",
    titreCourt: "DPE : le calendrier des interdictions",
    description:
      "Passoires thermiques : G interdit depuis 2025, F en 2028, E en 2034, avec gel des loyers pour les F et G. Ce que vous risquez, et comment la rénovation débloque un avantage fiscal doublé.",
    majLe: "8 juillet 2026",
    sections: [
      {
        id: "le-calendrier",
        titre: "Le calendrier, classe par classe",
        contenu: (
          <>
            <P>
              La loi Climat et Résilience retire progressivement du marché
              locatif les logements les plus énergivores, notés selon leur
              DPE :
            </P>
            <Liste
              items={[
                <>
                  <strong>Classe G</strong> : interdit à la location{" "}
                  <strong>depuis le 1er janvier 2025</strong>.
                </>,
                <>
                  <strong>Classe F</strong> : interdit au{" "}
                  <strong>1er janvier 2028</strong>.
                </>,
                <>
                  <strong>Classe E</strong> : interdit au{" "}
                  <strong>1er janvier 2034</strong>.
                </>,
              ]}
            />
            <P>
              « Interdit à la location » signifie qu&apos;un nouveau bail ne
              peut être signé, et qu&apos;un bail en cours ne peut être
              renouvelé pour un tel logement. En outre-mer, le calendrier est
              décalé (G en 2028).
            </P>
            <Source>
              loi n° 2021-1104 Climat et Résilience ; service-public.gouv.fr.
            </Source>
          </>
        ),
      },
      {
        id: "gel-loyers",
        titre: "Le gel des loyers des passoires (F et G)",
        contenu: (
          <>
            <P>
              Avant même l&apos;interdiction, les logements classés{" "}
              <strong>F et G ont leur loyer gelé</strong>{" "}
              depuis le 24 août
              2022 : impossible de l&apos;augmenter, ni même de
              l&apos;indexer sur l&apos;IRL, au renouvellement ou à la
              relocation. Concrètement, une passoire vous fait perdre le droit
              de suivre l&apos;inflation, avant de vous faire perdre le droit
              de louer.
            </P>
          </>
        ),
      },
      {
        id: "renovation-deficit",
        titre: "Rénover : l'obligation qui devient une opportunité",
        contenu: (
          <>
            <P>
              La seule issue durable est la rénovation énergétique. Et le fisc
              l&apos;encourage : quand des travaux font passer le logement
              d&apos;une classe E, F ou G vers A, B, C ou D, le plafond
              d&apos;imputation du <strong>déficit foncier</strong> sur votre
              revenu global passe de 10 700 € à{" "}
              <strong>21 400 € par an</strong>, pour les dépenses payées
              jusqu&apos;au 31 décembre 2027 (prolongation votée dans la loi
              de finances 2026). Rénover débloque à la fois le droit de louer
              et un avantage fiscal doublé.
            </P>
            <Source>
              loi de finances 2026 ; art. 156 du CGI ; impots.gouv.fr.
            </Source>
          </>
        ),
      },
      {
        id: "vente",
        titre: "Et si je préfère vendre ?",
        contenu: (
          <>
            <P>
              Vendre une passoire reste possible (l&apos;interdiction vise la
              location, pas la vente), mais un <strong>audit
              énergétique</strong>{" "}
              est obligatoire en plus du DPE pour les
              logements F et G en monopropriété, et l&apos;acquéreur
              négociera à la baisse en intégrant le coût des travaux. Notre{" "}
              <LienInterne href="/simulateur">simulateur</LienInterne> aide à
              comparer le rendement après rénovation à une revente sèche.
            </P>
          </>
        ),
      },
    ],
  },

  /* ==================== Location meublée (LMNP) ==================== */
  {
    slug: "fiscalite-meuble-2026",
    categorie: "meuble",
    titre: "La fiscalité de la location meublée (LMNP) : le guide 2026",
    titreCourt: "Fiscalité du meublé 2026",
    description:
      "Micro-BIC ou réel, amortissements, CFE, plus-value : comment est imposée une location meublée non professionnelle en 2026, règles sourcées.",
    majLe: "23 décembre 2026",
    sections: [
      {
        id: "bic-pas-foncier",
        titre: "Meublé = BIC, pas revenus fonciers",
        contenu: (
          <>
            <P>
              Louer un logement <strong>meublé</strong> ne relève pas des mêmes
              règles que la location vide. Les loyers sont des{" "}
              <strong>bénéfices industriels et commerciaux (BIC)</strong>, pas
              des revenus fonciers (CGI art. 35). En meublé non professionnel
              (LMNP), vous choisissez entre le micro-BIC et le régime réel, et
              vous payez l&apos;impôt sur le revenu selon votre tranche plus les
              prélèvements sociaux de 18,6 % (17,2 % en
              location nue).
            </P>
            <P>
              La différence majeure avec le nu : au réel, vous pouvez{" "}
              <strong>amortir</strong>{" "}
              le bien et les meubles, ce qui efface
              souvent tout impôt sur les loyers pendant des années. C&apos;est
              l&apos;attrait principal du LMNP.
            </P>
            <Source>
              CGI art. 35-I-5° bis ; BOI-BIC-CHAMP-40 ; service-public.fr
              (revenus d&apos;une location meublée, F32744) ; loi de financement de
              la sécurité sociale pour 2026 (taux de 18,6 %).
            </Source>
          </>
        ),
      },
      {
        id: "micro-ou-reel",
        titre: "Micro-BIC ou régime réel",
        contenu: (
          <>
            <P>
              Le <strong>micro-BIC</strong> applique un abattement forfaitaire :
              50 % en location meublée longue durée ou en tourisme classé
              (plafond de 83 600 € de recettes en 2026, 77 700 € en 2025), 30 % en tourisme non classé
              (plafond 15 000 € depuis la loi Le Meur). Simple, mais aveugle à
              vos charges réelles.
            </P>
            <P>
              Le <strong>régime réel</strong>{" "}
              déduit vos charges (taxe foncière,
              intérêts d&apos;emprunt, assurances, gestion, CFE) ET les
              amortissements. Il gagne presque toujours en longue durée. Pour
              choisir, voyez notre guide{" "}
              <LienInterne href="/guides/meuble/lmnp-micro-bic-ou-reel">
                micro-BIC ou réel
              </LienInterne>{" "}
              et testez votre cas sur le{" "}
              <LienInterne href="/simulateur">simulateur gratuit</LienInterne>.
            </P>
            <Source>CGI art. 50-0 ; loi Le Meur n° 2024-1039 du 19/11/2024.</Source>
          </>
        ),
      },
      {
        id: "cfe-plus-value",
        titre: "CFE, plus-value et bascule LMP",
        contenu: (
          <>
            <P>
              Le meublé étant une activité commerciale, il est{" "}
              <strong>soumis à la CFE</strong> (sauf recettes ≤ 5 000 €),
              contrairement à la location nue. À la revente, attention :
              depuis 2025, la plus-value LMNP{" "}
              <LienInterne href="/guides/meuble/plus-value-lmnp-2025">
                réintègre les amortissements
              </LienInterne>{" "}
              déduits. Enfin, au-delà de 23 000 € de recettes et si elles
              dépassent les autres revenus d&apos;activité du foyer, vous
              basculez en loueur professionnel (LMP), un régime plus lourd.
            </P>
            <Liste
              items={[
                <>
                  <strong>Nu ou meublé ?</strong>{" "}
                  Le meublé rapporte souvent
                  plus après impôt grâce à l&apos;amortissement, au prix
                  d&apos;une comptabilité et d&apos;une plus-value plus élevée à
                  la sortie. Comparez avec la{" "}
                  <LienInterne href="/guides/appartement/fiscalite-appartement-nu-2026">
                    fiscalité de la location nue
                  </LienInterne>
                  .
                </>,
                <>
                  Le meublé d&apos;habitation reste soumis au{" "}
                  <LienInterne href="/guides/appartement/dpe-location-calendrier-interdictions">
                    calendrier DPE
                  </LienInterne>{" "}
                  (passoires thermiques) et à l&apos;encadrement des loyers.
                </>,
              ]}
            />
            <Source>
              BOI-IF-CFE ; CGI art. 155-IV (LMP) ; CGI art. 150 VB (plus-value).
            </Source>
          </>
        ),
      },
    ],
  },
  {
    slug: "lmnp-micro-bic-ou-reel",
    categorie: "meuble",
    titre: "LMNP : micro-BIC ou régime réel ? Comment choisir",
    titreCourt: "Micro-BIC ou réel",
    description:
      "Abattement de 50 % du micro-BIC contre charges et amortissements du réel : la méthode pour trancher, seuils 2026 et exemples.",
    majLe: "23 décembre 2026",
    sections: [
      {
        id: "les-deux-regimes",
        titre: "Ce que chaque régime déduit",
        contenu: (
          <>
            <P>
              Au <strong>micro-BIC</strong>, l&apos;administration retire
              forfaitairement 50 % de vos recettes (30 % en tourisme non
              classé) : vous êtes imposé sur le reste, sans rien justifier.
              C&apos;est intéressant si vos charges réelles sont faibles.
            </P>
            <P>
              Au <strong>régime réel</strong>, vous déduisez vos charges réelles
              une à une, puis les{" "}
              <LienInterne href="/guides/meuble/amortissement-lmnp">
                amortissements
              </LienInterne>{" "}
              du bien et du mobilier. Dès qu&apos;il y a un crédit et des
              meubles, le total dépasse largement l&apos;abattement de 50 %, et
              le réel l&apos;emporte.
            </P>
            <Source>CGI art. 50-0 (micro) et art. 39 C (amortissement).</Source>
          </>
        ),
      },
      {
        id: "seuils-2026",
        titre: "Les seuils 2026 à connaître",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  <strong>Meublé longue durée</strong>{" "}
                  (résidence principale du
                  locataire) : micro-BIC jusqu&apos;à 83 600 €, abattement 50 %.
                </>,
                <>
                  <strong>Meublé de tourisme classé</strong> : 83 600 €, 50 %.
                </>,
                <>
                  <strong>Meublé de tourisme non classé</strong> : 15 000 €,
                  30 % (abaissé par la loi Le Meur).
                </>,
              ]}
            />
            <P>
              Au-delà de ces plafonds, le réel devient obligatoire. Le seuil
              s&apos;apprécie sur l&apos;ensemble de vos locations meublées.
            </P>
            <Source>Loi Le Meur n° 2024-1039 ; impots.gouv.fr (location meublée).</Source>
          </>
        ),
      },
      {
        id: "trancher",
        titre: "Comment trancher",
        contenu: (
          <>
            <P>
              La bonne réponse est un calcul, pas une opinion. Notre{" "}
              <LienInterne href="/simulateur">simulateur gratuit</LienInterne>{" "}
              calcule les deux régimes sur vos montants, amortissements
              compris. Retenez qu&apos;au réel, la comptabilité
              (liasse 2031/2033, souvent via un expert-comptable) est un coût,
              mais lui-même déductible, et que l&apos;option vaut un an, reconduite
              tacitement (et non trois ans comme au foncier).
            </P>
            <Source>impots.gouv.fr (régimes d&apos;imposition du meublé).</Source>
          </>
        ),
      },
    ],
  },
  {
    slug: "amortissement-lmnp",
    categorie: "meuble",
    titre: "L'amortissement en LMNP, expliqué simplement",
    titreCourt: "L'amortissement LMNP",
    description:
      "Comment l'amortissement du bien et du mobilier efface l'impôt sur vos loyers meublés, la règle qui interdit de créer un déficit, et le report sans limite.",
    majLe: "9 juillet 2026",
    sections: [
      {
        id: "principe",
        titre: "Déduire l'usure, sans rien débourser",
        contenu: (
          <>
            <P>
              Un bien et des meubles s&apos;usent avec le temps. Au régime réel,
              le fisc vous autorise à déduire chaque année une fraction de leur
              valeur, comme une charge, alors que vous n&apos;avez rien à
              débourser : c&apos;est l&apos;<strong>amortissement</strong>.
              C&apos;est ce qui rend le meublé au réel si efficace.
            </P>
            <Liste
              items={[
                <>
                  <strong>L&apos;immeuble</strong>{" "}
                  (hors terrain, non
                  amortissable) : réparti sur une longue durée, de l&apos;ordre
                  de 25 à 40 ans selon les composants.
                </>,
                <>
                  <strong>Le mobilier</strong> (literie, électroménager,
                  cuisine…) : sur 5 à 10 ans environ.
                </>,
              ]}
            />
            <Source>CGI art. 39 C ; BOI-BIC-CHAMP-40-20.</Source>
          </>
        ),
      },
      {
        id: "ne-cree-pas-de-deficit",
        titre: "La règle d'or : pas de déficit par amortissement",
        contenu: (
          <>
            <P>
              L&apos;amortissement ne peut jamais faire descendre votre résultat
              en dessous de zéro. Ce qui n&apos;est pas utilisé une année
              n&apos;est pas perdu : il est <strong>reporté sans limite de
              durée</strong>{" "}
              sur les années suivantes. C&apos;est pourquoi un
              LMNP au réel peut ne payer aucun impôt sur ses loyers pendant très
              longtemps.
            </P>
            <P>
              À distinguer du <strong>déficit</strong>, qui ne peut venir que des
              charges (pas de l&apos;amortissement) : en meublé, il ne
              s&apos;impute pas sur votre revenu global, il se reporte 10 ans sur
              vos seuls revenus meublés. Une vraie différence avec le déficit
              foncier de la location nue.
            </P>
            <Source>CGI art. 39 C (amortissements réputés différés).</Source>
          </>
        ),
      },
      {
        id: "contrepartie",
        titre: "La contrepartie à la revente",
        contenu: (
          <>
            <P>
              L&apos;avantage n&apos;est pas gratuit : depuis 2025, les
              amortissements déduits sont{" "}
              <LienInterne href="/guides/meuble/plus-value-lmnp-2025">
                réintégrés au calcul de la plus-value
              </LienInterne>{" "}
              à la revente. L&apos;économie annuelle se paie en partie à la
              sortie. Notre{" "}
              <LienInterne href="/simulateur">simulateur</LienInterne>{" "}
              estime
              l&apos;amortissement de votre bien et l&apos;impôt qu&apos;il
              permet d&apos;éviter.
            </P>
            <Source>CGI art. 150 VB (loi de finances 2025).</Source>
          </>
        ),
      },
    ],
  },
  {
    slug: "plus-value-lmnp-2025",
    categorie: "meuble",
    titre: "Plus-value LMNP : la réforme 2025 qui change tout",
    titreCourt: "Plus-value LMNP 2025",
    description:
      "Depuis 2025, la revente d'un LMNP réintègre les amortissements déduits dans la plus-value. Ce qui change, les exceptions, et comment l'anticiper.",
    majLe: "9 juillet 2026",
    sections: [
      {
        id: "ce-qui-change",
        titre: "Ce qui change depuis 2025",
        contenu: (
          <>
            <P>
              Jusqu&apos;en 2024, un atout majeur du LMNP était que les{" "}
              <LienInterne href="/guides/meuble/amortissement-lmnp">
                amortissements
              </LienInterne>{" "}
              déduits chaque année n&apos;étaient pas repris à la revente. La{" "}
              <strong>loi de finances 2025</strong>{" "}
              a mis fin à cette faveur :
              pour les cessions réalisées depuis février 2025, le prix
              d&apos;acquisition est <strong>minoré des amortissements
              déduits</strong>. Le prix de revient baisse, donc la plus-value
              imposable augmente.
            </P>
            <Source>
              CGI art. 150 VB modifié ; loi n° 2025-127 du 14 février 2025, art.
              84.
            </Source>
          </>
        ),
      },
      {
        id: "exemple",
        titre: "Un exemple chiffré",
        contenu: (
          <>
            <P>
              Un bien acheté 200 000 €, amorti de 40 000 € pendant la détention,
              revendu 300 000 €. Avant la réforme, la plus-value se calculait sur
              un prix de revient d&apos;environ 245 000 € (frais et forfait
              travaux inclus). Désormais, on retire les 40 000 €
              d&apos;amortissements : le prix de revient tombe à ~205 000 €, et
              la plus-value imposable grimpe d&apos;autant, avant les abattements
              pour durée de détention (exonération d&apos;impôt à 22 ans, de
              prélèvements sociaux à 30 ans).
            </P>
            <P>
              Notre{" "}
              <LienInterne href="/simulateur">simulateur de revente</LienInterne>{" "}
              intègre cette réintégration pour un chiffrage réaliste.
            </P>
          </>
        ),
      },
      {
        id: "exceptions",
        titre: "Les exceptions à connaître",
        contenu: (
          <>
            <Liste
              items={[
                <>
                  Les biens en <strong>résidences-services</strong>{" "}
                  (étudiantes, seniors, personnes handicapées) ne sont{" "}
                  <strong>pas</strong> concernés par la réintégration.
                </>,
                <>
                  Les amortissements correspondant à des travaux déjà pris en
                  compte dans le prix de revient ne sont pas réintégrés (pas de
                  double peine).
                </>,
                <>
                  L&apos;exonération pour un prix de cession ≤ 15 000 €, ou après
                  22 / 30 ans de détention, reste applicable.
                </>,
              ]}
            />
            <P>
              La bonne pratique : si vous prévoyez de revendre à moyen terme,
              chiffrez le coût de sortie, pas seulement le gain annuel des
              amortissements.
            </P>
            <Source>CGI art. 150 VB ; impots.gouv.fr (plus-value location meublée).</Source>
          </>
        ),
      },
    ],
  },
];

export function categorieParSlug(slug: string): CategorieGuide | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function guidesDeCategorie(categorie: string): Guide[] {
  return GUIDES.filter((g) => g.categorie === categorie);
}

export function guideParSlug(
  categorie: string,
  slug: string
): Guide | undefined {
  return GUIDES.find((g) => g.categorie === categorie && g.slug === slug);
}

export function cheminGuide(g: Guide): string {
  return `/guides/${g.categorie}/${g.slug}`;
}
