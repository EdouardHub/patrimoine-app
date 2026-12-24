"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { insecables } from "@/lib/format";
import { mensualiteTheorique } from "@/lib/suivi";
import { DELAI_PRET } from "@/lib/partie/achat";
import { tauxAssurance } from "@/lib/partie/banque";
import { ageDe, mondeDe, type Achat, type Partie } from "@/lib/partie/etat";
import {
  coutVisite,
  empecheOffre,
  loyerAttendu,
  offrir,
  visiter,
} from "@/lib/partie/gestes";
import {
  CLES_VILLE,
  rangPrix,
  SITUATIONS,
  tension,
  trajet,
  VILLES,
  type CleVilleReelle,
} from "@/lib/partie/lieux";
import { majuscule } from "@/lib/partie/dire";
import { delaiLouer } from "@/lib/partie/location";
import {
  apresChantier,
  assurancePno,
  CHANTIERS,
  chargesCopro,
  coutChantier,
  estLogement,
  fraisNotaire,
  INTERDITS,
  LIBELLE_ETAT,
  louable,
  loyerMarche,
  provisionsDe,
  taxeFonciere,
  type CleChantier,
  type Traits,
} from "@/lib/partie/logement";
import {
  annoncesAu,
  coutDefaut,
  DEFAUTS,
  detailsAnnonce,
  estReelle,
  LIBELLE_VENDEUR,
  titreAnnonce,
  type Annonce,
} from "@/lib/partie/marche";
import { tauxPour } from "@/lib/partie/monde";
import { batimentJeu, CARTE, imageFigurine, PLACES, surLaCarte } from "@/lib/partie/plateau";
import { cn } from "@/lib/utils";
import { Vers, type Lieu } from "./chemin";
import { jouer } from "./magasin";
import { Choisir, Curseur, Dpe, eur, Miniature, signe, Vignette } from "./pieces";

/* Chercher : la carte, une ville, une annonce, une offre. */

export function VueAnnonces({ partie: e, lieu }: { partie: Partie; lieu: Lieu }) {
  const chez = estReelle(e.moi.ville) ? e.moi.ville : "paris";
  const ville = CLES_VILLE.find((c) => c === lieu.ville) ?? chez;
  const enVente = annoncesAu(e.graine, ville, e.mois).filter((a) => !e.prises.includes(a.id));
  if (lieu.annonce) {
    // L'accord trouvé, l'annonce quitte la liste ; sa page reste, avec la suite à donner.
    const accord = e.achat && !e.achat.rachat && e.achat.annonce.id === lieu.annonce ? e.achat.annonce : null;
    const a = accord ?? enVente.find((x) => x.id === lieu.annonce);
    if (a) return <Fiche key={a.id} partie={e} annonce={a} ville={ville} />;
  }
  return <Recherche partie={e} ville={ville} enVente={enVente} perdue={lieu.annonce != null} />;
}

/* ── La carte et la ville ─────────────────────────────────────────────────── */

/** De combien l'étiquette s'écarte pour ne pas toucher la voisine : en largeurs, puis en rem. */
const ECART: Partial<Record<CleVilleReelle, [number, number]>> = {
  brest: [-0.05, 0],
  rennes: [0.08, 0],
  "le-havre": [-0.3, 0],
  paris: [0.12, 0],
  "la-rochelle": [-0.62, 0.9],
  limoges: [-0.2, -0.8],
  "saint-etienne": [-0.33, 0],
  lyon: [0.34, -0.5],
};
const FILTRES = [
  { cle: "tout", libelle: "Tout" },
  { cle: "logement", libelle: "Logements" },
  { cle: "stationnement", libelle: "Stationnement" },
] as const;

function Recherche({
  partie: e,
  ville,
  enVente,
  perdue,
}: {
  partie: Partie;
  ville: CleVilleReelle;
  enVente: Annonce[];
  /** L'annonce demandée n'est plus en ligne. */
  perdue: boolean;
}) {
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]["cle"]>("tout");
  const liste = enVente.filter(
    (a) => filtre === "tout" || estLogement(a.traits.sorte) === (filtre === "logement")
  );
  return (
    <div className="j-recherche">
      <Carte partie={e} ville={ville} />
      <div className="min-w-0">
        {perdue && (
          <p className="volet mb-4 px-4 py-3">Cette annonce n&apos;est plus en ligne.</p>
        )}
        <EnVille partie={e} ville={ville} />
        <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.1875rem] font-[680]">
            {liste.length > 1 ? `${liste.length} annonces` : liste.length ? "Une annonce" : "Aucune annonce"}
          </h2>
          <Choisir nom="Type de bien" valeur={filtre} options={[...FILTRES]} changer={setFiltre} />
        </div>
        {!liste.length && (
          <p className="text-muted-foreground">
            {enVente.length ? "Rien de ce type en ce moment." : "Rien à vendre ce mois-ci."} De
            nouvelles annonces paraissent chaque mois.
          </p>
        )}
        <ul className="j-annonces">
          {liste.map((a) => (
            <Vignettes key={a.id} partie={e} annonce={a} ville={ville} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Carte({ partie: e, ville }: { partie: Partie; ville: CleVilleReelle }) {
  const monde = mondeDe(e);
  const chez = estReelle(e.moi.ville) ? surLaCarte(PLACES[e.moi.ville], 0.2) : null;
  return (
    <div className="j-carte-france">
      <h1 className="titre text-[1.75rem] sm:text-[2rem]">Annonces</h1>
      <div className="j-carte-cadre mt-3">
        <Image
          src="/jeu/france.webp"
          width={CARTE.px[0]}
          height={CARTE.px[1]}
          sizes="(max-width: 1023px) 100vw, 640px"
          alt=""
          loading="eager"
          className="h-auto w-full"
        />
        {CLES_VILLE.map((c) => {
          const v = VILLES[c];
          const biens = e.biens.filter((b) => e.fiches[b.id].traits.ville === c).length;
          const [dx, dy] = ECART[c] ?? [0, 0];
          return (
            <Vers
              key={c}
              vue="annonces"
              ville={c}
              aria-current={c === ville ? "true" : undefined}
              className="j-ville"
              style={{ ...surLaCarte(PLACES[c], 1.05), "--dx": dx, "--dy": `${dy}rem` } as React.CSSProperties}
            >
              <b>{v.nom}</b>
              <span>{eur(v.prix.appartement * monde.prix[c])} le m²</span>
              {biens > 0 && <i title={biens > 1 ? `${biens} biens ici` : "Un bien ici"}>{biens}</i>}
            </Vers>
          );
        })}
        {chez && (
          <Image
            src={imageFigurine(e.moi.figurine)}
            width={520}
            height={520}
            sizes="96px"
            alt={`Vous vivez ${VILLES[e.moi.ville].a}`}
            className="j-carte-moi"
            style={chez}
          />
        )}
      </div>
    </div>
  );
}

const ESSAI: Omit<Traits, "ville"> = {
  sorte: "t2", surface: 40, situation: 2, epoque: "annees-80", etage: 1, dpe: "D", etat: 2,
  atout: null, copro: { sante: 60, charges: 14, ascenseur: false },
};
const SEJOURS = {
  libres: "Location à la semaine : libre",
  limites: "Location à la semaine : encadrée, refusée aux logements classés F ou G",
  interdits: "Location à la semaine : interdite",
} as const;

function EnVille({ partie: e, ville }: { partie: Partie; ville: CleVilleReelle }) {
  const v = VILLES[ville];
  const monde = mondeDe(e);
  const t: Traits = { ...ESSAI, ville };
  const route = trajet(e.moi.ville, ville);
  const evolution = monde.prix[ville] - 1;
  const lignes: [string, string][] = [
    ["Un deux-pièces de 40 m²", eur(v.prix.appartement * 40 * monde.prix[ville])],
    ["Son loyer, hors charges", eur(loyerMarche(t, monde))],
    ["Sa taxe foncière", `${eur(taxeFonciere(t, monde).taxe)} par an`],
    ["Pour trouver un locataire", majuscule(delaiLouer(tension(v)))],
    ["Aller-retour depuis chez vous", route ? `${route.toLocaleString("fr-FR")} h` : "Sur place"],
  ];
  return (
    <section aria-labelledby="ville">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="ville" className="titre text-[1.625rem]">
          {v.nom}
        </h2>
        <p className="text-muted-foreground">
          {eur(v.prix.appartement * monde.prix[ville])} le m²
          {Math.abs(evolution) >= 0.01 &&
            `, ${evolution > 0 ? "+" : "\u2212"}${Math.abs(Math.round(evolution * 100))}\u00a0% depuis janvier 2027`}
        </p>
      </div>
      <p className="mt-1 max-w-[60ch]">{insecables(v.mot)}</p>
      <dl className="j-faits">
        {lignes.map(([dt, dd]) => (
          <div key={dt}>
            <dt>{dt}</dt>
            <dd>{dd}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 text-[0.9375rem] text-muted-foreground">
        {v.encadree && monde.encadrement && <li>Loyers plafonnés autour d&apos;une référence.</li>}
        {v.tendue && <li>Zone tendue : d&apos;un locataire à l&apos;autre, le loyer ne monte pas.</li>}
        <li>{insecables(SEJOURS[v.sejours])}.</li>
      </ul>
    </section>
  );
}

function Vignettes({ partie: e, annonce: a, ville }: { partie: Partie; annonce: Annonce; ville: CleVilleReelle }) {
  const t = a.traits;
  const vue = e.vues[a.id];
  const loyer = a.occupe?.loyer ?? loyerAttendu(e, t);
  const interdit = !louable(t.dpe, mondeDe(e).jour);
  return (
    <li>
      <Vers vue="annonces" ville={ville} annonce={a.id} className="volet j-annonce">
        <Miniature batiment={batimentJeu(t)} allume={a.occupe != null} className="j-annonce-image" />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <b className="text-[1.0625rem] font-[650]">{titreAnnonce(t)}</b>
            {t.dpe && <Dpe classe={t.dpe} />}
          </span>
          <span className="block text-[0.9375rem] text-muted-foreground">{SITUATIONS[t.situation]}</span>
          <span className="mt-1 block text-[1.1875rem] font-[680]">{eur(a.prix)}</span>
          <span className="block text-[0.9375rem] text-muted-foreground">
            {majuscule(
              [
                estLogement(t.sorte) && LIBELLE_ETAT[t.etat],
                a.occupe ? `loué ${eur(loyer)}` : interdit ? "à rénover avant de louer" : `loyer possible ${eur(loyer)}`,
              ]
                .filter(Boolean)
                .join(", ")
            )}
          </span>
          {vue?.visite && (
            <span className="mt-0.5 block text-[0.9375rem] font-semibold text-[#8a4a1c]">
              {vue.trouve && a.defaut ? `Visité : ${DEFAUTS[a.defaut].libelle.toLowerCase()}` : "Visité"}
            </span>
          )}
        </span>
      </Vers>
    </li>
  );
}

/* ── Une annonce ──────────────────────────────────────────────────────────── */

function Fiche({ partie: e, annonce: a, ville }: { partie: Partie; annonce: Annonce; ville: CleVilleReelle }) {
  const t = a.traits;
  const v = VILLES[ville];
  const monde = mondeDe(e);
  const vue = e.vues[a.id];
  const logement = estLogement(t.sorte);
  const [usage, setUsage] = useState<Achat["usage"]>("louer");
  const [chantier, setChantier] = useState<CleChantier | null>(null);
  const [offre, setOffre] = useState(a.prix);

  const pas = a.prix < 40_000 ? 250 : 500;
  const bloque = empecheOffre(e, a);
  const contre = vue?.contre?.mois === e.mois ? vue.contre.prix : null;
  const travaux = chantier ? coutChantier(chantier, t, monde, e.moi.bricoleur) : 0;
  const apres = (chantier && apresChantier(chantier, t)) || t;
  const interdit = INTERDITS.find((i) => i.classe === t.dpe);

  return (
    <div>
      <Vers vue="annonces" ville={ville} className="lien inline-flex items-center gap-1.5 font-semibold">
        <ArrowLeft aria-hidden="true" className="size-4.5" />
        Les annonces {v.a}
      </Vers>
      <p role="status" className="sr-only">
        {e.achat?.annonce.id === a.id
          ? "Le vendeur est d'accord."
          : contre != null
            ? `Le vendeur demande au moins ${eur(contre)}.`
            : vue?.refus === e.mois
              ? "Le vendeur refuse."
              : ""}
      </p>
      <div className="j-fiche-annonce">
        <div className="min-w-0">
          <div className="j-socle">
            <Miniature batiment={batimentJeu(t)} allume={a.occupe != null} className="j-socle-bat" />
            <Vignette objet="panneau" className="j-socle-objet h-auto w-2/5" />
          </div>
          <h1 className="titre mt-2 text-[1.75rem] sm:text-[2.125rem]">{titreAnnonce(t)}</h1>
          <p className="mt-1.5 text-[1.0625rem]">
            {a.adresse}, {v.nom}
          </p>
          <p className="text-muted-foreground">{insecables(detailsAnnonce(t))}</p>
          <dl className="j-faits">
            <Fait dt="Prix demandé" dd={eur(a.prix)} />
            {logement && (
              <Fait
                dt="Au mètre carré"
                dd={`${eur(a.prix / t.surface)}, contre ${eur(
                  (t.sorte === "maison" ? v.prix.maison : v.prix.appartement) * rangPrix(v, t.situation) * monde.prix[ville]
                )} dans le quartier`}
              />
            )}
            <Fait dt="Quartier" dd={SITUATIONS[t.situation]} />
            {logement && <Fait dt="État" dd={LIBELLE_ETAT[t.etat]} />}
            {t.dpe && (
              <Fait
                dt="Énergie"
                dd={
                  <span className="inline-flex flex-wrap items-center justify-end gap-2">
                    {interdit && (
                      <span>
                        {monde.jour >= interdit.depuis
                          ? "Interdit à la location"
                          : `Plus de nouveau bail en ${interdit.depuis.slice(0, 4)}`}
                      </span>
                    )}
                    <Dpe classe={t.dpe} />
                  </span>
                }
              />
            )}
            {t.copro && (
              <Fait dt="Copropriété" dd={`${eur(chargesCopro(t, monde))} par an`} />
            )}
            <Fait dt="Vendeur" dd={insecables(LIBELLE_VENDEUR[a.vendeur])} />
            {a.occupe && <Fait dt="Vendu loué" dd={`${eur(a.occupe.loyer)} par mois, bail en cours`} />}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Visite partie={e} annonce={a} />
          {e.achat ? (
            <section className="volet j-carte">
              <h2>
                {e.achat.annonce.id === a.id ? "« C'est d'accord. »" : "Un achat est déjà en cours"}
              </h2>
              <p>{e.achat.annonce.adresse}, {eur(e.achat.prix)}.</p>
              <Vers vue="banque" className="bouton mt-4">
                {e.achat.financement || e.achat.comptant ? "Voir le dossier" : "Trouver le prêt"}
              </Vers>
            </section>
          ) : (
            <section className="volet j-carte">
              <h2>Faire une offre</h2>
              <div className="flex flex-col gap-4">
                <div>
                  <p className="mb-1.5 font-semibold">Pour en faire quoi ?</p>
                  <Choisir
                    nom="Usage"
                    valeur={usage}
                    options={[
                      { cle: "louer", libelle: "Le louer" },
                      {
                        cle: "habiter",
                        libelle: "Y habiter",
                        ferme: !logement ? "On n'y vit pas" : a.occupe ? "Un locataire y vit" : null,
                      },
                    ]}
                    changer={setUsage}
                  />
                </div>
                {logement && !a.occupe && (
                  <Travaux partie={e} traits={t} choix={chantier} changer={setChantier} />
                )}
                <Curseur
                  libelle="Votre offre"
                  valeur={offre}
                  min={Math.ceil((a.prix * 0.8) / pas) * pas}
                  max={a.prix}
                  pas={pas}
                  dire={eur(offre)}
                  changer={setOffre}
                  aide={
                    offre < a.prix
                      ? `${Math.round((1 - offre / a.prix) * 100) || "Moins d'un"}\u00a0% sous le prix demandé`
                      : "Le prix demandé"
                  }
                />
                <Mois partie={e} prix={offre} travaux={travaux} traits={apres} usage={usage} occupe={a.occupe?.loyer ?? null} />
                {contre != null && (
                  <p className="j-parole">« Pas à moins de {eur(contre)}. » Sa réponse tient jusqu&apos;à la fin du mois.</p>
                )}
                {vue?.refus === e.mois && (
                  <p className="j-parole">« À ce prix-là, je le garde. » Vous pourrez revenir le mois prochain.</p>
                )}
                <div className="flex flex-wrap gap-3">
                  {contre != null && (
                    <button
                      type="button"
                      className="bouton"
                      onClick={() => {
                        const r = offrir(e, a, contre, usage, chantier);
                        jouer(() => r.partie);
                      }}
                    >
                      Accepter {eur(contre)}
                    </button>
                  )}
                  <button
                    type="button"
                    className={contre != null ? "bouton-2" : "bouton"}
                    disabled={!!bloque || (contre != null && offre >= contre)}
                    onClick={() => {
                      const r = offrir(e, a, offre, usage, chantier);
                      jouer(() => r.partie);
                    }}
                  >
                    Proposer {eur(offre)}
                  </button>
                </div>
                <p className="text-[0.9375rem] text-muted-foreground">
                  S&apos;il dit oui, vous avez {DELAI_PRET === 3 ? "trois" : DELAI_PRET} mois pour trouver un prêt. Sans prêt,
                  l&apos;achat s&apos;annule sans frais.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export function Fait({ dt, dd }: { dt: React.ReactNode; dd: React.ReactNode }) {
  return (
    <div>
      <dt>{dt}</dt>
      <dd>{dd}</dd>
    </div>
  );
}

function Visite({ partie: e, annonce: a }: { partie: Partie; annonce: Annonce }) {
  const vue = e.vues[a.id];
  const seul = coutVisite(e, a, false);
  const avec = coutVisite(e, a, true);
  const logement = estLogement(a.traits.sorte);
  const dire = (c: typeof seul) =>
    [`${c.heures.toLocaleString("fr-FR")} h`, c.cout > 0 && eur(c.cout)].filter(Boolean).join(", ");
  const cout = a.defaut ? coutDefaut(a.defaut, a.traits, mondeDe(e)) : null;
  const vu = vue?.visite;
  return (
    <section className="volet j-carte">
      <h2>{vu ? "La visite" : "Visiter"}</h2>
      {vu ? (
        vue.trouve && a.defaut ? (
          <div className="flex items-start gap-3">
            <Vignette objet="visite" className="size-14" />
            <div>
              <p className="font-semibold">{insecables(DEFAUTS[a.defaut].constat)}</p>
              <p className="mt-1 text-muted-foreground">
                {cout
                  ? `Remise en ordre : environ ${eur(cout)}. De quoi discuter le prix.`
                  : "Rien n'y fera, sinon le prix."}
              </p>
            </div>
          </div>
        ) : (
          <p>
            {vue.artisan
              ? "L'artisan a regardé partout : rien à signaler."
              : logement
                ? "Rien qui saute aux yeux. Un œil de métier en verrait davantage."
                : "Rien à signaler."}
          </p>
        )
      ) : (
        <p>
          {logement
            ? "Une annonce ne dit pas tout. Une visite montre l'essentiel, un artisan voit le reste."
            : "De quoi vérifier l'accès et l'état du sol."}
        </p>
      )}
      {!vu || (!vue.artisan && logement && !vue.trouve) ? (
        <div className="mt-4 flex flex-wrap gap-3">
          {!vu && (
            <button type="button" className="bouton-2 j-deux" onClick={() => jouer((x) => visiter(x, a, false))}>
              Visiter
              <small>{dire(seul)}</small>
            </button>
          )}
          {logement && (
            <button
              type="button"
              className="bouton-2 j-deux"
              disabled={avec.cout > e.compte}
              onClick={() => jouer((x) => visiter(x, a, true))}
            >
              {vu ? "Revenir avec un artisan" : "Visiter avec un artisan"}
              <small>{dire(avec)}</small>
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}

const TRAVAUX: CleChantier[] = ["rafraichir", "renover", "energie"];

function Travaux({
  partie: e,
  traits: t,
  choix,
  changer,
}: {
  partie: Partie;
  traits: Traits;
  choix: CleChantier | null;
  changer: (c: CleChantier | null) => void;
}) {
  const monde = mondeDe(e);
  const possibles = TRAVAUX.filter((c) => apresChantier(c, t));
  if (!possibles.length) return null;
  return (
    <fieldset className="j-options">
      <legend className="mb-1.5 font-semibold">Des travaux dans le prêt ?</legend>
      {[null, ...possibles].map((c) => {
        const apres = c && apresChantier(c, t);
        return (
          <label key={c ?? "aucun"}>
            <input type="radio" name="travaux" checked={choix === c} onChange={() => changer(c)} />
            <span className="min-w-0 flex-1">
              {c ? CHANTIERS[c].libelle : "Aucun"}
              {apres && (
                <span className="block text-[0.9375rem] text-muted-foreground">
                  {c === "energie" ? `De ${t.dpe} à ${apres.dpe}` : LIBELLE_ETAT[apres.etat]}, {CHANTIERS[c].mois} mois
                </span>
              )}
            </span>
            {c && <b className="font-semibold">{eur(coutChantier(c, t, monde, e.moi.bricoleur))}</b>}
          </label>
        );
      })}
    </fieldset>
  );
}

/** Ce que ce bien ferait d'un mois ordinaire, avec un prêt sur vingt ans et les frais payés de sa poche. */
function Mois({
  partie: e,
  prix,
  travaux,
  traits: t,
  usage,
  occupe,
}: {
  partie: Partie;
  prix: number;
  travaux: number;
  traits: Traits;
  usage: Achat["usage"];
  occupe: number | null;
}) {
  const monde = mondeDe(e);
  const frais = fraisNotaire(prix);
  const montant = prix + travaux;
  const pret = mensualiteTheorique(montant, tauxPour(monde, 20), 240) + (montant * tauxAssurance(ageDe(e))) / 12;
  const { taxe, ordures } = taxeFonciere(t, monde);
  const charges = (taxe + ordures + chargesCopro(t, monde) + assurancePno(t, monde)) / 12;
  const loyer =
    usage === "habiter"
      ? e.toit.mode === "locataire"
        ? e.toit.loyer
        : 0
      : (occupe ?? loyerAttendu(e, t)) + provisionsDe(t, monde);
  const reste = loyer - pret - charges;
  return (
    <div className="j-mois-type">
      <p className="font-semibold">Un mois ordinaire, avec un prêt sur vingt ans</p>
      <dl className="j-detail mt-1">
        {loyer > 0 && (
          <Fait dt={usage === "habiter" ? "Le loyer que vous ne paierez plus" : "Loyer et charges reçus"} dd={signe(loyer)} />
        )}
        <Fait dt="Mensualité et assurance du prêt" dd={signe(-pret)} />
        <Fait dt="Taxe foncière, copropriété, assurance" dd={signe(-charges)} />
        <div className="j-detail-total">
          <dt>{reste < 0 ? "À sortir de votre poche" : "Il reste"}</dt>
          <dd className={cn(reste < 0 && "text-destructive")}>{eur(Math.abs(reste))}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">
        Le jour de la signature, au moins {eur(frais)} de frais de notaire
        {frais > e.compte ? `, et vous avez ${eur(e.compte)}.` : "."}
      </p>
    </div>
  );
}
