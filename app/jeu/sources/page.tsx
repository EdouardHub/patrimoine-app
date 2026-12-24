import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnteteJeu, PiedJeu } from "@/components/partie/murs";
import { insecables } from "@/lib/format";

export const metadata: Metadata = {
  title: "D'où viennent les chiffres, Pierre à pierre",
  description: "Ce qui est vrai dans le jeu, ce qui est simplifié, ce qui est inventé.",
};

interface Source {
  quoi: string;
  chiffre: string;
  nom: string;
  lien: string;
}
const VRAI: Source[] = [
  {
    quoi: "Le prix des logements",
    chiffre:
      "Médianes au mètre carré des ventes de juillet 2025 à juin 2026, et leur écart d'un quartier à l'autre depuis 2021.",
    nom: "DGFiP, Statistiques DVF, Licence Ouverte 2.0",
    lien: "https://www.data.gouv.fr/datasets/statistiques-dvf",
  },
  {
    quoi: "Les loyers",
    chiffre: "Loyers d'annonce de 2025, charges comprises, pour les petites et les grandes surfaces.",
    nom: "Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin",
    lien: "https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025",
  },
  {
    quoi: "Les logements vides",
    chiffre:
      "Part du parc privé vacant en 2026. Elle règle le temps qu'il faut pour trouver un locataire ou un acheteur.",
    nom: "LOVAC, Licence Ouverte 2.0",
    lien: "https://www.data.gouv.fr/datasets/logements-vacants-du-parc-prive-par-commune-departement-region-france-de-2020-a-2026",
  },
  {
    quoi: "La taxe foncière",
    chiffre: "Taux votés pour 2025 dans chacune des onze villes, ordures ménagères comprises.",
    nom: "DGFiP, Fiscalité locale des particuliers, Licence Ouverte 2.0",
    lien: "https://data.economie.gouv.fr/explore/dataset/fiscalite-locale-des-particuliers/",
  },
  {
    quoi: "Le taux des prêts",
    chiffre: "3,55 % sur 15 ans, 3,80 % sur 20 ans, 3,90 % sur 25 ans : les moyennes de décembre 2026.",
    nom: "Meilleurtaux, décembre 2026",
    lien: "https://www.meilleurtaux.com/credit-immobilier/info-des-taux/2026/notre-analyse-des-taux-immobiliers-decembre-2026.html",
  },
  {
    quoi: "Ce que rapporte l'épargne",
    chiffre:
      "Le livret A : 1,7 % depuis août 2026, puis sa vraie formule, moitié inflation, moitié taux au jour le jour.",
    nom: "info.gouv.fr, taux du livret A",
    lien: "https://www.info.gouv.fr/actualite/augmentation-du-taux-du-livret-a-a-compter-du-1er-aout-2026",
  },
  {
    quoi: "Ce qu'une banque peut prêter",
    chiffre: "35 % des revenus au plus, assurance comprise, et vingt-cinq ans.",
    nom: "Haut Conseil de stabilité financière",
    lien: "https://www.economie.gouv.fr/hcsf/mesures-0/mesure-relative-loctroi-de-credits-immobiliers",
  },
  {
    quoi: "La hausse des loyers en cours de bail",
    chiffre: "L'indice de référence du troisième trimestre 2026 : + 1,57 % sur un an.",
    nom: "Insee, indice de référence des loyers",
    lien: "https://www.insee.fr/fr/statistiques/9081853",
  },
  {
    quoi: "Les loyers plafonnés",
    chiffre: "À Paris, Lille et Lyon, jusqu'au 24 novembre 2028. Au-delà, la partie tire au sort une prolongation.",
    nom: "ANIL, loi du 21 novembre 2026",
    lien: "https://www.anil.org/documentation-experte/analyses-juridiques-jurisprudence/analyses-juridiques-accueil/analyses-juridiques-2026/loi-pour-retrouver-la-confiance-et-lequilibre-dans-les-rapports-locatifs/",
  },
  {
    quoi: "Les logements qu'on ne peut plus louer",
    chiffre: "Classés G depuis 2025, F en 2028, E en 2034, pour tout nouveau bail.",
    nom: "Ministère chargé du logement",
    lien: "https://www.ecologie.gouv.fr/politiques-publiques/interdiction-location-gel-loyers-passoires-energetiques",
  },
  {
    quoi: "L'impôt",
    chiffre:
      "Le barème de 2026 pour le foyer. Pour les loyers et les ventes, le calcul est celui de « Mes biens », au micro comme au réel.",
    nom: "service-public.gouv.fr, barème de l'impôt sur le revenu",
    lien: "https://www.service-public.gouv.fr/particuliers/vosdroits/F34328",
  },
];

const SIMPLIFIE = [
  "Le loyer plafonné se calcule sur la médiane de la ville, majorée de 20 %. En vrai, une référence existe pour chaque quartier et chaque type de logement.",
  "La location à la semaine suit une seule règle par ville. Les vraies changent selon l'adresse, l'étage et le règlement de copropriété.",
  "La note de confiance n'existe pas : une banque ne la montre pas, et chacune a la sienne. Le jeu regarde ce qu'elles regardent toutes, avec ses propres seuils.",
  "Toute l'épargne rapporte le même taux, au-delà du plafond des livrets aussi. Ni bourse, ni assurance-vie.",
  "Les règles fiscales de 2026 sont supposées durer. Seuls les seuils suivent l'inflation.",
  "Ni prêt à taux zéro, ni société, ni statut du bailleur privé, ni aides à la rénovation, ni taxe sur les logements vacants.",
];
const INVENTE = [
  "Les personnes, leurs salaires, les annonces, les adresses, les vendeurs et les locataires.",
  "Tout ce qui se passe après décembre 2026 : les prix, les taux, l'emploi, l'inflation. Personne ne les connaît, et ils changent d'une partie à l'autre.",
  "La fréquence des pannes et des coups de téléphone, le prix des travaux, la valeur cadastrale des logements.",
];

export default function PageSources() {
  return (
    <>
      <EnteteJeu />
      <main className="mx-auto w-full max-w-[62rem] flex-1 px-(--bord) pt-6 pb-20">
        <Link href="/jeu" className="lien inline-flex items-center gap-1.5 font-semibold">
          <ArrowLeft aria-hidden="true" className="size-4.5" />
          Le jeu
        </Link>
        <h1 className="titre mt-4 text-[2.125rem] sm:text-[2.75rem]">D&apos;où viennent les chiffres</h1>
        <p className="mt-3 max-w-[58ch] text-[1.125rem]">
          Le premier jour de chaque partie est aussi vrai que possible. Ce qui suit ne l&apos;est pas : c&apos;est un
          jeu, pas une prévision ni un conseil.
        </p>

        <section className="mt-10" aria-labelledby="vrai">
          <h2 id="vrai" className="titre text-[1.625rem]">
            Ce qui est vrai
          </h2>
          <ul className="volet j-sources">
            {VRAI.map((s) => (
              <li key={s.quoi}>
                <h3 className="font-[650]">{s.quoi}</h3>
                <div>
                  <p>{insecables(s.chiffre)}</p>
                  <a href={s.lien} className="lien text-[0.9375rem]" rel="noreferrer">
                    {s.nom}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="j-duo mt-10">
          <Liste titre="Ce qui est simplifié" points={SIMPLIFIE} />
          <Liste titre="Ce qui est inventé" points={INVENTE} />
        </div>

        <section className="mt-10 max-w-[60ch]" aria-labelledby="garde">
          <h2 id="garde" className="titre text-[1.625rem]">
            Ce que le jeu garde
          </h2>
          <p className="mt-3">
            La partie en cours et vos douze dernières vies, dans ce navigateur. Rien ne part sur un serveur, et vider le
            navigateur les efface. Les biens repris de « Mes biens » sont copiés dans la partie, sans le nom de vos
            locataires.
          </p>
        </section>
      </main>
      <PiedJeu />
    </>
  );
}

function Liste({ titre, points }: { titre: string; points: string[] }) {
  return (
    <section>
      <h2 className="titre text-[1.625rem]">{titre}</h2>
      <ul className="mt-3 flex flex-col gap-3">
        {points.map((p) => (
          <li key={p}>{insecables(p)}</li>
        ))}
      </ul>
    </section>
  );
}
