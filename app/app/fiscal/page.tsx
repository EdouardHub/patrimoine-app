import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { aujourdhui } from "@/lib/dates";
import { anneeDemandee, lireDossier } from "@/lib/donnees";
import { formatDate, formatEuros, formatPourcent, insecables } from "@/lib/format";
import {
  fiscalAnnee,
  PROFIL_VIDE,
  type FiscalAnnee,
  type LigneFiscale,
  type Regime,
} from "@/lib/moteur/fiscal";
import {
  ANNEES_FISCALES,
  DERNIER_MILLESIME,
  MILLESIMES,
} from "@/lib/moteur/millesimes";
import {
  avisRegimes,
  NOM_CATEGORIE,
  NOM_REGIME,
  type AvisRegime,
  type Categorie,
} from "@/lib/moteur/regime";
import { casesLoyers } from "@/lib/suivi";
import type { Bien, Profil, Suivi } from "@/lib/types";
import { EnTete } from "@/components/app/en-tete";
import { appelleDecision, Comparaison, VoletAvis } from "@/components/fiscal/avis";
import {
  ParametresFoyer,
  QuestionsFiscales,
} from "@/components/fiscal/parametres-foyer";
import {
  lignesFoncier,
  lignesMeuble,
  notesFoncier,
  notesMeuble,
  TableRegimes,
} from "@/components/fiscal/regimes";
import {
  ChoixAnnee,
  Defilant,
  Resume,
  Vide,
  Volet,
} from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Fiscal — Mes biens" };

/*
  L'écran suit le régime du foyer. Il ne parle de micro et de réel que si la
  réponse manque, ou si le régime coûte ; sinon il donne le montant, et ce qu'il
  reste à compléter avant de déclarer.
*/

export default async function PageFiscal({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string | string[] }>;
}) {
  const [dossier, params] = await Promise.all([lireDossier(), searchParams]);
  const { biens, suivi } = dossier;
  const profil = dossier.profil ?? { ...PROFIL_VIDE, user_id: "" };
  const jour = aujourdhui();
  const demandee = anneeDemandee(params.annee, DERNIER_MILLESIME.annee);
  const annee = MILLESIMES[demandee] ? demandee : DERNIER_MILLESIME.annee;
  const m = MILLESIMES[annee];
  const fin = `${annee}-12-31`;
  const arrete = fin < jour ? fin : jour;
  const f = fiscalAnnee({ biens, suivi, profil, annee, jour: arrete, m });
  const avis = avisRegimes({ f, profil, biens, jour, m });

  const vues = (["foncier", "meuble"] as const).flatMap((categorie) => {
    const v = f[categorie];
    const a = avis[categorie];
    if (!v || !a) return [];
    // Première déclaration : le régime conseillé, tant qu'aucun n'est retenu.
    const regime =
      a.cas === "a_choisir" && a.conseil ? a.conseil : f.declare[categorie];
    return { categorie, v, avis: a, regime, connu: a.cas !== "inconnu" };
  });
  const inconnues = vues.filter((x) => !x.connu).map((x) => x.categorie);
  const decisions = vues.filter((x) => appelleDecision(x.avis));
  const tranche = profil.tmi == null;
  const manque = vues.length > 0 && (inconnues.length > 0 || tranche);
  const calculables = vues.filter((x) => x.connu);
  const aCompleter = completer(f, biens, suivi, annee, arrete);

  const lignesDe = (c: Categorie, regime?: Regime) =>
    c === "foncier"
      ? lignesFoncier(f.foncier!, m, profil.tmi)
      : lignesMeuble(f.meuble!, m, profil.tmi, regime);

  return (
    <div>
      <EnTete
        titre="Fiscal"
        detail={
          `Revenus ${annee}, à déclarer en ${annee + 1}.` +
          (arrete < fin ? ` Arrêté au ${formatDate(arrete)}.` : "")
        }
        actions={
          <ChoixAnnee
            annees={ANNEES_FISCALES}
            courante={annee}
            href={(a) => `/app/fiscal?annee=${a}`}
          />
        }
      />

      <div className="mt-6 space-y-6">
        {vues.length === 0 && (
          <Volet titre={`Rien à calculer pour ${annee}`}>
            <p className="px-5 py-4">
              Aucun loyer ni charge, ni enregistré, ni sur les fiches.
            </p>
          </Volet>
        )}

        {manque && (
          <Volet
            id="a-renseigner"
            titre="À renseigner"
            detail={
              inconnues.length
                ? "Une seule fois. L'option vaut pour tous vos biens de la catégorie."
                : "Sans la tranche marginale, l'impôt ne se calcule pas."
            }
          >
            <QuestionsFiscales
              key={`${inconnues.join()}-${tranche}`}
              categories={inconnues}
              tranche={tranche}
            />
          </Volet>
        )}

        {decisions.map((x) => (
          <VoletAvis
            key={x.categorie}
            categorie={x.categorie}
            avis={x.avis as Parameters<typeof VoletAvis>[0]["avis"]}
            annee={annee}
            depuisInconnu={profil.regime_foncier_depuis == null}
            comparaison={
              <Comparaison>
                <TableRegimes
                  lignes={lignesDe(x.categorie)}
                  regimes={["micro", "reel"]}
                />
              </Comparaison>
            }
          />
        ))}

        {vues.length > 0 && (
          <Volet titre={`Revenus ${annee}`}>
            <Defilant libelle={`Impôt sur les revenus ${annee}`}>
              <table className="tableau">
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">Catégorie</span>
                    </th>
                    <th scope="col" className="n">Loyers</th>
                    <th scope="col" className="n max-sm:hidden">Imposable</th>
                    <th scope="col" className="n !whitespace-normal">
                      Impôt et prélèvements
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {vues.map(({ categorie, v, avis: a, regime, connu }) => (
                    <tr key={categorie}>
                      <th scope="row">
                        {NOM_CATEGORIE[categorie]}
                        <span className="legende block font-normal text-muted-foreground">
                          {direRegime(categorie, regime, a)}
                        </span>
                      </th>
                      <td className="n">{formatEuros(v.loyers)}</td>
                      <td className="n max-sm:hidden">
                        {connu ? (
                          formatEuros(
                            regime === "micro" ? v.micro.assiette : v.resultat
                          )
                        ) : (
                          <Vide />
                        )}
                      </td>
                      <td className="n font-semibold">
                        {connu && v[regime].total != null ? (
                          formatEuros(v[regime].total)
                        ) : (
                          <Vide />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {vues.length > 1 && !manque && (
                  <tfoot>
                    <tr>
                      <th scope="row">Total</th>
                      <td className="n">
                        {formatEuros(vues.reduce((s, x) => s + x.v.loyers, 0))}
                      </td>
                      <td className="max-sm:hidden" />
                      <td className="n">
                        {formatEuros(
                          vues.reduce((s, x) => s + x.v[x.regime].total!, 0)
                        )}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </Defilant>
            {calculables.map(({ categorie, v, regime }) => (
              <details key={categorie} className="group border-t border-border">
                <Resume>
                  {vues.length > 1
                    ? `Calcul, ${NOM_CATEGORIE[categorie].toLowerCase()}`
                    : "Calcul"}
                </Resume>
                <div className="border-t border-border">
                  <TableRegimes
                    lignes={lignesDe(categorie, regime)}
                    regimes={[regime]}
                  />
                  <Notes
                    liste={
                      categorie === "foncier"
                        ? notesFoncier(f.foncier!, annee, regime)
                        : notesMeuble(f.meuble!, regime)
                    }
                  />
                  {v.lignes.length > 1 && (
                    <ParBien
                      lignes={v.lignes}
                      regime={regime}
                      meuble={categorie === "meuble"}
                    />
                  )}
                </div>
              </details>
            ))}
          </Volet>
        )}

        {aCompleter.length > 0 && (
          <Volet titre="À compléter avant de déclarer">
            <ul className="divide-y divide-border">
              {aCompleter.map((x) => (
                <li key={x.nom + x.texte}>
                  <Link
                    href={x.href}
                    className="block px-5 py-2.5 transition-colors hover:bg-muted"
                  >
                    <span className="font-semibold">{x.nom}. </span>
                    {insecables(x.texte)}
                  </Link>
                </li>
              ))}
            </ul>
          </Volet>
        )}

        {vues.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/app/fiscal/declaration?annee=${annee}`}
              className="bouton-2"
            >
              <FileText aria-hidden="true" />
              Relevé pour la déclaration
            </Link>
            {/* Un fichier à télécharger, pas une page : pas de Link. */}
            <a href={`/app/export?annee=${annee}`} className="bouton-2" download>
              <Download aria-hidden="true" />
              Export {annee} (CSV)
            </a>
          </div>
        )}

        {vues.length > inconnues.length && (
          <details className="volet group">
            <Resume>
              <span>
                Foyer
                <span className="font-normal text-muted-foreground">
                  {" : "}
                  {resumeFoyer(profil, vues.map((x) => x.categorie))}
                </span>
              </span>
            </Resume>
            <div className="border-t border-border">
              <ParametresFoyer
                key={JSON.stringify(profil)}
                profil={profil}
                categories={vues.map((x) => x.categorie)}
              />
            </div>
          </details>
        )}

        <details className="volet group">
          <Resume>Ce que le calcul prend et laisse</Resume>
          <ul className="max-w-[80ch] list-disc space-y-1.5 border-t border-border py-4 pr-5 pl-10">
            <li>
              Recettes et dépenses comptées à leur date de paiement. Un poste
              sans rien d&apos;enregistré dans l&apos;année est repris de la
              fiche du bien et signalé.
            </li>
            <li>
              Non comptés : CSG déductible, déficits et amortissements en
              réserve des années passées, réductions d&apos;impôt (Pinel,
              Loc&apos;Avantages), régime LMP.
            </li>
            <li>
              Un changement de régime n&apos;est signalé qu&apos;entre octobre
              et la déclaration, à partir de 100 € d&apos;écart par an, 400 €
              pour passer un meublé au réel. Ces deux seuils sont les nôtres.
            </li>
            <li>
              Règles relues le {formatDate(m.verifieLe)}. La loi de finances
              pour 2027 est adoptée mais pas encore publiée : les revenus 2027
              ne sont pas calculés.
            </li>
          </ul>
        </details>

        {f.exclus.length > 0 && (
          <p className="text-[0.9375rem] text-muted-foreground">
            {f.exclus.map((e) => `${e.nom} : ${e.motif}, hors du calcul.`).join(" ")}
          </p>
        )}
      </div>
    </div>
  );
}

/** Le régime d'une ligne, et ce qu'il y a à en savoir quand rien n'est à décider. */
function direRegime(c: Categorie, regime: Regime, a: AvisRegime): string {
  if (a.cas === "inconnu") return "régime à renseigner";
  const nom = NOM_REGIME[c][regime];
  if (a.cas === "a_choisir") return `${nom}, à confirmer`;
  if (a.cas === "engage") return `${nom}, engagé jusqu'aux revenus ${a.jusqua}`;
  if (a.cas === "tient" && a.manque === "charges") {
    return `${nom}, non vérifié : charges à compléter`;
  }
  return nom;
}

function resumeFoyer(p: Omit<Profil, "user_id">, categories: Categorie[]): string {
  return [
    p.tmi != null && `tranche à ${formatPourcent(p.tmi * 100, 0)}`,
    ...categories.map((c) => {
      const choix = p[`regime_${c}`];
      const depuis = p[`regime_${c}_depuis`];
      if (!choix) return null;
      const nom = NOM_CATEGORIE[c].toLowerCase();
      return choix === "aucun"
        ? `${nom} à déclarer pour la première fois`
        : `${nom} au ${choix === "reel" ? "réel" : "micro"}${depuis ? ` depuis ${depuis}` : ""}`;
    }),
  ]
    .filter(Boolean)
    .join(", ");
}

/** Ce qui rendrait le relevé faux, selon le régime : au micro, les charges n'y changent rien. */
function completer(
  f: FiscalAnnee,
  biens: Bien[],
  suivi: Suivi,
  annee: number,
  jour: string
): { nom: string; texte: string; href: string }[] {
  // Les loyers se pointent sur un même écran : une ligne pour tout le parc.
  const attente: string[] = [];
  let mois = 0;
  const postes = (["foncier", "meuble"] as const).flatMap((c) =>
    (f[c]?.lignes ?? []).flatMap((l) => {
      const bien = biens.find((b) => b.id === l.bienId)!;
      const reel = f.declare[c] === "reel";
      const n = casesLoyers(bien, suivi.loyers, annee, jour).filter(
        (x) => x.etat === "a_pointer"
      ).length;
      if (n && !l.repris.includes("loyers")) {
        mois += n;
        attente.push(l.nom);
      }
      const fiche = `/app/biens/${l.bienId}/modifier`;
      return [
        l.repris.includes("loyers") && {
          texte: "Aucun loyer pointé, le calcul reprend celui de la fiche",
          href: `/app/loyers?annee=${annee}`,
        },
        reel &&
          l.repris.includes("charges") && {
            texte: "Aucune dépense enregistrée, charges d'après la fiche",
            href: `/app/depenses?annee=${annee}&bien=${l.bienId}`,
          },
        reel &&
          l.taxeManquante && {
            texte: "Taxe foncière pas encore enregistrée",
            href: `/app/depenses?annee=${annee}&bien=${l.bienId}`,
          },
        reel &&
          l.repris.includes("intérêts") && {
            texte: "Échéancier du prêt incomplet, intérêts d'après la fiche",
            href: `${fiche}#pret`,
          },
        reel &&
          l.amortissementEstime && {
            texte: "Dotation aux amortissements estimée, à remplacer par celle de la liasse",
            href: `${fiche}#fiscalite`,
          },
      ]
        .filter((x) => x !== false)
        .map((x) => ({ ...x, nom: l.nom }));
    })
  );
  return mois
    ? [
        {
          nom: "Loyers",
          texte: `${mois} mois à pointer (${attente.join(", ")})`,
          href: `/app/loyers?annee=${annee}`,
        },
        ...postes,
      ]
    : postes;
}

function Notes({ liste }: { liste: string[] }) {
  if (!liste.length) return null;
  return (
    <ul className="space-y-1 border-t border-border px-5 py-3 text-[0.9375rem] text-muted-foreground">
      {liste.map((t) => (
        <li key={t} className="max-w-[80ch]">
          {insecables(t)}
        </li>
      ))}
    </ul>
  );
}

function ParBien({
  lignes,
  regime,
  meuble,
}: {
  lignes: LigneFiscale[];
  regime: Regime;
  meuble: boolean;
}) {
  const reel = regime === "reel";
  return (
    <Defilant libelle="Détail par bien" className="border-t border-border">
      <table className={reel ? "tableau min-w-[40rem]" : "tableau"}>
        <thead>
          <tr>
            <th scope="col">Par bien</th>
            <th scope="col" className="n">
              {reel || !meuble ? "Loyers" : "Recettes"}
            </th>
            {reel && (
              <>
                <th scope="col" className="n">Charges</th>
                <th scope="col" className="n">Intérêts et assurance</th>
                {meuble && <th scope="col" className="n">Dotation</th>}
                <th scope="col" className="n">
                  {meuble ? "Avant amortissement" : "Résultat"}
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.bienId}>
              <th scope="row">
                <Link
                  href={`/app/biens/${l.bienId}`}
                  className="underline-offset-4 hover:underline"
                >
                  {l.nom}
                </Link>
              </th>
              <td className="n">
                {formatEuros(reel || !meuble ? l.loyers : l.loyers + l.provisions)}
              </td>
              {reel && (
                <>
                  <td className="n">
                    {l.totalCharges ? formatEuros(l.totalCharges) : <Vide />}
                  </td>
                  <td className="n">
                    {l.interets ? formatEuros(l.interets) : <Vide />}
                  </td>
                  {meuble && (
                    <td className="n">{formatEuros(l.amortissement)}</td>
                  )}
                  <td className="n font-semibold">{formatEuros(l.resultat)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Defilant>
  );
}
