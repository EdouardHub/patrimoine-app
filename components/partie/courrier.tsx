"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { insecables } from "@/lib/format";
import { aVenir } from "@/lib/partie/avenir";
import { moisBref, moisCourt } from "@/lib/partie/dire";
import { mondeDe, type Candidat, type Fait, type Message, type Partie } from "@/lib/partie/etat";
import { LIBELLE_GARANTIE } from "@/lib/partie/location";
import { provisionsDe } from "@/lib/partie/logement";
import { repondre } from "@/lib/partie/mois";
import { PROJETS } from "@/lib/partie/projets";
import { cn } from "@/lib/utils";
import { Vers } from "./chemin";
import { jouer } from "./magasin";
import { eur, Phrase, Vignette } from "./pieces";

/* Ce qui demande une réponse, puis ce qui vient d'arriver et ce qui vient. */

/** Amène ce qui vient d'arriver entre le haut de l'écran et la barre du temps. */
function useAmener(cle: string | undefined) {
  const ref = useRef<HTMLElement>(null);
  const calme = useReducedMotion();
  useEffect(() => {
    const pied = document.querySelector(".j-pied");
    if (!ref.current || !pied) return;
    // Le panneau glisse en arrivant : sa place finale est celle d'avant l'animation.
    const glisse = new DOMMatrixReadOnly(getComputedStyle(ref.current).transform).m42;
    const cadre = ref.current.getBoundingClientRect();
    const top = cadre.top - glisse;
    const trop = cadre.bottom - glisse - pied.getBoundingClientRect().top + 14;
    const ecart = top < 12 ? top - 12 : Math.min(Math.max(0, trop), top - 12);
    if (Math.abs(ecart) > 1) window.scrollBy({ top: ecart, behavior: calme ? "instant" : "smooth" });
  }, [cle, calme]);
  return ref;
}

export function Question({ partie: e, large = false }: { partie: Partie; large?: boolean }) {
  const m = e.courrier[0];
  const ref = useAmener(m?.id);
  if (!m) return null;
  const autres = e.courrier.length - 1;
  return (
    <section
      key={m.id}
      ref={ref}
      className={cn("volet j-question", large && "j-question-large")}
      aria-labelledby={`q-${m.id}`}
    >
      <div className="flex items-start gap-3">
        <Vignette objet={m.objet} className="-mt-1 -ml-1 size-18" />
        <div className="min-w-0 flex-1">
          <h2 id={`q-${m.id}`} className="titre text-[1.3125rem]">
            <Phrase texte={m.titre} />
          </h2>
          <p className="mt-1.5">{insecables(m.texte)}</p>
        </div>
      </div>
      <ol className="j-choix">
        {m.choix.map((c, i) => {
          const dossier = m.candidats?.[i];
          return (
            <li key={c.cle}>
              <button
                type="button"
                disabled={!!c.ferme}
                onClick={() => jouer((x) => repondre(x, m.id, c.cle))}
              >
                <kbd aria-hidden="true">{i + 1}</kbd>
                <span className="min-w-0 flex-1">
                  <span className="block font-[650]">{insecables(c.libelle)}</span>
                  {dossier ? (
                    <Dossier c={dossier} loyer={loyerDemande(e, m)} />
                  ) : (
                    (c.ferme || c.effet) && (
                      <span className="block text-[0.9375rem] text-muted-foreground">
                        {insecables(c.ferme ?? c.effet!)}
                      </span>
                    )
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {autres > 0 && (
        <p className="mt-3 text-[0.9375rem] text-muted-foreground">
          {autres > 1 ? `${autres} autres décisions attendent.` : "Une autre décision attend."}
        </p>
      )}
    </section>
  );
}

function loyerDemande(e: Partie, m: Message): number {
  const f = m.bienId ? e.fiches[m.bienId] : null;
  return f?.demande ? f.demande + provisionsDe(f.traits, mondeDe(e)) : 0;
}

/** Ce que la loi permet de demander : contrat, revenus, garantie. */
function Dossier({ c, loyer }: { c: Candidat; loyer: number }) {
  const fois = loyer > 0 ? c.revenu / loyer : 0;
  return (
    <span className="block text-[0.9375rem] text-muted-foreground">
      <span className="block">
        {c.situation}, {LIBELLE_GARANTIE[c.garantie]}
      </span>
      <span className="block">
        {eur(c.revenu)} par mois
        {fois > 0 &&
          `, ${fois.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} fois le loyer`}
      </span>
      <span className="block">{c.projet === "court" ? "Pour un an ou deux" : "Pour longtemps"}</span>
    </span>
  );
}

/* ── Quand rien ne presse ─────────────────────────────────────────────────── */

function LigneFait({ f, quand }: { f: Fait; quand: string | null }) {
  const contenu = (
    <>
      <Vignette objet={f.objet} />
      <span className="min-w-0 flex-1">
        <span className="block font-[620] break-words">
          <Phrase texte={f.titre} />
        </span>
        {f.detail && (
          <span className="block text-[0.9375rem] text-muted-foreground">{insecables(f.detail)}</span>
        )}
      </span>
      {quand && <span className="self-start pt-0.5 text-[0.875rem] text-muted-foreground">{quand}</span>}
    </>
  );
  return <li className="j-fait">{contenu}</li>;
}

export function Nouvelles({ partie: e }: { partie: Partie }) {
  const duMois = e.journal.filter((f) => f.mois === e.mois && e.mois > 0).toReversed();
  const avant = e.journal
    .filter((f) => f.mois < e.mois && f.mois > 0)
    .slice(-4)
    .toReversed();
  const suite = aVenir(e).slice(0, 3);
  if (e.mois === 0) return <Debut partie={e} />;
  return (
    <div className="flex flex-col gap-4">
      <section className="volet j-carte">
        <h2>Ce mois-ci</h2>
        {duMois.length ? (
          <ul>
            {duMois.slice(0, 5).map((f, i) => (
              <LigneFait key={`${f.titre}-${i}`} f={f} quand={null} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Rien de notable.</p>
        )}
        {avant.length > 0 && (
          <>
            <h3>Plus tôt</h3>
            <ul>
              {avant.slice(0, Math.max(1, 5 - duMois.length)).map((f, i) => (
                <LigneFait key={`${f.mois}-${i}`} f={f} quand={moisCourt(f.mois, e.mois)} />
              ))}
            </ul>
          </>
        )}
      </section>
      {suite.length > 0 && (
        <section className="volet j-carte">
          <h2>À venir</h2>
          <ul className="j-suite">
            {suite.map((x) => (
              <li key={x.cle}>
                <span>{insecables(x.titre)}</span>
                <span className="text-muted-foreground">{moisBref(x.mois, e.mois)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Le premier jour : d'où l'on part, et trois portes. */
function Debut({ partie: e }: { partie: Partie }) {
  const p = PROJETS[e.projet];
  return (
    <section className="volet j-carte">
      <h2>{e.projet === "libre" ? "Une vie commence" : p.titre}</h2>
      <p>{p.mot}</p>
      <ul className="j-portes">
        <li>
          <Vers vue="annonces">
            <Vignette objet="panneau" />
            <span>
              <b>Voir ce qui est à vendre</b>
              <span>Onze villes, à leurs prix de 2026</span>
            </span>
          </Vers>
        </li>
        <li>
          <Vers vue="banque">
            <Vignette objet="banque" />
            <span>
              <b>Demander ce que la banque prêterait</b>
              <span>Et ce qui ferait monter la note</span>
            </span>
          </Vers>
        </li>
      </ul>
      <p className="text-muted-foreground">
        Ou laissez passer les mois : le temps s&apos;arrête quand il y a une décision à
        prendre.
      </p>
    </section>
  );
}
