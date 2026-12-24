"use client";

import { useState } from "react";
import { insecables } from "@/lib/format";
import { aSortir, fraisAchat } from "@/lib/partie/achat";
import {
  BANQUES,
  capacite,
  confiance,
  EFFORT_MAX,
  etudier,
  fraisCourtier,
  type Reponse,
} from "@/lib/partie/banque";
import { budget, reserve, sorties } from "@/lib/partie/budget";
import { penalites } from "@/lib/partie/cession";
import { enMoisDe, moisEnMots } from "@/lib/partie/dire";
import {
  ageDe,
  echeanceDuMois,
  jourDe,
  mensualites,
  mondeDe,
  restantDu,
  type CleBanque,
  type Partie,
} from "@/lib/partie/etat";
import { demandeDe, payerComptant, rembourser, renoncer, signerPret } from "@/lib/partie/gestes";
import { VILLES } from "@/lib/partie/lieux";
import { CHANTIERS } from "@/lib/partie/logement";
import { titreAnnonce } from "@/lib/partie/marche";
import { tauxPour } from "@/lib/partie/monde";
import { ajouterMois } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Vers } from "./chemin";
import { jouer } from "./magasin";
import { Barre, Bascule, Choisir, Curseur, eur, Vignette } from "./pieces";

/* La banque : ce qu'elle voit, ce qu'elle prêterait, et le dossier en cours. */

const CLES = Object.keys(BANQUES) as CleBanque[];
const pct = (v: number) =>
  Number.isFinite(v) ? `${Math.round(v * 100)}\u00a0%` : "trop";
const taux = (v: number) => `${v.toLocaleString("fr-FR", { minimumFractionDigits: 2 })}\u00a0%`;

export function VueBanque({ partie: e }: { partie: Partie }) {
  const { note, postes } = confiance(e);
  const monde = mondeDe(e);
  const max = capacite(e);
  return (
    <div>
      <h1 className="titre text-[1.75rem] sm:text-[2rem]">Banque</h1>
      {e.achat && <Dossier partie={e} />}
      <div className="j-duo mt-5">
        <section className="volet j-carte" aria-labelledby="note">
          <div className="flex items-center gap-3">
            <Vignette objet="banque" className="-my-2 -ml-2 size-22" />
            <div className="min-w-0 flex-1">
              <h2 id="note" className="text-[1.0625rem] font-semibold">
                Confiance de la banque
              </h2>
              <p className="titre text-[2rem]">
                {note} <span className="text-[1rem] font-medium text-muted-foreground">sur 100</span>
              </p>
            </div>
          </div>
          <ul className="j-postes mt-4">
            {postes.map((p) => (
              <li key={p.cle}>
                <span className="mb-1 flex justify-between gap-3">
                  <b className="font-semibold">{p.libelle}</b>
                  <span className="text-muted-foreground">
                    {p.points} sur {p.max}
                  </span>
                </span>
                <Barre part={p.points / p.max} ton={p.points / p.max < 0.3 ? "souci" : p.points / p.max < 0.6 ? "attente" : "calme"} />
                <span className="mt-1 block text-[0.9375rem]">{insecables(p.mot)}</span>
                {p.conseil && (
                  <span className="block text-[0.9375rem] text-muted-foreground">{insecables(p.conseil)}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
        <div className="flex flex-col gap-5">
          <section className="volet j-carte">
            <h2>Ce qu&apos;elle prêterait</h2>
            <p className="titre text-[2rem]">{max >= 20_000 ? eur(max) : "Rien aujourd'hui"}</p>
            <p className="mt-1 text-muted-foreground">
              {max >= 20_000
                ? "Au plus, avant de connaître le bien. Un loyer à venir fait monter ce montant, une dette le fait baisser."
                : insecables(postes.find((p) => p.conseil)?.conseil ?? "Les mensualités en cours prennent déjà toute la place.")}
            </p>
            <h3>Les taux de ce mois-ci</h3>
            <dl className="j-detail">
              {[15, 20, 25].map((a) => (
                <div key={a}>
                  <dt>Sur {a} ans</dt>
                  <dd>{taux(tauxPour(monde, a))}</dd>
                </div>
              ))}
            </dl>
          </section>
          <Prets partie={e} />
        </div>
      </div>
    </div>
  );
}

/* ── Le dossier en cours ──────────────────────────────────────────────────── */

function Dossier({ partie: e }: { partie: Partie }) {
  const a = e.achat!;
  const [sur, setSur] = useState(false);
  const engage = a.financement != null || a.comptant;
  const sortie = aSortir(e);
  const nom = a.rachat ? "La part de votre frère" : titreAnnonce(a.annonce.traits);
  return (
    <section className="volet j-carte mt-4" aria-labelledby="dossier">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="dossier" className="titre text-[1.375rem]">
            {nom}, {eur(a.prix)}
          </h2>
          <p role="status" className="mt-1 text-muted-foreground">
            {a.rachat ? "" : `${a.annonce.adresse}, ${VILLES[a.annonce.traits.ville].nom}. `}
            {engage
              ? `Signature en ${moisEnMots(a.acte!)}.`
              : `Un prêt à trouver avant ${moisEnMots(a.accord + 3)}.`}
          </p>
        </div>
        {sur ? (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="bouton-2 text-destructive" onClick={() => jouer(renoncer)}>
              {engage && !a.rachat ? `Renoncer et perdre ${eur(Math.min(e.compte, a.prix * 0.05))}` : "Oui, renoncer"}
            </button>
            <button type="button" className="bouton-2" onClick={() => setSur(false)}>
              Garder
            </button>
          </div>
        ) : (
          <button type="button" className="bouton-2" onClick={() => setSur(true)}>
            Renoncer
          </button>
        )}
      </div>
      {engage ? (
        <>
          <dl className="j-faits j-faits-large">
            {a.financement && (
              <>
                <div>
                  <dt>Prêteur</dt>
                  <dd>{BANQUES[a.financement.banque].nom}</dd>
                </div>
                <div>
                  <dt>Prêt</dt>
                  <dd>
                    {eur(a.financement.montant)} sur {a.financement.annees} ans à {taux(a.financement.taux)}
                  </dd>
                </div>
                <div>
                  <dt>Chaque mois</dt>
                  <dd>{eur(a.financement.mensualite)}, assurance comprise</dd>
                </div>
              </>
            )}
            <div>
              <dt>À verser le jour de la signature</dt>
              <dd className={cn(sortie > e.compte && "text-destructive")}>{eur(sortie)}</dd>
            </div>
          </dl>
          {sortie > e.compte && (
            <p role="alert" className="mt-3 font-semibold text-destructive">
              Il manque {eur(sortie - e.compte)} sur votre compte. Sans cette somme, la signature n&apos;aura pas
              lieu et le dépôt sera perdu.
            </p>
          )}
        </>
      ) : (
        <Demande key={a.annonce.id} partie={e} />
      )}
    </section>
  );
}

function Demande({ partie: e }: { partie: Partie }) {
  const a = e.achat!;
  const frais = Math.ceil(fraisAchat(e) / 100) * 100;
  const compte = Math.max(0, Math.floor(e.compte / 100) * 100);
  const max = Math.max(frais, Math.min(compte, Math.floor((a.prix + frais) / 100) * 100));
  // Pour commencer : les frais et un dixième du prix, en gardant trois mois de dépenses.
  const garde = compte - 3 * sorties(budget(e));
  const depart = Math.round(Math.min(garde, frais + a.prix * 0.1) / 100) * 100;
  const [apport, setApport] = useState(Math.min(max, Math.max(frais, depart)));
  const [annees, setAnnees] = useState(20);
  const [courtier, setCourtier] = useState(false);
  const demande = demandeDe(e, { apport, annees });
  const reponses = CLES.map((c) => etudier(e, demande, c, courtier));
  const comptant = aSortir({ ...e, achat: { ...a, financement: null, comptant: true } });
  const reste = e.compte - apport - (courtier ? fraisCourtier(reponses[0].financement.montant) : 0);
  const mois = reserve(e, reste);
  const age = ageDe(e);
  return (
    <div className="mt-5">
      <div className="j-duo items-start">
        <div className="flex flex-col gap-4">
          <Curseur
            libelle="Votre apport"
            valeur={apport}
            min={frais}
            max={max}
            pas={100}
            dire={eur(apport)}
            changer={setApport}
            aide={
              compte < frais
                ? `Les frais, ${eur(demande.frais)}, dépassent votre épargne.`
                : `Dont ${eur(demande.frais)} de frais. Il vous resterait ${eur(reste)}, ${
                    mois >= 1
                      ? `${enMoisDe(mois)} mois de dépenses`
                      : "moins d'un mois de dépenses"
                  }.`
            }
          />
          <div>
            <p className="mb-1.5 font-semibold">Durée</p>
            <Choisir
              nom="Durée du prêt"
              valeur={annees}
              options={[10, 15, 20, 25].map((x) => ({
                cle: x,
                libelle: `${x} ans`,
                ferme: age + x > 80 ? `Le prêt finirait à ${age + x} ans` : null,
              }))}
              changer={setAnnees}
            />
          </div>
          <Bascule
            libelle="Passer par un courtier"
            mot={`${eur(fraisCourtier(reponses[0].financement.montant))} à la signature, un taux un peu plus bas`}
            actif={courtier}
            changer={setCourtier}
          />
        </div>
        <dl className="j-faits mt-0!">
          <div>
            <dt>Prix</dt>
            <dd>{eur(a.prix)}</dd>
          </div>
          <div>
            <dt>{a.rachat ? "Droit de partage et notaire" : "Frais de notaire"}</dt>
            <dd>{eur(demande.frais)}</dd>
          </div>
          {a.chantier && (
            <div>
              <dt>{CHANTIERS[a.chantier].libelle}</dt>
              <dd>{eur(demande.travaux)}</dd>
            </div>
          )}
          <div>
            <dt>À emprunter</dt>
            <dd>{eur(reponses[0].financement.montant)}</dd>
          </div>
          {demande.loyer > 0 && (
            <div>
              <dt>Loyer attendu, compté à 70&nbsp;%</dt>
              <dd>{eur(demande.loyer)}</dd>
            </div>
          )}
        </dl>
      </div>
      <h3 className="mt-6 mb-3 text-[1.0625rem] font-[650]">Trois réponses</h3>
      <ul className="j-banques">
        {reponses.map((r) => (
          <Guichet key={r.banque} r={r} />
        ))}
      </ul>
      {comptant <= e.compte && (
        <button type="button" className="bouton-2 mt-5" onClick={() => jouer(payerComptant)}>
          Payer comptant, {eur(comptant)}
        </button>
      )}
    </div>
  );
}

function Guichet({ r }: { r: Reponse }) {
  const b = BANQUES[r.banque];
  const f = r.financement;
  return (
    <li className="j-guichet" data-accord={r.accord}>
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-[1.0625rem] font-[650]">{b.nom}</h4>
        <span className="text-[0.9375rem] text-muted-foreground">Dossier à {r.note}</span>
      </div>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">{insecables(b.mot)}</p>
      {r.accord ? (
        <>
          <p className="mt-3 text-[1.375rem] font-[680]">{eur(f.mensualite)} par mois</p>
          <p className="text-[0.9375rem]">
            À {taux(f.taux)}, assurance comprise. {pct(r.effort)} de vos revenus, sur {pct(EFFORT_MAX)} permis.
          </p>
          <div className="mt-auto pt-3">
            <button type="button" className="bouton w-full" onClick={() => jouer((x) => signerPret(x, f))}>
              Signer avec elle
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 font-[650] text-destructive">Elle refuse</p>
          <ul className="j-motifs">
            {r.motifs.map((m) => (
              <li key={m}>{insecables(m)}.</li>
            ))}
          </ul>
        </>
      )}
    </li>
  );
}

/* ── Les prêts en cours ───────────────────────────────────────────────────── */

function Prets({ partie: e }: { partie: Partie }) {
  const jour = jourDe(e);
  const liste = e.biens
    .map((b) => ({ b, du: Math.round(restantDu(b, jour)), mois: echeanceDuMois(b, ajouterMois(jour, 1)) }))
    .filter((x) => x.du > 0);
  if (!liste.length && !e.dettes.some((d) => d.credit)) return null;
  return (
    <section className="volet j-carte">
      <h2>Vos prêts</h2>
      <p className="text-muted-foreground">{eur(mensualites(e))} ce mois-ci, assurances comprises.</p>
      <ul className="mt-2">
        {liste.map(({ b, du, mois }) => (
          <li key={b.id} className="border-t border-border py-3 first:border-0">
            <div className="flex items-baseline justify-between gap-3">
              <Vers bien={b.id} className="lien font-semibold">
                {b.nom}
              </Vers>
              <b className="font-semibold whitespace-nowrap">{eur(du)}</b>
            </div>
            <p className="text-[0.9375rem] text-muted-foreground">
              {eur(mois)} par mois à {taux(b.credit_taux ?? 0)}
            </p>
            <Avance partie={e} id={b.id} du={du} />
          </li>
        ))}
        {e.dettes
          .filter((d) => d.credit)
          .map((d, i) => (
            <li key={`${d.libelle}-${i}`} className="border-t border-border py-3 first:border-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{d.libelle}</span>
                <b className="font-semibold whitespace-nowrap">{eur(d.mensualite * d.reste)}</b>
              </div>
              <p className="text-[0.9375rem] text-muted-foreground">
                {eur(d.mensualite)} par mois, encore {d.reste} mois
              </p>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** Rendre une partie du prêt avant l'heure. */
function Avance({ partie: e, id, du }: { partie: Partie; id: string; du: number }) {
  const b = e.biens.find((x) => x.id === id)!;
  const max = Math.min(du, Math.floor((e.compte * 0.98) / 500) * 500);
  const [montant, setMontant] = useState<number | null>(null);
  if (max < 1000) return null;
  if (montant == null) {
    return (
      <button type="button" className="lien mt-1 cursor-pointer text-[0.9375rem] font-semibold" onClick={() => setMontant(Math.min(max, 5000))}>
        Rembourser par avance
      </button>
    );
  }
  const m = Math.min(montant, max);
  const frais = penalites(b, m);
  return (
    <div className="mt-2">
      <Curseur
        libelle="À rembourser"
        valeur={m}
        min={1000}
        max={max}
        pas={max === du && du < 1500 ? 1 : 500}
        dire={eur(m)}
        changer={(v) => setMontant(du - v < 500 ? du : v)}
        aide={`${eur(frais)} d'indemnité. Il vous resterait ${eur(e.compte - m - frais)}.`}
      />
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className="bouton"
          disabled={m + frais > e.compte}
          onClick={() => {
            jouer((x) => rembourser(x, id, m));
            setMontant(null);
          }}
        >
          Rembourser
        </button>
        <button type="button" className="bouton-2" onClick={() => setMontant(null)}>
          Laisser
        </button>
      </div>
    </div>
  );
}
