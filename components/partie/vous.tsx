"use client";

import Image from "next/image";
import { confiance } from "@/lib/partie/banque";
import { reserve } from "@/lib/partie/budget";
import { CONTRATS, enMoisDe } from "@/lib/partie/dire";
import { ageDe, type GenreFlux, type Partie } from "@/lib/partie/etat";
import { detailHeures, detailTranquillite, direTranquillite } from "@/lib/partie/mesures";
import { imageFigurine } from "@/lib/partie/plateau";
import { avancement, PROJETS } from "@/lib/partie/projets";
import { Vers } from "./chemin";
import { Barre, Detail, Mesure, Montant, signe } from "./pieces";

/* Le bandeau : qui l'on est, et quatre mesures qui disent d'où elles viennent. */

export const GENRES: Record<GenreFlux, string> = {
  salaire: "Revenus du travail",
  loyer: "Loyers reçus",
  epargne: "Intérêts de l'épargne",
  vie: "Vie courante",
  toit: "Se loger",
  impot: "Impôts",
  pret: "Prêts",
  charge: "Charges des biens",
  travaux: "Travaux",
  achat: "Achat",
  vente: "Vente",
  autre: "Divers",
};
const ORDRE = Object.keys(GENRES) as GenreFlux[];

export function moisParGenre(e: Partie) {
  return ORDRE.map((g) => ({
    libelle: GENRES[g],
    valeur: e.flux.reduce((s, f) => s + (f.genre === g ? f.montant : 0), 0),
  })).filter((l) => Math.abs(l.valeur) >= 1);
}

const heures = (v: number) => `${v > 0 ? "+" : "\u2212"}${Math.abs(Math.round(v))}\u00a0h`;
const points = (v: number) => `${v > 0 ? "+" : "\u2212"}${Math.abs(Math.round(v))}`;
export const tonDe = (v: number) => (v >= 45 ? "calme" : v >= 28 ? "attente" : "souci") as "calme" | "attente" | "souci";

export function Bandeau({ partie: e }: { partie: Partie }) {
  const { moi } = e;
  const lignes = moisParGenre(e);
  const solde = lignes.reduce((s, l) => s + l.valeur, 0);
  const calme = Math.round(e.tranquillite);
  const { note, postes } = confiance(e);
  const projet = avancement(e);
  const mois = reserve(e);
  return (
    <section className="j-bandeau" aria-label="Votre situation">
      <Vers vue="vous" className="j-qui">
        <Image
          src={imageFigurine(moi.figurine)}
          width={520}
          height={520}
          sizes="128px"
          alt=""
          loading="eager"
        />
        <span className="min-w-0">
          <b className="titre block truncate text-[1.1875rem]">{moi.prenom}</b>
          <span className="block truncate text-[0.9375rem]">
            {ageDe(e)} ans, {CONTRATS[moi.travail.contrat]}
          </span>
        </span>
      </Vers>

      <Mesure
        libelle="Sur le compte"
        className="j-mesure-compte"
        valeur={<Montant valeur={e.compte} className={e.compte < 0 ? "text-destructive" : undefined} />}
        mot={
          lignes.length ? (
            <>
              {signe(solde)}
              <span className="j-ce-mois">&nbsp;ce mois-ci</span>
            </>
          ) : (
            <>
              <span className="max-lg:hidden">Votre épargne de départ</span>
              <span className="lg:hidden">Au départ</span>
            </>
          )
        }
      >
        <h3>Ce mois-ci</h3>
        {lignes.length ? (
          <Detail lignes={lignes} total={{ libelle: "Le mois", valeur: solde }} ecrire={signe} />
        ) : (
          <p>Le premier mois n&apos;a pas commencé.</p>
        )}
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">
          {mois > 0
            ? `De quoi tenir ${enMoisDe(mois)} mois sans revenu.`
            : "Rien devant vous."}
        </p>
      </Mesure>

      <Mesure
        libelle="Heures à vous"
        valeur={`${Math.max(0, Math.round(e.heures))}\u00a0h`}
        mot="par mois"
      >
        <h3>Vos heures</h3>
        <Detail
          lignes={detailHeures(e)}
          total={{ libelle: "À vous", valeur: e.heures }}
          ecrire={heures}
        />
      </Mesure>

      <Mesure
        libelle="Tranquillité"
        valeur={direTranquillite(calme)}
        mot={<Barre part={calme / 100} ton={tonDe(calme)} />}
      >
        <h3>Ce qui compte en ce moment</h3>
        <Detail lignes={detailTranquillite(e)} ecrire={points} />
      </Mesure>

      <Mesure
        libelle="Confiance de la banque"
        className="max-lg:hidden"
        valeur={
          <>
            {note}
            <small> sur 100</small>
          </>
        }
        mot={<Barre part={note / 100} ton={note >= 54 ? "calme" : note >= 40 ? "attente" : "souci"} />}
      >
        <h3>Votre dossier</h3>
        <ul className="j-postes">
          {postes.map((p) => (
            <li key={p.cle}>
              <span className="flex justify-between gap-3">
                <b>{p.libelle}</b>
                <span className="text-muted-foreground">
                  {p.points} sur {p.max}
                </span>
              </span>
              <span className="block text-[0.9375rem] text-muted-foreground">{p.mot}</span>
            </li>
          ))}
        </ul>
        <Vers vue="banque" className="lien mt-2 inline-block font-semibold">
          Aller à la banque
        </Vers>
      </Mesure>

      {projet.etapes.length > 0 && (
        <Mesure
          libelle="Votre projet"
          className="max-lg:hidden"
          valeur={PROJETS[e.projet].titre}
          mot={
            <span className="j-etapes" aria-hidden="true">
              {projet.etapes.map((x) => (
                <Barre key={x.libelle} part={x.part} />
              ))}
            </span>
          }
        >
          <h3>{PROJETS[e.projet].titre}</h3>
          <Etapes partie={e} />
        </Mesure>
      )}
    </section>
  );
}

export function Etapes({ partie: e }: { partie: Partie }) {
  return (
    <ul className="j-postes">
      {avancement(e).etapes.map((x) => (
        <li key={x.libelle}>
          <span className="flex justify-between gap-3">
            <b>{x.libelle}</b>
          </span>
          <Barre part={x.part} />
          <span className="block text-[0.9375rem] text-muted-foreground">{x.mot}</span>
        </li>
      ))}
    </ul>
  );
}
