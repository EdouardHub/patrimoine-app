import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mentions légales — Mes biens",
  description:
    "Mentions légales du site Mes biens : éditeur, directeur de la publication, hébergement et nature des informations publiées.",
};

export default function PageMentionsLegales() {
  return (
    <div className="text-sm leading-relaxed text-muted-foreground">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        Mentions légales
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Dernière mise à jour : 17 juillet 2026
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        Éditeur du site
      </h2>
      <p className="mt-3">
        Le présent site « Mes biens » (ci-après « le Site ») est édité par :
      </p>
      <ul className="mt-3 space-y-1.5">
        <li>
          <span className="text-foreground">Éditeur :</span> Edouard Vigneron
        </li>
        <li>
          <span className="text-foreground">Statut :</span> particulier (éditeur
          non professionnel)
        </li>
        <li>
          <span className="text-foreground">Adresse :</span> communiquée sur
          demande, à l&apos;adresse de contact ci-dessous.
        </li>
        <li>
          <span className="text-foreground">Contact :</span>{" "}
          <a
            href="mailto:contact@mes-biens.fr"
            className="text-secondary underline underline-offset-4 hover:text-secondary/80"
          >
            contact@mes-biens.fr
          </a>
        </li>
      </ul>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        Directeur de la publication
      </h2>
      <p className="mt-3">Edouard Vigneron.</p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        Hébergement du site
      </h2>
      <p className="mt-3">
        L&apos;application est hébergée par&nbsp;:
        <br />
        <span className="text-foreground">Vercel Inc.</span> — 340 S Lemon Ave
        #4133, Walnut, CA 91789, États-Unis —{" "}
        <a
          href="https://vercel.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          vercel.com
        </a>
        .
      </p>
      <p className="mt-3">
        Les données des utilisateurs sont stockées par{" "}
        <span className="text-foreground">Supabase</span>, sur des serveurs
        situés dans l&apos;Union européenne (région de Paris, France). Voir la{" "}
        <Link
          href="/confidentialite"
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          politique de confidentialité
        </Link>{" "}
        pour le détail des traitements.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        Propriété intellectuelle
      </h2>
      <p className="mt-3">
        L&apos;ensemble des contenus du Site (structure, textes, guides,
        éléments graphiques et logiciels) est protégé par le droit de la
        propriété intellectuelle. Toute reproduction ou réutilisation, totale ou
        partielle, sans autorisation préalable de l&apos;éditeur est interdite.
        Les marques et logos de tiers éventuellement cités restent la propriété
        de leurs titulaires respectifs.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        Nature des informations
      </h2>
      <p className="mt-3">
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

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        Responsabilité
      </h2>
      <p className="mt-3">
        L&apos;éditeur s&apos;efforce d&apos;assurer l&apos;exactitude et la
        disponibilité du Site, sans pouvoir les garantir. Sa responsabilité ne
        saurait être engagée en cas d&apos;interruption du service, de perte de
        données ou de dommage résultant de l&apos;utilisation ou de
        l&apos;impossibilité d&apos;utiliser le Site.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">Contact</h2>
      <p className="mt-3">
        Pour toute question relative au Site&nbsp;:{" "}
        <a
          href="mailto:contact@mes-biens.fr"
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          contact@mes-biens.fr
        </a>
        .
      </p>

      <p className="mt-10 text-xs">
        Voir aussi la{" "}
        <Link
          href="/confidentialite"
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          politique de confidentialité
        </Link>
        .
      </p>
    </div>
  );
}
