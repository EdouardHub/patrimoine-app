import Link from "next/link";
import {
  MAQUETTES,
  ORDRE_MAQUETTES,
} from "@/components/etabli/maquettes";
import { Marque } from "@/components/etabli/matieres";
import { Quartier } from "@/components/etabli/quartier";

/*
  Connexion et inscription : le quartier d'un côté, une feuille de l'autre.
  Sur mobile, les maquettes se posent en frise au-dessus du formulaire.
*/
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="px-5 py-5 sm:px-8">
        <Link href="/" className="inline-flex h-11 items-center gap-2.5">
          <Marque />
          <span className="titre text-xl">Mes biens</span>
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-[84rem] flex-1 items-center gap-x-16 gap-y-2 px-5 pb-12 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,27rem)]">
        <div aria-hidden="true" className="max-lg:hidden">
          <Quartier
            className="-ml-10"
            parcelles={ORDRE_MAQUETTES.map((id) => ({
              id,
              titre: "",
              maquette: MAQUETTES[id],
            }))}
          />
        </div>
        <div className="mx-auto w-full max-w-[27rem]">{children}</div>
      </main>

      <footer className="legende px-5 pb-6 text-muted-foreground sm:px-8">
        Informations données à titre indicatif, ne constituant pas un conseil
        fiscal personnalisé.
      </footer>
    </div>
  );
}
