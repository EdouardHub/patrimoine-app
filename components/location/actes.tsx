import type { Bien } from "@/lib/types";
import { formatDate, formatEuros, insecables } from "@/lib/format";
import {
  enMetropole,
  lignesDe,
  LIBELLE_CLASSEMENT,
  locatairesDe,
  type Bail,
} from "@/lib/location/bail";
import { eurosEnLettres } from "@/lib/location/lettres";
import type { TypeLocation } from "@/lib/location/pieces";

/*
  Les actes, tels qu'ils s'impriment et se signent. Ce qui manque se voit à
  l'écran et laisse un blanc à remplir sur le papier.

  Baux d'habitation : contrats types annexés au décret n° 2015-587 (rubriques I à
  XI), avec les mentions ajoutées depuis (identifiant fiscal, dépenses d'énergie,
  niveau de performance) et la clause résolutoire du décret n° 2026-596, en
  vigueur depuis le 1er octobre 2026. Caution : modèle de service-public.gouv.fr
  (R42281), article 22-1 de la loi du 6 juillet 1989, article 2297 du code civil.
  État des lieux : décret n° 2016-382. Textes comparés sur Légifrance
  le 24 décembre 2026.
*/

export interface Acte {
  bien: Bien;
  bail: Bail;
  type: TypeLocation;
  /** Diagnostics et pièces à joindre, d'après le dossier du bien. */
  annexes: string[];
}

/** Une valeur, ou la place pour l'écrire. */
function V({ v, nom }: { v: React.ReactNode; nom: string }) {
  return v == null || v === "" ? <span className="a-completer">{nom}</span> : <>{v}</>;
}

const euros = (v: number) => formatEuros(v, { decimales: Number.isInteger(v) ? 0 : 2 });
const chiffresEtLettres = (v: number | null | undefined) =>
  v == null ? null : `${euros(v)} (${eurosEnLettres(v)})`;
const date = (v: string | null | undefined) => (v ? formatDate(v) : null);
const plat = (v: string | null | undefined) => (v ? lignesDe(v).join(", ") : null);

function adresseDe(b: Bien, d: Bail): string | null {
  // Une commune sans rue ne désigne pas un bien : mieux vaut un blanc à remplir.
  if (!b.adresse) return null;
  const ville = [b.code_postal, b.ville].filter(Boolean).join(" ");
  return [b.adresse, d.complement, ville].filter(Boolean).join(", ");
}

function Titre({ children, sous }: { children: React.ReactNode; sous?: React.ReactNode }) {
  return (
    <header className="mb-6 text-center print:mb-3">
      <h2 className="text-[1.35rem] leading-tight font-bold text-balance">{children}</h2>
      {sous && <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{sous}</p>}
    </header>
  );
}

function Rubrique({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section>
      <h3>{titre}</h3>
      {children}
    </section>
  );
}

/** Lignes « intitulé : valeur » ; une valeur facultative et vide ne laisse pas de ligne. */
function Mentions({
  lignes,
}: {
  lignes: ([string, React.ReactNode] | [string, React.ReactNode, "facultatif"])[];
}) {
  return (
    <dl className="mentions">
      {lignes
        .filter(([, v, f]) => !(f && (v == null || v === "")))
        .map(([l, v]) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>
              <V v={typeof v === "string" ? insecables(v) : v} nom="à renseigner" />
            </dd>
          </div>
        ))}
    </dl>
  );
}

function Signatures({ d, qui }: { d: Bail; qui: string[] }) {
  return (
    <section className="evite-coupure">
      <p>
        Fait à <V v={d.fait_a} nom="lieu" />, le <V v={date(d.fait_le)} nom="date" />,
        en {qui.length > 2 ? qui.length : "deux"} exemplaires.
      </p>
      <Cases qui={qui} />
    </section>
  );
}

function Cases({ qui }: { qui: string[] }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-4">
      {qui.map((q, i) => (
        <div key={`${q}-${i}`} className="cadre h-28 border border-input p-2 text-[0.9375rem]">
          {q}
        </div>
      ))}
    </div>
  );
}

const signataires = (d: Bail) => [
  "Le bailleur",
  ...(locatairesDe(d).length > 1
    ? locatairesDe(d).map((x) => `Le locataire, ${x}`)
    : ["Le locataire"]),
];

function Parties({ d }: { d: Bail }) {
  const noms = locatairesDe(d);
  return (
    <>
      <Mentions
        lignes={[
          ["Bailleur", d.bailleur],
          ["Adresse", d.bailleur_adresse],
        ]}
      />
      <Mentions lignes={[[noms.length > 1 ? "Locataires" : "Locataire", noms.join(", ")]]} />
    </>
  );
}

/* ── Bail d'habitation ────────────────────────────────────────────────────── */

const QUALITE = {
  physique: "Personne physique",
  sci_familiale:
    "Personne morale, société civile constituée exclusivement entre parents et alliés jusqu'au quatrième degré inclus",
  morale: "Personne morale",
};

const CHARGES = {
  provisions: "Provisions sur charges avec régularisation annuelle",
  reel: "Paiement périodique des charges sans provision",
  forfait: "Forfait de charges, révisé chaque année dans les mêmes conditions que le loyer",
};

function periodeConstruction(annee: number | null): string | null {
  if (annee == null) return null;
  if (annee < 1949) return "avant 1949";
  if (annee < 1975) return "de 1949 à 1974";
  if (annee < 1990) return "de 1975 à 1989";
  if (annee < 2006) return "de 1989 à 2005";
  return "depuis 2005";
}

export function BailHabitation({
  bien: b,
  bail: d,
  type,
  annexes,
  construction,
}: Acte & { construction: number | null }) {
  const meuble = type === "meublee";
  const noms = locatairesDe(d);
  const reduite = !meuble && d.duree_mois != null && d.duree_mois < 36;
  const reconduit = d.bailleur_qualite === "morale" ? "six ans" : "trois ans";
  const total = d.loyer != null ? d.loyer + (d.charges ?? 0) : null;
  const metropole = enMetropole(b);
  const base = d.loyer != null && d.complement_loyer ? d.loyer - d.complement_loyer : null;
  return (
    <article className="acte">
      <Titre
        sous={
          <>
            Soumis au titre I<sup>er</sup>
            {meuble && " bis"} de la loi n° 89-462 du 6 juillet 1989, établi selon
            le contrat type du décret n° 2015-587 du 29 mai 2015
          </>
        }
      >
        Contrat de location {meuble ? "d'un logement meublé" : "d'un logement nu"} à
        usage de résidence principale
      </Titre>

      <Rubrique titre="I. Désignation des parties">
        <p>Le présent contrat est conclu entre les soussignés :</p>
        <Mentions
          lignes={[
            ["Bailleur", d.bailleur],
            ["Domicile ou siège social", d.bailleur_adresse],
            ["Qualité", QUALITE[d.bailleur_qualite ?? "physique"]],
            ["Adresse électronique", d.bailleur_email, "facultatif"],
            ["Téléphone portable", d.bailleur_telephone, "facultatif"],
          ]}
        />
        <p>désigné ci-après « le bailleur », et</p>
        <Mentions
          lignes={[
            [noms.length > 1 ? "Locataires" : "Locataire", noms.join(", ")],
            ["Adresse électronique", d.locataire_email, "facultatif"],
            ["Téléphone portable", d.locataire_telephone, "facultatif"],
          ]}
        />
        <p>désigné ci-après « le locataire ». Il a été convenu ce qui suit.</p>
      </Rubrique>

      <Rubrique titre="II. Objet du contrat">
        <h4>A. Consistance du logement</h4>
        <Mentions
          lignes={[
            ["Localisation", adresseDe(b, d)],
            ["Identifiant fiscal du logement", d.identifiant_fiscal],
            [
              "Type d'habitat",
              d.habitat && (d.habitat === "collectif" ? "Immeuble collectif" : "Immeuble individuel"),
            ],
            ["Régime juridique de l'immeuble", b.en_copropriete ? "Copropriété" : "Monopropriété"],
            ["Période de construction", periodeConstruction(construction)],
            ["Surface habitable", b.surface_m2 && `${b.surface_m2.toLocaleString("fr-FR")} m²`],
            ["Nombre de pièces principales", d.nb_pieces],
            ["Autres parties du logement", d.annexes, "facultatif"],
            ["Éléments d'équipement du logement", plat(d.equipements), "facultatif"],
            ["Production de chauffage", d.chauffage],
            ["Production d'eau chaude sanitaire", d.eau_chaude],
            ["Niveau de performance du logement", b.classe_dpe && `Classe ${b.classe_dpe} du diagnostic de performance énergétique`],
          ]}
        />
        <p className="note">
          Rappel : un logement décent doit respecter les critères minimaux de
          performance suivants{" "}
          {metropole
            ? "en France métropolitaine : classe F au 1er janvier 2025, classe E au 1er janvier 2028, classe D au 1er janvier 2034."
            : "en Guadeloupe, en Martinique, en Guyane, à La Réunion et à Mayotte : classe F au 1er janvier 2028, classe E au 1er janvier 2031."}{" "}
          La consommation d&apos;énergie finale et le niveau de performance du logement
          sont déterminés selon la méthode du diagnostic de performance énergétique
          mentionné à l&apos;article L. 126-26 du code de la construction et de
          l&apos;habitation.
        </p>
        <h4>B. Destination des locaux</h4>
        <p>{d.usage === "mixte" ? "Usage mixte professionnel et d'habitation." : "Usage d'habitation."}</p>
        {d.residence_principale && (
          <p>
            Servitude de résidence principale : le logement objet du présent contrat
            est soumis à l&apos;obligation prévue à l&apos;article L. 151-14-1 du code
            de l&apos;urbanisme ; il est à usage exclusif de résidence principale, au
            sens de l&apos;article 2 de la loi du 6 juillet 1989.
          </p>
        )}
        {(d.privatifs || d.communs || d.internet) && (
          <>
            <h4>C. Locaux, équipements et accessoires de l&apos;immeuble</h4>
            <Mentions
              lignes={[
                ["À usage privatif du locataire", d.privatifs, "facultatif"],
                ["À usage commun", d.communs, "facultatif"],
                ["Accès aux technologies de l'information et de la communication", d.internet, "facultatif"],
              ]}
            />
          </>
        )}
      </Rubrique>

      <Rubrique titre="III. Date de prise d'effet et durée du contrat">
        <Mentions
          lignes={[
            ["Date de prise d'effet", date(d.debut)],
            ["Durée du contrat", d.duree_mois && dureeEnClair(d.duree_mois)],
            ...(reduite
              ? ([["Événement justifiant la durée réduite", d.motif_duree]] as [string, React.ReactNode][])
              : []),
          ]}
        />
        {meuble ? (
          d.etudiant ? (
            <p>
              Consenti à un étudiant pour une durée de neuf mois, le contrat n&apos;est
              pas reconduit tacitement à son terme. Le locataire peut mettre fin au bail
              à tout moment, après avoir donné congé. Le bailleur peut, quant à lui,
              mettre fin au bail à son échéance et après avoir donné congé.
            </p>
          ) : (
            <p>
              Le contrat est reconduit tacitement à son terme pour une durée d&apos;un an
              et dans les mêmes conditions. Le locataire peut mettre fin au bail à tout
              moment, après avoir donné congé. Le bailleur peut, quant à lui, mettre fin
              au bail à son échéance et après avoir donné congé, soit pour reprendre le
              logement en vue de l&apos;occuper lui-même ou une personne de sa famille,
              soit pour le vendre, soit pour un motif sérieux et légitime.
            </p>
          )
        ) : (
          <>
            {reduite && (
              <p>
                Le bailleur confirme au locataire la réalisation de l&apos;événement par
                lettre recommandée avec avis de réception, deux mois au moins avant le
                terme. À défaut, le contrat est réputé conclu pour trois ans.
              </p>
            )}
            <p>
              En l&apos;absence de proposition de renouvellement, le contrat est, à son
              terme, reconduit tacitement pour {reconduit} et dans les mêmes
              conditions. Le locataire peut mettre fin au bail à tout moment, après avoir
              donné congé. Le bailleur peut, quant à lui, mettre fin au bail à son
              échéance et après avoir donné congé, soit pour reprendre le logement en vue
              de l&apos;occuper lui-même ou une personne de sa famille, soit pour le
              vendre, soit pour un motif sérieux et légitime.
            </p>
          </>
        )}
      </Rubrique>

      <Rubrique titre="IV. Conditions financières">
        <h4>Loyer</h4>
        <Mentions
          lignes={[
            ["Loyer mensuel", chiffresEtLettres(d.loyer)],
            [
              "Loyer soumis au décret fixant annuellement le montant maximum d'évolution des loyers à la relocation",
              b.zone_encadrement ? "Oui" : d.zone_tendue && (d.zone_tendue === "oui" ? "Oui" : "Non"),
            ],
            [
              "Loyer soumis au loyer de référence majoré fixé par arrêté préfectoral",
              b.zone_encadrement ? "Oui" : "Non",
            ],
            ...(b.zone_encadrement
              ? ([
                  ["Loyer de référence", d.loyer_reference != null ? `${euros(d.loyer_reference)}/m²` : null],
                  ["Loyer de référence majoré", d.loyer_majore != null ? `${euros(d.loyer_majore)}/m²` : null],
                  ["Loyer de base", base != null ? euros(base) : null, "facultatif"],
                  ["Complément de loyer", d.complement_loyer ? euros(d.complement_loyer) : null, "facultatif"],
                  ...(d.complement_loyer
                    ? [["Caractéristiques justifiant le complément", d.complement_motif]]
                    : []),
                ] as [string, React.ReactNode][])
              : []),
            ["Dernier loyer acquitté par le précédent locataire", d.dernier_loyer != null ? euros(d.dernier_loyer) : null, "facultatif"],
            ...(d.dernier_loyer != null
              ? ([
                  ["Versé le", date(d.dernier_loyer_le)],
                  ["Dernière révision de ce loyer", date(d.dernier_loyer_revise_le), "facultatif"],
                ] as [string, React.ReactNode][])
              : []),
          ]}
        />
        <Revision d={d} gele={b.classe_dpe === "F" || b.classe_dpe === "G"} />

        <h4>Charges récupérables</h4>
        <Mentions
          lignes={[
            ["Modalité de règlement", CHARGES[d.charges_mode ?? "provisions"]],
            [
              d.charges_mode === "forfait" ? "Forfait mensuel" : "Provision mensuelle",
              d.charges_mode === "reel" ? null : d.charges != null ? euros(d.charges) : undefined,
              ...(d.charges_mode === "reel" ? (["facultatif"] as const) : []),
            ] as [string, React.ReactNode],
          ]}
        />

        <h4>Modalités de paiement</h4>
        <Mentions
          lignes={[
            ["Périodicité", `Mensuelle, ${d.terme === "echu" ? "à terme échu" : "à échoir"}`],
            ["Date de paiement", d.jour_paiement && `Le ${d.jour_paiement === 1 ? "1er" : d.jour_paiement} de chaque mois`],
            [
              "Total dû à la première échéance, pour un mois complet",
              total != null
                ? `${euros(total)}, dont ${euros(d.loyer!)} de loyer et ${euros(d.charges ?? 0)} de charges`
                : null,
            ],
          ]}
        />

        <h4>Dépenses énergétiques, pour information</h4>
        <Mentions
          lignes={[
            [
              "Montant estimé des dépenses annuelles d'énergie pour un usage standard de l'ensemble des usages énumérés dans le diagnostic de performance énergétique (chauffage, refroidissement, eau chaude sanitaire, éclairage et auxiliaires)",
              d.energie,
            ],
            ["Année de référence des prix de l'énergie", d.energie_annee],
          ]}
        />
      </Rubrique>

      <Rubrique titre="V. Travaux">
        <Mentions
          lignes={[
            [
              "Nature et montant des travaux d'amélioration ou de mise en conformité avec les caractéristiques de décence effectués depuis la fin du dernier contrat ou le dernier renouvellement",
              plat(d.travaux) ?? "Néant",
            ],
          ]}
        />
      </Rubrique>

      <Rubrique titre="VI. Garanties">
        <Mentions
          lignes={[
            [
              "Dépôt de garantie de l'exécution des obligations du locataire",
              d.depot === 0 ? "Aucun" : chiffresEtLettres(d.depot),
            ],
          ]}
        />
      </Rubrique>

      <Rubrique titre="VII. Clause de solidarité">
        {noms.length > 1 ? (
          <p>
            Les locataires sont tenus solidairement et indivisiblement de toutes les
            obligations du présent contrat. En colocation, la solidarité d&apos;un
            colocataire et celle de sa caution prennent fin à la date d&apos;effet de son
            congé régulièrement délivré, lorsqu&apos;un nouveau colocataire figure au
            bail ; à défaut, elles s&apos;éteignent au plus tard six mois après cette
            date.
          </p>
        ) : (
          <p>Sans objet : le contrat est conclu avec un seul locataire.</p>
        )}
      </Rubrique>

      <Rubrique titre="VIII. Clause résolutoire">
        <p>
          Le contrat de location est résilié de plein droit pour défaut de paiement du
          loyer ou des charges aux termes convenus ou pour non versement du dépôt de
          garantie. La clause de résiliation de plein droit ne produit effet que six
          semaines après la date d&apos;un commandement de payer demeuré infructueux.
        </p>
        {d.clause_assurance && (
          <p>
            Il est résilié de plein droit à défaut d&apos;assurance du locataire contre
            les risques locatifs. La clause ne produit effet qu&apos;un mois après la
            date d&apos;un commandement demeuré infructueux.
          </p>
        )}
        {d.clause_troubles && (
          <p>
            Il est résilié de plein droit pour non-respect de l&apos;obligation
            d&apos;user paisiblement des locaux loués, résultant de troubles de voisinage
            constatés par une décision de justice passée en force de chose jugée.
          </p>
        )}
        {d.residence_principale && (
          <p>
            Il est résilié de plein droit pour non-respect de l&apos;usage exclusif de
            résidence principale, à l&apos;expiration du délai fixé par la mise en demeure
            du maire prévue au II de l&apos;article L. 481-4 du code de l&apos;urbanisme.
          </p>
        )}
      </Rubrique>

      <Rubrique titre="IX. Honoraires de location">
        <p>Sans objet : le contrat est conclu sans intermédiaire rémunéré.</p>
      </Rubrique>

      <Rubrique titre="X. Autres conditions particulières">
        <Conditions texte={d.conditions} />
      </Rubrique>

      <Rubrique titre="XI. Annexes">
        <p>Sont annexées et jointes au contrat de location les pièces suivantes :</p>
        <ul>
          {annexes.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </Rubrique>

      <Signatures d={d} qui={signataires(d)} />
    </article>
  );
}

function dureeEnClair(mois: number): string {
  return mois % 12 === 0 ? `${mois / 12} an${mois > 12 ? "s" : ""}` : `${mois} mois`;
}

function Revision({ d, gele = false }: { d: Bail; gele?: boolean }) {
  if (!d.irl) return <p>Le loyer n&apos;est pas révisé en cours de bail.</p>;
  return (
    <p>
      Le loyer est révisé chaque année à la date anniversaire du contrat, dans la limite
      de la variation de l&apos;indice de référence des loyers publié par l&apos;Insee.
      Trimestre de référence : {d.irl}.
      {gele &&
        " Tant que le logement est classé F ou G, le loyer ne peut pas être révisé."}
    </p>
  );
}

function Conditions({ texte }: { texte: string | null | undefined }) {
  const l = lignesDe(texte);
  return l.length ? l.map((x, i) => <p key={i}>{x}</p>) : <p>Néant.</p>;
}

/* ── Parking, garage, box ─────────────────────────────────────────────────── */

const LIEU = {
  parking: ["un emplacement de stationnement", "d'un emplacement de stationnement"],
  garage: ["un garage", "d'un garage"],
  box: ["un box", "d'un box"],
  appartement: ["un local", "d'un local"],
} as const;

const USAGE = {
  stationnement:
    "Les lieux sont destinés au stationnement d'un véhicule. L'entreposage, l'habitation et toute activité professionnelle y sont exclus.",
  stockage:
    "Les lieux sont destinés à l'entreposage de biens personnels. Les matières dangereuses ou inflammables, l'habitation et toute activité professionnelle y sont exclues.",
  mixte:
    "Les lieux sont destinés au stationnement d'un véhicule et à l'entreposage de biens personnels. Les matières dangereuses ou inflammables, l'habitation et toute activité professionnelle y sont exclues.",
};

export function BailStationnement({ bien: b, bail: d, annexes }: Acte) {
  const [un, de] = LIEU[b.type];
  const noms = locatairesDe(d);
  const preavis = d.preavis_mois && (d.preavis_mois === 1 ? "un mois" : `${d.preavis_mois} mois`);
  return (
    <article className="acte">
      <Titre sous="Régi par les articles 1709 et suivants du code civil">
        Contrat de location {de}
      </Titre>
      <Rubrique titre="1. Parties">
        <Mentions
          lignes={[
            ["Bailleur", d.bailleur],
            ["Adresse", d.bailleur_adresse],
            ["Adresse électronique", d.bailleur_email, "facultatif"],
            ["Téléphone", d.bailleur_telephone, "facultatif"],
          ]}
        />
        <Mentions
          lignes={[
            [noms.length > 1 ? "Locataires" : "Locataire", noms.join(", ")],
            ["Adresse", d.locataire_adresse],
            ["Adresse électronique", d.locataire_email, "facultatif"],
            ["Téléphone", d.locataire_telephone, "facultatif"],
          ]}
        />
      </Rubrique>
      <Rubrique titre="2. Objet">
        <p>
          Le bailleur loue au locataire {un}, situé{" "}
          <V v={adresseDe(b, d)} nom="adresse" />.
        </p>
        <p>{USAGE[b.usage_principal]}</p>
        <Mentions lignes={[["Remis au locataire", d.remis]]} />
        <p>
          La location n&apos;est l&apos;accessoire d&apos;aucun logement loué au locataire
          par le bailleur : la loi du 6 juillet 1989 ne s&apos;y applique pas.
        </p>
      </Rubrique>
      <Rubrique titre="3. Durée et congé">
        <p>
          Le contrat prend effet le <V v={date(d.debut)} nom="date d'effet" /> pour une
          durée de <V v={d.duree_mois && dureeEnClair(d.duree_mois)} nom="durée" />. À son
          terme, il se renouvelle pour la même durée. Chaque partie peut y mettre fin à
          tout moment par lettre recommandée avec avis de réception, avec un préavis
          de <V v={preavis} nom="préavis" /> à compter de sa réception.
        </p>
      </Rubrique>
      <Rubrique titre="4. Loyer">
        <Mentions
          lignes={[
            ["Loyer mensuel", chiffresEtLettres(d.loyer)],
            ["Charges mensuelles", d.charges === 0 ? "Aucune" : d.charges != null ? `${euros(d.charges)}, au forfait` : null],
            ["Date de paiement", d.jour_paiement && `Le ${d.jour_paiement === 1 ? "1er" : d.jour_paiement} de chaque mois, ${d.terme === "echu" ? "à terme échu" : "d'avance"}`],
          ]}
        />
        <Revision d={d} />
      </Rubrique>
      <Rubrique titre="5. Dépôt de garantie">
        {d.depot === 0 ? (
          <p>Aucun dépôt de garantie n&apos;est demandé.</p>
        ) : (
          <p>
            Le locataire verse à la signature{" "}
            <V v={chiffresEtLettres(d.depot)} nom="dépôt de garantie" />. Cette somme lui est
            rendue dans le mois qui suit la restitution des lieux et de tout ce qui lui a
            été remis, déduction faite de ce qu&apos;il reste devoir.
          </p>
        )}
      </Rubrique>
      <Rubrique titre="6. Obligations du locataire">
        <p>
          Le locataire assure sa responsabilité civile pour l&apos;usage des lieux et en
          justifie à la remise des clés, puis chaque année. Il les entretient, n&apos;y fait
          aucune transformation et ne les sous-loue pas sans l&apos;accord écrit du
          bailleur.
          {b.en_copropriete && " Il respecte le règlement de copropriété."}
        </p>
      </Rubrique>
      <Rubrique titre="7. Clause résolutoire">
        <p>
          À défaut de paiement du loyer, des charges ou du dépôt de garantie, ou à défaut
          d&apos;assurance, le contrat est résilié de plein droit un mois après une mise en
          demeure restée sans effet et mentionnant la présente clause.
        </p>
      </Rubrique>
      {d.conditions && (
        <Rubrique titre="8. Conditions particulières">
          <Conditions texte={d.conditions} />
        </Rubrique>
      )}
      {annexes.length > 0 && (
        <Rubrique titre={`${d.conditions ? 9 : 8}. Annexes`}>
          <ul>
            {annexes.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Rubrique>
      )}
      <Signatures d={d} qui={signataires(d)} />
    </article>
  );
}

/* ── Séjour en meublé de tourisme ─────────────────────────────────────────── */

export function ContratSejour({ bien: b, bail: d, annexes }: Acte) {
  const solde = d.loyer != null ? d.loyer - (d.avance ?? 0) : null;
  const nuits =
    d.debut && d.fin && d.fin > d.debut
      ? Math.round((Date.parse(d.fin) - Date.parse(d.debut)) / 86_400_000)
      : null;
  return (
    <article className="acte">
      <Titre>Contrat de location saisonnière</Titre>
      <Rubrique titre="1. Parties">
        <Mentions
          lignes={[
            ["Loueur", d.bailleur],
            ["Adresse", d.bailleur_adresse],
            ["Adresse électronique", d.bailleur_email, "facultatif"],
            ["Téléphone", d.bailleur_telephone, "facultatif"],
          ]}
        />
        <Mentions
          lignes={[
            ["Locataire", locatairesDe(d).join(", ")],
            ["Adresse", d.locataire_adresse],
            ["Adresse électronique", d.locataire_email, "facultatif"],
            ["Téléphone", d.locataire_telephone, "facultatif"],
          ]}
        />
      </Rubrique>
      <Rubrique titre="2. Logement">
        <Mentions
          lignes={[
            ["Adresse", adresseDe(b, d)],
            ["Nature", b.type_location_meublee && LIBELLE_CLASSEMENT[b.type_location_meublee]],
            ["Numéro d'enregistrement", d.enregistrement, "facultatif"],
            ["Surface", b.surface_m2 && `${b.surface_m2.toLocaleString("fr-FR")} m²`],
            ["Pièces principales", d.nb_pieces],
            ["Autres parties", d.annexes, "facultatif"],
            ["Équipements", plat(d.equipements), "facultatif"],
            ["Occupants", d.personnes && `${d.personnes} personne${d.personnes > 1 ? "s" : ""} au plus`],
          ]}
        />
        <p>Le mobilier est décrit dans l&apos;inventaire annexé.</p>
      </Rubrique>
      <Rubrique titre="3. Séjour">
        <Mentions
          lignes={[
            ["Arrivée", d.debut && `${formatDate(d.debut)}, à partir de ${d.arrivee_heure ?? "…"}`],
            ["Départ", d.fin && `${formatDate(d.fin)}, avant ${d.depart_heure ?? "…"}`],
            ["Durée", nuits && `${nuits} nuit${nuits > 1 ? "s" : ""}`],
          ]}
        />
        <p>
          La location est consentie pour un séjour de courte durée. Le locataire n&apos;y
          établit pas sa résidence et ne peut pas s&apos;y maintenir après son départ prévu.
        </p>
      </Rubrique>
      <Rubrique titre="4. Prix">
        <Mentions
          lignes={[
            ["Prix du séjour, charges comprises", chiffresEtLettres(d.loyer)],
            ["Taxe de séjour", d.taxe_sejour === 0 ? "Perçue par la plateforme de réservation" : d.taxe_sejour != null ? euros(d.taxe_sejour) : null],
            [
              "Versé à la réservation",
              d.avance ? `${euros(d.avance)}, à titre ${d.avance_nature === "acompte" ? "d'acompte" : "d'arrhes"}` : null,
              "facultatif",
            ],
            ["Solde à l'arrivée", d.avance && solde != null ? euros(solde) : null, "facultatif"],
            ["Dépôt de garantie", d.depot === 0 ? "Aucun" : d.depot != null ? `${euros(d.depot)}, rendu au départ, déduction faite des dégradations` : null],
          ]}
        />
      </Rubrique>
      <Rubrique titre="5. Annulation">
        {d.avance ? (
          d.avance_nature === "acompte" ? (
            <p>
              Le locataire qui annule doit la totalité du prix, sauf si le logement est
              reloué. Le loueur qui annule rembourse l&apos;acompte et indemnise le
              locataire.
            </p>
          ) : (
            <p>
              Le locataire qui annule perd les arrhes. Le loueur qui annule en rend le
              double.
            </p>
          )
        ) : null}
        {lignesDe(d.annulation).map((x, i) => (
          <p key={i}>{x}</p>
        ))}
        {!d.avance && !d.annulation && <V v={null} nom="conditions d'annulation" />}
      </Rubrique>
      <Rubrique titre="6. Conditions particulières">
        <Conditions texte={d.conditions} />
      </Rubrique>
      <Rubrique titre="7. Annexes">
        <ul>
          {annexes.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </Rubrique>
      <Signatures d={d} qui={["Le loueur", "Le locataire"]} />
    </article>
  );
}

/* ── État des lieux ───────────────────────────────────────────────────────── */

export function EtatDesLieux({ bien: b, bail: d, type }: Acte) {
  const logement = type !== "stationnement";
  const elements = logement
    ? ["Sol", "Murs", "Plafond", "Portes et fenêtres", "Prises, éclairage", "Équipements"]
    : ["Sol", "Murs et plafond", "Porte et serrure", "Éclairage"];
  return (
    <article className="acte">
      <Titre sous="Un seul document pour l'entrée et la sortie, pour comparer ligne à ligne">
        État des lieux
      </Titre>
      <Parties d={d} />
      <Mentions
        lignes={[
          [logement ? "Logement" : "Lieux", adresseDe(b, d)],
          ["Entrée, établi le", date(d.etat_le)],
          ["Sortie, établi le", null],
          ["Nouvelle adresse du locataire à la sortie", null],
        ]}
      />
      {logement && (
        <Grille
          titre="Compteurs"
          colonnes={["Numéro", "Index à l'entrée", "Index à la sortie"]}
          lignes={lignesDe(d.compteurs)}
        />
      )}
      <Grille
        titre="Clés et moyens d'accès"
        colonnes={["Nombre à l'entrée", "Nombre à la sortie"]}
        lignes={lignesDe(d.cles)}
      />
      {lignesDe(d.salles).map((s, i) => (
        <Grille
          key={`${s}-${i}`}
          titre={s}
          colonnes={["État à l'entrée", "État à la sortie"]}
          lignes={elements}
          hautes
        />
      ))}
      <section className="evite-coupure">
        <h3>Observations</h3>
        <div className="cadre h-32 border border-input" />
      </section>
      {(type === "vide" || type === "meublee") && (
        <p className="note">
          Le locataire peut demander à compléter l&apos;état des lieux d&apos;entrée dans les
          dix jours de son établissement, et pendant le premier mois de la période de
          chauffe pour l&apos;état du chauffage.
        </p>
      )}
      <div className="grid gap-x-4 sm:grid-cols-2 print:grid-cols-2">
        <section className="evite-coupure">
          <h3>Signatures à l&apos;entrée</h3>
          <Cases qui={["Bailleur", "Locataire"]} />
        </section>
        <section className="evite-coupure">
          <h3>Signatures à la sortie</h3>
          <Cases qui={["Bailleur", "Locataire"]} />
        </section>
      </div>
    </article>
  );
}

function Grille({
  titre,
  colonnes,
  lignes,
  hautes = false,
}: {
  titre: string;
  colonnes: string[];
  lignes: string[];
  /** De quoi écrire une phrase à la main. */
  hautes?: boolean;
}) {
  return (
    <section className="evite-coupure">
      <h3>{titre}</h3>
      <table className="grille">
        <thead>
          <tr>
            <th scope="col" className="w-[26%]">
              <span className="sr-only">Élément</span>
            </th>
            {colonnes.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((l, i) => (
            <tr key={`${l}-${i}`} className={hautes ? "h-11" : "h-9"}>
              <th scope="row">{l}</th>
              {colonnes.map((c) => (
                <td key={c} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* ── Inventaire ───────────────────────────────────────────────────────────── */

export function Inventaire({ bien: b, bail: d }: Acte) {
  const lignes = lignesDe(d.mobilier).map((l) => {
    const m = /^(.*?)\s*:\s*(\d+)$/.exec(l);
    return m ? { quoi: m[1], nb: m[2] } : { quoi: l, nb: "" };
  });
  return (
    <article className="acte">
      <Titre sous="Annexé au contrat de location">Inventaire et état détaillé du mobilier</Titre>
      <Parties d={d} />
      <Mentions
        lignes={[
          ["Logement", adresseDe(b, d)],
          ["Entrée, établi le", date(d.etat_le)],
          ["Sortie, établi le", null],
        ]}
      />
      <table className="grille">
        <thead>
          <tr>
            <th scope="col" className="w-[38%]">Meuble ou équipement</th>
            <th scope="col" className="w-[10%]">Nombre</th>
            <th scope="col">État à l&apos;entrée</th>
            <th scope="col">État à la sortie</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l, i) => (
            <tr key={`${l.quoi}-${i}`} className="h-9">
              <th scope="row">{l.quoi}</th>
              <td className="text-center tabular-nums">{l.nb}</td>
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      <div className="grid gap-x-4 sm:grid-cols-2 print:grid-cols-2">
        <section className="evite-coupure">
          <h3>Signatures à l&apos;entrée</h3>
          <Cases qui={["Bailleur", "Locataire"]} />
        </section>
        <section className="evite-coupure">
          <h3>Signatures à la sortie</h3>
          <Cases qui={["Bailleur", "Locataire"]} />
        </section>
      </div>
    </article>
  );
}

/* ── Caution ──────────────────────────────────────────────────────────────── */

export function ActeCaution({ bien: b, bail: d }: Acte) {
  const noms = locatairesDe(d);
  const garanti = noms.length > 1 ? d.caution_pour : noms[0];
  const bailleur = <V v={d.bailleur} nom="bailleur" />;
  const locataire = <V v={garanti} nom="locataire" />;
  return (
    <article className="acte">
      <Titre sous="Location à usage de résidence principale, loi n° 89-462 du 6 juillet 1989">
        Acte de cautionnement {d.caution_solidaire ? "solidaire" : "simple"}
      </Titre>
      <Rubrique titre="Engagement">
        <p>
          Je soussigné(e) <V v={d.caution} nom="prénom et nom" />, né(e) le{" "}
          <V v={d.caution_naissance} nom="date et lieu de naissance" />, demeurant{" "}
          <V v={d.caution_adresse} nom="adresse" />, déclare me porter caution{" "}
          {d.caution_solidaire ? "solidaire" : "simple"} de {locataire} envers {bailleur},
          demeurant <V v={d.bailleur_adresse} nom="adresse du bailleur" />, pour le
          logement situé <V v={adresseDe(b, d)} nom="adresse du logement" />, loué par
          contrat prenant effet le <V v={date(d.debut)} nom="date d'effet" />.
        </p>
        <p>
          Mon engagement couvre le paiement des loyers, des charges, des indemnités
          d&apos;occupation, des réparations locatives et des frais de procédure dus en
          vertu de ce contrat.
        </p>
        {noms.length > 1 && (
          <p>
            Le logement est loué en colocation. Mon engagement prend fin avec la
            solidarité de {locataire}, dont le congé y met un terme dans les conditions du
            VI de l&apos;article 8-1 de la loi du 6 juillet 1989.
          </p>
        )}
      </Rubrique>
      <Rubrique titre="Loyer et révision">
        <Mentions
          lignes={[
            ["Loyer mensuel", chiffresEtLettres(d.loyer)],
            ["Charges mensuelles", d.charges === 0 ? "Aucune" : chiffresEtLettres(d.charges)],
            [
              "Révision du loyer",
              d.irl
                ? `Chaque année à la date anniversaire du contrat, selon la variation de l'indice de référence des loyers, trimestre de référence ${d.irl}`
                : "Aucune",
            ],
          ]}
        />
      </Rubrique>
      <Rubrique titre="Durée">
        {d.caution_jusquau ? (
          <p>Je m&apos;engage jusqu&apos;au {formatDate(d.caution_jusquau)}.</p>
        ) : (
          <p>Je m&apos;engage pour une durée indéterminée.</p>
        )}
        <p>
          J&apos;ai connaissance de l&apos;avant-dernier alinéa de l&apos;article 22-1 de la loi
          du 6 juillet 1989 : « Lorsque le cautionnement d&apos;obligations résultant
          d&apos;un contrat de location conclu en application du présent titre ne comporte
          aucune indication de durée ou lorsque la durée du cautionnement est stipulée
          indéterminée, la caution peut le résilier unilatéralement. La résiliation prend
          effet au terme du contrat de location, qu&apos;il s&apos;agisse du contrat initial
          ou d&apos;un contrat reconduit ou renouvelé, au cours duquel le bailleur reçoit
          notification de la résiliation. »
        </p>
      </Rubrique>
      <Rubrique titre="Mention à écrire par la caution">
        <blockquote>
          Je m&apos;engage en qualité de caution à payer à {bailleur} ce que lui doit{" "}
          {locataire} en cas de défaillance de celui-ci, dans la limite de{" "}
          <V v={d.caution_maximum != null && eurosEnLettres(d.caution_maximum)} nom="montant en toutes lettres" />{" "}
          (<V v={d.caution_maximum != null && euros(d.caution_maximum)} nom="montant en chiffres" />)
          en principal et accessoires.
          {d.caution_solidaire && (
            <>
              {" "}
              Je reconnais ne pouvoir exiger de {bailleur} qu&apos;il poursuive d&apos;abord{" "}
              {locataire} ou qu&apos;il divise ses poursuites entre les cautions.
            </>
          )}
        </blockquote>
        <div className="cadre-mention mt-3 h-52 border border-input p-2 text-[0.9375rem] text-muted-foreground">
          La caution recopie ici cette mention.
        </div>
      </Rubrique>
      <section className="evite-coupure">
        <p>
          Un exemplaire du présent acte et du contrat de location est remis à la caution.
        </p>
        <p>
          Fait à <V v={d.fait_a} nom="lieu" />, le <V v={date(d.fait_le)} nom="date" />.
        </p>
        <Cases qui={["La caution", "Le bailleur"]} />
      </section>
    </article>
  );
}

