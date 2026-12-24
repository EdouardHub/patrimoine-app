import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { aujourdhui } from "@/lib/dates";
import { anneeDemandee, lireDossier } from "@/lib/donnees";
import {
  aCompleter,
  casesFoncier,
  casesMeuble,
  immeubles,
  PETIT_ACHAT,
  tableau2033B,
} from "@/lib/declaration";
import { formatDate, formatEuros, formatPourcent, insecables } from "@/lib/format";
import {
  fiscalAnnee,
  PROFIL_VIDE,
  type LigneFiscale,
  type Regime,
  type VueFoncier,
  type VueMeuble,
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
import type { Profil } from "@/lib/types";
import { EnTete } from "@/components/app/en-tete";
import { BoutonImprimer } from "@/components/declaration/bouton-imprimer";
import { Lignes, VoletImmeuble } from "@/components/declaration/lignes";
import { Manques } from "@/components/declaration/manques";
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
  L'écran est la déclaration elle-même : ce qui manque d'abord, puis chaque ligne
  dans l'ordre de l'imprimé, puis l'impôt. Il ne parle de micro et de réel que si
  la réponse manque, ou si le régime coûte. À l'impression, seule la déclaration
  reste.
*/

export default async function PageFiscal({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string | string[] }>;
}) {
  const [dossier, params] = await Promise.all([lireDossier(), searchParams]);
  const { biens, suivi, complements } = dossier;
  const profil = dossier.profil ?? { ...PROFIL_VIDE, user_id: "" };
  const jour = aujourdhui();
  const demandee = anneeDemandee(params.annee, DERNIER_MILLESIME.annee);
  const annee = MILLESIMES[demandee] ? demandee : DERNIER_MILLESIME.annee;
  const m = MILLESIMES[annee];
  const fin = `${annee}-12-31`;
  const arrete = fin < jour ? fin : jour;
  const f = fiscalAnnee({
    biens,
    suivi,
    complements,
    profil,
    annee,
    jour: arrete,
    m,
  });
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
  const regimes = Object.fromEntries(calculables.map((x) => [x.categorie, x.regime]));
  const manques = aCompleter(f, regimes, biens, suivi, complements, arrete);
  const nonSuivis = f.foncier ? f.foncier.brutFoyer - f.foncier.recettes : 0;

  const lignesDe = (c: Categorie) =>
    c === "foncier"
      ? lignesFoncier(f.foncier!, m, profil.tmi)
      : lignesMeuble(f.meuble!, m, profil.tmi);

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
            className="no-print"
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

        {manques.length > 0 && (
          <Volet
            titre="À compléter"
            detail="Avant de recopier la déclaration."
            className="no-print"
          >
            <Manques manques={manques} annee={annee} />
          </Volet>
        )}

        {calculables.length > 0 && (
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pt-4">
            <div>
              <h2 className="titre text-[1.35rem] leading-tight">
                Votre déclaration, revenus {annee}
              </h2>
              <p className="mt-1 max-w-[72ch] text-muted-foreground">
                {insecables(
                  `Remplie d'après vos loyers et vos dépenses. À recopier au printemps ${annee + 1}` +
                    (annee + 1 > 2026
                      ? ` ; numéros de ligne de 2026, à contrôler sur l'imprimé de ${annee + 1}.`
                      : ".")
                )}
              </p>
            </div>
            <BoutonImprimer />
          </div>
        )}

        {calculables.map(({ categorie, regime }) =>
          categorie === "foncier" ? (
            <Foncier key={categorie} v={f.foncier!} regime={regime} nonSuivis={nonSuivis}>
              {regime === "reel" &&
                immeubles(f.foncier!, biens, suivi, complements, annee).map(
                  (i, rang, tous) => (
                    <VoletImmeuble
                      key={i.bienId}
                      i={i}
                      rang={rang + 1}
                      sur={tous.length}
                      annee={annee}
                    />
                  )
                )}
            </Foncier>
          ) : (
            <Meuble key={categorie} v={f.meuble!} regime={regime} />
          )
        )}

        {vues.length > 0 && (
          <Volet titre={`Impôt sur les revenus ${annee}`} className="no-print">
            <Defilant libelle={`Impôt ${annee}, tableau par catégorie`}>
              <table className="tableau">
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">Catégorie</span>
                    </th>
                    <th scope="col" className="n">Recettes</th>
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
                      <td className="n">{formatEuros(v.recettes)}</td>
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
                        {formatEuros(vues.reduce((s, x) => s + x.v.recettes, 0))}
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
                    lignes={lignesDe(categorie)}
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

        {vues.length > 0 && (
          <p className="no-print">
            {/* Un fichier à télécharger, pas une page : pas de Link. */}
            <a href={`/app/export?annee=${annee}`} className="bouton-2" download>
              <Download aria-hidden="true" />
              Export {annee} (CSV)
            </a>
          </p>
        )}

        {vues.length > inconnues.length && (
          <details className="volet no-print group">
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

        <details className="volet no-print group">
          <Resume>Ce que le calcul prend et laisse</Resume>
          <ul className="max-w-[80ch] list-disc space-y-1.5 border-t border-border py-4 pr-5 pl-10">
            <li>
              Loyers et dépenses comptés l&apos;année du paiement. Un poste sans
              rien d&apos;enregistré est repris de la fiche du bien et signalé.
            </li>
            <li>
              Travaux regroupés par chantier, sinon par entreprise ; les achats
              isolés de moins de {PETIT_ACHAT} € réunis en une ligne.
              L&apos;administration admet ce regroupement si toutes les factures
              sont gardées.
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

/** Location nue : au réel, les immeubles d'abord, puis les cases qui en découlent. */
function Foncier({
  v,
  regime,
  nonSuivis,
  children,
}: {
  v: VueFoncier;
  regime: Regime;
  nonSuivis: number;
  children: React.ReactNode;
}) {
  const reel = regime === "reel";
  const energie = v.lignes.flatMap((l) =>
    l.charges.filter((c) => c.cle === "travaux_energie")
  );
  const notes = [
    nonSuivis > 0 &&
      `S'y ajoutent ${formatEuros(nonSuivis)} de loyers nus du foyer non suivis ici${reel ? ", et leurs charges" : ""}.`,
    reel &&
      "Déficits des années passées : case 4BD, reprise de votre dernière déclaration.",
    reel &&
      energie.some((c) => c.ligne === "224 bis") &&
      "Ligne 224 bis : devis accepté depuis le 5 novembre 2022, DPE avant et après travaux, classe A, B, C ou D atteinte au 31 décembre 2027. Sinon, ligne 224.",
    reel &&
      energie.some((c) => c.ligne === "224") &&
      "Travaux énergétiques portés ligne 224. S'ils ont sorti le logement de la classe E, F ou G, ils vont ligne 224 bis, et le plafond du déficit est relevé d'autant.",
  ].filter((x) => x !== false);
  return (
    <>
      {children}
      <Volet
        titre="Location nue"
        detail={
          reel
            ? "Déclaration 2042. Le formulaire en ligne reporte ce montant depuis la 2044 : à contrôler."
            : "Déclaration 2042, micro-foncier. Rien d'autre à remplir."
        }
        className="evite-coupure"
      >
        <Lignes lignes={casesFoncier(v, regime)} nom="Location nue" />
        <Notes liste={notes} />
      </Volet>
    </>
  );
}

function Meuble({ v, regime }: { v: VueMeuble; regime: Regime }) {
  if (regime === "micro")
    return (
      <Volet
        titre="Location meublée"
        detail="Déclaration 2042 C PRO, micro-BIC. Charges comprises, sans déduire l'abattement."
        className="evite-coupure"
      >
        <Lignes lignes={casesMeuble(v, regime)} nom="Location meublée" />
      </Volet>
    );
  return (
    <>
      <Volet
        titre="Location meublée"
        detail="Tableau 2033-B de la liasse, tous meublés réunis."
      >
        <Lignes lignes={tableau2033B(v)} nom="Liasse" />
        <Notes
          liste={[
            "Une base pour votre comptable ou votre logiciel : la liasse signée fait foi.",
            "Un équipement de plus de 500 € hors taxes ou de gros travaux s'amortissent au lieu de passer en charges.",
          ]}
        />
      </Volet>
      <Volet
        titre="Location meublée, report"
        detail="Déclaration 2042 C PRO, une fois la liasse déposée."
        className="evite-coupure"
      >
        <Lignes lignes={casesMeuble(v, regime)} nom="Location meublée" />
      </Volet>
    </>
  );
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
              {meuble ? "Recettes" : "Loyers"}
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
                {formatEuros(l.recettes)}
              </td>
              {reel && (
                <>
                  <td className="n">
                    {l.charges.length ? formatEuros(l.totalCharges) : <Vide />}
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
