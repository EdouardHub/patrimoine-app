"use client";

import { useState } from "react";
import Image from "next/image";
import { insecables } from "@/lib/format";
import { coutVie, LIBELLE_TRAIN, revenuDe } from "@/lib/partie/budget";
import { CONTRATS, duree, majuscule, moisEnMots } from "@/lib/partie/dire";
import { ageDe, mondeDe, type Partie, type Train, type Travail } from "@/lib/partie/etat";
import {
  changerDeLocation,
  changerTemps,
  changerTrain,
  COUT_FORMATION,
  coutDemenager,
  demanderAugmentation,
  empecheAugmentation,
  empecheFormation,
  empecheTemps,
  loyerPour,
  seFormer,
} from "@/lib/partie/gestes";
import { VILLES } from "@/lib/partie/lieux";
import { detailHeures, detailTranquillite, direTranquillite, surfaceToit, surfaceVoulue } from "@/lib/partie/mesures";
import { imageFigurine } from "@/lib/partie/plateau";
import { PROJETS } from "@/lib/partie/projets";
import { Vers } from "./chemin";
import { jouer } from "./magasin";
import { Barre, Choisir, Curseur, Detail, eur, Vignette } from "./pieces";
import { Etapes, tonDe } from "./vous";

/* Sa vie hors des murs : travail, logement, dépenses, famille, et le récit. */

export function VueVous({ partie: e }: { partie: Partie }) {
  const { moi } = e;
  return (
    <div>
      <header className="flex items-center gap-4">
        <Image
          src={imageFigurine(moi.figurine)}
          width={520}
          height={520}
          sizes="192px"
          alt=""
          loading="eager"
          className="-my-3 -ml-3 size-32 sm:size-40"
        />
        <div className="min-w-0">
          <h1 className="titre text-[1.75rem] sm:text-[2.125rem]">{moi.prenom}</h1>
          <p className="mt-1">
            {ageDe(e)} ans, {moi.travail.metier.toLowerCase()} {VILLES[moi.ville].a}
          </p>
        </div>
      </header>
      <div className="j-colonnes mt-6">
        <Metier partie={e} />
        <Depenses partie={e} />
        <Loger partie={e} />
        <Famille partie={e} />
        <section className="volet j-carte">
          <h2>{PROJETS[e.projet].titre}</h2>
          <p className="mb-4 text-muted-foreground">{PROJETS[e.projet].mot}</p>
          <Etapes partie={e} />
        </section>
        <section className="volet j-carte">
          <h2>Tranquillité</h2>
          <div className="mb-3 flex items-center gap-4">
            <b className="text-[1.25rem] font-[680] whitespace-nowrap">{direTranquillite(e.tranquillite)}</b>
            <Barre part={e.tranquillite / 100} ton={tonDe(e.tranquillite)} />
          </div>
          <Detail lignes={detailTranquillite(e)} ecrire={(v) => `${v > 0 ? "+" : "\u2212"}${Math.abs(v)}`} />
        </section>
        <section className="volet j-carte">
          <h2>Vos heures dans le mois</h2>
          <Detail
            lignes={detailHeures(e)}
            total={{ libelle: "À vous", valeur: e.heures }}
            ecrire={(v) => `${v < 0 ? "\u2212" : ""}${Math.abs(Math.round(v))}\u00a0h`}
          />
        </section>
      </div>
      <Recit partie={e} />
    </div>
  );
}

/* ── Le travail ───────────────────────────────────────────────────────────── */

const TEMPS: { cle: Travail["temps"]; libelle: string }[] = [
  { cle: 1, libelle: "Cinq jours" },
  { cle: 0.8, libelle: "Quatre" },
  { cle: 0.6, libelle: "Trois" },
];

function Geste({ libelle, mot, ferme, agir }: { libelle: string; mot: string; ferme: string | null; agir: () => void }) {
  return (
    <li>
      <button type="button" disabled={!!ferme} onClick={agir}>
        <span className="block font-[620]">{libelle}</span>
        <span className="block text-[0.9375rem] font-normal text-muted-foreground">{insecables(ferme ?? mot)}</span>
      </button>
    </li>
  );
}

function Metier({ partie: e }: { partie: Partie }) {
  const t = e.moi.travail;
  const temps = empecheTemps(e);
  return (
    <section className="volet j-carte">
      <h2>Le travail</h2>
      <dl className="j-detail">
        <div>
          <dt>{t.metier}</dt>
          <dd>{majuscule(CONTRATS[t.contrat])}</dd>
        </div>
        <div>
          <dt>{t.contrat === "retraite" ? "Pension" : "Net par mois, avant impôt"}</dt>
          <dd>{eur(revenuDe(t, e.mois))}</dd>
        </div>
        {t.contrat !== "retraite" && t.contrat !== "chomage" && (
          <div>
            <dt>Dans ce poste depuis</dt>
            <dd>{duree(Math.max(1, t.depuis))}</dd>
          </div>
        )}
        {e.moi.conjoint && (
          <div>
            <dt>
              {e.moi.conjoint.prenom}, {CONTRATS[e.moi.conjoint.contrat]}
            </dt>
            <dd>{eur(revenuDe(e.moi.conjoint, e.mois))}</dd>
          </div>
        )}
      </dl>
      {t.contrat !== "retraite" && (
        <>
          <p className="mt-4 mb-1.5 font-semibold">Jours travaillés par semaine</p>
          <Choisir
            nom="Jours travaillés"
            valeur={t.temps}
            options={TEMPS.map((x) => ({ ...x, ferme: temps }))}
            changer={(v) => jouer((x) => changerTemps(x, v))}
          />
          <p className="mt-2 text-[0.9375rem] text-muted-foreground">
            {temps
              ? `${insecables(temps)}.`
              : `Un jour de moins : ${eur(t.salaire * 0.2)} par mois en moins, trente heures en plus.`}
          </p>
          <ul className="j-gestes">
            <Geste
              libelle="Demander une augmentation"
              mot="Une réponse tout de suite, et pas toujours la bonne"
              ferme={empecheAugmentation(e)}
              agir={() => jouer(demanderAugmentation)}
            />
            <Geste
              libelle="Se former le soir"
              mot={`${eur(COUT_FORMATION * mondeDe(e).vie)}, douze heures par mois pendant dix-huit mois, puis un meilleur salaire`}
              ferme={empecheFormation(e)}
              agir={() => jouer(seFormer)}
            />
          </ul>
        </>
      )}
    </section>
  );
}

/* ── Les dépenses ─────────────────────────────────────────────────────────── */

const TRAINS: Train[] = ["serre", "normal", "aise"];

function Depenses({ partie: e }: { partie: Partie }) {
  return (
    <section className="volet j-carte">
      <h2>Les dépenses courantes</h2>
      <p className="titre text-[1.625rem]">{eur(coutVie(e))} par mois</p>
      <p className="mt-1 mb-3 text-muted-foreground">
        Manger, se déplacer, se soigner, partir. Hors logement et hors prêts.
      </p>
      <Choisir
        nom="Train de vie"
        valeur={e.moi.train}
        options={TRAINS.map((t) => ({ cle: t, libelle: LIBELLE_TRAIN[t] }))}
        changer={(t) => jouer((x) => changerTrain(x, t))}
      />
      <dl className="j-detail mt-3">
        {TRAINS.map((t) => (
          <div key={t}>
            <dt>{LIBELLE_TRAIN[t]}</dt>
            <dd>{eur(coutVie(e, t))}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Se loger ─────────────────────────────────────────────────────────────── */

function Loger({ partie: e }: { partie: Partie }) {
  const t = e.toit;
  const surface = surfaceToit(e);
  const voulue = surfaceVoulue(e);
  const [voulu, setVoulu] = useState<number | null>(null);
  const chez = t.mode === "chez-soi" ? e.biens.find((b) => b.id === t.bienId) : null;
  const cible = voulu ?? surface;
  const cout = coutDemenager(e);
  return (
    <section className="volet j-carte">
      <h2>{chez ? "Chez vous" : "En location"}</h2>
      <dl className="j-detail">
        {chez && (
          <div>
            <dt>
              <Vers bien={chez.id} className="lien font-semibold">
                {chez.nom}
              </Vers>
            </dt>
            <dd>{surface}&nbsp;m²</dd>
          </div>
        )}
        {t.mode === "locataire" && (
          <div>
            <dt>
              {surface}&nbsp;m² {VILLES[t.ville].a}
            </dt>
            <dd>{eur(t.loyer)} par mois</dd>
          </div>
        )}
        <div>
          <dt>Il en faudrait pour votre foyer</dt>
          <dd>{voulue}&nbsp;m²</dd>
        </div>
      </dl>
      {t.mode === "locataire" && (
        <div className="mt-3">
          <Curseur
            libelle="Changer de location"
            valeur={cible}
            min={16}
            max={Math.max(110, surface)}
            pas={1}
            dire={`${cible}\u00a0m²`}
            changer={setVoulu}
            aide={
              cible === surface
                ? "Le logement d'aujourd'hui."
                : `${eur(loyerPour(e, cible))} par mois au prix du marché, et ${eur(cout)} de déménagement.`
            }
          />
          {cible !== surface && (
            <button
              type="button"
              className="bouton mt-3"
              disabled={e.compte < cout}
              onClick={() => {
                jouer((x) => changerDeLocation(x, cible));
                setVoulu(null);
              }}
            >
              Déménager
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Famille({ partie: e }: { partie: Partie }) {
  const { conjoint, enfants } = e.moi;
  const nes = enfants.filter((n) => n <= e.mois);
  const attendu = enfants.some((n) => n > e.mois);
  if (!conjoint && !nes.length && !attendu && !e.dettes.length) return null;
  const age = (n: number) => {
    const m = e.mois - n;
    return m < 24 ? `${m} mois` : `${Math.floor(m / 12)} ans`;
  };
  return (
    <section className="volet j-carte">
      <h2>Autour de vous</h2>
      <dl className="j-detail">
        {conjoint && (
          <div>
            <dt>{conjoint.prenom}</dt>
            <dd>{conjoint.metier || majuscule(CONTRATS[conjoint.contrat])}</dd>
          </div>
        )}
        {nes.map((n, i) => (
          <div key={n}>
            <dt>{nes.length > 1 ? ["L'aîné des enfants", "Le deuxième", "Le troisième", "Le quatrième"][i] ?? "Un enfant" : "Votre enfant"}</dt>
            <dd>{age(n)}</dd>
          </div>
        ))}
        {attendu && (
          <div>
            <dt>Une naissance</dt>
            <dd>Bientôt</dd>
          </div>
        )}
        {e.dettes.map((d, i) => (
          <div key={`${d.libelle}-${i}`}>
            <dt>{d.libelle}</dt>
            <dd>
              {d.mensualite ? `${eur(d.mensualite)}, ` : ""}encore {d.reste} mois
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Le récit ─────────────────────────────────────────────────────────────── */

function Recit({ partie: e }: { partie: Partie }) {
  const [tout, setTout] = useState(false);
  const faits = e.journal.filter((f) => tout || f.poids > 1).toReversed();
  return (
    <section className="mt-10" aria-labelledby="recit">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="recit" className="titre text-[1.5rem]">
          Jusqu&apos;ici
        </h2>
        <Choisir
          nom="Récit"
          valeur={tout ? "tout" : "essentiel"}
          options={[
            { cle: "essentiel", libelle: "L'essentiel" },
            { cle: "tout", libelle: "Tout" },
          ]}
          changer={(v) => setTout(v === "tout")}
        />
      </div>
      <ol className="j-recit">
        {faits.slice(0, tout ? 120 : 60).map((f, i) => (
          <li key={`${f.mois}-${i}`}>
            <Vignette objet={f.objet} />
            <span className="min-w-0">
              <span className="block text-[0.875rem] text-muted-foreground">{majuscule(moisEnMots(f.mois))}</span>
              <span className="block font-[620]">{insecables(f.titre)}</span>
              {f.detail && <span className="block text-[0.9375rem] text-muted-foreground">{insecables(f.detail)}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
