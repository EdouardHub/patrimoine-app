"use client";

import {
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { cocherEvenement } from "@/app/app/actions";
import { useGeste } from "@/components/suivi/soumission";
import type { Occupation } from "@/lib/calendrier";
import { ajouterJours, ecartJours, rangSemaine } from "@/lib/dates";
import { formatJour } from "@/lib/format";
import {
  distance,
  etatLe,
  HAUTEUR,
  lotir,
  PAR_QUARTIER,
  planPour,
  presentLe,
  projeter,
  type Batiment,
  type Mouvement,
  type Objet,
} from "@/lib/quartier";
import { cn } from "@/lib/utils";

/*
  L'accueil : le parc sur son plateau, un jour à la fois. Une fenêtre allumée,
  c'est quelqu'un ; un objet posé devant un bien, c'est ce qui s'y passe ce
  jour-là. Tout ce que montre la scène se lit aussi dans les cartes.
*/

export interface BienQuartier {
  id: string;
  nom: string;
  batiment: Batiment;
  courte: boolean;
  occupations: Occupation[];
}

/** Jours passés gardés à portée, et jours affichés sur la réglette. */
const AVANT = 3;
const LARGE = 35;
const ETROIT = 14;
/** Côté d'une image de bâtiment, et recul de son centre, en unités de scène. */
const COTE = 8.6;
const LEVEE = 1.796;
const JETON = 2.64;
/** Au-delà, un quartier garde les noms et laisse les états aux cartes. */
const DIRE_ETAT = 6;
const LIGNES = 4;

const PETIT = "(max-width: 639px)";
const ecouter = (f: () => void) => {
  const m = window.matchMedia(PETIT);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};

const enToutesLettres = (iso: string, annee: string) => {
  const t = new Date(iso)
    .toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: iso.slice(0, 4) === annee ? undefined : "numeric",
      timeZone: "UTC",
    })
    .replace(/ 1 /, " 1er ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const enBref = (iso: string) =>
  `${new Date(iso).toLocaleDateString("fr-FR", { weekday: "short", timeZone: "UTC" })} ${formatJour(iso)}`;
const moisCourt = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" });

const TEINTE: Record<Objet, string> = {
  valise: "#b4583a",
  cles: "#b4583a",
  menage: "#075b49",
  outils: "#075b49",
  releve: "#075b49",
  visite: "#a67c22",
  panier: "#a67c22",
  recu: "#a67c22",
  courrier: "#a67c22",
  note: "#a67c22",
};

export function Quartier({
  biens,
  mouvements,
  jour,
  horizon,
}: {
  biens: BienQuartier[];
  mouvements: Mouvement[];
  jour: string;
  /** Jours à venir couverts par `mouvements`. */
  horizon: number;
}) {
  const [n, setN] = useState(0);
  const [depart, setDepart] = useState(-AVANT);
  const [choix, setChoix] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [joue, setJoue] = useState(false);
  const etroit = useSyncExternalStore(
    ecouter,
    () => window.matchMedia(PETIT).matches,
    () => false
  );
  const defile = useRef<HTMLDivElement>(null);
  const { lancer, enCours, erreur } = useGeste();

  const vus = etroit ? ETROIT : LARGE;
  const date = ajouterJours(jour, n);
  const pages = Math.ceil(biens.length / PAR_QUARTIER);
  const ici = biens.slice(page * PAR_QUARTIER, (page + 1) * PAR_QUARTIER);
  const plan = planPour(ici.length);
  const lots = lotir(ici, plan);
  const choisi = biens.find((b) => b.id === choix) ?? null;
  const nomDe = (id: string) => biens.find((b) => b.id === id)?.nom ?? "";

  function aller(k: number) {
    const cible = Math.max(-AVANT, Math.min(horizon, k));
    setN(cible);
    if (cible < depart || cible >= depart + vus) {
      setDepart(
        Math.max(-AVANT, Math.min(horizon - vus + 1, cible - Math.floor(vus / 2)))
      );
    }
  }

  const fin = depart + vus - 1;
  useEffect(() => {
    if (!joue) return;
    const t = setInterval(() => {
      if (n >= fin) setJoue(false);
      else setN(n + 1);
    }, 700);
    return () => clearInterval(t);
  }, [joue, n, fin]);

  const suivis = mouvements.filter((m) => !choix || m.bienId === choix);
  const duJour = suivis.filter((m) => m.date === date);
  const ensuite = suivis.filter((m) => m.date > date && m.fait !== true).slice(0, 3);
  // Qui dort là depuis un autre jour : ni arrivée ni départ, mais une nuit de plus.
  const enCoursDeSejour = biens.flatMap((b) => {
    if (!b.courte || (choix && b.id !== choix)) return [];
    const o = presentLe(b.occupations, date);
    if (!o?.debut || !o.fin || o.debut === date) return [];
    return {
      cle: o.cle,
      titre: o.nom ?? "Séjour en cours",
      detail: `${b.nom}, nuit ${ecartJours(o.debut, date) + 1} sur ${ecartJours(o.debut, o.fin)}`,
    };
  });
  const lignes = [
    ...duJour.map((m) => ({ m, s: null })),
    ...enCoursDeSejour.map((s) => ({ m: null, s })),
  ];

  // Au téléphone la scène défile : elle part du milieu, puis suit ce qui s'y pose.
  const pose = duJour.find((m) => ici.some((b) => b.id === m.bienId));
  const lotPose = pose && lots.find((l) => l.occupant?.id === pose.bienId);
  const suivre = lotPose
    ? projeter(lotPose.x, lotPose.z).x / plan.large + 0.5
    : null;
  const premier = useRef(true);
  useLayoutEffect(() => {
    const el = defile.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const x = (suivre ?? 0.5) * el.scrollWidth - el.clientWidth / 2;
    if (premier.current) el.scrollLeft = x;
    else if (suivre != null) el.scrollTo({ left: x, behavior: "smooth" });
    premier.current = false;
  }, [suivre]);

  const courtes = biens.filter((b) => (choix ? b.id === choix : b.courte));
  const jours = Array.from({ length: LARGE }, (_, i) => {
    const k = depart + i;
    const d = ajouterJours(jour, k);
    return {
      k,
      d,
      part: courtes.length
        ? courtes.filter((b) => presentLe(b.occupations, d)).length / courtes.length
        : null,
      points: [
        ...new Set(suivis.filter((m) => m.date === d).map((m) => TEINTE[m.objet])),
      ],
    };
  });

  const titre = enToutesLettres(date, jour.slice(0, 4));
  const pc = (v: number, sur: number) => `${(v / sur) * 100}%`;

  return (
    <section className="quartier" aria-label="Le quartier, jour par jour">
      <header className="q-tete">
        <div className="min-w-0">
          <h1 className="titre text-[1.75rem] sm:text-[2.125rem]">{titre}</h1>
          <p className="mt-1 text-muted-foreground">{distance(jour, date)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pages > 1 && (
            <div className="zooms" role="group" aria-label="Biens affichés">
              {Array.from({ length: pages }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={page === i}
                  onClick={() => {
                    setPage(i);
                    setChoix(null);
                  }}
                >
                  {i * PAR_QUARTIER + 1} à{" "}
                  {Math.min(biens.length, (i + 1) * PAR_QUARTIER)}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="bouton-2"
            onClick={() => {
              if (!joue) setN(depart);
              setJoue(!joue);
            }}
          >
            {joue ? "Arrêter" : "Dérouler les jours"}
          </button>
          <button
            type="button"
            className="bouton-2"
            onClick={() => {
              setJoue(false);
              setChoix(null);
              setN(0);
              setDepart(-AVANT);
            }}
          >
            Aujourd&apos;hui
          </button>
        </div>
      </header>

      <div className="q-corps">
      <div className="q-haut">
        <div ref={defile} className="q-defile">
          <div
            className="q-scene"
            style={
              {
                aspectRatio: `${plan.large} / ${plan.haut}`,
                "--u": plan.large,
                "--ratio": plan.large / plan.haut,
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
              className="absolute inset-0 size-full"
            />
            {lots.map((l, i) => {
              const p = projeter(l.x, l.z);
              const boite = {
                left: pc(p.x + plan.large / 2 - COTE / 2, plan.large),
                top: pc(p.y - LEVEE + plan.haut / 2 - COTE / 2, plan.haut),
                width: pc(COTE, plan.large),
                zIndex: 10 + i,
              };
              const b = l.occupant;
              if (!b) {
                return (
                  <Link
                    key={`libre-${i}`}
                    href="/app/biens/nouveau"
                    aria-label="Ajouter un bien"
                    title="Ajouter un bien"
                    className="q-bien"
                    style={boite}
                  >
                    <Image
                      src="/miniatures/terrain.webp"
                      width={640}
                      height={640}
                      sizes="320px"
                      alt=""
                    />
                    <span className="q-zone" />
                  </Link>
                );
              }
              const etat = etatLe(b.occupations, b.courte, date);
              const allume = presentLe(b.occupations, date) != null;
              const pris = choix === b.id;
              return (
                <div
                  key={b.id}
                  className={cn("q-bien", choix && !pris && "q-eteint")}
                  style={boite}
                >
                  {(["vide", "plein"] as const).map((v) => (
                    <Image
                      key={v}
                      src={`/miniatures/${b.batiment}-${v}.webp`}
                      width={640}
                      height={640}
                      sizes="320px"
                      alt=""
                      loading="eager"
                      style={v === "plein" ? { opacity: allume ? 1 : 0 } : undefined}
                    />
                  ))}
                  <button
                    type="button"
                    className="q-zone"
                    aria-pressed={pris}
                    aria-label={`${b.nom}, ${etat}`}
                    onClick={() => setChoix(pris ? null : b.id)}
                  />
                </div>
              );
            })}
            {lots.map((l) => {
              const b = l.occupant;
              if (!b) return null;
              return duJour
                .filter((m) => m.bienId === b.id)
                .slice(0, 3)
                .map((m, i) => {
                  const p = projeter(l.x - 2.1 + i * 2.7, l.z + 4.25);
                  return (
                    <Image
                      key={`${date}-${m.cle}`}
                      src={`/miniatures/${m.objet}.webp`}
                      width={300}
                      height={300}
                      sizes="96px"
                      alt=""
                      loading="eager"
                      className="q-jeton"
                      style={{
                        left: pc(p.x + plan.large / 2 - JETON / 2, plan.large),
                        top: pc(p.y - 0.66 + plan.haut / 2 - 1.52, plan.haut),
                        width: pc(JETON, plan.large),
                        zIndex: 24 + i,
                        animationDelay: `${i * 110}ms`,
                      }}
                    />
                  );
                });
            })}
            {lots.map((l) => {
              const b = l.occupant;
              if (!b) return null;
              const p = projeter(l.x, l.z);
              return (
                <div
                  key={b.id}
                  aria-hidden="true"
                  className={cn("q-fiche", choix === b.id && "q-choisie")}
                  style={{
                    left: pc(p.x + plan.large / 2, plan.large),
                    top: pc(p.y - HAUTEUR[b.batiment] - 0.35 + plan.haut / 2, plan.haut),
                    maxWidth: pc(11, plan.large),
                  }}
                >
                  <b>{b.nom}</b>
                  {ici.length <= DIRE_ETAT && (
                    <span>{etatLe(b.occupations, b.courte, date)}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="q-cartes">
          <section className="volet q-carte q-carte-jour">
            <div className="flex items-baseline justify-between gap-3 px-2 pb-1.5">
              <h2 className="truncate text-[1.0625rem] font-[650]">
                {choisi?.nom ?? (n === 0 ? "Aujourd'hui" : "Ce jour-là")}
              </h2>
              {choisi && (
                <Link
                  href={`/app/biens/${choisi.id}`}
                  className="lien flex-none text-[0.9375rem] font-semibold text-secondary"
                >
                  Ouvrir la fiche
                </Link>
              )}
            </div>
            {choisi && (
              <p className="px-2 pb-1.5 text-[0.9375rem] text-muted-foreground">
                {etatLe(choisi.occupations, choisi.courte, date)}
              </p>
            )}
            {erreur && (
              <p role="alert" className="px-2 pb-2 font-semibold text-destructive">
                {erreur}
              </p>
            )}
            <ul>
              {lignes.slice(0, LIGNES).map(({ m, s }) =>
                m ? (
                  <LigneJour
                    key={m.cle}
                    m={m}
                    lieu={choisi ? null : nomDe(m.bienId)}
                    enCours={enCours}
                    cocher={(fait, prevoir) =>
                      lancer(() => {
                        prevoir();
                        return cocherEvenement(m.id, fait);
                      })
                    }
                  />
                ) : (
                  <li key={s.cle} className="q-ligne">
                    <Vignette objet="valise" />
                    <Texte titre={s.titre} detail={s.detail} />
                  </li>
                )
              )}
            </ul>
            {!lignes.length && (
              <p className="px-2 pb-1.5 text-muted-foreground">
                Rien de prévu ce jour.
              </p>
            )}
            {lignes.length > LIGNES && (
              <Link
                href={`/app/calendrier?mois=${date.slice(0, 7)}`}
                className="lien mx-2 my-1.5 inline-block text-[0.9375rem] font-semibold"
              >
                {lignes.length - LIGNES} de plus au calendrier
              </Link>
            )}
          </section>

          <section className="volet q-carte q-carte-suite">
            <h2 className="px-2 pb-1 text-[1.0625rem] font-[650]">Ensuite</h2>
            <ul>
              {ensuite.map((m) => (
                <li key={m.cle}>
                  <button
                    type="button"
                    className="q-ligne q-bouton"
                    onClick={() => {
                      setJoue(false);
                      aller(ecartJours(jour, m.date));
                    }}
                  >
                    <Vignette objet={m.objet} petit />
                    <Texte
                      titre={m.titre}
                      detail={[enBref(m.date), !choisi && nomDe(m.bienId)]
                        .filter(Boolean)
                        .join(", ")}
                    />
                  </button>
                </li>
              ))}
            </ul>
            {!ensuite.length && (
              <p className="px-2 pb-1.5 text-muted-foreground">
                Rien de daté dans les trois mois.
              </p>
            )}
          </section>
        </div>
      </div>

      <div className="volet q-rail">
        <div className="flex" aria-hidden="true">
          {jours.map(({ k, d, part, points }, i) => (
            <div
              key={k}
              className={cn(
                "q-jour",
                i >= ETROIT && "max-sm:hidden",
                rangSemaine(d) > 4 && "q-repos"
              )}
            >
              <span className={cn("q-init", (d.endsWith("-01") || i === 0) && "q-mois")}>
                {d.endsWith("-01") || i === 0
                  ? moisCourt(d)
                  : "LMMJVSD"[rangSemaine(d)]}
              </span>
              <span
                className={cn("q-num", k === n && "q-pris", k === 0 && "q-auj")}
              >
                {Number(d.slice(8))}
              </span>
              {part != null && (
                <span className="q-nuit">
                  <i style={{ opacity: part }} />
                </span>
              )}
              <span className="flex h-[7px] gap-[3px]">
                {points.map((c) => (
                  <i key={c} className="size-[7px] rounded-full" style={{ background: c }} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <input
          type="range"
          min={depart}
          max={fin}
          step={1}
          value={n}
          onChange={(e) => {
            setJoue(false);
            setN(Number(e.target.value));
          }}
          aria-label="Jour affiché"
          aria-valuetext={`${titre}, ${lignes.length ? lignes.map((l) => l.m?.titre ?? l.s?.titre).join(", ") : "rien de prévu"}`}
        />
      </div>
      </div>
    </section>
  );
}

function Vignette({ objet, petit = false }: { objet: Objet; petit?: boolean }) {
  return (
    <Image
      src={`/miniatures/${objet}.webp`}
      width={300}
      height={300}
      sizes="96px"
      alt=""
      loading="eager"
      className={cn("mx-1 my-0.5 flex-none", petit ? "size-10.5" : "size-12.5")}
    />
  );
}

function Texte({ titre, detail }: { titre: string; detail?: string | null }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-[620] break-words">{titre}</span>
      {detail && (
        <span className="block text-[0.90625rem] leading-snug text-muted-foreground">
          {detail}
        </span>
      )}
    </span>
  );
}

function LigneJour({
  m,
  lieu,
  enCours,
  cocher,
}: {
  m: Mouvement;
  lieu: string | null;
  enCours: boolean;
  cocher: (fait: boolean, prevoir: () => void) => void;
}) {
  const [fait, prevoir] = useOptimistic(m.fait);
  return (
    <li className={cn("q-ligne", fait && "opacity-60")}>
      <Vignette objet={m.objet} />
      <Texte titre={m.titre} detail={[lieu, m.detail].filter(Boolean).join(", ")} />
      {fait != null && (
        <label
          className="grid size-11 flex-none cursor-pointer place-items-center"
          title={fait ? "Fait" : "À faire"}
        >
          <span className="sr-only">Fait : {m.titre}</span>
          <input
            type="checkbox"
            checked={fait}
            disabled={enCours}
            onChange={(x) => {
              const v = x.target.checked;
              cocher(v, () => prevoir(v));
            }}
            className="size-5.5 accent-secondary"
          />
        </label>
      )}
    </li>
  );
}
