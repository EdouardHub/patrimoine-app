"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { insecables } from "@/lib/format";
import { bilan, compter, marquants, sansAcheter, type Compte } from "@/lib/partie/bilan";
import { majuscule, moisEnMots } from "@/lib/partie/dire";
import { ageDe, jourDe, mondeDe, restantDu } from "@/lib/partie/etat";
import { direTranquillite } from "@/lib/partie/mesures";
import { imageFigurine } from "@/lib/partie/plateau";
import { commencerVie, rangerVie, type Sauvegarde } from "./magasin";
import { Mur } from "./mur";
import { EnteteJeu, PiedJeu } from "./murs";
import { Defilant, eur, Vignette } from "./pieces";

/* Le bout du chemin : un nom pour cette vie, ses tournants, et la même sans acheter. */

/** Au-delà, une longue vie se résume et se déplie à la demande. */
const TOURNANTS = 12;
const pluriel = (n: number, mot: string) => `${n.toLocaleString("fr-FR")}\u00a0${mot}${n > 1 ? "s" : ""}`;

export function Fin({ jeu }: { jeu: Sauvegarde }) {
  const { partie: e, depart } = jeu;
  const router = useRouter();
  const b = useMemo(() => bilan(e), [e]);
  const [autre, setAutre] = useState<Compte | null>(null);
  const [tout, setTout] = useState(false);
  // Les prix ont changé en route : tout se lit en euros de 2027.
  const vie = mondeDe(e).vie;
  const constants = (v: number) => Math.round(v / vie / 100) * 100;
  const annees = Math.round(e.mois / 12);

  useEffect(() => {
    // Deux cent quarante mois à rejouer : après l'affichage.
    const t = setTimeout(() => setAutre(compter(sansAcheter(depart, e.decisions))), 60);
    return () => clearTimeout(t);
  }, [depart, e]);
  useEffect(() => {
    rangerVie({
      graine: e.graine,
      prenom: e.moi.prenom,
      figurine: e.moi.figurine,
      epithete: b.epithete,
      annees,
      patrimoine: Math.round(b.avec.patrimoine / vie / 100) * 100,
    });
  }, [e, b, annees, vie]);

  const achete = e.biens.length + e.anciens.length > depart.biens.length;
  const lignes: [string, (c: Compte) => string][] = [
    ["Sur le compte", (c) => eur(constants(c.epargne))],
    ["Les biens", (c) => eur(constants(c.biens))],
    ["Les dettes", (c) => eur(constants(c.dette))],
    ["En tout", (c) => eur(constants(c.patrimoine))],
    ["Heures passées sur les biens", (c) => pluriel(c.heures, "heure")],
    ["Mois à découvert", (c) => String(c.decouverts)],
    ["Tranquillité, en moyenne", (c) => direTranquillite(c.tranquillite)],
  ];

  return (
    <>
      <EnteteJeu />
      <main className="j-corps pb-16">
        <header className="j-fin-tete">
          <Image
            src={imageFigurine(e.moi.figurine)}
            width={520}
            height={520}
            sizes="288px"
            alt=""
            loading="eager"
            className="size-44 flex-none sm:size-60"
          />
          <div className="min-w-0">
            <p className="text-[1.0625rem]">
              {e.moi.prenom}, {ageDe(e)} ans, {moisEnMots(e.mois)}
            </p>
            <h1 className="titre mt-1 text-[2.25rem] sm:text-[3.25rem]">{b.epithete}</h1>
            <p className="mt-3 max-w-[44ch] text-[1.1875rem]">{insecables(b.phrase)}</p>
            {b.projet.cle !== "libre" && (
              <p className="mt-3 max-w-[52ch]">
                {b.projet.atteint
                  ? `${b.projet.titre} : c'est fait depuis ${moisEnMots(b.projet.mois!)}.`
                  : `${b.projet.titre} : ${b.projet.part >= 0.66 ? "presque" : b.projet.part >= 0.33 ? "à moitié" : "pas cette fois"}.`}
              </p>
            )}
          </div>
        </header>

        <div className="j-reste-duo">
          <section className="volet j-reste" aria-labelledby="reste">
            <h2 id="reste" className="titre px-5 pt-5 pb-2 text-[1.5rem]">
              Ce qu&apos;il en reste
            </h2>
            <Defilant nom="Ce qu'il en reste">
              <table className="tableau">
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">Mesure</span>
                    </th>
                    <th scope="col" className="n">Votre vie</th>
                    {achete && (
                      <th scope="col" className="n">
                        La même, sans rien acheter{depart.biens.length ? " de plus" : ""}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map(([nom, dire]) => (
                    <tr key={nom} className={nom === "En tout" ? "font-[680]" : undefined}>
                      <th scope="row">{nom}</th>
                      <td className="n">{dire(b.avec)}</td>
                      {achete && <td className="n">{autre ? dire(autre) : "…"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Defilant>
            <p className="px-5 pt-3 pb-5 text-muted-foreground">
              En euros de 2027.
              {achete && autre && ` ${comparer(constants(b.avec.patrimoine - autre.patrimoine), b.avec, autre)}`}
            </p>
          </section>

          <Mur
            valeur={b.avec.biens / vie}
            dette={e.biens.reduce((s, x) => s + restantDu(x, jourDe(e)), 0) / vie}
            monte
            className="j-reste-mur"
          />
        </div>

        <section className="mt-10" aria-labelledby="tournants">
          <h2 id="tournants" className="titre text-[1.5rem]">
            Les tournants
          </h2>
          <ol className="j-album">
            {(tout ? b.moments : marquants(b.moments, TOURNANTS)).map((f, i) => (
              <li key={`${f.mois}-${i}`} className="volet">
                <Vignette objet={f.objet} className="size-20" />
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] text-muted-foreground">{majuscule(moisEnMots(f.mois))}</span>
                  <span className="block font-[650]">{insecables(f.titre)}</span>
                  {f.detail && <span className="block text-[0.9375rem] text-muted-foreground">{insecables(f.detail)}</span>}
                </span>
              </li>
            ))}
          </ol>
          {!tout && b.moments.length > TOURNANTS && (
            <button type="button" className="bouton-2 mt-4" onClick={() => setTout(true)}>
              Voir les {b.moments.length} tournants
            </button>
          )}
        </section>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link href="/jeu#vies" className="bouton">
            Choisir une autre vie
          </Link>
          <button
            type="button"
            className="bouton-2"
            onClick={() => {
              commencerVie(depart);
              router.push("/jeu/partie");
            }}
          >
            Recommencer celle-ci
          </button>
          <p className="text-[0.9375rem] text-muted-foreground">Les mêmes hasards, d&apos;autres décisions.</p>
        </div>
      </main>
      <PiedJeu />
    </>
  );
}

/** Ce que les achats ont changé, dit une fois et sans juger. */
function comparer(ecart: number, avec: Compte, sans: Compte): string {
  const argent =
    Math.abs(ecart) < 5000
      ? "Acheter n'a presque rien changé à l'argent"
      : ecart > 0
        ? `Acheter vous laisse ${eur(ecart)} de plus`
        : `Acheter vous a coûté ${eur(-ecart)}`;
  const calme = avec.tranquillite - sans.tranquillite;
  const reste = [
    avec.heures > 60 && pluriel(avec.heures, "heure"),
    Math.abs(calme) >= 4 && (calme > 0 ? "une vie plus tranquille" : "une vie moins tranquille"),
  ].filter(Boolean);
  return `${argent}${reste.length ? `, avec ${reste.join(" et ")}` : ""}.`;
}
