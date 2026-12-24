import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Depuis } from "@/components/partie/depuis";
import { EnteteJeu, PiedJeu } from "@/components/partie/murs";
import { lireDossier } from "@/lib/donnees";
import { encoreLa, type DossierReel } from "@/lib/partie/depuis";
import { imageFigurine } from "@/lib/partie/plateau";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Partir de votre situation, Pierre à pierre",
  robots: { index: false },
};

/** Ce que le jeu a besoin de savoir des biens suivis, et rien d'autre. */
async function lire(): Promise<{ connecte: boolean; dossier: DossierReel | null }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { connecte: false, dossier: null };
  try {
    const { biens, suivi, profil } = await lireDossier();
    return {
      connecte: true,
      dossier: {
        biens: biens.filter(encoreLa).map((b) => ({ ...b, user_id: "", bail_locataire: null })),
        valeurs: suivi.valeurs.map(({ bien_id, date, montant }) => ({ bien_id, date, montant })),
        profil: profil && {
          regime_foncier: profil.regime_foncier,
          regime_meuble: profil.regime_meuble,
          regime_foncier_depuis: profil.regime_foncier_depuis,
          regime_meuble_depuis: profil.regime_meuble_depuis,
        },
      },
    };
  } catch {
    // Le jeu se passe d'un dossier illisible : on part sans les biens.
    return { connecte: true, dossier: null };
  }
}

export default async function PageDepuis() {
  const { connecte, dossier } = await lire();
  return (
    <>
      <EnteteJeu />
      <main className="mx-auto w-full max-w-[52rem] flex-1 px-(--bord) pt-6 pb-20">
        <Link href="/jeu" className="lien inline-flex items-center gap-1.5 font-semibold">
          <ArrowLeft aria-hidden="true" className="size-4.5" />
          Les autres vies
        </Link>
        <header className="mt-3 mb-6 flex items-center gap-4">
          <Image
            src={imageFigurine("vous")}
            width={520}
            height={520}
            sizes="144px"
            alt=""
            loading="eager"
            className="-my-2 -ml-3 size-28 flex-none sm:size-36"
          />
          <div className="min-w-0">
            <h1 className="titre text-[1.875rem] sm:text-[2.5rem]">Votre situation</h1>
            <p className="mt-2 max-w-[52ch] text-[1.0625rem]">
              Ce que vous écrivez ici reste dans ce navigateur, rien n&apos;est envoyé.
            </p>
          </div>
        </header>
        {!connecte && (
          <p className="volet mb-5 px-4.5 py-3.5">
            Vous suivez déjà des biens ?{" "}
            <Link href="/connexion?suivant=/jeu/depuis-ma-situation" className="lien font-semibold">
              Connectez-vous
            </Link>{" "}
            pour les retrouver ici. Sinon, partez sans.
          </p>
        )}
        {connecte && !dossier && (
          <p role="status" className="volet mb-5 px-4.5 py-3.5">
            Votre dossier n&apos;a pas pu être lu. Rechargez la page pour réessayer, ou partez sans vos biens.
          </p>
        )}
        <Depuis dossier={dossier} />
      </main>
      <PiedJeu />
    </>
  );
}
