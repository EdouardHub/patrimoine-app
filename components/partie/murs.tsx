import Link from "next/link";
import { RetourMesBiens } from "./retour";

/* Le haut et le bas des pages qui entourent la partie. */

export function EnteteJeu() {
  return (
    <header className="j-entete">
      <Link href="/jeu" className="j-marque">
        Pierre à pierre
      </Link>
      <RetourMesBiens />
    </header>
  );
}

export function PiedJeu() {
  return (
    <footer className="j-bas">
      <p className="max-w-[60ch]">
        Prix, loyers et taux de départ viennent de données publiques de 2026. La suite est inventée, et change à chaque
        partie.
      </p>
      <nav aria-label="Pied de page">
        <Link href="/jeu/sources" className="lien">
          D&apos;où viennent les chiffres
        </Link>
        <Link href="/" className="lien">
          Suivre de vrais biens
        </Link>
        <Link href="/mentions-legales" className="lien">
          Mentions légales
        </Link>
      </nav>
    </footer>
  );
}
