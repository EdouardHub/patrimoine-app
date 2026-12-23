import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mentions légales — Mes biens",
  description:
    "Mentions légales du site Mes biens : éditeur, directeur de la publication, hébergement et nature des informations publiées.",
};

export default function PageMentionsLegales() {
  return (
    <>
      <h1 className="titre text-[clamp(1.8rem,3.4vw,2.7rem)]">
        Mentions légales
      </h1>
      <p className="source">
        Dernière mise à jour : 17 juillet 2026
      </p>

      <h2>Éditeur du site</h2>
      <p>
        Le présent site « Mes biens » (ci-après « le Site ») est édité par :
      </p>
      <ul>
        <li>
          <strong>Éditeur :</strong> Edouard Vigneron
        </li>
        <li>
          <strong>Statut :</strong> particulier (éditeur
          non professionnel)
        </li>
        <li>
          <strong>Adresse :</strong>{" "}
          communiquée sur
          demande, à l&apos;adresse de contact ci-dessous.
        </li>
        <li>
          <strong>Contact :</strong>{" "}
          <a
            href="mailto:contact@mes-biens.fr"
          >
            contact@mes-biens.fr
          </a>
        </li>
      </ul>

      <h2>Directeur de la publication</h2>
      <p>Edouard Vigneron.</p>

      <h2>Hébergement du site</h2>
      <p>
        L&apos;application est hébergée par&nbsp;:
        <br />
        <strong>Vercel Inc.</strong> — 340 S Lemon Ave
        #4133, Walnut, CA 91789, États-Unis —{" "}
        <a
          href="https://vercel.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          vercel.com
        </a>
        .
      </p>
      <p>
        Les données des utilisateurs sont stockées par{" "}
        <strong>Supabase</strong>, sur des serveurs
        situés dans l&apos;Union européenne (région de Paris, France). Voir la{" "}
        <Link
          href="/confidentialite"
        >
          politique de confidentialité
        </Link>{" "}
        pour le détail des traitements.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        L&apos;ensemble des contenus du Site (structure, textes, guides,
        éléments graphiques et logiciels) est protégé par le droit de la
        propriété intellectuelle. Toute reproduction ou réutilisation, totale ou
        partielle, sans autorisation préalable de l&apos;éditeur est interdite.
        Les marques et logos de tiers éventuellement cités restent la propriété
        de leurs titulaires respectifs.
      </p>

      <h2>Nature des informations</h2>
      <p>
        Les informations fiscales, de rentabilité et de simulation fournies sur
        le Site sont données à titre purement indicatif, sur la base des règles
        applicables en 2026 (sources&nbsp;: BOFiP, service-public.fr,
        impots.gouv.fr). Elles ne constituent pas un conseil fiscal, juridique,
        comptable ou patrimonial personnalisé. Malgré le soin apporté à leur
        mise à jour, elles peuvent comporter des erreurs ou ne plus être à jour.
        Toute décision d&apos;investissement ou déclaration reste sous votre
        seule responsabilité&nbsp;; pour un cas particulier, rapprochez-vous
        d&apos;un professionnel (expert-comptable, notaire, avocat fiscaliste).
      </p>

      <h2>Responsabilité</h2>
      <p>
        L&apos;éditeur s&apos;efforce d&apos;assurer l&apos;exactitude et la
        disponibilité du Site, sans pouvoir les garantir. Sa responsabilité ne
        saurait être engagée en cas d&apos;interruption du service, de perte de
        données ou de dommage résultant de l&apos;utilisation ou de
        l&apos;impossibilité d&apos;utiliser le Site.
      </p>

      <h2>Contact</h2>
      <p>
        Pour toute question relative au Site&nbsp;:{" "}
        <a
          href="mailto:contact@mes-biens.fr"
        >
          contact@mes-biens.fr
        </a>
        .
      </p>

      <p className="source">
        Voir aussi la{" "}
        <Link
          href="/confidentialite"
        >
          politique de confidentialité
        </Link>
        .
      </p>
    </>
  );
}
