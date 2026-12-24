import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BarrePublique } from "@/components/etabli/barre-publique";
import {
  MAQUETTES,
  MAQUETTE_GUIDE,
  ORDRE_MAQUETTES,
} from "@/components/etabli/maquettes";
import { Feuille } from "@/components/etabli/matieres";
import { Pied } from "@/components/etabli/pied";
import { Quartier } from "@/components/etabli/quartier";
import { Socle } from "@/components/etabli/socle";
import { LienVerre } from "@/components/etabli/verre";
import { GrilleMois } from "@/components/calendrier/grille";
import { direCout } from "@/components/fiscal/avis";
import { lignesFoncier, TableRegimes } from "@/components/fiscal/regimes";
import { EtatPatrimoine } from "@/components/suivi/etat-patrimoine";
import { ListeRappels } from "@/components/suivi/liste-rappels";
import { Volet } from "@/components/suivi/tableau";
import { rappels } from "@/lib/agenda";
import { entreesDe, moisDeSejours, occupationsDe } from "@/lib/calendrier";
import { moisDe } from "@/lib/dates";
import {
  BIENS_EXEMPLE,
  JOUR_EXEMPLE,
  LOCATION_EXEMPLE,
  SUIVI_EXEMPLE,
} from "@/lib/exemple";
import { formatDate, formatEuros, formatMois, insecables } from "@/lib/format";
import { CATEGORIES, guidesDeCategorie } from "@/lib/guides/contenu";
import { bilan, ETAT_DIT, piecesAttendues, validite } from "@/lib/location/pieces";
import { fiscalAnnee, PROFIL_VIDE } from "@/lib/moteur/fiscal";
import { DERNIER_MILLESIME } from "@/lib/moteur/millesimes";
import { avisRegimes } from "@/lib/moteur/regime";
import { situationAu, situationParc } from "@/lib/suivi";
import { cn } from "@/lib/utils";

const PROFIL_EXEMPLE = {
  ...PROFIL_VIDE,
  user_id: "",
  tmi: 0.3,
  regime_foncier: "micro" as const,
};
const FISCAL = fiscalAnnee({
  biens: BIENS_EXEMPLE,
  suivi: SUIVI_EXEMPLE,
  profil: PROFIL_EXEMPLE,
  annee: DERNIER_MILLESIME.annee,
  jour: JOUR_EXEMPLE,
  m: DERNIER_MILLESIME,
});
const AVIS = avisRegimes({
  f: FISCAL,
  profil: PROFIL_EXEMPLE,
  biens: BIENS_EXEMPLE,
  jour: JOUR_EXEMPLE,
  m: DERNIER_MILLESIME,
}).foncier;

const STUDIO = BIENS_EXEMPLE.find((b) => b.id === "studio")!;
const MOIS_EXEMPLE = moisDe(JOUR_EXEMPLE);
const SEJOURS = moisDeSejours(STUDIO, SUIVI_EXEMPLE.evenements, MOIS_EXEMPLE);

const T2 = BIENS_EXEMPLE.find((b) => b.id === "t2")!;
const PIECES = piecesAttendues({
  bien: T2,
  ...LOCATION_EXEMPLE,
  evenements: SUIVI_EXEMPLE.evenements,
  jour: JOUR_EXEMPLE,
});
const MONTREES = ["dpe", "plomb", "electricite", "risques", "bail", "etat_des_lieux", "assurance_locataire"];

const LIMITES = [
  "Pas de connexion à votre banque : les loyers se pointent, en un geste pour tout le parc.",
  "Pas d'estimation automatique : la valeur est celle que vous retenez, avec sa date et son origine.",
  "Pas d'envoi aux impôts, réservé aux partenaires agréés par l'administration : la déclaration se recopie, ligne par ligne.",
  "Pas de liasse signée pour le meublé au réel : les montants du compte de résultat, à vérifier avec un comptable.",
  "Pas de conseil juridique : les baux suivent le contrat type, un cas qui en sort se fait relire.",
  "Pas d'import des réservations Airbnb ou Booking pour l'instant : les séjours se saisissent.",
  "Ni LMP, ni société à l'IS, ni SCPI pour l'instant.",
];

export default function Accueil() {
  return (
    <>
      <BarrePublique />

      <main className="flex-1 overflow-x-clip">
        <section className="mx-auto grid max-w-[86rem] items-center gap-x-6 px-5 pt-28 pb-16 sm:px-8 lg:min-h-[min(92dvh,54rem)] lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1fr)] lg:pt-24 lg:pb-10">
          <div className="relative z-10">
            <h1 className="titre entre text-[clamp(2.3rem,4.2vw,3.9rem)]">
              Votre patrimoine locatif, tenu à jour.
            </h1>
            <p
              className="entre mt-6 max-w-[34rem] text-lg text-muted-foreground sm:text-xl"
              style={{ "--i": 2 } as React.CSSProperties}
            >
              Valeur, capital restant dû, loyers, dépenses, occupation : bien
              par bien, de l&apos;appartement à la place de parking. La
              déclaration se remplit au fil de l&apos;année.
            </p>
            <div
              className="entre mt-8 flex flex-wrap items-center gap-3"
              style={{ "--i": 4 } as React.CSSProperties}
            >
              <LienVerre href="/inscription" icone={<ArrowRight />}>
                Créer un compte
              </LienVerre>
              <LienVerre href="/simulateur" ton="clair">
                Simuler un achat
              </LienVerre>
            </div>
          </div>

          <Quartier
            className="-mx-2 mt-10 sm:mx-auto sm:w-full sm:max-w-[46rem] lg:mt-0 lg:-mr-12 lg:w-[calc(100%+3rem)] lg:max-w-none"
            parcelles={ORDRE_MAQUETTES.map((id) => ({
              id,
              href: `/simulateur?type=${id}`,
              titre: `Simuler un achat : ${MAQUETTES[id].titre.toLowerCase()}`,
              maquette: MAQUETTES[id],
              legende:
                id === "meuble" ? "MEUBLÉ" : MAQUETTES[id].titre.toUpperCase(),
            }))}
          />
        </section>

        {/* ── Le registre, sur un dossier d'exemple ── */}
        <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <h2 className="titre text-[clamp(1.7rem,3vw,2.5rem)]">
            Ce que vous avez, ce que vous devez
          </h2>
          <p className="mt-3 text-muted-foreground">
            Dossier d&apos;exemple au {formatDate(JOUR_EXEMPLE)}.
          </p>
          <div className="registre mt-6 space-y-5 rounded-[16px] p-3 sm:p-6">
            <EtatPatrimoine
              liens={false}
              lignes={BIENS_EXEMPLE.map((bien) => ({
                bien,
                situation: situationAu(bien, SUIVI_EXEMPLE.valeurs, JOUR_EXEMPLE),
              }))}
              total={situationParc(
                BIENS_EXEMPLE,
                SUIVI_EXEMPLE.valeurs,
                JOUR_EXEMPLE
              )}
            />
            <ListeRappels
              liens={false}
              rappels={rappels(BIENS_EXEMPLE, SUIVI_EXEMPLE, JOUR_EXEMPLE)}
            />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-x-14 gap-y-6 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center">
          <div className="lg:order-last">
            <h2 className="titre text-[clamp(1.7rem,3vw,2.5rem)]">
              Qui est là, et ce qui arrive
            </h2>
            <p className="mt-4 max-w-[34rem] text-lg text-muted-foreground">
              Séjours, ménages, achats, interventions : un calendrier par bien,
              au mois pour la courte durée, sur douze mois pour un bail. Un
              montant saisi au calendrier rejoint les loyers ou les dépenses.
            </p>
          </div>
          <div className="registre rounded-[16px] p-3 sm:p-6">
            <Volet
              titre={`Studio Saint-Hélier, ${formatMois(MOIS_EXEMPLE)}`}
              detail={`${SEJOURS.nuits} nuits occupées sur ${SEJOURS.sur}, ${formatEuros(SEJOURS.recettes ?? 0)} de séjours`}
            >
              <GrilleMois
                mois={MOIS_EXEMPLE}
                jour={JOUR_EXEMPLE}
                occupations={occupationsDe(STUDIO, SUIVI_EXEMPLE.evenements)}
                entrees={entreesDe(
                  STUDIO,
                  SUIVI_EXEMPLE,
                  MOIS_EXEMPLE,
                  JOUR_EXEMPLE
                )}
              />
            </Volet>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-x-14 gap-y-6 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-center">
          <div>
            <h2 className="titre text-[clamp(1.7rem,3vw,2.5rem)]">
              Ce qu&apos;il faut pour louer
            </h2>
            <p className="mt-4 max-w-[34rem] text-lg text-muted-foreground">
              Un appartement de 1935 n&apos;appelle pas les pièces d&apos;un
              parking : la liste suit le bien, avec les dates de validité. Bail,
              état des lieux, inventaire et caution se préparent à partir de la
              fiche.
            </p>
          </div>
          <div className="registre rounded-[16px] p-3 sm:p-6">
            <Volet titre={`${T2.nom}, location vide`} detail={bilan(PIECES) ?? "Dossier complet"}>
              <ul className="divide-y divide-border">
                {PIECES.filter((p) => MONTREES.includes(p.nature)).map((p) => {
                  const [mot, teinte] = ETAT_DIT[p.etat];
                  return (
                    <li
                      key={p.nature}
                      className="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-x-4 px-5 py-2.5"
                    >
                      <span className={cn("font-semibold", teinte)}>{mot}</span>
                      <span>
                        {p.libelle}
                        {validite(p, JOUR_EXEMPLE) && (
                          <span className="legende block text-muted-foreground">
                            {validite(p, JOUR_EXEMPLE)}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Volet>
          </div>
        </section>

        {FISCAL.foncier && AVIS?.cas === "a_revoir" && (
          <section className="mx-auto grid max-w-6xl gap-x-14 gap-y-6 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center">
            <div className="lg:order-last">
              <h2 className="titre text-[clamp(1.7rem,3vw,2.5rem)]">
                L&apos;impôt, sur l&apos;année réelle
              </h2>
              <p className="mt-4 max-w-[34rem] text-lg text-muted-foreground">
                Le régime se renseigne une fois. S&apos;il convient, on n&apos;en
                parle plus. S&apos;il coûte, comme dans ce dossier, vous le savez
                avant la déclaration, avec la marche à suivre.
              </p>
            </div>
            <div className="registre rounded-[16px] p-3 sm:p-6">
              <Volet {...direCout("foncier", AVIS, DERNIER_MILLESIME.annee)}>
                <TableRegimes
                  lignes={lignesFoncier(
                    FISCAL.foncier,
                    DERNIER_MILLESIME,
                    PROFIL_EXEMPLE.tmi
                  )}
                  regimes={["micro", "reel"]}
                />
              </Volet>
            </div>
          </section>
        )}

        <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <Feuille as="section" className="sm:p-9">
            <h2 className="text-xl font-bold">Ce que l&apos;application ne fait pas</h2>
            <ul className="mt-4 max-w-[76ch] list-disc space-y-2 pl-5">
              {LIMITES.map((l) => (
                <li key={l}>{insecables(l)}</li>
              ))}
            </ul>
          </Feuille>
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-12 pb-24 sm:px-8 sm:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="titre text-[clamp(1.7rem,3vw,2.5rem)]">
              Les règles, par type de bien
            </h2>
            <Link href="/guides" className="lien py-2 text-lg font-semibold">
              Tous les guides
            </Link>
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
            {CATEGORIES.map((c) => {
              const nb = guidesDeCategorie(c.slug).length;
              return (
                <li key={c.slug}>
                  <Link
                    href={`/guides/${c.slug}`}
                    className="group flex h-full flex-col justify-end"
                  >
                    <Socle
                      maquette={MAQUETTE_GUIDE[c.slug]}
                      reserve
                      anime={false}
                      tailles="(min-width: 1024px) 220px, 40vw"
                      classeMaquette="transition-transform duration-300 ease-(--ease-pose) group-hover:-translate-y-[7%]"
                    />
                    <h3 className="mt-3 text-center text-lg font-bold underline-offset-4 group-hover:underline">
                      {c.nom}
                    </h3>
                    <p className="legende text-center text-muted-foreground">
                      {nb} guide{nb > 1 ? "s" : ""}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <Pied />
    </>
  );
}
