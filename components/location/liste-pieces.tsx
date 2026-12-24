"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Paperclip, Plus, Trash2 } from "lucide-react";
import { enregistrerPiece, supprimerPiece } from "@/app/app/location/actions";
import { DateSaisie, Case, Texte } from "@/components/suivi/champs";
import { useEnvoi, useGeste } from "@/components/suivi/soumission";
import { Resume, Volet } from "@/components/suivi/tableau";
import { formatDateCourte, insecables } from "@/lib/format";
import {
  datePiece,
  ETAT_DIT,
  MOMENTS,
  PIECES_CANDIDAT,
  validite,
  type PieceAttendue,
} from "@/lib/location/pieces";
import { createClient } from "@/lib/supabase/client";
import type { NaturePiece, Piece } from "@/lib/types";
import { cn } from "@/lib/utils";

/*
  Les pièces d'une location, par moment : ce qui est exigé, ce qui est là,
  jusqu'à quand cela vaut. Le fichier part du navigateur au stockage privé, sans
  passer par l'application ; seul son chemin est enregistré.
*/

interface Commun {
  bienId: string;
  /** Dossier de l'utilisateur dans le stockage. */
  dossier: string;
  jour: string;
}

export function ListePieces({
  attendues,
  autres,
  candidat,
  ...commun
}: Commun & {
  attendues: PieceAttendue[];
  /** Documents libres, hors liste. */
  autres: Piece[];
  /** Location d'habitation : ce qu'on peut demander à un candidat est limité. */
  candidat: boolean;
}) {
  return (
    <>
      {MOMENTS.map(([moment, titre]) => {
        const siennes = attendues.filter((p) => p.moment === moment);
        const visibles = siennes.filter((p) => p.etat !== "sans_objet");
        const sansObjet = siennes.filter((p) => p.etat === "sans_objet");
        const annonce = moment === "visites";
        return (
          <Volet key={moment} titre={titre}>
            <ul className="divide-y divide-border">
              {annonce && (
                <li className="flex items-center justify-between gap-x-6 px-5 py-3">
                  <div className="min-w-0 sm:pl-[7.5rem]">
                    <h3 className="font-semibold">Annonce</h3>
                    <p className="text-[0.9375rem] text-muted-foreground">
                      Texte à copier, avec les mentions obligatoires.
                    </p>
                  </div>
                  <Link href={`/app/location/${commun.bienId}/annonce`} className="bouton-2">
                    Rédiger
                  </Link>
                </li>
              )}
              {moment === "signature" && candidat && <Candidat />}
              {visibles.map((p) => (
                <Ligne key={p.nature} p={p} {...commun} />
              ))}
            </ul>
            {sansObjet.length > 0 && (
              <p className="border-t border-border px-5 py-3 text-[0.9375rem] text-muted-foreground">
                Sans objet pour ce bien :{" "}
                {sansObjet.map((p) => p.libelle.toLowerCase()).join(", ")}.
              </p>
            )}
          </Volet>
        );
      })}
      <Autres pieces={autres} {...commun} />
    </>
  );
}

function Ligne({ p, ...commun }: { p: PieceAttendue } & Commun) {
  const [ouvert, setOuvert] = useState(false);
  const [mot, teinte] = ETAT_DIT[p.etat];
  const vaut = validite(p, commun.jour);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-5 py-3 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-start">
      <p className={cn("font-semibold sm:pt-0.5", teinte)}>{mot}</p>
      <div className="min-w-0 max-sm:order-last max-sm:col-span-2">
        <h3 className="font-semibold">
          {p.libelle}
          {vaut && (
            <span className="font-normal text-muted-foreground">, {insecables(vaut)}</span>
          )}
        </h3>
        <p className="max-w-[44rem] text-[0.9375rem] text-muted-foreground">
          {insecables(p.regle)}
          {p.lien && (
            <>
              {" "}
              <a
                href={p.lien.href}
                target="_blank"
                rel="noopener noreferrer"
                className="lien whitespace-nowrap"
              >
                {p.lien.libelle}
                <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.1em]" />
              </a>
            </>
          )}
        </p>
        <Fichiers pieces={p.siennes} />
        {p.anciennes.length > 0 && (
          <details className="mt-1">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[0.9375rem] underline decoration-border underline-offset-4 sm:min-h-8">
              Versions précédentes ({p.anciennes.length})
            </summary>
            <Fichiers pieces={p.anciennes} />
          </details>
        )}
        {ouvert && (
          <Depot
            nature={p.nature}
            {...commun}
            fermer={() => setOuvert(false)}
            className="mt-3"
          />
        )}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:justify-end">
        {p.preparer && (
          <Link
            href={`/app/location/${commun.bienId}/${p.preparer}`}
            className="bouton-2"
            aria-label={`Préparer : ${p.libelle}`}
          >
            Préparer
          </Link>
        )}
        {!ouvert && (
          <button
            type="button"
            className="bouton-2"
            aria-label={`Ajouter : ${p.libelle}`}
            onClick={() => setOuvert(true)}
          >
            Ajouter
          </button>
        )}
      </div>
    </li>
  );
}

function Fichiers({ pieces }: { pieces: Piece[] }) {
  const { lancer, enCours, erreur } = useGeste();
  if (!pieces.length) return null;
  return (
    <ul className="mt-1.5">
      {pieces.map((p) => {
        const nom = p.libelle ?? p.fichier ?? "Gardé ailleurs";
        return (
          <li key={p.id} className="flex min-h-11 items-center gap-2">
            <Paperclip aria-hidden="true" className="size-4 flex-none text-muted-foreground" />
            {p.chemin ? (
              <a
                href={`/app/pieces/${p.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="lien min-w-0 truncate"
              >
                {nom}
              </a>
            ) : (
              <span className="min-w-0 truncate">{nom}</span>
            )}
            <span className="legende flex-none whitespace-nowrap text-muted-foreground">
              {p.etablie_le
                ? `du ${formatDateCourte(p.etablie_le)}`
                : `ajouté le ${formatDateCourte(datePiece(p))}`}
            </span>
            <button
              type="button"
              disabled={enCours}
              aria-label={`Supprimer : ${nom}`}
              title="Supprimer"
              onClick={() => {
                if (
                  window.confirm(
                    p.chemin
                      ? `Supprimer « ${nom} » et son fichier ?`
                      : `Supprimer « ${nom} » ?`
                  )
                )
                  lancer(() => supprimerPiece(p.id));
              }}
              className="flex size-11 flex-none items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </button>
          </li>
        );
      })}
      {erreur && (
        <li role="alert" className="font-semibold text-destructive">
          {erreur}
        </li>
      )}
    </ul>
  );
}

const TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const POIDS_MAX = 10 * 1024 * 1024;

/** Dépose le fichier puis enregistre la pièce ; si l'enregistrement échoue, le fichier repart. */
async function deposer(d: FormData, dossier: string, bienId: string) {
  const f = d.get("piece");
  d.delete("piece");
  if (!(f instanceof File) || f.size === 0) return enregistrerPiece(d);
  const suffixe = TYPES[f.type];
  const refus = (piece: string) =>
    ({ ok: false, erreur: "Fichier refusé.", champs: { piece } }) as const;
  if (!suffixe) return refus("PDF, JPEG, PNG ou WebP seulement.");
  if (f.size > POIDS_MAX) return refus("10 Mo au plus.");
  const stockage = createClient().storage.from("pieces");
  const chemin = `${dossier}/${bienId}/${crypto.randomUUID()}.${suffixe}`;
  const { error } = await stockage.upload(chemin, f, { contentType: f.type });
  if (error) return refus("Le fichier n'est pas parti. Réessayez.");
  d.set("chemin", chemin);
  d.set("fichier", f.name);
  const r = await enregistrerPiece(d);
  if (!r.ok) await stockage.remove([chemin]);
  return r;
}

function Depot({
  nature,
  bienId,
  dossier,
  jour,
  fermer,
  className,
}: Commun & { nature: NaturePiece; fermer: () => void; className?: string }) {
  const { envoyer, enCours, erreur, champs } = useEnvoi(
    (d) => deposer(d, dossier, bienId),
    fermer
  );
  const probleme = champs.piece;
  return (
    <form
      onSubmit={envoyer}
      noValidate
      aria-label="Ajouter un document"
      className={cn("rounded-[3px] border border-border bg-muted px-4 py-3.5", className)}
    >
      <input type="hidden" name="bien_id" value={bienId} />
      <input type="hidden" name="nature" value={nature} />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {nature === "autre" && (
          <Texte
            nom="libelle"
            libelle="Nom du document"
            erreur={champs.libelle}
            className="sm:col-span-2"
          />
        )}
        <DateSaisie
          nom="etablie_le"
          libelle="Date du document"
          max={jour}
          erreur={champs.etablie_le}
        />
        <label className="block min-w-0 text-[0.9375rem] font-semibold">
          Fichier
          <input
            type="file"
            name="piece"
            accept={Object.keys(TYPES).join(",")}
            aria-describedby={`depot-${nature}`}
            aria-invalid={probleme ? true : undefined}
            className="mt-1 block w-full text-[0.9375rem] font-normal file:mr-3 file:h-12 file:cursor-pointer file:rounded-[3px] file:border-[1.5px] file:border-solid file:border-input file:bg-white file:px-3 file:font-semibold"
          />
          <span
            id={`depot-${nature}`}
            role={probleme ? "alert" : undefined}
            className={cn(
              "mt-1 block text-[0.875rem] leading-snug",
              probleme ? "text-destructive" : "font-normal text-muted-foreground"
            )}
          >
            {probleme ?? "PDF ou photo, 10 Mo au plus. Sans fichier, la date suffit."}
          </span>
        </label>
        {nature === "plomb" && (
          <Case
            nom="sans_limite"
            libelle="Absence de plomb constatée"
            className="sm:col-span-2"
          />
        )}
      </div>
      {erreur && !Object.keys(champs).length && (
        <p role="alert" className="mt-3 font-semibold text-destructive">
          {erreur}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="bouton" disabled={enCours}>
          {enCours ? "Envoi…" : "Enregistrer"}
        </button>
        <button type="button" className="bouton-2" onClick={fermer} disabled={enCours}>
          Annuler
        </button>
      </div>
    </form>
  );
}

/** Le dossier du candidat ne se garde pas ici : ce sont ses papiers d'identité et ses revenus. */
function Candidat() {
  return (
    <li className="grid gap-x-6 gap-y-2 px-5 py-3 sm:grid-cols-[6rem_minmax(0,1fr)]">
      <div className="min-w-0 sm:col-start-2">
        <h3 className="font-semibold">Dossier du candidat</h3>
        <p className="max-w-[44rem] text-[0.9375rem] text-muted-foreground">
          La liste des pièces est fermée : en réclamer une autre expose à 3 000 €
          d&apos;amende.{" "}
          <a
            href="https://www.dossierfacile.logement.gouv.fr/"
            target="_blank"
            rel="noopener noreferrer"
            className="lien"
          >
            DossierFacile
          </a>{" "}
          les réunit et les vérifie. Rien n&apos;est à déposer ici.
        </p>
        <details className="group mt-1">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[0.9375rem] underline decoration-border underline-offset-4 sm:min-h-8">
            Ce que vous pouvez demander
          </summary>
          <dl className="max-w-[44rem] space-y-1 pb-1 text-[0.9375rem]">
            {PIECES_CANDIDAT.map(([quoi, liste]) => (
              <div key={quoi} className="grid gap-x-4 sm:grid-cols-[6rem_minmax(0,1fr)]">
                <dt className="font-semibold">{quoi}</dt>
                <dd>{liste}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </li>
  );
}

function Autres({ pieces, ...commun }: { pieces: Piece[] } & Commun) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <details className="volet group" open={pieces.length > 0 || undefined}>
      <Resume>
        Autres documents
        {pieces.length > 0 && (
          <span className="font-normal text-muted-foreground">{pieces.length}</span>
        )}
      </Resume>
      <div className="border-t border-border px-5 py-3">
        <Fichiers pieces={pieces} />
        {ouvert ? (
          <Depot nature="autre" {...commun} fermer={() => setOuvert(false)} />
        ) : (
          <button type="button" className="bouton-2 my-1" onClick={() => setOuvert(true)}>
            <Plus aria-hidden="true" />
            Ajouter un document
          </button>
        )}
      </div>
    </details>
  );
}
