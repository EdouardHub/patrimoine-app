"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { Bien } from "@/lib/types";
import { insecables } from "@/lib/format";
import { chanceVendre, decompte, prixMarche } from "@/lib/partie/cession";
import { etatBien, loyerCC, moisEnMots } from "@/lib/partie/dire";
import {
  coutsAnnuels,
  jourDe,
  mondeDe,
  restantDu,
  valeurBien,
  type Fiche,
  type Partie,
  type Usage,
} from "@/lib/partie/etat";
import {
  choisirUsage,
  donnerConge,
  empecheChantier,
  empecheUsage,
  finDeBail,
  fixerLoyer,
  lancerChantier,
  mettreEnVente,
  racheterPart,
  regler,
  reglerDefaut,
  retirerVente,
} from "@/lib/partie/gestes";
import { VILLES } from "@/lib/partie/lieux";
import { bornesLoyer, chanceLouer, delaiLouer } from "@/lib/partie/location";
import {
  apresChantier,
  CHANTIERS,
  coutChantier,
  estLogement,
  LIBELLE_ETAT,
  sejoursMarche,
  type CleChantier,
} from "@/lib/partie/logement";
import { partRestante } from "@/lib/partie/achat";
import { coutDefaut, DEFAUTS, titreAnnonce } from "@/lib/partie/marche";
import { cn } from "@/lib/utils";
import { aller } from "./chemin";
import { jouer } from "./magasin";
import { Bascule, Curseur, Dpe, eur, signe } from "./pieces";

/* Un bien, ouvert à côté du plateau : où il en est, et ce qu'on peut y changer. */

export function PanneauBien({ partie: e, bien: b, fermer }: { partie: Partie; bien: Bien; fermer: () => void }) {
  const f = e.fiches[b.id];
  const t = f.traits;
  const etat = etatBien(e, b);
  const du = Math.round(restantDu(b, jourDe(e)));
  const valeur = valeurBien(e, b);
  return (
    <section className="volet j-bien-panneau" aria-labelledby="bien">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="bien" className="titre text-[1.375rem]">
            {b.nom}
          </h2>
          <p className="mt-1 text-muted-foreground">
            {[titreAnnonce(t), t.ville === "ailleurs" ? b.ville : VILLES[t.ville].nom].filter(Boolean).join(", ")}
          </p>
        </div>
        <button type="button" className="j-fermer" onClick={fermer}>
          <X aria-hidden="true" />
          <span className="sr-only">Fermer</span>
        </button>
      </header>
      <p className="j-etat" data-ton={etat.ton}>
        {insecables(etat.mot)}
      </p>
      <dl className="j-detail">
        <div>
          <dt>{f.part < 1 ? "Votre moitié vaut" : "Vaudrait aujourd'hui"}</dt>
          <dd>{eur(Math.round(valeur / 500) * 500)}</dd>
        </div>
        {du > 0 && (
          <div>
            <dt>Reste à rembourser</dt>
            <dd>{eur(du)}</dd>
          </div>
        )}
        {estLogement(t.sorte) && (
          <div>
            <dt>État</dt>
            <dd>{LIBELLE_ETAT[t.etat]}</dd>
          </div>
        )}
        {t.dpe && (
          <div>
            <dt>Énergie</dt>
            <dd>
              <Dpe classe={t.dpe} />
            </dd>
          </div>
        )}
      </dl>

      {f.defauts.length > 0 && <Defauts partie={e} bien={b} f={f} />}
      {f.part < 1 && <Part partie={e} bien={b} />}
      {!f.cession && f.usage !== "habite" && <Louer partie={e} bien={b} f={f} />}
      {!f.cession && (f.usage === "habite" || f.usage === "vide") && f.part === 1 && <Vivre partie={e} bien={b} f={f} />}
      {estLogement(t.sorte) && !f.cession && <Chantiers partie={e} bien={b} f={f} />}
      {f.part === 1 && !f.cession && <Vendre partie={e} bien={b} f={f} />}
      <Bilan partie={e} bien={b} f={f} />
    </section>
  );
}

type P = { partie: Partie; bien: Bien; f: Fiche };

function Volet({ titre, ouvert = false, children }: { titre: string; ouvert?: boolean; children: React.ReactNode }) {
  return (
    <details className="j-pli" open={ouvert}>
      <summary>{titre}</summary>
      <div className="j-pli-corps">{children}</div>
    </details>
  );
}

function Defauts({ partie: e, bien: b, f }: P) {
  const monde = mondeDe(e);
  return (
    <ul className="j-defauts">
      {f.defauts.map((d) => {
        const cout = coutDefaut(d, f.traits, monde);
        return (
          <li key={d}>
            <b className="font-[650]">{DEFAUTS[d].libelle}</b>
            <span className="block text-[0.9375rem]">{insecables(DEFAUTS[d].constat)}</span>
            {cout != null && (
              <button
                type="button"
                className="bouton-2 mt-2"
                disabled={cout > e.compte || !!f.chantier}
                onClick={() => jouer((x) => reglerDefaut(x, b.id, d))}
              >
                Régler, {eur(cout)}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** La maison d'Hélène : l'autre moitié se rachète. */
function Part({ partie: e, bien: b }: { partie: Partie; bien: Bien }) {
  const prix = partRestante(e, b);
  const engage = e.achat?.rachat === b.id;
  return (
    <div className="mt-4 border-t border-border pt-4">
      <p>
        L&apos;autre moitié est à votre frère. Elle vaut {eur(prix)} aujourd&apos;hui.
      </p>
      <button
        type="button"
        className="bouton mt-3"
        disabled={!!e.achat && !engage}
        onClick={() => {
          if (!engage) jouer((x) => racheterPart(x, b.id, "louer"));
          aller({ vue: "banque" });
        }}
      >
        {engage ? "Voir le dossier à la banque" : "Racheter sa part"}
      </button>
    </div>
  );
}

/* ── Louer ────────────────────────────────────────────────────────────────── */

const USAGES: { cle: Usage; libelle: string }[] = [
  { cle: "nu", libelle: "Louer nu" },
  { cle: "meuble", libelle: "Louer meublé" },
  { cle: "sejours", libelle: "Louer à la semaine" },
  { cle: "vide", libelle: "Laisser vide" },
];

function Louer({ partie: e, bien: b, f }: P) {
  const logement = estLogement(f.traits.sorte);
  const l = f.locataire;
  const fin = finDeBail(e, b.id);
  const conge = f.marques.conge;
  return (
    <Volet titre={l ? "La location" : "Mettre en location"} ouvert>
      {l ? (
        <>
          <dl className="j-detail">
            <div>
              <dt>Locataire</dt>
              <dd>{l.nom}</dd>
            </div>
            <div>
              <dt>Loyer, charges comprises</dt>
              <dd>{eur(loyerCC(e, b))}</dd>
            </div>
            <div>
              <dt>Hors charges</dt>
              <dd>
                {eur(b.loyer_mensuel ?? 0)}, marché à {eur(bornesLoyer(e, b, b.location_meublee).marche)}
              </dd>
            </div>
            {l.du > 0 && (
              <div>
                <dt>Vous doit</dt>
                <dd className="text-destructive">{eur(l.du)}</dd>
              </div>
            )}
          </dl>
          <p className="mt-2 text-[0.9375rem] text-muted-foreground">
            {l.envie < 35
              ? "Regarde les annonces ailleurs."
              : l.envie > 75
                ? "Se plaît ici."
                : l.entree > e.mois
                  ? "Emménage le mois prochain."
                  : "Rien à signaler."}
          </p>
        </>
      ) : (
        <>
          <div className="j-options" role="group" aria-label="Usage du bien">
            {USAGES.filter((u) => logement || u.cle === "nu" || u.cle === "vide").map((u) => {
              const ferme = f.usage === u.cle ? null : empecheUsage(e, b.id, u.cle);
              const actif = f.usage === u.cle && (u.cle === "vide" || u.cle === "sejours" || f.demande != null);
              return (
                <button
                  key={u.cle}
                  type="button"
                  aria-pressed={actif}
                  disabled={!!ferme}
                  onClick={() => jouer((x) => choisirUsage(x, b.id, u.cle))}
                >
                  <span className="min-w-0 flex-1">
                    {logement ? u.libelle : u.cle === "nu" ? "Louer" : u.libelle}
                    <span className="block text-[0.9375rem] font-normal text-muted-foreground">
                      {insecables(ferme ?? motUsage(e, b, f, u.cle))}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {f.demande != null && <Loyer partie={e} bien={b} f={f} />}
        </>
      )}
      {(l || f.usage !== "vide") && (
        <div className="mt-3 border-t border-border pt-2">
          <Bascule
            libelle={f.usage === "sejours" ? "Une conciergerie" : "Une agence"}
            mot={
              f.usage === "sejours"
                ? "22\u00a0% des recettes, et neuf heures rendues par mois"
                : "7,5\u00a0% du loyer ; elle choisit les locataires"
            }
            actif={f.agence}
            changer={(v) => jouer((x) => regler(x, b.id, { agence: v }))}
          />
          {f.usage !== "sejours" && logement && (
            <>
              <Bascule
                libelle="Assurance loyers impayés"
                mot={"2,9\u00a0% du loyer, pour les dossiers solides signés ensuite"}
                actif={f.gli}
                changer={(v) => jouer((x) => regler(x, b.id, { gli: v }))}
              />
              <Bascule
                libelle="Réviser le loyer chaque année"
                mot={`Suivant l'indice : ${mondeDe(e).irl.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}\u00a0% en ce moment`}
                actif={f.revise}
                changer={(v) => jouer((x) => regler(x, b.id, { revise: v }))}
              />
            </>
          )}
        </div>
      )}
      {l && fin != null && (
        <div className="mt-2 border-t border-border pt-3">
          {conge != null ? (
            <p>Congé donné, le bail finit en {moisEnMots(conge)}.</p>
          ) : (
            <>
              <button type="button" className="bouton-2" onClick={() => jouer((x) => donnerConge(x, b.id))}>
                Donner congé
              </button>
              <p className="mt-2 text-[0.9375rem] text-muted-foreground">
                Pour {moisEnMots(fin)}, au plus tôt{logement ? " : la fin du bail" : ""}.
              </p>
            </>
          )}
        </div>
      )}
    </Volet>
  );
}

function motUsage(e: Partie, b: Bien, f: Fiche, u: Usage): string {
  if (u === "vide") return f.vacantDepuis != null && e.mois > f.vacantDepuis ? `Depuis ${e.mois - f.vacantDepuis} mois` : "Rien ne presse";
  if (u === "sejours")
    return `Environ ${eur(Math.round((sejoursMarche(f.traits, mondeDe(e)) * f.part) / 10) * 10)} par mois, onze heures à y passer`;
  const { marche, max } = bornesLoyer(e, b, u === "meuble");
  const meubler =
    u === "meuble" && f.marques.meuble == null ? coutChantier("meubler", f.traits, mondeDe(e)) : 0;
  return `${eur(Math.min(marche, max))} par mois${meubler ? `, ${eur(meubler)} de meubles` : ""}`;
}

function Loyer({ partie: e, bien: b, f }: P) {
  const meuble = f.usage === "meuble";
  const { marche, max, raison } = bornesLoyer(e, b, meuble);
  const demande = f.demande!;
  return (
    <div className="mt-3">
      <Curseur
        libelle="Loyer demandé"
        valeur={demande}
        min={Math.round(Math.min(marche * 0.75, demande))}
        max={Math.max(max, demande)}
        pas={1}
        dire={eur(demande)}
        changer={(v) => jouer((x) => fixerLoyer(x, b.id, v))}
        aide={
          <>
            Le marché est à {eur(marche)}. À ce prix, {delaiLouer(chanceLouer(e, b, demande, meuble))} pour trouver.
            {raison && demande >= max && <> {insecables(raison)}.</>}
          </>
        }
      />
    </div>
  );
}

function Vivre({ partie: e, bien: b, f }: P) {
  if (!estLogement(f.traits.sorte)) return null;
  const chez = f.usage === "habite";
  const ferme = empecheUsage(e, b.id, chez ? "vide" : "habite");
  return (
    <div className="mt-4 border-t border-border pt-4">
      <button
        type="button"
        className="bouton-2"
        disabled={!!ferme}
        onClick={() => jouer((x) => choisirUsage(x, b.id, chez ? "vide" : "habite"))}
      >
        {chez ? "Déménager et le garder" : "Y habiter"}
      </button>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">
        {ferme
          ? `${insecables(ferme)}.`
          : chez
            ? "Vous loueriez ailleurs, et ce logement serait libre."
            : "Vous quitteriez votre logement actuel."}
      </p>
    </div>
  );
}

/* ── Travaux ──────────────────────────────────────────────────────────────── */

const LISTE: CleChantier[] = ["rafraichir", "renover", "energie"];

function Chantiers({ partie: e, bien: b, f }: P) {
  const possibles = LISTE.filter((c) => apresChantier(c, f.traits));
  if (f.chantier) {
    return (
      <p className="mt-4 border-t border-border pt-4">
        {f.chantier.cle === "remise" ? "Remise en ordre" : CHANTIERS[f.chantier.cle].libelle} jusqu&apos;en{" "}
        {moisEnMots(f.chantier.fin)}.
      </p>
    );
  }
  if (!possibles.length) return null;
  return (
    <Volet titre="Faire des travaux">
      <ul className="flex flex-col gap-3">
        {possibles.map((c) => {
          const cout = coutChantier(c, f.traits, mondeDe(e), e.moi.bricoleur);
          const ferme = empecheChantier(e, b.id, c);
          const apres = apresChantier(c, f.traits)!;
          return (
            <li key={c} className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <b className="font-semibold">{CHANTIERS[c].libelle}</b>
                <span className="block text-[0.9375rem] text-muted-foreground">
                  {c === "energie" ? `De ${f.traits.dpe} à ${apres.dpe}` : LIBELLE_ETAT[apres.etat]}, {CHANTIERS[c].mois} mois
                  {ferme ? `. ${insecables(ferme)}` : ""}
                </span>
              </span>
              <button type="button" className="bouton-2" disabled={!!ferme} onClick={() => jouer((x) => lancerChantier(x, b.id, c))}>
                {eur(cout)}
              </button>
            </li>
          );
        })}
      </ul>
      {e.moi.bricoleur && (
        <p className="mt-3 text-[0.9375rem] text-muted-foreground">Vous payez les matériaux, et vos week-ends.</p>
      )}
    </Volet>
  );
}

/* ── Vendre ───────────────────────────────────────────────────────────────── */

function Vendre({ partie: e, bien: b, f }: P) {
  const marche = prixMarche(e, b);
  const pas = marche < 40_000 ? 250 : 1000;
  const [prix, setPrix] = useState(f.vente?.prix ?? Math.round(marche / pas) * pas);
  const d = decompte(e, b, prix);
  const chance = chanceVendre(e, b, prix);
  return (
    <Volet titre={f.vente ? `En vente à ${eur(f.vente.prix)}` : "Vendre"}>
      <Curseur
        libelle="Prix"
        valeur={prix}
        min={Math.round((marche * 0.85) / pas) * pas}
        max={Math.max(prix, Math.round((marche * 1.2) / pas) * pas)}
        pas={pas}
        dire={eur(prix)}
        changer={setPrix}
        aide={`Le marché est autour de ${eur(Math.round(marche / pas) * pas)}. ${
          chance > 0.45 ? "Un à deux mois" : chance > 0.2 ? "Trois à six mois" : chance > 0.08 ? "Près d'un an" : "Plus d'un an"
        } pour trouver un acheteur.`}
      />
      <dl className="j-detail mt-2">
        <div>
          <dt>Agence</dt>
          <dd>{signe(-d.honoraires)}</dd>
        </div>
        {d.restant > 0 && (
          <div>
            <dt>Prêt à solder</dt>
            <dd>{signe(-d.restant - d.penalites)}</dd>
          </div>
        )}
        <div>
          <dt>{f.usage === "habite" ? "Impôt, exonéré : c'est votre logement" : "Impôt sur la plus-value"}</dt>
          <dd>{d.impot ? signe(-d.impot) : eur(0)}</dd>
        </div>
        <div className="j-detail-total">
          <dt>Il vous resterait</dt>
          <dd className={cn(d.net < 0 && "text-destructive")}>{eur(d.net)}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="bouton" disabled={f.vente?.prix === prix} onClick={() => jouer((x) => mettreEnVente(x, b.id, prix))}>
          {f.vente ? "Changer le prix" : "Mettre en vente"}
        </button>
        {f.vente && (
          <button type="button" className="bouton-2" onClick={() => jouer((x) => retirerVente(x, b.id))}>
            Ne plus vendre
          </button>
        )}
      </div>
    </Volet>
  );
}

/* ── Depuis l'achat ───────────────────────────────────────────────────────── */

function Bilan({ partie: e, bien: b, f }: P) {
  const c = f.cumul;
  const an = coutsAnnuels(e, b);
  const lignes = (
    [
      ["Loyers reçus", c.loyer],
      ["Taxes, copropriété, assurance", c.charge],
      ["Travaux", c.travaux],
      ["Prêt", c.pret],
      ["Apport et frais d'achat", c.achat],
    ] as const
  ).filter(([, v]) => v);
  if (!lignes.length) return null;
  return (
    <Volet titre={f.marques.achat != null ? "Depuis l'achat" : "Depuis le début"}>
      <dl className="j-detail">
        {lignes.map(([nom, v]) => (
          <div key={nom}>
            <dt>{nom}</dt>
            <dd>{signe(v!)}</dd>
          </div>
        ))}
        <div className="j-detail-total">
          <dt>Passé par votre compte</dt>
          <dd>{signe(lignes.reduce((s, [, v]) => s + v!, 0))}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">
        Chaque année : {eur(an.taxe)} de taxe foncière
        {an.copro ? `, ${eur(an.copro)} de copropriété` : ""}, {eur(an.assurance)} d&apos;assurance.
      </p>
    </Volet>
  );
}
