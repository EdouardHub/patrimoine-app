"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { insecables } from "@/lib/format";
import { CONTRATS, majuscule, moisEnMots } from "@/lib/partie/dire";
import type { CleProjet } from "@/lib/partie/etat";
import { VILLES, type CleVilleReelle } from "@/lib/partie/lieux";
import { commencer, PERSONNAGES, toitDe, type Personnage } from "@/lib/partie/personnages";
import { imageFigurine } from "@/lib/partie/plateau";
import { PROJETS } from "@/lib/partie/projets";
import { commencerVie, nouvelleGraine, useMagasin } from "./magasin";
import { Choisir, eur } from "./pieces";

/* L'étagère : sept vies à prendre, un projet, une durée. */

/** La partie en cours, s'il y en a une. */
export function Reprendre() {
  const { jeu } = useMagasin();
  if (!jeu) return null;
  const e = jeu.partie;
  return (
    <Link href="/jeu/partie" className="j-reprendre">
      <Image src={imageFigurine(e.moi.figurine)} width={520} height={520} sizes="96px" alt="" loading="eager" />
      <span>
        <b>{e.terminee ? "Revoir la fin" : "Reprendre"}</b>
        <span>
          {e.moi.prenom}, {moisEnMots(e.mois)}
        </span>
      </span>
    </Link>
  );
}

const projetsDe = (p: Personnage): CleProjet[] => [
  ...new Set<CleProjet>([
    p.projet,
    "chez-soi",
    "lever-le-pied",
    ...(p.personne.enfants.length ? (["un-toit-chacun"] as const) : []),
    "libre",
  ]),
];
const DOSSIERS: Record<Personnage["dossier"], string> = {
  solide: "Solide",
  "à construire": "À construire",
  fragile: "Fragile",
};

export function Etagere() {
  const router = useRouter();
  const { jeu } = useMagasin();
  const [cle, setCle] = useState<Personnage["cle"]>("ines");
  const [voulu, setVoulu] = useState<CleProjet | null>(null);
  const [annees, setAnnees] = useState(20);
  const p = PERSONNAGES.find((x) => x.cle === cle)!;
  const projets = projetsDe(p);
  const projet = voulu && projets.includes(voulu) ? voulu : p.projet;
  const { travail, conjoint, ville } = p.personne;
  const enCours = jeu != null && !jeu.partie.terminee;

  return (
    <div>
      <fieldset className="j-etagere">
        <legend className="sr-only">Choisir une vie</legend>
        {PERSONNAGES.map((x) => (
          <label key={x.cle}>
            <input
              type="radio"
              name="vie"
              value={x.cle}
              checked={x.cle === cle}
              onChange={() => setCle(x.cle)}
            />
            <Image src={imageFigurine(x.cle)} width={520} height={520} sizes="200px" alt="" loading="eager" />
            <span>{x.prenom}</span>
          </label>
        ))}
      </fieldset>

      <div className="volet j-fiche-vie" aria-live="polite">
        <div>
          <h3 className="titre text-[1.75rem]">{p.prenom}</h3>
          <p className="mt-1 text-[1.0625rem]">{p.ligne}</p>
          <p className="mt-3 max-w-[52ch] text-[1.0625rem]">{insecables(p.mot)}</p>
          <dl className="j-faits">
            <div>
              <dt>{conjoint ? "Deux salaires, nets par mois" : "Salaire net par mois"}</dt>
              <dd>{eur(travail.salaire + (conjoint?.salaire ?? 0))}</dd>
            </div>
            <div>
              <dt>Épargne</dt>
              <dd>{eur(p.epargne)}</dd>
            </div>
            <div>
              <dt>Loyer, {p.loyer.surface}&nbsp;m² {VILLES[ville].a}</dt>
              <dd>{eur(toitDe(ville as CleVilleReelle, p.loyer.surface, p.loyer.etat))}</dd>
            </div>
            <div>
              <dt>Contrat</dt>
              <dd>{majuscule(CONTRATS[travail.contrat])}</dd>
            </div>
            <div>
              <dt>Pour la banque</dt>
              <dd>{DOSSIERS[p.dossier]}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col gap-5">
          <fieldset className="j-options">
            <legend className="mb-1.5 font-semibold">Son projet</legend>
            {projets.map((c) => (
              <label key={c}>
                <input type="radio" name="projet" checked={projet === c} onChange={() => setVoulu(c)} />
                <span className="min-w-0 flex-1">
                  {PROJETS[c].titre}
                  <span className="block text-[0.9375rem] font-normal text-muted-foreground">{PROJETS[c].mot}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <p className="mb-1.5 font-semibold">Pendant</p>
            <Choisir
              nom="Durée de la partie"
              valeur={annees}
              options={[10, 20, 30].map((x) => ({ cle: x, libelle: `${x} ans` }))}
              changer={setAnnees}
            />
          </div>
          <div>
            <button
              type="button"
              className="bouton w-full text-[1.0625rem]"
              onClick={() => {
                commencerVie(commencer(cle, { graine: nouvelleGraine(), projet, annees }));
                router.push("/jeu/partie");
              }}
            >
              Commencer cette vie
            </button>
            {enCours && (
              <p className="mt-2 text-[0.9375rem] text-muted-foreground">
                Elle remplacera la partie en cours, {jeu.partie.moi.prenom} en {moisEnMots(jeu.partie.mois)}.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ViesPassees() {
  const { vies } = useMagasin();
  if (!vies.length) return null;
  return (
    <section className="mt-16" aria-labelledby="passees">
      <h2 id="passees" className="titre text-[1.75rem]">
        Vos vies passées
      </h2>
      <ul className="j-album">
        {vies.map((v, i) => (
          <li key={`${v.graine}-${i}`} className="volet">
            <Image src={imageFigurine(v.figurine)} width={520} height={520} sizes="96px" alt="" className="size-20" />
            <span className="min-w-0">
              <span className="block font-[650]">{v.epithete}</span>
              <span className="block text-[0.9375rem] text-muted-foreground">
                {v.prenom}, {v.annees} ans, {eur(v.patrimoine)} à la fin
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
