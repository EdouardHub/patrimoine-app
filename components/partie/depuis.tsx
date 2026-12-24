"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Bien } from "@/lib/types";
import { parseMontant } from "@/lib/format";
import { NOMS_VILLES, partirDe, valeurReelle, type DossierReel, type Reponses } from "@/lib/partie/depuis";
import type { CleProjet } from "@/lib/partie/etat";
import type { CleVille } from "@/lib/partie/lieux";
import { PROJETS } from "@/lib/partie/projets";
import { commencerVie, nouvelleGraine, useMagasin } from "./magasin";
import { Choisir, eur } from "./pieces";

/*
  Partir de sa situation. Les réponses restent dans ce navigateur ; les biens
  viennent de « Mes biens » si l'on est connecté, et n'y retournent jamais.
*/

type Champ = "prenom" | "age" | "metier" | "salaire" | "annees" | "salaire2" | "enfants" | "epargne" | "loyer" | "surface" | "valeur" | "du" | "reste";
/** Dans l'ordre de l'écran : la première faute reçoit le curseur. */
const VIDES: Record<Champ, string> = {
  prenom: "", age: "", enfants: "", metier: "", salaire: "", annees: "", salaire2: "",
  surface: "", valeur: "", du: "", reste: "", loyer: "", epargne: "",
};
const CONTRATS_POSSIBLES: { cle: Reponses["contrat"]; libelle: string }[] = [
  { cle: "cdi", libelle: "CDI" },
  { cle: "titulaire", libelle: "Fonction publique" },
  { cle: "independant", libelle: "À votre compte" },
  { cle: "retraite", libelle: "Retraite" },
  { cle: "chomage", libelle: "Sans emploi" },
];
const PROJETS_POSSIBLES: CleProjet[] = ["libre", "chez-soi", "lever-le-pied", "un-toit-chacun"];

export function Depuis({ dossier }: { dossier: DossierReel | null }) {
  const router = useRouter();
  const { jeu } = useMagasin();
  const [v, setV] = useState(VIDES);
  const [ville, setVille] = useState<CleVille>("ailleurs");
  const [contrat, setContrat] = useState<Reponses["contrat"]>("cdi");
  const [couple, setCouple] = useState(false);
  const [proprio, setProprio] = useState(false);
  const [maison, setMaison] = useState(false);
  const [projet, setProjet] = useState<CleProjet>("libre");
  const [annees, setAnnees] = useState(20);
  const [avec, setAvec] = useState<Set<string>>(() => new Set(dossier?.biens.map((b) => b.id)));
  const [erreurs, setErreurs] = useState<Partial<Record<Champ, string>>>({});

  const champ = (cle: Champ) => ({
    cle,
    valeur: v[cle],
    erreur: erreurs[cle],
    changer: (x: string) => {
      setV((a) => ({ ...a, [cle]: x }));
      setErreurs((a) => ({ ...a, [cle]: undefined }));
    },
  });

  const doit = proprio && !!parseMontant(v.du);

  function partir(ev: React.FormEvent) {
    ev.preventDefault();
    const fautes: Partial<Record<Champ, string>> = {};
    const lire = (cle: Champ, min: number, max: number, defaut?: number): number => {
      const n = parseMontant(v[cle]);
      if (n == null && defaut != null) return defaut;
      if (n == null) fautes[cle] = "À remplir";
      else if (Number.isNaN(n) || n < min || n > max)
        fautes[cle] = `Entre ${min.toLocaleString("fr-FR")} et ${max.toLocaleString("fr-FR")}`;
      return n ?? 0;
    };
    const reponses: Reponses = {
      prenom: v.prenom,
      age: Math.round(lire("age", 18, 80)),
      ville,
      metier: v.metier,
      contrat,
      salaire: lire("salaire", 400, 30_000),
      depuis: Math.round(lire("annees", 0, 50, 3) * 12),
      conjoint: couple ? { prenom: "", salaire: lire("salaire2", 0, 30_000) } : null,
      enfants: v.enfants
        .split(/[^0-9]+/)
        .filter(Boolean)
        .map(Number)
        .filter((a) => a < 25)
        .slice(0, 6),
      epargne: lire("epargne", 0, 5_000_000, 0),
      toit: proprio
        ? {
            mode: "chez-soi",
            maison,
            surface: lire("surface", 9, 400),
            valeur: lire("valeur", 10_000, 5_000_000),
            du: lire("du", 0, 3_000_000, 0),
            reste: doit ? Math.round(lire("reste", 1, 30)) : 0,
          }
        : { mode: "locataire", loyer: lire("loyer", 0, 8000), surface: lire("surface", 9, 400) },
      projet,
      annees,
    };
    setErreurs(fautes);
    const premiere = (Object.keys(VIDES) as Champ[]).find((c) => fautes[c]);
    if (premiere) {
      document.getElementById(`d-${premiere}`)?.focus();
      return;
    }
    const choisi: DossierReel = {
      biens: dossier?.biens.filter((b) => avec.has(b.id)) ?? [],
      valeurs: dossier?.valeurs ?? [],
      profil: dossier?.profil ?? null,
    };
    commencerVie(partirDe(reponses, choisi, nouvelleGraine()));
    router.push("/jeu/partie");
  }

  return (
    <form onSubmit={partir} noValidate className="flex flex-col gap-5">
      <section className="volet j-carte">
        <h2>Vous</h2>
        <div className="j-champs">
          <Texte {...champ("prenom")} libelle="Prénom" facultatif />
          <Texte {...champ("age")} libelle="Âge" suffixe="ans" nombre />
          <label className="block">
            <span className="mb-1 block text-[0.9375rem] font-semibold">Ville</span>
            <select className="champ-input" value={ville} onChange={(ev) => setVille(ev.target.value as CleVille)}>
              {NOMS_VILLES.map((x) => (
                <option key={x.cle} value={x.cle}>
                  {x.nom}
                </option>
              ))}
            </select>
          </label>
          <Texte {...champ("enfants")} libelle="Âge de vos enfants" aide="« 4, 9 », ou rien" facultatif />
        </div>
      </section>

      <section className="volet j-carte">
        <h2>Le travail</h2>
        <div className="mb-4">
          <Choisir nom="Contrat" valeur={contrat} options={CONTRATS_POSSIBLES} changer={setContrat} className="j-zooms-plis" />
        </div>
        <div className="j-champs">
          <Texte {...champ("metier")} libelle="Métier" facultatif />
          <Texte
            {...champ("salaire")}
            libelle={contrat === "chomage" ? "Dernier salaire net par mois" : contrat === "retraite" ? "Pension par mois" : "Revenu net par mois"}
            aide="Avant impôt sur le revenu"
            suffixe="€"
            nombre
          />
          {contrat !== "retraite" && contrat !== "chomage" && (
            <Texte {...champ("annees")} libelle="Ancienneté" suffixe="ans" aide="Trois ans si vous laissez vide" nombre facultatif />
          )}
        </div>
        <label className="mt-4 flex items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-[#075b49]" checked={couple} onChange={(ev) => setCouple(ev.target.checked)} />
          Vous vivez à deux
        </label>
        {couple && (
          <div className="j-champs mt-3">
            <Texte {...champ("salaire2")} libelle="Son revenu net par mois" suffixe="€" nombre />
          </div>
        )}
      </section>

      <section className="volet j-carte">
        <h2>Votre logement et votre épargne</h2>
        <div className="mb-4">
          <Choisir
            nom="Votre logement"
            valeur={proprio ? "oui" : "non"}
            options={[
              { cle: "non", libelle: "Vous louez" },
              { cle: "oui", libelle: "Il est à vous" },
            ]}
            changer={(x) => setProprio(x === "oui")}
          />
        </div>
        <div className="j-champs">
          <Texte {...champ("surface")} libelle="Surface" suffixe="m²" nombre />
          {proprio ? (
            <>
              <Texte {...champ("valeur")} libelle="Il vaudrait" suffixe="€" nombre />
              <Texte {...champ("du")} libelle="Reste à rembourser" suffixe="€" aide="Vide s'il est payé" nombre facultatif />
              {doit && <Texte {...champ("reste")} libelle="Pendant encore" suffixe="ans" nombre />}
            </>
          ) : (
            <Texte {...champ("loyer")} libelle="Loyer, charges comprises" suffixe="€" nombre />
          )}
          <Texte {...champ("epargne")} libelle="Épargne disponible" suffixe="€" nombre facultatif />
        </div>
        {proprio && (
          <label className="mt-4 flex items-center gap-3 font-semibold">
            <input type="checkbox" className="size-5 accent-[#075b49]" checked={maison} onChange={(ev) => setMaison(ev.target.checked)} />
            C&apos;est une maison
          </label>
        )}
      </section>

      {dossier && (
        <section className="volet j-carte">
          <h2>Vos biens</h2>
          {dossier.biens.length ? (
            <>
              <p className="mb-2 text-muted-foreground">
                Repris de votre dossier, à leur valeur, leur loyer et leur prêt. Le jeu n&apos;y écrit rien.
              </p>
              <ul>
                {dossier.biens.map((b) => (
                  <LigneBien
                    key={b.id}
                    bien={b}
                    valeur={valeurReelle(b, dossier.valeurs)}
                    pris={avec.has(b.id)}
                    changer={(oui) =>
                      setAvec((s) => {
                        const n = new Set(s);
                        if (oui) n.add(b.id);
                        else n.delete(b.id);
                        return n;
                      })
                    }
                  />
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted-foreground">Aucun bien dans votre dossier : vous partez sans.</p>
          )}
        </section>
      )}

      <section className="volet j-carte">
        <h2>La suite</h2>
        <div className="j-options">
          {PROJETS_POSSIBLES.map((c) => (
            <label key={c}>
              <input type="radio" name="projet" checked={projet === c} onChange={() => setProjet(c)} />
              <span className="min-w-0 flex-1">
                {PROJETS[c].titre}
                <span className="block text-[0.9375rem] font-normal text-muted-foreground">{PROJETS[c].mot}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="mt-4 mb-1.5 font-semibold">Pendant</p>
        <Choisir
          nom="Durée de la partie"
          valeur={annees}
          options={[10, 20, 30].map((x) => ({ cle: x, libelle: `${x} ans` }))}
          changer={setAnnees}
        />
      </section>

      <div>
        <button type="submit" className="bouton text-[1.0625rem]">
          Commencer
        </button>
        {jeu && !jeu.partie.terminee && (
          <p className="mt-2 text-[0.9375rem] text-muted-foreground">
            Cette vie remplacera la partie en cours, {jeu.partie.moi.prenom}.
          </p>
        )}
      </div>
    </form>
  );
}

function Texte({
  cle,
  libelle,
  valeur,
  erreur,
  aide,
  suffixe,
  nombre = false,
  facultatif = false,
  changer,
}: {
  cle: Champ;
  libelle: string;
  valeur: string;
  erreur?: string;
  aide?: string;
  suffixe?: string;
  nombre?: boolean;
  facultatif?: boolean;
  changer: (v: string) => void;
}) {
  const id = `d-${cle}`;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-[0.9375rem] font-semibold">
        {libelle}
        {facultatif && <span className="font-normal text-muted-foreground"> (facultatif)</span>}
      </label>
      <span className="relative block">
        <input
          id={id}
          className="champ-input w-full"
          value={valeur}
          inputMode={nombre ? "decimal" : undefined}
          autoComplete="off"
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur || aide ? `${id}-aide` : undefined}
          onChange={(ev) => changer(ev.target.value)}
        />
        {suffixe && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
            {suffixe}
          </span>
        )}
      </span>
      {(erreur || aide) && (
        <p
          id={`${id}-aide`}
          role={erreur ? "alert" : undefined}
          className={erreur ? "mt-1 text-[0.875rem] font-semibold text-destructive" : "mt-1 text-[0.875rem] text-muted-foreground"}
        >
          {erreur ?? aide}
        </p>
      )}
    </div>
  );
}

function LigneBien({ bien: b, valeur, pris, changer }: { bien: Bien; valeur: number | null; pris: boolean; changer: (v: boolean) => void }) {
  return (
    <li className="border-t border-border first:border-0">
      <label className="flex cursor-pointer items-center gap-3 py-2.5">
        <input type="checkbox" className="size-5 flex-none accent-[#075b49]" checked={pris} onChange={(ev) => changer(ev.target.checked)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{b.nom ?? b.adresse ?? "Votre bien"}</span>
          <span className="block text-[0.9375rem] text-muted-foreground">
            {[b.ville, b.actuellement_loue && b.loyer_mensuel ? `loué ${eur(b.loyer_mensuel)}` : "non loué"].filter(Boolean).join(", ")}
          </span>
        </span>
        <b className="font-semibold whitespace-nowrap">{valeur ? eur(valeur) : "Valeur inconnue"}</b>
      </label>
    </li>
  );
}
