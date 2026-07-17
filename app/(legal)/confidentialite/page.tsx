import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Mes biens",
  description:
    "Comment Mes biens traite vos données personnelles : données collectées, finalités, hébergement dans l'Union européenne, durée de conservation et vos droits (RGPD).",
};

const CONTACT = "contact@mes-biens.fr";

export default function PageConfidentialite() {
  return (
    <div className="text-sm leading-relaxed text-muted-foreground">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        Politique de confidentialité
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Dernière mise à jour : 17 juillet 2026
      </p>

      <p className="mt-6">
        Cette politique explique quelles données personnelles le site « Mes
        biens » collecte, pourquoi, où elles sont hébergées et quels sont vos
        droits. Notre principe&nbsp;: ne collecter que ce qui est nécessaire au
        service, et rien à des fins publicitaires.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        1. Responsable du traitement
      </h2>
      <p className="mt-3">
        Le responsable du traitement est l&apos;éditeur du Site&nbsp;: Edouard
        Vigneron, joignable à{" "}
        <a
          href={`mailto:${CONTACT}`}
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          {CONTACT}
        </a>
        .
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        2. Données que nous collectons
      </h2>
      <ul className="mt-3 space-y-2">
        <li>
          <span className="text-foreground">Données de compte&nbsp;:</span> votre
          adresse e-mail et votre mot de passe (ce dernier n&apos;est jamais
          stocké en clair&nbsp;: il est géré de façon chiffrée par notre
          prestataire d&apos;authentification).
        </li>
        <li>
          <span className="text-foreground">
            Données que vous saisissez&nbsp;:
          </span>{" "}
          les caractéristiques et montants de vos biens (type, ville, prix,
          loyers, charges, crédit…), le profil de votre foyer (situation,
          projets) et les simulations que vous enregistrez. Vous choisissez de
          les renseigner&nbsp;; la quasi-totalité de ces champs est facultative.
        </li>
        <li>
          <span className="text-foreground">Aucun traceur publicitaire&nbsp;:</span>{" "}
          nous n&apos;utilisons ni cookie publicitaire, ni outil de mesure
          d&apos;audience tiers (Google Analytics ou équivalent). Le simulateur
          accessible sans compte effectue ses calculs directement dans votre
          navigateur&nbsp;: ses saisies ne sont pas transmises ni conservées sur
          nos serveurs.
        </li>
      </ul>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        3. Finalités
      </h2>
      <p className="mt-3">
        Vos données servent uniquement à vous fournir le service&nbsp;: suivi de
        vos biens, calculs de rentabilité et de cash-flow, comparateur de
        régimes fiscaux (micro / réel), stratégies d&apos;optimisation et
        sauvegarde de vos simulations. Elles ne sont ni vendues, ni louées, ni
        utilisées à des fins de prospection.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        4. Base légale
      </h2>
      <p className="mt-3">
        Le traitement des données de compte et de vos biens repose sur
        l&apos;exécution du service que vous demandez (contrat). Les données
        facultatives que vous ajoutez reposent sur votre consentement, que vous
        pouvez retirer à tout moment en les supprimant.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        5. Hébergement et sous-traitants
      </h2>
      <ul className="mt-3 space-y-2">
        <li>
          <span className="text-foreground">Supabase</span> — hébergement de la
          base de données et authentification. Vos données sont stockées dans
          l&apos;Union européenne (région de Paris, France).
        </li>
        <li>
          <span className="text-foreground">Vercel</span> — hébergement de
          l&apos;application (affichage des pages et traitement des requêtes).
        </li>
      </ul>
      <p className="mt-3">
        Ces prestataires agissent comme sous-traitants, uniquement pour faire
        fonctionner le service, et sont tenus à la confidentialité.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        6. Transferts hors de l&apos;Union européenne
      </h2>
      <p className="mt-3">
        Vos données personnelles sont stockées dans l&apos;Union européenne.
        Certains prestataires techniques (dont Vercel) sont établis aux
        États-Unis&nbsp;; les traitements techniques éventuels sont encadrés par
        des garanties appropriées, telles que les clauses contractuelles types
        de la Commission européenne.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        7. Durée de conservation
      </h2>
      <p className="mt-3">
        Vos données sont conservées tant que votre compte est actif. Elles sont
        supprimées à la fermeture de votre compte ou sur votre demande, sous
        réserve des obligations légales de conservation éventuellement
        applicables.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        8. Cookies
      </h2>
      <p className="mt-3">
        Seuls des cookies strictement nécessaires au fonctionnement sont
        utilisés, en particulier pour maintenir votre session lorsque vous êtes
        connecté. Ils ne servent pas au suivi publicitaire et ne nécessitent pas
        de bandeau de consentement au titre de la mesure d&apos;audience.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        9. Vos droits
      </h2>
      <p className="mt-3">
        Conformément au Règlement général sur la protection des données (RGPD)
        et à la loi Informatique et Libertés, vous disposez d&apos;un droit
        d&apos;accès, de rectification, d&apos;effacement, de limitation, de
        portabilité et d&apos;opposition sur vos données. Vous pouvez exercer ces
        droits en écrivant à{" "}
        <a
          href={`mailto:${CONTACT}`}
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          {CONTACT}
        </a>
        .
      </p>
      <p className="mt-3">
        Vous pouvez également introduire une réclamation auprès de la CNIL
        (Commission nationale de l&apos;informatique et des libertés)&nbsp;:{" "}
        <a
          href="https://www.cnil.fr"
          target="_blank"
          rel="noopener noreferrer"
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          www.cnil.fr
        </a>
        .
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        10. Sécurité
      </h2>
      <p className="mt-3">
        Les échanges avec le Site sont chiffrés (HTTPS). L&apos;accès à vos
        données est cloisonné par utilisateur au niveau de la base (règles de
        sécurité au niveau des lignes), de sorte que chacun n&apos;accède
        qu&apos;à ses propres biens.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-foreground">
        11. Contact
      </h2>
      <p className="mt-3">
        Pour toute question sur cette politique ou vos données&nbsp;:{" "}
        <a
          href={`mailto:${CONTACT}`}
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          {CONTACT}
        </a>
        .
      </p>

      <p className="mt-10 text-xs">
        Voir aussi les{" "}
        <Link
          href="/mentions-legales"
          className="text-secondary underline underline-offset-4 hover:text-secondary/80"
        >
          mentions légales
        </Link>
        .
      </p>
    </div>
  );
}
