import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Etagere, Reprendre, ViesPassees } from "@/components/partie/depart";
import { EnteteJeu, PiedJeu } from "@/components/partie/murs";
import { imageFigurine } from "@/lib/partie/plateau";

export default function PageJeu() {
  return (
    <>
      <EnteteJeu />
      <main className="flex-1">
        <section className="j-accroche">
          <div className="relative z-[1]">
            <h1 className="titre text-[2.625rem] sm:text-[3.75rem] lg:text-[4.25rem]">Une vie, et ses murs</h1>
            <p className="mt-4 max-w-[38ch] text-[1.1875rem]">
              Vous êtes infirmière à Brest, ou plombier à Marseille. Vous avez un loyer, un peu d&apos;épargne et vingt
              ans devant vous. Des biens se vendent dans onze villes, à leurs vrais prix, et une banque dit oui ou non.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-6">
              <a href="#vies" className="bouton min-h-14 px-6 text-[1.125rem]">
                Choisir une vie
              </a>
              <Reprendre />
            </div>
          </div>
          <Image
            src="/jeu/affiche.webp"
            width={1500}
            height={1200}
            sizes="(max-width: 1023px) 108vw, 980px"
            alt=""
            loading="eager"
            fetchPriority="high"
          />
        </section>

        <div className="j-corps pt-10 pb-20">
          <section id="vies" className="scroll-mt-6" aria-labelledby="qui">
            <h2 id="qui" className="titre text-[2rem] sm:text-[2.5rem]">
              Qui êtes-vous ?
            </h2>
            <Etagere />
          </section>

          <Link href="/jeu/depuis-ma-situation" className="volet j-vous-meme">
            <Image src={imageFigurine("vous")} width={520} height={520} sizes="176px" alt="" />
            <span className="min-w-0">
              <b className="titre block text-[1.5rem]">Ou vous-même</b>
              <span className="mt-1 block max-w-[58ch] text-[1.0625rem]">
                Votre métier, votre épargne, votre logement. Et vos biens, si vous les suivez dans « Mes biens » : le jeu
                les copie et n&apos;y touche pas.
              </span>
              <span className="lien mt-2 inline-flex items-center gap-1.5 font-semibold">
                Partir de votre situation
                <ArrowRight aria-hidden="true" className="size-4.5" />
              </span>
            </span>
          </Link>

          <ViesPassees />
        </div>
      </main>
      <PiedJeu />
    </>
  );
}
