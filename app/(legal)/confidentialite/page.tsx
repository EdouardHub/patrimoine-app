import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Mes biens",
  description:
    "Comment Mes biens traite vos données personnelles : données collectées, finalités, hébergement dans l'Union européenne, durée de conservation et vos droits (RGPD).",
};

const CONTACT = "contact@mes-biens.fr";

export default function PageConfidentialite() {
  return (
    <>
      <h1 className="titre text-[clamp(1.8rem,3.4vw,2.7rem)]">
        Politique de confidentialité
      </h1>
      <p className="source">
        Dernière mise à jour : 24 décembre 2026
      </p>

      <p>
        Cette politique explique quelles données personnelles le site « Mes
        biens » collecte, pourquoi, où elles sont hébergées et quels sont vos
        droits. Notre principe&nbsp;: ne collecter que ce qui est nécessaire au
        service, et rien à des fins publicitaires.
      </p>

      <h2>1. Responsable du traitement</h2>
      <p>
        Le responsable du traitement est l&apos;éditeur du Site&nbsp;: Edouard
        Vigneron, joignable à{" "}
        <a
          href={`mailto:${CONTACT}`}
        >
          {CONTACT}
        </a>
        .
      </p>

      <h2>2. Données que nous collectons</h2>
      <ul>
        <li>
          <strong>Données de compte&nbsp;:</strong>{" "}
          votre
          adresse e-mail et votre mot de passe (ce dernier n&apos;est jamais
          stocké en clair&nbsp;: il est géré de façon chiffrée par notre
          prestataire d&apos;authentification).
        </li>
        <li>
          <strong>
            Données que vous saisissez&nbsp;:
          </strong>{" "}
          les caractéristiques et montants de vos biens (type, adresse, prix,
          prêt, bail, estimations), les loyers que vous pointez, les dépenses
          que vous enregistrez, les séjours, ménages et interventions que vous
          notez au calendrier, et pour le calcul fiscal votre tranche marginale,
          votre régime et vos loyers nus. Seul le nom du bien est obligatoire.
        </li>
        <li>
          <strong>Noms de locataires, d&apos;occupants et d&apos;intervenants&nbsp;:</strong>{" "}
          champs facultatifs du bail, du calendrier et des dépenses. Ce sont les données de
          tiers&nbsp;: une initiale ou une référence suffit. Elles ne servent
          qu&apos;à l&apos;affichage dans votre compte.
        </li>
        <li>
          <strong>Pièces et contrats de location&nbsp;:</strong>{" "}
          les documents que vous déposez (diagnostics, bail, attestations) et ce
          que vous saisissez pour préparer un bail, un état des lieux ou un acte
          de cautionnement&nbsp;: noms, adresses, coordonnées du locataire et de
          la caution. Tout est facultatif, et s&apos;efface depuis le dossier du
          bien. Les pièces d&apos;identité et les justificatifs de revenus des
          candidats n&apos;y ont pas leur place.
        </li>
        <li>
          <strong>Anciennes données&nbsp;:</strong>{" "}
          les réponses au questionnaire de foyer et les simulations enregistrées
          avant décembre 2026 ne sont plus utilisées. Elles sont supprimées sur
          demande, ou avec votre compte.
        </li>
        <li>
          <strong>Aucun traceur publicitaire&nbsp;:</strong>{" "}
          nous n&apos;utilisons ni cookie publicitaire, ni outil de mesure
          d&apos;audience tiers (Google Analytics ou équivalent). Le simulateur
          accessible sans compte effectue ses calculs directement dans votre
          navigateur&nbsp;: ses saisies ne sont pas transmises ni conservées sur
          nos serveurs.
        </li>
        <li>
          <strong>Jeu «&nbsp;Pierre à pierre&nbsp;»&nbsp;:</strong>{" "}
          la partie, et ce que vous saisissez pour partir de votre situation,
          restent dans votre navigateur. Si vous êtes connecté, le jeu lit vos
          biens pour vous les proposer&nbsp;; il n&apos;y écrit rien.
        </li>
      </ul>

      <h2>3. Finalités</h2>
      <p>
        Vos données servent uniquement à vous fournir le service&nbsp;: suivi de
        vos biens, de leurs loyers et de leurs dépenses, rappels
        d&apos;échéances, calcul de l&apos;impôt sur vos loyers, préparation de
        votre déclaration et de vos documents de location. Elles ne sont ni vendues, ni louées, ni
        utilisées à des fins de prospection.
      </p>

      <h2>4. Base légale</h2>
      <p>
        Le traitement des données de compte et de vos biens repose sur
        l&apos;exécution du service que vous demandez (contrat). Les données
        facultatives que vous ajoutez reposent sur votre consentement, que vous
        pouvez retirer à tout moment en les supprimant.
      </p>

      <h2>5. Hébergement et sous-traitants</h2>
      <ul>
        <li>
          <strong>Supabase</strong>{" "}
          — hébergement de la
          base de données et des fichiers, authentification. Vos données sont stockées dans
          l&apos;Union européenne (région de Paris, France).
        </li>
        <li>
          <strong>Vercel</strong>{" "}
          — hébergement de
          l&apos;application (affichage des pages et traitement des requêtes).
        </li>
      </ul>
      <p>
        Ces prestataires agissent comme sous-traitants, uniquement pour faire
        fonctionner le service, et sont tenus à la confidentialité.
      </p>

      <h2>6. Transferts hors de l&apos;Union européenne</h2>
      <p>
        Vos données personnelles sont stockées dans l&apos;Union européenne.
        Certains prestataires techniques (dont Vercel) sont établis aux
        États-Unis&nbsp;; les traitements techniques éventuels sont encadrés par
        des garanties appropriées, telles que les clauses contractuelles types
        de la Commission européenne.
      </p>

      <h2>7. Durée de conservation</h2>
      <p>
        Vos données sont conservées tant que votre compte est actif. Elles sont
        supprimées à la fermeture de votre compte ou sur votre demande, sous
        réserve des obligations légales de conservation éventuellement
        applicables.
      </p>

      <h2>8. Cookies</h2>
      <p>
        Seuls des cookies strictement nécessaires au fonctionnement sont
        utilisés, en particulier pour maintenir votre session lorsque vous êtes
        connecté. Ils ne servent pas au suivi publicitaire et ne nécessitent pas
        de bandeau de consentement au titre de la mesure d&apos;audience.
      </p>

      <h2>9. Vos droits</h2>
      <p>
        Conformément au Règlement général sur la protection des données (RGPD)
        et à la loi Informatique et Libertés, vous disposez d&apos;un droit
        d&apos;accès, de rectification, d&apos;effacement, de limitation, de
        portabilité et d&apos;opposition sur vos données. Vous pouvez exercer ces
        droits en écrivant à{" "}
        <a
          href={`mailto:${CONTACT}`}
        >
          {CONTACT}
        </a>
        .
      </p>
      <p>
        Vous pouvez également introduire une réclamation auprès de la CNIL
        (Commission nationale de l&apos;informatique et des libertés)&nbsp;:{" "}
        <a
          href="https://www.cnil.fr"
          target="_blank"
          rel="noopener noreferrer"
        >
          www.cnil.fr
        </a>
        .
      </p>

      <h2>10. Sécurité</h2>
      <p>
        Les échanges avec le Site sont chiffrés (HTTPS). L&apos;accès à vos
        données est cloisonné par utilisateur au niveau de la base (règles de
        sécurité au niveau des lignes), de sorte que chacun n&apos;accède
        qu&apos;à ses propres biens. Les fichiers déposés sont dans un espace
        privé&nbsp;: ils ne s&apos;ouvrent que depuis votre compte, par un lien
        valable une minute.
      </p>

      <h2>11. Contact</h2>
      <p>
        Pour toute question sur cette politique ou vos données&nbsp;:{" "}
        <a
          href={`mailto:${CONTACT}`}
        >
          {CONTACT}
        </a>
        .
      </p>

      <p className="source">
        Voir aussi les{" "}
        <Link
          href="/mentions-legales"
        >
          mentions légales
        </Link>
        .
      </p>
    </>
  );
}
