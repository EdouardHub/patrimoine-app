import type {
  Bien,
  Complement,
  Depense,
  LigneComplement,
  NatureDepense,
  Suivi,
} from "./types";
import { occupationsDe } from "./calendrier";
import { anneeDe } from "./dates";
import { formatEuros } from "./format";
import type {
  ChargeFiscale,
  FiscalAnnee,
  LigneFiscale,
  Regime,
  VueFoncier,
  VueMeuble,
} from "./moteur/fiscal";
import type { Categorie } from "./moteur/regime";
import { casesLoyers, parChantier } from "./suivi";

/*
  La déclaration, dans l'ordre de l'imprimé : chaque ligne avec son montant et ce
  qui le compose, pour être recopiée sans calcul. Aucun chiffre n'est recalculé
  ici, tout vient du moteur.

  Lignes relevées sur les imprimés de 2026 (revenus 2025) : 2044, n° 11967 ;
  2033-B-SD ; 2042 et 2042 C PRO.

  L'administration accepte que les travaux se regroupent par type de dépense, en
  détaillant les plus importants et en gardant toutes les factures (réponse DGFiP
  du 27 mai 2026 sur la rubrique 400, plus.transformation.gouv.fr).
*/

export interface LigneDeclaree {
  code: string;
  libelle: string;
  montant: number;
  /** Ce qui compose le montant, quand le libellé ne suffit pas. */
  detail: string | null;
  /** Total que le formulaire en ligne calcule lui-même. */
  calcule?: true;
}

export interface TravauxDeclares {
  nature: string;
  entreprise: string | null;
  /** Date du dernier paiement. */
  date: string;
  montant: number;
  /** Factures réunies dans la ligne. */
  nb: number;
}

export interface Immeuble {
  bienId: string;
  nom: string;
  locataires: string[];
  adresse: string | null;
  acquisLe: string | null;
  lignes: LigneDeclaree[];
  /** Rubrique 400. */
  travaux: TravauxDeclares[];
  /** Rubrique 410. */
  pret: { preteur: string | null; signeLe: string | null; interets: number } | null;
  /** Montants déjà saisis pour les lignes qu'aucun mouvement ne donne. */
  complements: Partial<Record<LigneComplement, number>>;
}

/* ── Rubrique 400 ─────────────────────────────────────────────────────────── */

/** Sous ce montant, un achat sans chantier ni entreprise rejoint « Petit entretien ». Choix de l'application. */
export const PETIT_ACHAT = 150;

const uniques = (l: (string | null)[]) =>
  [...new Set(l.filter((x): x is string => !!x))];

/** Trois objets cités au plus : la case de l'imprimé est courte. */
function objets(l: Depense[], defaut: string): string {
  const noms = uniques(l.map((d) => d.libelle));
  if (!noms.length) return defaut;
  return noms.length > 3 ? `${noms.slice(0, 3).join(", ")}…` : noms.join(", ");
}

/**
 * Les travaux payés, une ligne par chantier, sinon par entreprise ; les petits
 * achats isolés réunis. `total` : le montant de la ligne 224, que le détail doit
 * retrouver à l'euro près.
 */
export function travauxDeclares(
  depenses: Depense[],
  total: number
): TravauxDeclares[] {
  const defaut = "Réparation et entretien";
  const paquets: { nature: string; l: Depense[] }[] = [];
  const seuls: Depense[] = [];
  for (const g of parChantier(depenses)) {
    if (g.chantier) paquets.push({ nature: g.chantier, l: g.depenses });
    else seuls.push(...g.depenses);
  }
  const parEntreprise = new Map<string, Depense[]>();
  const petits: Depense[] = [];
  for (const d of seuls) {
    if (d.fournisseur) {
      parEntreprise.set(d.fournisseur, [
        ...(parEntreprise.get(d.fournisseur) ?? []),
        d,
      ]);
    } else if (d.montant < PETIT_ACHAT) petits.push(d);
    else paquets.push({ nature: d.libelle ?? defaut, l: [d] });
  }
  for (const l of parEntreprise.values())
    paquets.push({ nature: objets(l, defaut), l });
  if (petits.length > 1)
    paquets.push({ nature: `Petit entretien : ${objets(petits, "divers")}`, l: petits });
  else if (petits.length) paquets.push({ nature: petits[0].libelle ?? defaut, l: petits });

  const exacts = paquets.map(({ l }) => l.reduce((s, d) => s + d.montant, 0));
  const arrondis = exacts.map((v) => Math.round(v));
  // Arrondies une à une, les lignes peuvent s'écarter du total de quelques euros :
  // chacun va à la ligne que son arrondi a le plus éloignée, une facture ronde reste ronde.
  for (let k = 0; k < arrondis.length; k++) {
    const ecart = total - arrondis.reduce((s, v) => s + v, 0);
    if (!ecart) break;
    const pas = Math.sign(ecart);
    const reste = exacts.map((v, i) => pas * (v - arrondis[i]));
    arrondis[reste.indexOf(Math.max(...reste))] += pas;
  }
  return paquets
    .map(({ nature, l }, i) => ({
      nature,
      entreprise: uniques(l.map((d) => d.fournisseur)).join(" ; ") || null,
      date: l.map((d) => d.date).sort().at(-1)!,
      montant: arrondis[i],
      nb: l.length,
    }))
    .sort((a, b) => b.montant - a.montant);
}

/* ── 2044, un immeuble ────────────────────────────────────────────────────── */

const LIBELLE_2044: Record<string, string> = {
  "221": "Frais d'administration et de gestion",
  "222": "Autres frais de gestion",
  "223": "Primes d'assurance",
  "224": "Réparation, entretien et amélioration",
  "224 bis": "Rénovation énergétique",
  "225": "Charges récupérables non récupérées au départ du locataire",
  "226": "Indemnités d'éviction",
  "227": "Taxes foncières",
  "229": "Provisions pour charges de copropriété",
};

const D_APRES_FICHE = "d'après la fiche, rien d'enregistré";

function immeuble(
  bien: Bien,
  l: LigneFiscale,
  suivi: Suivi,
  complements: Complement[],
  annee: number
): Immeuble {
  const depenses = suivi.depenses.filter(
    (d) => d.bien_id === bien.id && anneeDe(d.date) === annee
  );
  const de = (...n: NatureDepense[]) => depenses.filter((d) => n.includes(d.nature));
  const siens = Object.fromEntries(
    complements
      .filter((c) => c.bien_id === bien.id && c.annee === annee)
      .map((c) => [c.ligne, c.montant])
  ) as Immeuble["complements"];
  const deLaFiche = l.repris.includes("charges");

  const NATURES: Partial<Record<ChargeFiscale["cle"], NatureDepense>> = {
    gestion: "gestion",
    assurance: "assurance",
    copropriete: "copropriete",
  };
  function detail(cle: ChargeFiscale["cle"]): string | null {
    if (cle === "taxe_fonciere") {
      if (deLaFiche) return D_APRES_FICHE;
      const taxes = de("taxe_fonciere");
      const om = taxes.reduce((s, d) => s + (d.ordures_menageres ?? 0), 0);
      const paye = taxes.reduce((s, d) => s + d.montant, 0);
      return om > 0
        ? `${formatEuros(paye)} payés, moins ${formatEuros(om)} d'ordures ménagères`
        : null;
    }
    if (cle === "travaux" || cle === "travaux_energie") {
      if (cle === "travaux" && deLaFiche) return D_APRES_FICHE;
      const n = de(cle).length;
      return n > 1 ? `${n} factures, regroupées à la rubrique 400` : null;
    }
    const nature = NATURES[cle];
    if (!nature) return null;
    if (deLaFiche) return D_APRES_FICHE;
    const n = de(nature).length;
    if (n < 2) return null;
    return cle === "copropriete" ? `${n} appels de fonds` : `${n} paiements`;
  }

  const recus = suivi.loyers.filter(
    (x) =>
      x.bien_id === bien.id && x.recu > 0 && anneeDe(x.recu_le ?? x.mois) === annee
  ).length;
  const lignes: LigneDeclaree[] = [
    {
      code: "211",
      libelle: "Loyers bruts encaissés",
      montant: l.loyers,
      detail: l.repris.includes("loyers")
        ? "d'après la fiche, aucun loyer pointé"
        : recus
          ? `${recus} mois, hors provisions pour charges`
          : "aucun loyer encaissé",
    },
  ];
  if (l.autresRecettes) {
    lignes.push({
      code: "213",
      libelle: "Recettes brutes diverses",
      montant: l.autresRecettes,
      detail: "subventions, indemnités d'assurance",
    });
  }
  // Une ligne de l'imprimé peut réunir deux postes (224 : entretien et énergie).
  for (const code of Object.keys(LIBELLE_2044)) {
    const postes = l.charges.filter((c) => c.ligne === code);
    if (!postes.length) continue;
    lignes.push({
      code,
      libelle: LIBELLE_2044[code],
      montant: postes.reduce((s, c) => s + c.montant, 0),
      detail:
        code === "222"
          ? "forfait par local"
          : uniques(postes.map((c) => detail(c.cle))).join(", ") || null,
    });
  }
  if (l.regularisation) {
    lignes.push({
      code: "230",
      libelle: `Régularisation des provisions ${annee - 1}`,
      montant: l.regularisation.montant,
      detail: l.regularisation.estimee
        ? "se retranche des charges ; estimée d'après les provisions du locataire"
        : "se retranche des charges",
    });
  }
  lignes.push({
    code: "240",
    libelle: "Total des charges",
    montant: l.totalCharges,
    detail: null,
    calcule: true,
  });
  if (l.interets) {
    const frais = Math.round(siens["250"] ?? 0);
    const interets = l.interets - l.assurancePret - frais;
    lignes.push({
      code: "250",
      libelle: "Intérêts d'emprunt",
      montant: l.interets,
      detail:
        [
          (l.assurancePret > 0 || frais > 0) && `intérêts ${formatEuros(interets)}`,
          l.assurancePret > 0 && `assurance ${formatEuros(l.assurancePret)}`,
          frais > 0 && `frais d'emprunt ${formatEuros(frais)}`,
          l.repris.includes("intérêts") && "d'après la fiche, échéancier incomplet",
        ]
          .filter(Boolean)
          .join(", ") || null,
    });
  }
  lignes.push({
    code: "261",
    libelle: "Résultat",
    montant: l.resultat,
    detail: null,
    calcule: true,
  });

  // Sans dépense enregistrée, le montant vient de la fiche : rien à détailler.
  const montantDe = (cle: ChargeFiscale["cle"]) =>
    l.charges.find((c) => c.cle === cle)?.montant ?? 0;
  const travaux = deLaFiche
    ? []
    : (["travaux", "travaux_energie"] as const).flatMap((n) =>
        travauxDeclares(de(n), montantDe(n))
      );

  const adresse = [
    bien.adresse,
    [bien.code_postal, bien.ville].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
  return {
    bienId: bien.id,
    nom: l.nom,
    locataires: uniques(
      occupationsDe(bien, suivi.evenements)
        .filter(
          (o) =>
            (!o.debut || o.debut <= `${annee}-12-31`) &&
            (!o.fin || o.fin >= `${annee}-01-01`)
        )
        .map((o) => o.nom)
    ),
    adresse: adresse || null,
    acquisLe: bien.date_achat,
    lignes,
    travaux,
    pret:
      bien.credit && l.interets > 0
        ? {
            preteur: bien.credit_preteur,
            signeLe: bien.credit_signe_le,
            interets: l.interets,
          }
        : null,
    complements: siens,
  };
}

export function immeubles(
  v: VueFoncier,
  biens: Bien[],
  suivi: Suivi,
  complements: Complement[],
  annee: number
): Immeuble[] {
  return v.lignes.map((l) =>
    immeuble(biens.find((b) => b.id === l.bienId)!, l, suivi, complements, annee)
  );
}

/* ── Cases de la 2042 et de la 2042 C PRO ─────────────────────────────────── */

const ligne = (
  code: string,
  libelle: string,
  montant: number,
  detail: string | null = null
): LigneDeclaree => ({ code, libelle, montant, detail });

export function casesFoncier(v: VueFoncier, regime: Regime): LigneDeclaree[] {
  if (regime === "micro")
    return [
      ligne(
        "4BE",
        "Recettes brutes",
        v.recettes,
        "hors provisions pour charges ; l'administration applique l'abattement"
      ),
    ];
  if (v.deficit)
    return [
      ...(v.deficit.reportable > 0
        ? [ligne("4BB", "Déficit imputable sur les revenus fonciers", v.deficit.reportable)]
        : []),
      ligne("4BC", "Déficit imputable sur le revenu global", v.deficit.imputable),
    ];
  return [
    ligne(
      "4BA",
      "Revenus fonciers imposables",
      v.resultat,
      v.amortissement
        ? `après ${formatEuros(v.amortissement)} d'amortissement bailleur privé`
        : null
    ),
  ];
}

export function casesMeuble(v: VueMeuble, regime: Regime): LigneDeclaree[] {
  if (regime === "reel")
    return [
      v.resultat < 0
        ? ligne("5NY", "Déficit de l'année", -v.resultat)
        : ligne("5NA", "Bénéfice", v.resultat),
    ];
  const recettes = (type: string) =>
    v.lignes
      .filter((l) => l.sousType === type)
      .reduce((s, l) => s + l.recettes, 0);
  return [
    ligne("5NG", "Meublés de tourisme classés", recettes("tourisme_classe")),
    ligne("5NH", "Meublés de tourisme non classés", recettes("tourisme_non_classe")),
    ligne("5NI", "Autres locations meublées", recettes("longue_duree")),
  ].filter((x) => x.montant > 0);
}

/** Le compte de résultat simplifié (2033-B), tous meublés réunis : une base pour la liasse. */
export function tableau2033B(v: VueMeuble): LigneDeclaree[] {
  const somme = (...cles: ChargeFiscale["cle"][]) =>
    v.lignes.reduce(
      (s, l) =>
        s +
        l.charges
          .filter((c) => cles.includes(c.cle))
          .reduce((t, c) => t + c.montant, 0),
      0
    );
  const assurance = v.lignes.reduce((s, l) => s + l.assurancePret, 0);
  const externes = (
    [
      ["entretien", somme("travaux", "travaux_energie")],
      ["copropriété", somme("copropriete")],
      ["assurances", somme("assurance") + assurance],
      ["gestion", somme("gestion")],
      ["ménage et équipement", somme("fonctionnement")],
    ] as const
  ).filter(([, m]) => m > 0);
  const autres = externes.reduce((s, [, m]) => s + m, 0);
  const cfe = somme("cfe");
  const impots = somme("taxe_fonciere") + cfe;
  const charges = autres + impots + v.amortissement;
  const interets = v.interets - assurance;
  const exploitation = v.recettes - charges;
  const comptable = exploitation - interets;
  const total = (code: string, libelle: string, montant: number) => ({
    ...ligne(code, libelle, montant),
    calcule: true as const,
  });
  return [
    ligne(
      "218",
      "Production vendue, services",
      v.recettes,
      v.recettes > v.loyers ? "loyers et provisions pour charges" : null
    ),
    ligne(
      "242",
      "Autres charges externes",
      autres,
      externes.map(([n, m]) => `${n} ${formatEuros(m)}`).join(", ") || null
    ),
    ligne(
      "244",
      "Impôts et taxes",
      impots,
      cfe ? `dont CFE, ligne 243 : ${formatEuros(cfe)}` : null
    ),
    ligne("254", "Dotations aux amortissements", v.amortissement),
    total("264", "Total des charges d'exploitation", charges),
    total("270", "Résultat d'exploitation", exploitation),
    ligne("294", "Charges financières", interets, "intérêts d'emprunt, hors assurance"),
    total("310", comptable < 0 ? "Perte comptable" : "Bénéfice comptable", comptable),
    ligne(
      "318",
      "Amortissements excédentaires à réintégrer",
      v.amortissementReporte,
      v.amortissementReporte > 0 ? "déductibles plus tard, sans limite de durée" : null
    ),
    total(
      v.resultat < 0 ? "354" : "352",
      v.resultat < 0 ? "Déficit fiscal" : "Bénéfice fiscal",
      Math.abs(v.resultat)
    ),
  ].filter((x) => x.montant !== 0 || x.calcule);
}

/* ── Ce qui manque ────────────────────────────────────────────────────────── */

export interface Manque {
  cle: string;
  nom: string;
  texte: string;
  /** Où le corriger, quand ça ne se fait pas sur place. */
  href?: string;
  /** Un seul montant à saisir, sur place. */
  saisie?:
    | { quoi: "ordures"; depenseId: string }
    | { quoi: "regularisation"; bienId: string; propose: number };
}

const liste = (l: string[]) =>
  l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} et ${l.at(-1)}`;

/** Ce qui rendrait la déclaration fausse ou incomplète, selon le régime : au micro, seuls comptent les loyers. */
export function aCompleter(
  f: FiscalAnnee,
  regimes: Partial<Record<Categorie, Regime>>,
  biens: Bien[],
  suivi: Suivi,
  complements: Complement[],
  jour: string
): Manque[] {
  const { annee } = f;
  // Les loyers se pointent sur un même écran : une ligne pour tout le parc.
  const attente: string[] = [];
  let mois = 0;
  const postes = (["foncier", "meuble"] as const).flatMap((categorie) => {
    const reel = regimes[categorie] === "reel";
    const nu = categorie === "foncier";
    const v = f[categorie];
    if (!v || !regimes[categorie]) return [];
    const blocs =
      nu && reel ? immeubles(f.foncier!, biens, suivi, complements, annee) : [];
    return v.lignes.flatMap((l): Manque[] => {
      const bien = biens.find((b) => b.id === l.bienId)!;
      const n = casesLoyers(bien, suivi.loyers, annee, jour).filter(
        (x) => x.etat === "a_pointer"
      ).length;
      if (n && !l.repris.includes("loyers")) {
        mois += n;
        attente.push(l.nom);
      }
      const m: Omit<Manque, "nom" | "cle">[] = [];
      const depenses = `/app/depenses?annee=${annee}&bien=${l.bienId}`;
      const fiche = `/app/biens/${l.bienId}/modifier`;
      if (l.repris.includes("loyers"))
        m.push({
          texte: "aucun loyer pointé, le calcul reprend celui de la fiche",
          href: `/app/loyers?annee=${annee}`,
        });
      if (reel) {
        if (l.repris.includes("charges"))
          m.push({
            texte: "aucune dépense enregistrée, charges d'après la fiche",
            href: depenses,
          });
        else {
          if (l.taxeManquante)
            m.push({ texte: "taxe foncière pas encore enregistrée", href: depenses });
          if (l.coproManquante)
            m.push({
              texte: "aucun appel de fonds de copropriété enregistré",
              href: depenses,
            });
        }
        for (const t of l.orduresInconnues)
          m.push({
            texte: `taxe foncière de ${formatEuros(t.montant)}, dont ordures ménagères`,
            saisie: { quoi: "ordures", depenseId: t.depenseId },
          });
        if (l.regularisation?.estimee)
          m.push({
            texte: `charges de copropriété ${annee - 1}, part à reprendre ligne 230`,
            saisie: {
              quoi: "regularisation",
              bienId: l.bienId,
              propose: l.regularisation.montant,
            },
          });
        if (l.repris.includes("intérêts"))
          m.push({
            texte: "échéancier du prêt incomplet, intérêts d'après la fiche",
            href: `${fiche}#pret`,
          });
        if (l.amortissementEstime)
          m.push({
            texte:
              "dotation aux amortissements estimée, à remplacer par celle de la liasse",
            href: `${fiche}#fiscalite`,
          });
        const i = blocs.find((x) => x.bienId === l.bienId);
        if (i) {
          const sans = i.travaux.filter((t) => !t.entreprise).length;
          if (sans)
            m.push({
              texte: `${sans > 1 ? `${sans} lignes de travaux` : "travaux"} sans entreprise ni magasin, demandés à la rubrique 400`,
              href: depenses,
            });
          const fiches = [
            !i.adresse && "adresse",
            !i.acquisLe && "date d'achat",
            l.loyers > 0 && !i.locataires.length && "locataire",
            i.pret && !i.pret.preteur && "prêteur",
            i.pret && !i.pret.signeLe && "date du prêt",
          ].filter((x) => x !== false && x !== null) as string[];
          if (fiches.length)
            m.push({
              texte: `à porter sur la fiche : ${liste(fiches)}`,
              href:
                fiches[0] === "locataire"
                  ? `${fiche}#location`
                  : i.adresse && i.acquisLe
                    ? `${fiche}#pret`
                    : fiche,
            });
        }
      }
      return m.map((x, k) => ({ ...x, nom: l.nom, cle: `${l.bienId}-${k}-${x.texte}` }));
    });
  });
  return mois
    ? [
        {
          cle: "loyers",
          nom: "Loyers",
          texte: `${mois} mois à pointer (${attente.join(", ")})`,
          href: `/app/loyers?annee=${annee}`,
        },
        ...postes,
      ]
    : postes;
}
