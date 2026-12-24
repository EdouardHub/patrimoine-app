"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Bien } from "@/lib/types";
import { etatBien, nomCourt, type EtatBien } from "@/lib/partie/dire";
import type { ObjetJeu, Partie } from "@/lib/partie/etat";
import {
  batimentJeu,
  ecarter,
  HAUTEURS,
  imageBatiment,
  imageFigurine,
  imageObjet,
  lotirJeu,
  PAR_VILLE,
  planPour,
  projeter,
  type BatimentJeu,
} from "@/lib/partie/plateau";
import { cn } from "@/lib/utils";
import { aller, Vers } from "./chemin";
import { eur, signe } from "./pieces";

/*
  Le quartier du joueur : son logement, ses biens, un terrain libre pour la
  suite. Les fenêtres disent qui est là, les objets ce qui se passe, et la
  figurine se tient devant sa porte.
*/

/** Côté d'une image de bâtiment, recul de son centre, figurine et décor : en unités de scène. */
const COTE = 8.6;
const LEVEE = 1.796;
const FIGURINE = 3;
const DECOR = 2.9;
/** Où le pied d'une petite image touche le sol, en part de sa hauteur. */
const PIED = 0.88;
const PAR_PAGE = 12;
/** Au-delà, l'étiquette ne garde qu'un nom court et ce qui demande une attention. */
const DIRE_ETAT = 6;

interface Habitant {
  cle: string;
  bien: Bien | null;
  batiment: BatimentJeu;
  nom: string;
  etat: EtatBien;
  chez: boolean;
  /** Ce que le mois a laissé ici. */
  solde: number;
}

function habitants(e: Partie): Habitant[] {
  const vie = e.flux.reduce((s, f) => s + (f.bienId ? 0 : f.montant), 0);
  const l = e.biens.map((bien): Habitant => {
    const f = e.fiches[bien.id];
    const chez = e.toit.mode === "chez-soi" && e.toit.bienId === bien.id;
    const propre = e.flux.reduce(
      (s, x) =>
        s + (x.bienId === bien.id && x.genre !== "achat" && x.genre !== "vente" ? x.montant : 0),
      0
    );
    return {
      cle: bien.id,
      bien,
      batiment: batimentJeu(f.traits),
      nom: bien.nom ?? "Votre bien",
      etat: etatBien(e, bien),
      chez,
      solde: propre + (chez ? vie : 0),
    };
  });
  if (e.toit.mode === "locataire") {
    l.unshift({
      cle: "toit",
      bien: null,
      batiment: PAR_VILLE[e.toit.ville],
      nom: "Chez vous",
      etat: { mot: `En location, ${eur(e.toit.loyer)}`, allume: true, ton: "calme" },
      chez: true,
      solde: vie,
    });
  }
  return l;
}

const pc = (v: number, sur: number) => `${(v / sur) * 100}%`;
const SAISON = ["hiver", "hiver", "", "", "", "ete", "ete", "ete", "", "automne", "automne", "hiver"];

export function Plateau({ partie: e, choisi }: { partie: Partie; choisi: string | null }) {
  const tous = habitants(e);
  const pages = Math.ceil((tous.length + 1) / PAR_PAGE);
  const question = e.courrier[0];
  // On montre le quartier dont il est question, sauf si l'on en a choisi un autre depuis.
  const vise = choisi ?? question?.bienId ?? "";
  const [voulue, setVoulue] = useState({ page: 0, pour: "" });
  const visee = Math.floor(tous.findIndex((h) => h.cle === vise) / PAR_PAGE);
  const page = Math.min(pages - 1, visee < 0 || voulue.pour === vise ? voulue.page : visee);
  const ici = tous.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE);
  const plan = planPour(Math.min(PAR_PAGE, ici.length + 1));
  const lots = lotirJeu(ici, plan);
  const defile = useRef<HTMLDivElement>(null);
  // Ce que le mois a laissé ne s'envole qu'une fois : pas en revenant sur cet écran.
  const [arrivee] = useState(e.mois);

  const faits = e.journal.filter((f) => f.mois === e.mois && e.mois > 0);
  /** Ce qui vient d'arriver ici : l'objet se pose sur l'étiquette. */
  const objets = (h: Habitant): ObjetJeu[] => {
    const mien = (id?: string) => (h.bien && id === h.bien.id) || (h.chez && !ici.some((x) => x.cle === id));
    return [
      ...new Set([
        ...(question && mien(question.bienId) ? [question.objet] : []),
        ...faits.filter((x) => mien(x.bienId)).map((x) => x.objet),
      ]),
    ].slice(0, 2);
  };
  /** Ce qui dure : un chantier, une vente. */
  const decor = (h: Habitant): ObjetJeu | null => {
    const f = h.bien && e.fiches[h.bien.id];
    return !f ? null : f.chantier ? "echafaudage" : f.vente || f.cession ? "panneau" : null;
  };

  // Au téléphone la scène défile : elle suit ce qui se passe, ou la figurine.
  const cible =
    lots.find((l) => l.occupant && (choisi ? l.occupant.cle === choisi : question?.bienId === l.occupant.cle)) ??
    lots.find((l) => l.occupant?.chez);
  const suivre = cible ? projeter(cible.x, cible.z).x / plan.large + 0.5 : 0.5;
  const premier = useRef(true);
  useLayoutEffect(() => {
    const el = defile.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({
      left: suivre * el.scrollWidth - el.clientWidth / 2,
      behavior: premier.current ? "instant" : "smooth",
    });
    premier.current = false;
  }, [suivre, plan.cle]);

  // Deux étiquettes voisines qui se touchent s'écartent juste ce qu'il faut.
  const scene = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!scene.current) return;
    const fiches = [...scene.current.querySelectorAll<HTMLElement>(".j-fiche")];
    const ranger = () => {
      const pas = ecarter(
        fiches.map((f) => ({
          x: f.offsetLeft - f.offsetWidth / 2,
          y: f.offsetTop - f.offsetHeight,
          l: f.offsetWidth,
          h: f.offsetHeight,
        }))
      );
      fiches.forEach((f, i) => {
        f.style.translate = pas[i].some(Boolean) ? `${pas[i][0]}px ${pas[i][1]}px` : "";
      });
    };
    ranger();
    const o = new ResizeObserver(ranger);
    for (const f of [scene.current, ...fiches]) o.observe(f);
    return () => o.disconnect();
  }, [e, page]);

  const chez = lots.find((l) => l.occupant?.chez);
  /** Pose une petite image, son pied sur un point du sol. */
  const poser = (x: number, z: number, cote: number) => {
    const p = projeter(x, z);
    return {
      left: pc(p.x + plan.large / 2 - cote / 2, plan.large),
      top: pc(p.y + plan.haut / 2 - cote * PIED, plan.haut),
      width: pc(cote, plan.large),
    };
  };
  const toits = lots.flatMap((l) => {
    const h = l.occupant;
    if (!h) return [];
    const p = projeter(l.x, l.z);
    return { h, x: p.x + plan.large / 2, y: p.y - HAUTEURS[h.batiment] - 0.35 + plan.haut / 2 };
  });
  const sommet = Math.min(plan.haut / 2, ...toits.map((t) => t.y));

  return (
    <div className="j-scene-cadre">
      {pages > 1 && (
        <div className="zooms absolute top-0 left-0 z-40" role="group" aria-label="Quartiers">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={page === i}
              onClick={() => setVoulue({ page: i, pour: vise })}
            >
              Quartier {i + 1}
            </button>
          ))}
        </div>
      )}
      <div ref={defile} className="j-defile">
        <div
          ref={scene}
          className="j-scene"
          data-saison={SAISON[e.mois % 12]}
          style={
            {
              aspectRatio: `${plan.large} / ${plan.haut}`,
              "--u": plan.large,
              "--ratio": plan.large / plan.haut,
              // La place à garder au-dessus pour l'étiquette la plus haute.
              "--sommet": sommet / plan.large,
            } as React.CSSProperties
          }
        >
          <Image
            src={`/miniatures/quartier-${plan.cle}.webp`}
            width={plan.px[0]}
            height={plan.px[1]}
            alt=""
            unoptimized
            loading="eager"
            fetchPriority="high"
            className="j-sol"
          />
          {lots.map((l, i) => {
            const p = projeter(l.x, l.z);
            const boite = {
              left: pc(p.x + plan.large / 2 - COTE / 2, plan.large),
              top: pc(p.y - LEVEE + plan.haut / 2 - COTE / 2, plan.haut),
              width: pc(COTE, plan.large),
              zIndex: 10 + i,
            };
            const h = l.occupant;
            if (!h) {
              return (
                <Vers key={`libre-${i}`} vue="annonces" className="j-bien" style={boite} title="Chercher un bien">
                  <Image src="/miniatures/terrain.webp" width={640} height={640} sizes="320px" alt="" loading="eager" />
                  <span className="q-zone" />
                  <span className="sr-only">Chercher un bien</span>
                </Vers>
              );
            }
            const pris = choisi === h.cle;
            const pose = decor(h);
            return (
              <div
                key={h.cle}
                className={cn("j-bien j-pose", choisi && !pris && "j-eteint")}
                style={{ ...boite, animationDelay: `${i * 55}ms` }}
              >
                {([false, true] as const).map((plein) => (
                  <Image
                    key={String(plein)}
                    src={imageBatiment(h.batiment, plein)}
                    width={640}
                    height={640}
                    sizes="320px"
                    alt=""
                    loading="eager"
                    style={plein ? { opacity: h.etat.allume ? 1 : 0 } : undefined}
                  />
                ))}
                {pose && (
                  <Image
                    key={pose}
                    src={imageObjet(pose)}
                    width={300}
                    height={300}
                    sizes="128px"
                    alt=""
                    loading="eager"
                    className="j-decor"
                    data-quoi={pose}
                    style={{ width: pc(DECOR, COTE) }}
                  />
                )}
                <button
                  type="button"
                  className="q-zone"
                  aria-pressed={h.bien ? pris : undefined}
                  aria-label={`${h.nom}, ${h.etat.mot}`}
                  onClick={() =>
                    h.bien ? aller({ bien: pris ? null : h.cle }) : aller({ vue: "vous" })
                  }
                />
              </div>
            );
          })}

          {chez && (
            <span className="j-figurine" style={poser(chez.x + 0.25, chez.z + 3, FIGURINE)}>
              <Image
                key={e.mois}
                src={imageFigurine(e.moi.figurine)}
                width={520}
                height={520}
                sizes="128px"
                alt=""
                loading="eager"
              />
            </span>
          )}

          {toits.map(({ h, x, y }) => {
            const poses = objets(h);
            const place = { left: pc(x, plan.large), top: pc(y, plan.haut) };
            return (
              <div key={h.cle} className="contents" aria-hidden="true">
                <div
                  className={cn("q-fiche j-fiche", choisi === h.cle && "q-choisie", poses.length > 0 && "j-fiche-chargee")}
                  data-ton={h.etat.ton}
                  style={{ ...place, maxWidth: pc(11, plan.large) }}
                >
                  <b>{ici.length <= DIRE_ETAT ? h.nom : nomCourt(h.nom)}</b>
                  {ici.length <= DIRE_ETAT ? (
                    <span>{h.etat.mot}</span>
                  ) : (
                    h.etat.ton !== "calme" && <span>{h.etat.bref ?? h.etat.mot}</span>
                  )}
                  {poses.map((objet, i) => (
                    <Image
                      key={`${objet}-${e.mois}`}
                      src={imageObjet(objet)}
                      width={300}
                      height={300}
                      sizes="96px"
                      alt=""
                      loading="eager"
                      className="j-objet"
                      style={{ "--i": i } as React.CSSProperties}
                    />
                  ))}
                </div>
                {e.mois !== arrivee && Math.abs(h.solde) >= 1 && (
                  <span key={e.mois} className={cn("j-sou", h.solde < 0 && "j-sou-moins")} style={place}>
                    {signe(h.solde)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
