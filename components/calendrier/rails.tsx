"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cocherEvenement } from "@/app/app/actions";
import { useGeste } from "@/components/suivi/soumission";
import { Volet } from "@/components/suivi/tableau";
import { nuitsDuMois, type Entree, type Occupation } from "@/lib/calendrier";
import {
  ajouterJours,
  ajouterMois,
  ecartJours,
  moisDe,
  rangSemaine,
} from "@/lib/dates";
import { formatDate, formatEuros, formatJour, formatMois } from "@/lib/format";
import { distance, OBJET, presentLe, type Batiment } from "@/lib/quartier";
import type { TypeEvenement } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ListeEntrees } from "./entrees";
import {
  SaisieEvenement,
  type Apercu,
  type BienCalendrier,
  type Ouverture,
} from "./saisie";

/*
  Tout le parc sur des rails : une rainure par bien, une dalle par occupant, un
  objet par événement. Les positions sont des multiples de --w (un jour), que la
  feuille de style calcule : changer d'échelle n'anime que cette largeur.
  Au-dessous, la liste du mois redit tout, au clavier comme au lecteur d'écran.
*/

export interface LigneRail {
  id: string;
  nom: string;
  batiment: Batiment;
  courte: boolean;
  /** Terme d'un bail d'habitation : au-delà, il se reconduit. */
  terme: string | null;
  occupations: Occupation[];
  entrees: Entree[];
}

const ZOOMS = [
  ["semaine", "Semaine"],
  ["mois", "Mois"],
  ["trimestre", "Trimestre"],
] as const;
type Zoom = (typeof ZOOMS)[number][0];

interface Props {
  lignes: LigneRail[];
  biens: BienCalendrier[];
  personnes: Partial<Record<TypeEvenement, string[]>>;
  /** Tâches en attente, tous mois confondus. */
  aFaire: Entree[];
  /** Mois demandé, et étendue des rails autour de lui. */
  mois: string;
  du: string;
  au: string;
  jour: string;
}

export function Rails(props: Props) {
  const [zoom, setZoom] = useState<Zoom>("mois");
  // Une autre étendue repart de zéro ; l'échelle choisie, elle, reste.
  return <Voies key={props.du} {...props} zoom={zoom} setZoom={setZoom} />;
}

/** Une plage de jours, en rangs depuis le début des rails. */
interface Plage {
  bienId: string;
  de: number;
  a: number;
}

const jourDeSemaine = (iso: string, style: "long" | "short") =>
  new Date(iso).toLocaleDateString("fr-FR", { weekday: style, timeZone: "UTC" });
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const nuits = (n: number) => `${n} nuit${n > 1 ? "s" : ""}`;
const x = (k: number) => `calc(var(--w) * ${k})`;
/** Où l'on regarde : aux deux cinquièmes de la largeur visible. */
const REGARD = 0.4;

function Voies({
  lignes,
  biens,
  personnes,
  aFaire,
  mois,
  du,
  au,
  jour,
  zoom,
  setZoom,
}: Props & { zoom: Zoom; setZoom: (z: Zoom) => void }) {
  const router = useRouter();
  const n = ecartJours(du, au) + 1;
  const k = (iso: string) => ecartJours(du, iso);
  const auj = k(jour);
  const visible = auj >= 0 && auj < n;

  const table = useRef<HTMLDivElement>(null);
  const piste = useRef<HTMLDivElement>(null);
  const panneau = useRef<HTMLDivElement>(null);
  const boucle = useRef(0);
  const regard = useRef(0);
  const [vu, setVu] = useState<number | null>(null);
  const [moisVu, setMoisVu] = useState(mois);
  const [vise, setVise] = useState<{ cle: string; tour: number } | null>(null);
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);
  const [rang, setRang] = useState(0);
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [trace, setTrace] = useState<Plage | null>(null);
  const prise = useRef<{ bienId: string; k: number } | null>(null);
  const doigt = useRef(false);
  // Ce qui était là à l'ouverture ; le reste vient d'être posé et s'emboîte.
  const [connues] = useState(
    () =>
      new Set(
        lignes.flatMap((l) => [
          ...l.occupations.map((o) => o.cle),
          ...l.entrees.map((e) => e.cle),
        ])
      )
  );

  /* ── Mesures et défilement ─────────────────────────────────────────────── */

  /** null pendant un changement d'étendue : l'ancienne table vient de partir. */
  const mesurer = useCallback(() => {
    const el = table.current;
    if (!el || !piste.current) return null;
    const col = el.querySelector<HTMLElement>(".r-tete")!.offsetWidth;
    const w = (piste.current.offsetWidth - col) / n;
    return { el, col, w, vue: el.clientWidth - col };
  }, [n]);

  const caler = useCallback(
    (rangJour: number, part = REGARD) => {
      const m = mesurer();
      if (!m) return;
      const { el, w, vue } = m;
      el.scrollLeft = rangJour * w - vue * part;
      regard.current = (el.scrollLeft + vue * REGARD) / w;
    },
    [mesurer]
  );

  const arrivee = mois === moisDe(jour) ? auj + 0.5 : ecartJours(du, mois);
  const partArrivee = mois === moisDe(jour) ? REGARD : 0.02;
  useLayoutEffect(() => {
    caler(arrivee, partArrivee);
  }, [caler, arrivee, partArrivee]);

  // La fenêtre change de taille : le même jour reste sous les yeux.
  useEffect(() => {
    const o = new ResizeObserver(() => {
      if (!boucle.current) caler(regard.current);
    });
    o.observe(table.current!);
    return () => {
      o.disconnect();
      cancelAnimationFrame(boucle.current);
    };
  }, [caler]);

  function defiler() {
    const m = mesurer();
    if (!m) return;
    const { el, w, vue } = m;
    if (!boucle.current) regard.current = (el.scrollLeft + vue * REGARD) / w;
    const d = Math.max(0, Math.min(n - 1, Math.floor(regard.current)));
    setMoisVu(moisDe(ajouterJours(du, d)));
  }

  function zoomer(z: Zoom) {
    const avant = mesurer();
    if (z === zoom || !avant) return;
    cancelAnimationFrame(boucle.current);
    const { el, w, vue } = avant;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duree = calme ? 0 : 520;
    // Aujourd'hui s'il est à l'écran, sinon le jour regardé.
    const surAuj = (auj + 0.5) * w - el.scrollLeft;
    const pivot =
      visible && surAuj > 0 && surAuj < vue ? auj + 0.5 : regard.current;
    const de = pivot * w - el.scrollLeft;
    let t0 = 0;
    piste.current!.style.transition = `--w ${duree}ms cubic-bezier(0.65, 0, 0.35, 1)`;
    setZoom(z);
    const suivre = (t: number) => {
      t0 ||= t;
      const p = duree ? Math.min(1, Math.max(0, (t - t0) / duree)) : 1;
      const m = mesurer();
      if (!m) return;
      m.el.scrollLeft = pivot * m.w - (de + (m.vue * REGARD - de) * p);
      // Quelques images de plus : la largeur finit de se poser.
      if (t - t0 < duree + 80) {
        boucle.current = requestAnimationFrame(suivre);
        return;
      }
      boucle.current = 0;
      if (piste.current) piste.current.style.transition = "";
      caler(pivot);
    };
    boucle.current = requestAnimationFrame(suivre);
  }

  function aller(iso: string, part = REGARD, cle?: string) {
    if (cle) setVise((v) => ({ cle, tour: (v?.tour ?? 0) + 1 }));
    if (iso < du || iso > au) {
      router.push(`/app/calendrier?mois=${iso.slice(0, 7)}`, { scroll: false });
      return;
    }
    const m = mesurer();
    if (!m) return;
    const { el, w, vue } = m;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({
      left: (k(iso) + (part === REGARD ? 0.5 : 0)) * w - vue * part,
      behavior: calme ? "auto" : "smooth",
    });
  }

  /* ── Pose d'un séjour ──────────────────────────────────────────────────── */

  const jourSous = (e: { clientX: number }) => {
    const m = mesurer();
    if (!m) return -1;
    const { el, col, w } = m;
    return (e.clientX - el.getBoundingClientRect().left - col + el.scrollLeft) / w;
  };
  const libre = (l: LigneRail, de: number, a: number) =>
    de >= 0 &&
    a <= n &&
    !l.occupations.some(
      (o) => (!o.debut || k(o.debut) < a) && (!o.fin || k(o.fin) > de)
    );

  function ouvrir(o: Ouverture) {
    setOuverture(o);
    setRang((r) => r + 1);
    const id = o.evenement?.bien_id ?? o.bienId;
    requestAnimationFrame(() => {
      const p = panneau.current;
      if (!p) return;
      const ligne = id && document.getElementById(`rail-${id}`);
      if (window.matchMedia("(min-width: 1024px)").matches) {
        // Le formulaire reste au bas de l'écran : la ligne passe au-dessus.
        const cache = ligne
          ? ligne.getBoundingClientRect().bottom - p.getBoundingClientRect().top + 14
          : 0;
        if (cache > 0) window.scrollBy({ top: cache });
      } else {
        p.scrollIntoView({ block: "nearest" });
      }
      // Au doigt, le clavier cacherait ce qu'on vient de poser.
      if (doigt.current) return;
      p.querySelector<HTMLElement>(
        id ? "[name=personne]" : "select, input:not([type=hidden])"
      )?.focus({ preventScroll: true });
    });
  }

  function debuter(l: LigneRail, e: React.PointerEvent<HTMLDivElement>) {
    doigt.current = e.pointerType === "touch";
    if (doigt.current || e.button || !l.courte) return;
    if ((e.target as HTMLElement).closest("a, button")) return;
    const nuit = Math.floor(jourSous(e) - 0.5);
    if (!libre(l, nuit, nuit + 1)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    prise.current = { bienId: l.id, k: nuit };
    setTrace({ bienId: l.id, de: nuit, a: nuit + 1 });
  }

  function tirer(l: LigneRail, e: React.PointerEvent) {
    const p = prise.current;
    if (!p) return;
    const m = Math.floor(jourSous(e) - 0.5);
    let de = p.k;
    let a = p.k + 1;
    if (m > p.k) while (a < m + 1 && libre(l, de, a + 1)) a++;
    else while (de > m && libre(l, de - 1, a)) de--;
    setTrace((t) =>
      t && (t.de !== de || t.a !== a) ? { bienId: l.id, de, a } : t
    );
  }

  function lacher(l: LigneRail) {
    if (!prise.current || !trace) return;
    prise.current = null;
    poser(l, trace.de, trace.a);
    setTrace(null);
  }

  const poser = (l: LigneRail, de: number, a: number) =>
    ouvrir({
      bienId: l.id,
      type: "sejour",
      date: ajouterJours(du, de),
      fin: ajouterJours(du, a),
    });

  /** Au doigt, un jour touché suffit ; sur un bail, le clic note autre chose. */
  function toucher(l: LigneRail, e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest("a, button")) return;
    if (!l.courte) {
      ouvrir({ bienId: l.id, date: ajouterJours(du, Math.floor(jourSous(e))) });
      return;
    }
    if (!doigt.current) return;
    const nuit = Math.floor(jourSous(e) - 0.5);
    if (libre(l, nuit, nuit + 1)) poser(l, nuit, nuit + 1);
  }

  // Enregistré hors des rails : on le dit plutôt que de laisser chercher.
  const [dernier, setDernier] = useState<string | null>(null);
  const fermer = useCallback((date?: string) => {
    setOuverture(null);
    setApercu(null);
    if (date) setDernier(date);
  }, []);
  const ailleurs = dernier && (dernier < du || dernier > au) ? dernier : null;

  const edite = ouverture?.evenement ?? null;
  const projet: Plage | null =
    trace ??
    (apercu &&
    apercu.type === "sejour" &&
    apercu.fin &&
    apercu.debut &&
    apercu.fin > apercu.debut &&
    !(edite && edite.debut === apercu.debut && edite.fin === apercu.fin)
      ? { bienId: apercu.bienId, de: k(apercu.debut), a: k(apercu.fin) }
      : null);

  /* ── Rendu ─────────────────────────────────────────────────────────────── */

  const montre = vu ?? auj;
  const dateVue = ajouterJours(du, montre);
  const moisDesRails: string[] = [];
  for (let m = du; m <= au; m = ajouterMois(m, 1)) moisDesRails.push(m);
  const finDuMois = ajouterJours(ajouterMois(moisVu, 1), -1);
  const duMois = lignes
    .flatMap((l) => l.entrees)
    .filter((e) => e.date <= finDuMois && (e.fin ?? e.date) >= moisVu)
    .sort((a, b) => a.date.localeCompare(b.date));
  const taux = lignes
    .filter((l) => l.courte)
    .map((l) => {
      const m = nuitsDuMois(l.occupations, moisVu);
      return `${l.nom} : ${nuits(m.nuits)} sur ${m.sur}`;
    });
  const fleche =
    "flex size-11 cursor-pointer items-center justify-center rounded-coin hover:bg-[#ebe4d5]";

  return (
    <div>
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-3">
        <div className="mr-auto min-w-0 max-sm:flex-1">
          <h1 className="titre text-[1.75rem] sm:text-[2.125rem]">Calendrier</h1>
          <p className="mt-1 text-muted-foreground">
            {majuscule(jourDeSemaine(dateVue, "long"))} {formatDate(dateVue)}
            {montre === auj && (
              <span className="max-sm:sr-only">, aujourd&apos;hui</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 max-sm:order-last max-sm:w-full max-sm:justify-between">
          <nav aria-label="Mois" className="flex items-center max-sm:-ml-2">
            <button
              type="button"
              aria-label="Mois précédent"
              className={fleche}
              onClick={() => aller(ajouterMois(moisVu, -1), 0.02)}
            >
              <ChevronLeft className="size-5" />
            </button>
            <span
              aria-live="polite"
              className="min-w-31 text-center font-semibold first-letter:uppercase"
            >
              {formatMois(moisVu)}
            </span>
            <button
              type="button"
              aria-label="Mois suivant"
              className={fleche}
              onClick={() => aller(ajouterMois(moisVu, 1), 0.02)}
            >
              <ChevronRight className="size-5" />
            </button>
          </nav>
          <div
            className="zooms max-sm:order-last max-sm:w-full max-sm:[&>button]:flex-1"
            role="group"
            aria-label="Échelle"
          >
            {ZOOMS.map(([z, nom]) => (
              <button
                key={z}
                type="button"
                aria-pressed={zoom === z}
                onClick={() => zoomer(z)}
              >
                {nom}
              </button>
            ))}
          </div>
          <button type="button" className="bouton-2" onClick={() => aller(jour)}>
            Aujourd&apos;hui
          </button>
        </div>
        <button
          type="button"
          className="bouton"
          onClick={() => {
            doigt.current = false;
            ouvrir({
              date: moisVu === moisDe(jour) ? jour : moisVu,
              bienId: lignes.length === 1 ? lignes[0].id : undefined,
            });
          }}
        >
          <Plus aria-hidden="true" />
          Ajouter
        </button>
      </header>

      <div
        ref={table}
        role="region"
        aria-label="Occupation des biens, jour par jour"
        tabIndex={0}
        className="rails mt-4.5"
        data-serre={lignes.length > 7 ? "" : undefined}
        onScroll={defiler}
        onPointerMove={(e) => {
          if (e.pointerType === "touch") return;
          const m = mesurer();
          if (!m) return;
          const d = Math.floor(jourSous(e));
          const dedans =
            e.clientX - m.el.getBoundingClientRect().left > m.col && d >= 0 && d < n;
          setVu(dedans ? d : null);
        }}
        onPointerLeave={() => setVu(null)}
      >
        <div
          ref={piste}
          className="r-piste"
          data-zoom={zoom}
          style={
            {
              "--n": n,
              "--samedi": (12 - rangSemaine(du)) % 7,
            } as React.CSSProperties
          }
        >
          <div className="r-echelle" aria-hidden="true">
            <div className="r-tete z-14!" />
            <div className="r-voie">
              {moisDesRails.map((m) => (
                <div
                  key={m}
                  className="r-mois"
                  style={{
                    left: x(k(m)),
                    width: x(ecartJours(m, ajouterMois(m, 1))),
                  }}
                >
                  <span>{formatMois(m)}</span>
                </div>
              ))}
              {Array.from({ length: n }, (_, i) => {
                if (i === auj) return null;
                const d = ajouterJours(du, i);
                return (
                  <div
                    key={i}
                    className="r-date"
                    data-lundi={rangSemaine(d) === 0 ? "" : undefined}
                    data-pres={Math.abs(i - auj) < 3 ? "" : undefined}
                    data-passe={i < auj ? "" : undefined}
                    data-vu={i === vu ? "" : undefined}
                    style={{ left: x(i + 0.5) }}
                  >
                    <i>{jourDeSemaine(d, "short")} </i>
                    {Number(d.slice(8))}
                  </div>
                );
              })}
            </div>
          </div>

          {lignes.map((l) => (
            <Rang
              key={l.id}
              l={l}
              n={n}
              k={k}
              date={dateVue}
              choisi={edite?.id ?? null}
              projet={projet?.bienId === l.id ? projet : null}
              vise={vise}
              connues={connues}
              debuter={(e) => debuter(l, e)}
              tirer={(e) => tirer(l, e)}
              lacher={() => lacher(l)}
              toucher={(e) => toucher(l, e)}
              modifier={(e) =>
                ouvrir({ evenement: e.evenement!, montant: e.montant })
              }
            />
          ))}

          {vu != null && vu !== auj && (
            <div
              aria-hidden="true"
              className="r-fil"
              style={{ left: `calc(var(--col) + var(--w) * ${vu + 0.5})` }}
            />
          )}
          {visible && (
            <div
              aria-hidden="true"
              className="r-epingle"
              style={{ left: `calc(var(--col) + var(--w) * ${auj + 0.5})` }}
            >
              <b>{Number(jour.slice(8))}</b>
              <i />
            </div>
          )}
        </div>
      </div>

      {ouverture && (
        <div ref={panneau} className="r-panneau mt-5 flex items-start scroll-mt-4 max-lg:scroll-mb-28">
          <Image
            src={`/miniatures/${OBJET[apercu?.type ?? edite?.type ?? "sejour"]}.webp`}
            width={300}
            height={300}
            sizes="96px"
            alt=""
            loading="eager"
            className="mt-5 ml-4 size-16 flex-none max-lg:hidden"
          />
          <SaisieEvenement
            key={rang}
            ouverture={ouverture}
            biens={biens}
            personnes={personnes}
            jour={jour}
            fermer={fermer}
            suivre={setApercu}
            className="min-w-0 flex-1 px-4 py-4 sm:px-5"
          />
        </div>
      )}
      {ailleurs && (
        <p role="status" className="mt-4">
          Enregistré au {formatDate(ailleurs)}, hors des mois affichés.{" "}
          <button
            type="button"
            className="lien cursor-pointer font-semibold"
            onClick={() => aller(ailleurs)}
          >
            Y aller
          </button>
        </p>
      )}

      {aFaire.length > 0 && (
        <AFaire
          entrees={aFaire}
          lignes={lignes}
          jour={jour}
          voir={(e) => aller(e.date, REGARD, e.cle)}
        />
      )}

      <Volet
        titre={majuscule(formatMois(moisVu))}
        detail={taux.length ? taux.join(", ") : undefined}
        className="mt-7"
      >
        <ListeEntrees
          entrees={duMois}
          jour={jour}
          enCours={moisVu === moisDe(jour)}
          parMois={false}
          noms={new Map(lignes.map((l) => [l.id, l.nom]))}
          modifier={(e) => {
            doigt.current = false;
            ouvrir({ evenement: e.evenement!, montant: e.montant });
          }}
          vide="Rien de daté ce mois-ci."
        />
      </Volet>
    </div>
  );
}

/* ── Un bien, sa rainure ──────────────────────────────────────────────────── */

function Rang({
  l,
  n,
  k,
  date,
  choisi,
  projet,
  vise,
  connues,
  debuter,
  tirer,
  lacher,
  toucher,
  modifier,
}: {
  l: LigneRail;
  n: number;
  k: (iso: string) => number;
  /** Jour montré par la miniature. */
  date: string;
  choisi: string | null;
  projet: Plage | null;
  vise: { cle: string; tour: number } | null;
  connues: ReadonlySet<string>;
  debuter: (e: React.PointerEvent<HTMLDivElement>) => void;
  tirer: (e: React.PointerEvent) => void;
  lacher: () => void;
  toucher: (e: React.MouseEvent) => void;
  modifier: (e: Entree) => void;
}) {
  const la = presentLe(l.occupations, date);
  const sejours = new Map(
    l.entrees.filter((e) => e.genre === "sejour").map((e) => [e.cle, e])
  );
  const dalles = l.occupations.flatMap((o, i) => {
    const de = o.debut ? k(o.debut) + 0.5 : 0;
    const a = o.fin ? k(o.fin) + 0.5 : n;
    if (a <= 0 || de >= n) return [];
    return { o, i, de: Math.max(0, de), a: Math.min(n, a), coupeG: de < 0 || !o.debut, coupeD: a > n || !o.fin };
  });
  const derniere = dalles.reduce((m, d) => Math.max(m, d.a), 0);
  // Plusieurs objets le même jour : décalés, aucun ne cache l'autre.
  const pile = new Map<string, number>();

  return (
    <div className="r-rang" id={`rail-${l.id}`}>
      <div className="r-tete">
        <div className="r-mini" aria-hidden="true">
          {(["vide", "plein"] as const).map((v) => (
            <Image
              key={v}
              src={`/miniatures/${l.batiment}-${v}.webp`}
              width={640}
              height={640}
              sizes="96px"
              alt=""
              loading="eager"
              style={v === "plein" ? { opacity: la ? 1 : 0 } : undefined}
            />
          ))}
        </div>
        <div className="min-w-0">
          <Link
            href={`/app/biens/${l.id}`}
            className="r-nom line-clamp-2 text-[0.96875rem] leading-tight font-[650] underline-offset-3 hover:underline"
          >
            {l.nom}
          </Link>
          <div className="r-etat truncate text-[0.875rem] text-muted-foreground">
            {la ? (la.nom ?? "Loué") : l.courte ? "Libre" : "Vacant"}
          </div>
        </div>
      </div>
      <div
        className={cn("r-voie", l.courte ? "cursor-copy" : "cursor-pointer")}
        onPointerDown={debuter}
        onPointerMove={tirer}
        onPointerUp={lacher}
        onPointerCancel={lacher}
        onClick={toucher}
      >
        <div className="r-creux" />
        {!l.courte && derniere < n && (
          <div className="r-vacant" style={{ left: x(derniere) }}>
            <Link href={`/app/location/${l.id}`}>
              {derniere ? "Vacant ensuite, mettre en location" : "Vacant, mettre en location"}
            </Link>
          </div>
        )}
        {dalles.map(({ o, i, de, a, coupeG, coupeD }) => {
          const sejour = sejours.get(o.cle);
          const terme =
            !o.fin && l.terme && k(l.terme) >= 0 && k(l.terme) + 1 < n
              ? k(l.terme) + 1
              : null;
          const nom = o.nom ?? (l.courte ? "Occupé" : "Loué");
          const boite = (d: number, f: number) => ({
            left: `calc(var(--w) * ${d} + 1.5px)`,
            width: `calc(var(--w) * ${f - d} - 3px)`,
          });
          const allure = cn(
            "r-bloc dalle",
            l.courte && i % 2 === 1 && "dalle-rose",
            !connues.has(o.cle) && "r-emboite",
            coupeG && "rounded-l-none",
            coupeD && terme == null && "rounded-r-none"
          );
          const dit = [
            nom,
            o.debut && `du ${formatJour(o.debut)}`,
            o.fin && `au ${formatJour(o.fin)}`,
            sejour?.montant != null && formatEuros(sejour.montant),
          ]
            .filter(Boolean)
            .join(", ");
          return sejour ? (
            <button
              key={o.cle}
              type="button"
              className={allure}
              data-choisi={choisi === o.cle ? "" : undefined}
              aria-label={`Modifier : ${dit}`}
              title={dit}
              style={boite(de, a)}
              onClick={() => modifier(sejour)}
            >
              <span className="r-mot">{nom}</span>
            </button>
          ) : (
            <span key={o.cle} className="contents">
              <Link
                href={`/app/biens/${l.id}`}
                className={allure}
                aria-label={`${l.nom} : ${dit}`}
                title={dit}
                style={boite(de, terme ?? a)}
              >
                <span className="r-mot">{nom}</span>
              </Link>
              {terme != null && (
                <span
                  className="r-bloc dalle dalle-pale rounded-r-none"
                  style={boite(terme, n)}
                >
                  <span className="r-mot">Reconduit, sauf congé</span>
                </span>
              )}
            </span>
          );
        })}
        {projet && (
          <span
            aria-hidden="true"
            className="r-bloc dalle dalle-or pointer-events-none z-3!"
            style={{
              left: `calc(var(--w) * ${projet.de + 0.5} + 1.5px)`,
              width: `calc(var(--w) * ${projet.a - projet.de} - 3px)`,
            }}
          >
            <span className="r-mot">{nuits(projet.a - projet.de)}</span>
            <span className="r-court">{projet.a - projet.de}</span>
          </span>
        )}
        {l.entrees.map((e) => {
          const rangJour = k(e.date);
          if (e.genre === "sejour" || rangJour < 0 || rangJour >= n) return null;
          const deja = pile.get(e.date) ?? 0;
          pile.set(e.date, deja + 1);
          const dit = `${e.titre}, ${formatJour(e.date)}${e.fait ? ", fait" : ""}`;
          const vu = vise?.cle === e.cle;
          const commun = {
            className: cn("r-jeton", (vu || !connues.has(e.cle)) && "r-tombe"),
            "data-fait":
              e.fait || (e.fait == null && e.genre !== "fiche") ? "" : undefined,
            title: dit,
            style: {
              "--k": rangJour,
              marginLeft: deja * 16,
              zIndex: 6 + deja,
            } as React.CSSProperties,
          };
          const image = (
            <Image
              src={`/miniatures/${OBJET[e.genre]}.webp`}
              width={300}
              height={300}
              sizes="96px"
              alt=""
              loading="eager"
            />
          );
          // La clé change avec le tour : l'objet retombe à chaque appel.
          const cle = vu ? `${e.cle}-${vise.tour}` : e.cle;
          return e.href ? (
            <Link key={cle} href={e.href} aria-label={`Ouvrir : ${dit}`} {...commun}>
              {image}
            </Link>
          ) : (
            <button
              key={cle}
              type="button"
              aria-label={`Modifier : ${dit}`}
              onClick={() => modifier(e)}
              {...commun}
            >
              {image}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── À faire ──────────────────────────────────────────────────────────────── */

function AFaire({
  entrees,
  lignes,
  jour,
  voir,
}: {
  entrees: Entree[];
  lignes: LigneRail[];
  jour: string;
  voir: (e: Entree) => void;
}) {
  const { lancer, enCours, erreur } = useGeste();
  return (
    <section aria-labelledby="a-faire-titre" className="mt-7">
      <h2 id="a-faire-titre" className="text-[1.25rem] font-[660]">
        À faire
      </h2>
      {erreur && (
        <p role="alert" className="mt-2 font-semibold text-destructive">
          {erreur}
        </p>
      )}
      <ul className="mt-3 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {entrees.map((e) => (
          <CarteAFaire
            key={e.cle}
            e={e}
            lieu={lignes.find((l) => l.id === e.bienId)?.nom ?? ""}
            jour={jour}
            enCours={enCours}
            voir={() => voir(e)}
            cocher={(prevoir) =>
              lancer(() => {
                prevoir();
                return cocherEvenement(e.cle, true);
              })
            }
          />
        ))}
      </ul>
    </section>
  );
}

function CarteAFaire({
  e,
  lieu,
  jour,
  enCours,
  voir,
  cocher,
}: {
  e: Entree;
  lieu: string;
  jour: string;
  enCours: boolean;
  voir: () => void;
  cocher: (prevoir: () => void) => void;
}) {
  const [fait, prevoir] = useOptimistic(false);
  const retard = e.date < jour;
  return (
    <li
      className={cn(
        "volet flex items-center gap-2 py-2 pr-3 pl-1.5 transition-opacity",
        fait && "opacity-55"
      )}
    >
      <Image
        src={`/miniatures/${OBJET[e.genre]}.webp`}
        width={300}
        height={300}
        sizes="96px"
        alt=""
        className="m-1.5 size-14 flex-none"
      />
      <div className="min-w-0 flex-1">
        <p className="font-[640] break-words">{e.titre}</p>
        <p className="text-[0.90625rem] text-muted-foreground">
          {[lieu, e.evenement?.personne].filter(Boolean).join(", ")}
        </p>
        <button
          type="button"
          onClick={voir}
          className={cn(
            "lien -ml-1.5 min-h-8 cursor-pointer rounded-[6px] px-1.5 text-[0.90625rem] font-semibold",
            retard ? "text-destructive" : "text-secondary"
          )}
        >
          {Math.abs(ecartJours(jour, e.date)) < 14
            ? distance(jour, e.date)
            : formatDate(e.date)}
        </button>
      </div>
      <label className="grid size-11 flex-none cursor-pointer place-items-center" title="À faire">
        <span className="sr-only">
          Fait : {e.titre}, {lieu}
        </span>
        <input
          type="checkbox"
          checked={fait}
          disabled={enCours}
          onChange={() => cocher(() => prevoir(true))}
          className="size-5.5 accent-secondary"
        />
      </label>
    </li>
  );
}
