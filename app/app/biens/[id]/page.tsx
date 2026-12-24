import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { moisDeSejours } from "@/lib/calendrier";
import { anneeDe, aujourdhui, moisDe } from "@/lib/dates";
import { lireDossier } from "@/lib/donnees";
import { rappels } from "@/lib/agenda";
import {
  formatDate,
  formatDateCourte,
  formatEuros,
  formatPourcent,
} from "@/lib/format";
import { LIBELLE_DISPOSITIF } from "@/lib/libelles";
import { estCourteDuree, libelleBien, libelleUsage } from "@/lib/moteur/famille";
import {
  anneesSuivies,
  bilanAnnee,
  casesLoyers,
  coutAcquisition,
  finDuPret,
  LIBELLE_ORIGINE,
  pretDe,
  rendementNet,
  situationAu,
  tresorerieDe,
} from "@/lib/suivi";
import { EnTete } from "@/components/app/en-tete";
import {
  CalendrierBien,
  moisDemande,
} from "@/components/calendrier/preparer";
import { GrilleLoyers } from "@/components/suivi/grille-loyers";
import { JournalDepenses } from "@/components/suivi/journal-depenses";
import { ListeRappels } from "@/components/suivi/liste-rappels";
import {
  Defilant,
  Miniature,
  Vide,
  Volet,
} from "@/components/suivi/tableau";
import { ValeursBien } from "@/components/suivi/valeurs-bien";

type Params = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mois?: string | string[] }>;
};

async function trouver(id: string) {
  const dossier = await lireDossier();
  const bien = dossier.biens.find((b) => b.id === id);
  return { ...dossier, bien };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { bien } = await trouver((await params).id);
  return { title: `${bien?.nom ?? "Bien"} — Mes biens` };
}

export default async function PageBien({ params, searchParams }: Params) {
  const { bien, suivi } = await trouver((await params).id);
  if (!bien) notFound();
  const jour = aujourdhui();
  const mois = moisDemande((await searchParams).mois, jour);
  const annee = anneeDe(jour);
  const nom = bien.nom ?? "Sans nom";

  const sien = {
    valeurs: suivi.valeurs.filter((v) => v.bien_id === bien.id),
    loyers: suivi.loyers.filter((l) => l.bien_id === bien.id),
    depenses: suivi.depenses.filter((d) => d.bien_id === bien.id),
    evenements: suivi.evenements.filter((e) => e.bien_id === bien.id),
    pieces: suivi.pieces.filter((p) => p.bien_id === bien.id),
  };
  const s = situationAu(bien, suivi.valeurs, jour);
  const pret = pretDe(bien);
  const cout = coutAcquisition(bien);
  const annees = anneesSuivies(sien, jour)
    .filter((a) => !bien.date_achat || a >= anneeDe(bien.date_achat))
    .map((a) => {
      const date = a === annee ? jour : `${a}-12-31`;
      return {
        annee: a,
        date,
        bilan: bilanAnnee(bien, sien, a, date),
        situation: situationAu(bien, suivi.valeurs, date),
      };
    });
  const depensesAnnee = sien.depenses
    .filter((d) => anneeDe(d.date) === annee)
    .sort((a, b) => b.date.localeCompare(a.date));
  const bilan = bilanAnnee(bien, sien, annee, jour);

  const presents = sien.evenements.filter((e) => e.type === "sejour" && e.fin);
  const present = presents.find((e) => e.debut <= jour && e.fin! > jour);
  const sejours = {
    present: present && (present.personne ?? "Occupé"),
    prochaine:
      presents.filter((e) => e.debut > jour).sort((a, b) => a.debut.localeCompare(b.debut))[0]
        ?.debut ?? null,
  };
  const ceMois = moisDeSejours(bien, sien.evenements, moisDe(jour));

  const adresse = [
    bien.adresse,
    [bien.code_postal, bien.ville].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
  const nature = [
    libelleBien(bien),
    libelleUsage(bien)?.toLowerCase(),
    bien.surface_m2 && `${bien.surface_m2.toLocaleString("fr-FR")} m²`,
    bien.classe_dpe && `DPE ${bien.classe_dpe}`,
    bien.en_copropriete && "copropriété",
    bien.mode_detention === "indivision" &&
      `indivision, ${formatPourcent(bien.quote_part, bien.quote_part % 1 ? 1 : 0)}`,
    bien.mode_detention === "societe" && "société",
    bien.dispositif_fiscal !== "aucun" &&
      LIBELLE_DISPOSITIF[bien.dispositif_fiscal],
    bien.zone_encadrement && "loyer encadré",
  ]
    .filter(Boolean)
    .join(", ");

  const euros = (v: number | null | undefined) =>
    v != null ? formatEuros(v) : <Vide />;
  const jourDe = (v: string | null) => (v ? formatDate(v) : <Vide />);

  return (
    <div>
      <EnTete
        retour={{ href: "/app", libelle: "Accueil" }}
        titre={nom}
        detail={
          <span className="flex items-center gap-3">
            <Miniature bien={bien} className="-mb-2 size-20" />
            <span>
              {nature}
              {adresse && <span className="block">{adresse}</span>}
            </span>
          </span>
        }
        actions={
          <>
            <Link href={`/app/location/${bien.id}`} className="bouton-2">
              Mise en location
            </Link>
            <Link href={`/app/biens/${bien.id}/revente`} className="bouton-2">
              Simuler une revente
            </Link>
            <Link href={`/app/biens/${bien.id}/modifier`} className="bouton-2">
              <Pencil aria-hidden="true" />
              Modifier
            </Link>
          </>
        }
      />

      <div className="mt-6 space-y-6">
        <div className="volet grid divide-border max-lg:divide-y lg:grid-cols-3 lg:divide-x">
          <Bloc titre="Situation">
            <Ligne l="Valeur" v={euros(s.valeur?.montant)} />
            <Ligne l="Capital restant dû" v={euros(s.dette)} />
            <Ligne l="Valeur nette" v={euros(s.net)} fort />
            <Ligne
              l="Source"
              v={
                s.valeur
                  ? s.valeur.origine === "achat"
                    ? "Prix d'achat"
                    : `${LIBELLE_ORIGINE[s.valeur.origine]}, ${formatDateCourte(s.valeur.date!)}`
                  : <Vide />
              }
            />
            <Ligne l="Coût d'acquisition" v={euros(cout)} />
          </Bloc>
          <Bloc titre="Location">
            {estCourteDuree(bien) ? (
              <>
                <Ligne l="En ce moment" v={sejours.present ?? "Libre"} />
                <Ligne l="Prochaine arrivée" v={jourDe(sejours.prochaine)} />
                <Ligne l="Nuits ce mois-ci" v={`${ceMois.nuits} sur ${ceMois.sur}`} />
                <Ligne
                  l="Reçu depuis janvier"
                  v={euros(bilan.moisPointes ? bilan.loyers : null)}
                />
              </>
            ) : bien.actuellement_loue ? (
              <>
                <Ligne l="Loyer hors charges" v={euros(bien.loyer_mensuel)} />
                <Ligne
                  l="Provisions"
                  v={euros(bien.charges_recuperables_mensuelles)}
                />
                <Ligne l="Locataire" v={bien.bail_locataire ?? <Vide />} />
                <Ligne
                  l="Bail"
                  v={
                    bien.bail_debut || bien.bail_fin ? (
                      [
                        bien.bail_debut &&
                          `du ${formatDateCourte(bien.bail_debut)}`,
                        bien.bail_fin && `au ${formatDateCourte(bien.bail_fin)}`,
                      ]
                        .filter(Boolean)
                        .join(" ")
                    ) : (
                      <Vide />
                    )
                  }
                />
                <Ligne l="Dépôt de garantie" v={euros(bien.bail_depot)} />
              </>
            ) : (
              <>
                <Ligne l="Statut" v="Vacant" />
                <Ligne l="Loyer envisagé" v={euros(bien.loyer_mensuel)} />
              </>
            )}
          </Bloc>
          <Bloc
            titre="Prêt"
            note={
              !bien.credit ? (
                <p className="py-1 text-muted-foreground">
                  Aucun prêt en cours.
                </p>
              ) : !pret ? (
                <p className="pt-1 text-[0.9375rem] text-destructive">
                  Échéancier incomplet : il manque le montant, le taux, la durée
                  ou la mensualité.
                </p>
              ) : pret.debutSuppose && !bien.credit_crd ? (
                <p className="pt-1 text-[0.9375rem] text-muted-foreground">
                  Première échéance supposée un mois après l&apos;achat.
                </p>
              ) : null
            }
          >
            {bien.credit ? (
              <>
                <Ligne l="Emprunté" v={euros(bien.credit_montant)} />
                <Ligne
                  l="Taux"
                  v={
                    bien.credit_taux != null ? (
                      formatPourcent(bien.credit_taux, 2)
                    ) : (
                      <Vide />
                    )
                  }
                />
                <Ligne
                  l="Mensualité hors assurance"
                  v={
                    pret ? (
                      formatEuros(pret.mensualite, { decimales: 2 })
                    ) : (
                      euros(bien.credit_mensualite)
                    )
                  }
                />
                <Ligne l="Dernière échéance" v={jourDe(finDuPret(bien))} />
              </>
            ) : null}
          </Bloc>
        </div>

        <ListeRappels
          sansNom
          rappels={rappels([bien], suivi, jour).filter(
            (r) => r.bienId === bien.id
          )}
        />

        <CalendrierBien
          bien={bien}
          suivi={suivi}
          mois={mois}
          jour={jour}
          chemin={`/app/biens/${bien.id}`}
        />

        <Volet
          titre={`Loyers ${annee}`}
          detail={
            bilan.moisPointes
              ? [
                  `${formatEuros(bilan.loyers)} encaissés hors charges`,
                  bilan.resteDu > 0 && `${formatEuros(bilan.resteDu)} restant dus`,
                ]
                  .filter(Boolean)
                  .join(", ")
              : undefined
          }
          action={
            <Link
              href={`/app/loyers?annee=${annee - 1}`}
              className="lien py-2 font-semibold"
            >
              {annee - 1}
            </Link>
          }
        >
          <GrilleLoyers
            jour={jour}
            lignes={[
              {
                bienId: bien.id,
                nom,
                loyer: bien.loyer_mensuel,
                charges: bien.charges_recuperables_mensuelles ?? 0,
                cases: casesLoyers(bien, sien.loyers, annee, jour),
              },
            ]}
          />
        </Volet>

        <Volet
          titre={`Dépenses ${annee}`}
          detail={
            depensesAnnee.length ? formatEuros(bilan.totalDepenses) : undefined
          }
          action={
            <Link
              href={`/app/depenses?annee=${annee - 1}`}
              className="lien py-2 font-semibold"
            >
              {annee - 1}
            </Link>
          }
        >
          <JournalDepenses
            depenses={depensesAnnee}
            connues={suivi.depenses}
            biens={[{ id: bien.id, nom }]}
            jour={jour}
          />
        </Volet>

        <Volet
          titre="Par année"
          pied="Encaissé : loyers et provisions. Trésorerie avant impôt. Rendement : encaissé moins dépenses, sur le coût d'acquisition, pour une année pointée en entier."
        >
          <Defilant libelle={`${nom}, par année`}>
            <table className="tableau min-w-[48rem]">
              <thead>
                <tr>
                  <th scope="col">Au</th>
                  <th scope="col" className="n">Valeur</th>
                  <th scope="col" className="n">Restant dû</th>
                  <th scope="col" className="n">Encaissé</th>
                  <th scope="col" className="n">Dépenses</th>
                  <th scope="col" className="n">Intérêts et assurance</th>
                  <th scope="col" className="n">Capital remboursé</th>
                  <th scope="col" className="n">Trésorerie</th>
                  <th scope="col" className="n">Rendement</th>
                </tr>
              </thead>
              <tbody>
                {annees.map(({ annee: a, date, bilan: b, situation }) => {
                  const t = tresorerieDe([b]);
                  const r = rendementNet(bien, b);
                  return (
                    <tr key={a}>
                      <th scope="row" className="whitespace-nowrap">
                        {formatDateCourte(date)}
                      </th>
                      <td className="n">{euros(situation.valeur?.montant)}</td>
                      <td className="n">{euros(situation.dette)}</td>
                      <td className="n">{euros(t?.encaisse)}</td>
                      <td className="n">{euros(t?.depenses)}</td>
                      <td className="n">
                        {euros(b.credit && b.credit.interets + b.credit.assurance)}
                      </td>
                      <td className="n">{euros(b.credit?.capital)}</td>
                      <td className="n font-semibold">{euros(t?.solde)}</td>
                      <td className="n">
                        {r != null ? formatPourcent(r) : <Vide />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Defilant>
        </Volet>

        <Volet id="valeur" titre="Estimations">
          <ValeursBien
            bienId={bien.id}
            valeurs={sien.valeurs}
            jour={jour}
            achat={
              bien.prix_achat != null
                ? {
                    date: bien.date_achat,
                    montant: bien.prix_achat,
                    libelle:
                      bien.mode_acquisition === "achat"
                        ? "Prix d'achat"
                        : bien.mode_acquisition === "succession"
                          ? "Valeur de succession"
                          : "Valeur de donation",
                  }
                : null
            }
          />
        </Volet>

      </div>
    </div>
  );
}

function Bloc({
  titre,
  note,
  children,
}: {
  titre: string;
  /** Sous la liste, jamais dedans : une <dl> n'admet pas de paragraphe. */
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="px-5 py-4">
      <h2 className="mb-2 text-[1.0625rem] font-bold">{titre}</h2>
      {children && <dl className="space-y-1">{children}</dl>}
      {note}
    </section>
  );
}

function Ligne({
  l,
  v,
  fort = false,
}: {
  l: string;
  v: React.ReactNode;
  fort?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="flex-none text-muted-foreground">{l}</dt>
      <dd
        className={
          fort
            ? "min-w-0 text-right font-bold tabular-nums"
            : "min-w-0 text-right font-semibold tabular-nums"
        }
      >
        {v}
      </dd>
    </div>
  );
}
