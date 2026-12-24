import Link from "next/link";
import { Graduation, Marque } from "./matieres";

const LIENS = [
  { libelle: "Simulateur", href: "/simulateur" },
  { libelle: "Guides", href: "/guides" },
  { libelle: "Pierre à pierre, le jeu", href: "/jeu" },
  { libelle: "Mentions légales", href: "/mentions-legales" },
  { libelle: "Confidentialité", href: "/confidentialite" },
];

/** Le bord bas du tapis : sa graduation, puis les mentions. */
export function Pied() {
  return (
    <footer className="no-print bg-tapis-creux/70 pb-12">
      <Graduation />
      <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <Marque className="size-8" />
            <span className="titre text-lg">Mes biens</span>
          </div>
          <nav aria-label="Pied de page">
            <ul className="flex flex-wrap gap-x-6 gap-y-1">
              {LIENS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="lien inline-block py-2">
                    {l.libelle}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-6 max-w-[70ch] text-[0.9375rem] text-muted-foreground">
          Informations données à titre indicatif, ne constituant pas un conseil
          fiscal personnalisé. © 2026 Mes biens
        </p>
      </div>
    </footer>
  );
}
