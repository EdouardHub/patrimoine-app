"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import {
  enregistrerBail,
  nouveauBail,
  reporterBail,
} from "@/app/app/location/actions";
import { BoutonImprimer } from "@/components/declaration/bouton-imprimer";
import {
  Case,
  DateSaisie,
  Liste,
  Montant,
  Paragraphe,
  Texte,
} from "@/components/suivi/champs";
import { useEnvoi, useGeste } from "@/components/suivi/soumission";
import { Volet } from "@/components/suivi/tableau";
import {
  champsDe,
  controles,
  lireBail,
  locatairesDe,
  manquants,
  manquantsFiche,
  texteAnnonce,
  type Bail,
  type Champ,
  type Contexte,
} from "@/lib/location/bail";
import type { NomDocument, TypeLocation } from "@/lib/location/pieces";
import { insecables } from "@/lib/format";
import { Lecteur } from "@/lib/saisie";
import type { Bien } from "@/lib/types";
import {
  ActeCaution,
  BailHabitation,
  BailStationnement,
  ContratSejour,
  EtatDesLieux,
  Inventaire,
} from "./actes";

/*
  Un document en préparation : la saisie d'un côté, l'acte de l'autre, qui se
  remplit au fil de la frappe. Seul l'acte s'imprime.
*/

export function Atelier({
  bien,
  type,
  document,
  depart,
  annexes,
  aJoindre,
  construction,
  risques,
  jour,
}: {
  bien: Bien;
  type: TypeLocation;
  document: NomDocument;
  /** Ce que la fiche et le dossier savent déjà. */
  depart: Bail;
  annexes: string[];
  /** Celles que le dossier n'a pas encore, ou plus. */
  aJoindre: string[];
  construction: number | null;
  risques: boolean | null;
  jour: string;
}) {
  const router = useRouter();
  const formulaire = useRef<HTMLFormElement>(null);
  const [bail, setBail] = useState(depart);
  const [sauve, setSauve] = useState(true);
  const contexte: Contexte = { bien, type, document, bail };
  const { envoyer, enCours, erreur, champs } = useEnvoi(enregistrerBail, () => {
    setSauve(true);
    router.refresh();
  });
  const report = useEnvoi(reporterBail, () =>
    router.push(`/app/location/${bien.id}?toast=bail-reporte`)
  );
  const geste = useGeste();
  const erreurs = { ...champs, ...report.champs };

  const visibles = champsDe(contexte);
  const groupes = [...new Set(visibles.map((x) => x.groupe))];
  const vides = manquants(contexte);
  const alertes = controles(contexte, jour);
  const fiche = manquantsFiche(contexte);
  const age =
    document === "bail" && (type === "vide" || type === "meublee") && construction == null;

  function relire(form: HTMLFormElement) {
    setBail((avant) =>
      lireBail(new Lecteur(new FormData(form)), { ...contexte, bail: avant })
    );
    setSauve(false);
  }

  return (
    <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] print:mt-0 print:block">
      <form
        ref={formulaire}
        onSubmit={envoyer}
        onChange={(e) => relire(e.currentTarget)}
        noValidate
        className="no-print space-y-4"
      >
        <input type="hidden" name="bien_id" value={bien.id} />
        <input type="hidden" name="document" value={document} />

        {groupes.map((g) => {
          const siens = visibles.filter((x) => x.groupe === g);
          const reste = vides.filter((x) => x.groupe === g).length;
          return (
            <Volet
              key={g}
              titre={g}
              action={
                reste > 0 && (
                  <span className="legende text-muted-foreground">
                    {reste} à renseigner
                  </span>
                )
              }
            >
              <div className="grid items-start gap-4 px-5 py-4 sm:grid-cols-2">
                {siens.map((x) => (
                  <Saisie
                    key={x.cle}
                    x={x}
                    c={contexte}
                    // Le champ n'est pas contrôlé : sa valeur de départ suffit.
                    defaut={bail[x.cle]}
                    erreur={erreurs[x.cle]}
                  />
                ))}
              </div>
            </Volet>
          );
        })}

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-border bg-[#f4f7f4] py-3 max-lg:bottom-[calc(6rem+env(safe-area-inset-bottom))] max-lg:rounded-[3px] max-lg:border max-lg:px-3">
          <button type="submit" className="bouton" disabled={enCours || report.enCours}>
            Enregistrer
          </button>
          <a href="#document" className="bouton-2 xl:hidden">
            Voir le document
          </a>
          <span role="status" className="legende text-muted-foreground empty:hidden">
            {enCours ? "Enregistrement…" : sauve ? "" : "Modifications non enregistrées"}
          </span>
          {(erreur ?? report.erreur ?? geste.erreur) && (
            <p role="alert" className="w-full font-semibold text-destructive">
              {erreur ?? report.erreur ?? geste.erreur}
            </p>
          )}
        </div>
      </form>

      <div id="document" className="min-w-0 scroll-mt-20 space-y-4">
        {(alertes.length > 0 || vides.length > 0 || fiche.length > 0 || age || aJoindre.length > 0) && (
          <section
            aria-label="À revoir avant de signer"
            className="volet no-print space-y-1.5 px-5 py-3.5"
          >
            {alertes.map((a) => (
              <p key={a} role="alert" className="font-semibold text-destructive">
                {insecables(a)}
              </p>
            ))}
            {vides.length > 0 && (
              <p>
                Il manque : {vides.map((x) => minuscule(intitule(x))).join(", ")}.
              </p>
            )}
            {fiche.length > 0 && (
              <p>
                <Link href={`/app/biens/${bien.id}/modifier`} className="lien">
                  Sur la fiche du bien
                </Link>{" "}
                : {fiche.join(", ")}.
              </p>
            )}
            {(age || aJoindre.length > 0) && (
              <p>
                <Link href={`/app/location/${bien.id}`} className="lien">
                  Au dossier
                </Link>{" "}
                :{" "}
                {[...(age ? ["année de construction"] : []), ...aJoindre.map(minuscule)].join(", ")}
                .
              </p>
            )}
          </section>
        )}
        <div className="flex flex-wrap items-center gap-2 no-print">
          {document === "annonce" ? (
            <CopierTexte texte={texteAnnonce(bien, bail, type, risques)} />
          ) : (
            <BoutonImprimer />
          )}
          {document === "bail" && type !== "tourisme" && (
            <button
              type="button"
              className="bouton-2"
              disabled={enCours || report.enCours}
              onClick={() => {
                const f = formulaire.current!;
                if (window.confirm(confirmation(bien, bail))) report.transmettre(f);
              }}
            >
              Bail signé : reporter sur la fiche
            </button>
          )}
          {document === "bail" && locatairesDe(depart).length > 0 && (
            <button
              type="button"
              className="bouton-2"
              disabled={geste.enCours}
              onClick={() => {
                if (
                  window.confirm(
                    "Repartir d'un contrat vierge ? Le locataire, les dates, le loyer et la caution s'effacent ici. La description du bien et la fiche ne changent pas."
                  )
                )
                  // Les champs gardent leur saisie : ils ne se vident qu'au rechargement.
                  geste.lancer(
                    () => nouveauBail(bien.id),
                    () => window.location.reload()
                  );
              }}
            >
              {type === "tourisme" ? "Nouveau séjour" : "Nouveau locataire"}
            </button>
          )}
        </div>
        <div className="volet px-5 py-6 sm:px-10 sm:py-9 print:p-0">
          <Acte
            document={document}
            bien={bien}
            bail={bail}
            type={type}
            annexes={annexes}
            construction={construction}
            risques={risques}
          />
        </div>
      </div>
    </div>
  );
}

function confirmation(b: Bien, d: Bail): string {
  const qui = locatairesDe(d).join(", ") || "ce locataire";
  return b.actuellement_loue && b.bail_locataire && b.bail_locataire !== qui
    ? `Mettre ${qui} sur la fiche du bien, avec le loyer, le dépôt et les dates ? ${b.bail_locataire} passe au calendrier comme locataire parti.`
    : `Mettre ${qui} sur la fiche du bien, avec le loyer, le dépôt et les dates ?`;
}

/** Hors de son groupe, « Son adresse » ne dit plus de qui. */
function intitule(x: Champ): string {
  if (x.cle === "bailleur_adresse") return "Adresse du propriétaire";
  if (x.cle === "locataire_adresse") return "Adresse du locataire";
  if (x.cle === "caution_adresse") return "Adresse de la caution";
  if (x.cle === "caution_naissance") return "Naissance de la caution";
  if (x.cle === "jour_paiement") return "Jour de paiement";
  if (x.cle === "arrivee_heure") return "Heure d'arrivée";
  if (x.cle === "depart_heure") return "Heure de départ";
  if (x.cle === "energie_annee") return "Année des prix de l'énergie";
  if (x.cle === "dernier_loyer_le") return "Date du dernier loyer";
  if (x.cle === "charges_mode") return "Mode de charges";
  return x.libelle;
}

/** « IRL », « DPE » gardent leurs capitales. */
const minuscule = (v: string) =>
  /^\p{Lu}{2}/u.test(v) ? v : v.charAt(0).toLowerCase() + v.slice(1);

function Saisie({
  x,
  c,
  defaut,
  erreur,
}: {
  x: Champ;
  c: Contexte;
  defaut: Bail[keyof Bail];
  erreur?: string;
}) {
  const mots = typeof x.aide === "function" ? x.aide(c) : x.aide;
  const aide = x.lien ? (
    <a href={x.lien.href} target="_blank" rel="noopener noreferrer" className="lien">
      {x.lien.libelle}
    </a>
  ) : (
    mots && insecables(mots)
  );
  const commun = {
    nom: x.cle,
    libelle: x.libelle,
    aide,
    erreur,
    className: x.large || x.genre === "long" ? "sm:col-span-2" : undefined,
  };
  switch (x.genre) {
    case "montant":
      return <Montant {...commun} suffixe={x.suffixe} defaut={defaut as number | null} />;
    case "nombre":
      return <Montant {...commun} suffixe={x.suffixe ?? ""} defaut={defaut as number | null} />;
    case "date":
      return <DateSaisie {...commun} defaut={defaut as string | null} />;
    case "choix":
      return <Liste {...commun} options={x.options!} defaut={defaut as string | null} />;
    case "case":
      return (
        <Case
          nom={x.cle}
          libelle={x.libelle}
          defaut={defaut === true}
          className="sm:col-span-2"
        />
      );
    case "long":
      return (
        <Paragraphe
          {...commun}
          lignes={x.cle === "locataires" ? 1 : 3}
          defaut={defaut as string | null}
        />
      );
    default:
      return <Texte {...commun} defaut={defaut as string | null} />;
  }
}

function Acte({
  document,
  risques,
  construction,
  ...a
}: {
  document: NomDocument;
  bien: Bien;
  bail: Bail;
  type: TypeLocation;
  annexes: string[];
  construction: number | null;
  risques: boolean | null;
}) {
  if (document === "etat-des-lieux") return <EtatDesLieux {...a} />;
  if (document === "inventaire") return <Inventaire {...a} />;
  if (document === "caution") return <ActeCaution {...a} />;
  if (document === "annonce") {
    return (
      <p className="whitespace-pre-line">
        {insecables(texteAnnonce(a.bien, a.bail, a.type, risques))}
      </p>
    );
  }
  if (a.type === "tourisme") return <ContratSejour {...a} />;
  if (a.type === "stationnement") return <BailStationnement {...a} />;
  return <BailHabitation {...a} construction={construction} />;
}

function CopierTexte({ texte }: { texte: string }) {
  const [copie, setCopie] = useState<string | null>(null);
  const fait = copie === texte;
  const Icone = fait ? Check : Copy;
  return (
    <button
      type="button"
      className="bouton-2"
      onClick={() =>
        navigator.clipboard
          ?.writeText(texte)
          .then(() => setCopie(texte))
          .catch(() => setCopie(null))
      }
    >
      <Icone aria-hidden="true" />
      {fait ? "Annonce copiée" : "Copier l'annonce"}
    </button>
  );
}
