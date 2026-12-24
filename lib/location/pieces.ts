import type {
  Bien,
  Evenement,
  NaturePiece,
  Piece,
  TraitsLogement,
} from "../types";
import { ajouterMois, anneeDe } from "../dates";
import { finValiditeDpe } from "../calendrier";
import { formatDate } from "../format";
import { estCourteDuree } from "../moteur/famille";

/*
  Les pièces d'une mise en location, dans l'ordre où elles servent. Laquelle est
  exigée, et jusqu'à quand elle vaut, dépend du type de location, de l'âge du
  bâtiment et de la commune. Règles relevées en décembre 2026 sur
  service-public.gouv.fr : F33463 (diagnostics), F16096 (DPE), F1142 (plomb),
  F18692 et F17337 (électricité, gaz), F742 (amiante), F12239 (risques), F35266
  (bruit), F920 (bail), F31270 (état des lieux), F34769 (meublé), F31267
  (caution), F31300 (assurance), F32744 (immatriculation), F14747 (parking),
  F2045 et A18880 (tourisme) ; anil.org pour le permis de louer.
*/

export type TypeLocation = "vide" | "meublee" | "tourisme" | "stationnement";

export function typeLocation(b: Bien): TypeLocation {
  if (b.type !== "appartement") return "stationnement";
  if (estCourteDuree(b)) return "tourisme";
  return b.location_meublee ? "meublee" : "vide";
}

export const LIBELLE_LOCATION: Record<TypeLocation, string> = {
  vide: "location vide",
  meublee: "location meublée",
  tourisme: "meublé de tourisme",
  stationnement: "location hors logement",
};

export const MOMENTS = [
  ["visites", "Avant les visites"],
  ["signature", "À la signature"],
  ["cles", "À la remise des clés"],
  ["proprietaire", "De votre côté"],
] as const;
export type Moment = (typeof MOMENTS)[number][0];

export type EtatPiece =
  | "en_regle"
  | "manque"
  | "a_dater"
  | "perimee"
  | "a_preciser"
  | "facultative"
  | "sans_objet";

/** Le mot et sa teinte. */
export const ETAT_DIT: Record<EtatPiece, [string, string]> = {
  en_regle: ["En règle", "text-success"],
  manque: ["À réunir", ""],
  a_dater: ["À dater", ""],
  perimee: ["Périmé", "text-destructive"],
  a_preciser: ["À préciser", "text-muted-foreground"],
  facultative: ["Facultatif", "text-muted-foreground"],
  sans_objet: ["Sans objet", "text-muted-foreground"],
};

/** Ce que l'application rédige elle-même. */
export type NomDocument =
  | "annonce"
  | "bail"
  | "etat-des-lieux"
  | "inventaire"
  | "caution";

export interface PieceAttendue {
  nature: NaturePiece;
  moment: Moment;
  libelle: string;
  regle: string;
  etat: EtatPiece;
  /** Dernier jour de validité. null : sans limite, ou date inconnue. */
  jusquau: string | null;
  /** Celles du bail en cours, la plus récente d'abord. */
  siennes: Piece[];
  anciennes: Piece[];
  preparer?: NomDocument;
  lien?: { href: string; libelle: string };
}

const SP = "https://www.service-public.gouv.fr/particuliers";

/** Traits d'un bien dont rien n'est encore renseigné. */
export const TRAITS_VIERGES: TraitsLogement = {
  annee_construction: null,
  annee_electricite: null,
  gaz: null,
  annee_gaz: null,
  zone_risques: null,
  zone_bruit: null,
  permis_louer: null,
};

export const datePiece = (p: Piece) => p.etablie_le ?? p.created_at.slice(0, 10);

export function piecesAttendues({
  bien: b,
  traits: t,
  pieces,
  evenements,
  jour,
}: {
  bien: Bien;
  traits: TraitsLogement;
  pieces: Piece[];
  evenements: Evenement[];
  jour: string;
}): PieceAttendue[] {
  const l = typeLocation(b);
  const logement = l !== "stationnement";
  const residence = l === "vide" || l === "meublee";
  const bailEnCours = b.actuellement_loue && l !== "tourisme";
  // Un diagnostic se juge à la signature : celle du bail en cours, sinon aujourd'hui.
  const signature = (bailEnCours && b.bail_debut) || jour;
  const dernierDepart = evenements
    .filter((e) => e.bien_id === b.id && e.type === "sejour" && e.fin && e.fin <= jour)
    .map((e) => e.fin!)
    .sort()
    .at(-1);
  /** Ce qui se signe avec un locataire ne vaut que pour lui. */
  const depuis =
    l === "tourisme"
      ? null
      : bailEnCours
        ? b.bail_debut && ajouterMois(b.bail_debut, -3)
        : (dernierDepart ?? null);

  const sortie: PieceAttendue[] = [];

  function ajouter(
    nature: NaturePiece,
    moment: Moment,
    libelle: string,
    regle: string,
    /** null : dépend d'un trait que la fiche n'a pas. */
    exigee: boolean | null | "facultative",
    o: {
      /** Dernier jour de validité d'une pièce datée. Absent : sans limite. */
      fin?: (date: string) => string;
      /** Date à laquelle la pièce doit encore valoir. */
      au?: string;
      duBail?: boolean;
      date?: string | null;
    } & Pick<PieceAttendue, "preparer" | "lien"> = {}
  ) {
    const toutes = pieces
      .filter((p) => p.bien_id === b.id && p.nature === nature)
      .sort((x, y) => datePiece(y).localeCompare(datePiece(x)));
    const deCeBail = (p: Piece) => !o.duBail || !depuis || datePiece(p) >= depuis;
    // Un diagnostic refait remplace le précédent ; un bail et ses avenants vont ensemble.
    const siennes = o.duBail ? toutes.filter(deCeBail) : o.fin ? toutes.slice(0, 1) : toutes;
    const piece = siennes[0] as Piece | undefined;
    const date = piece?.etablie_le ?? o.date ?? null;
    const jusquau = o.fin && date && !piece?.sans_limite ? o.fin(date) : null;

    let etat: EtatPiece;
    if (piece || date) {
      etat =
        jusquau && jusquau < (o.au ?? signature)
          ? "perimee"
          : o.fin && !date && !piece?.sans_limite
            ? "a_dater"
            : "en_regle";
    } else if (exigee === true) etat = "manque";
    else if (exigee === "facultative") etat = "facultative";
    else etat = exigee === null ? "a_preciser" : "sans_objet";

    sortie.push({
      nature,
      moment,
      libelle,
      regle,
      etat,
      jusquau,
      siennes,
      anciennes: toutes.filter((p) => !siennes.includes(p)),
      preparer: o.preparer,
      lien: o.lien,
    });
  }

  /* ── Avant les visites ─────────────────────────────────────────────────── */

  const annee = t.annee_construction;
  const avant = (seuil: number) => (annee == null ? null : annee < seuil);
  /** Plus de quinze ans ; le doute de l'année entamée profite au diagnostic. */
  const ancienne = (refaite: number | null) => {
    const de = refaite ?? annee;
    return de == null ? null : anneeDe(signature) - de >= 15;
  };
  const sixAns = (d: string) => ajouterMois(d, 72);

  if (logement) {
    ajouter(
      "dpe",
      "visites",
      "Diagnostic de performance énergétique",
      l === "tourisme"
        ? "Valable 10 ans. Pas exigé sous 4 mois d'occupation par an ; classe E au moins pour un changement d'usage."
        : b.classe_dpe === "G"
          ? "Valable 10 ans. Classe G : ni nouveau bail, ni renouvellement en métropole."
          : b.classe_dpe === "F"
            ? "Valable 10 ans. Classe F : louable jusqu'à fin 2027 en métropole."
            : "Valable 10 ans. Classe et dépenses estimées à indiquer dans l'annonce.",
      true,
      { fin: finValiditeDpe, date: b.dpe_date }
    );
    ajouter(
      "plomb",
      "visites",
      "Constat plomb",
      "Bâtiment d'avant 1949. Moins de 6 ans à la signature, sans limite si l'absence de plomb est constatée.",
      avant(1949),
      { fin: sixAns }
    );
    ajouter(
      "electricite",
      "visites",
      "État de l'installation électrique",
      "Installation de plus de 15 ans. Moins de 6 ans à la signature.",
      ancienne(t.annee_electricite),
      { fin: sixAns }
    );
    ajouter(
      "gaz",
      "visites",
      "État de l'installation de gaz",
      "Installation de plus de 15 ans. Moins de 6 ans à la signature.",
      t.gaz ? ancienne(t.annee_gaz) : t.gaz,
      { fin: sixAns }
    );
    ajouter(
      "amiante",
      "visites",
      "Dossier amiante",
      "Permis de construire d'avant juillet 1997. À tenir à disposition du locataire, sans l'annexer au bail.",
      // Un permis de 1997 donne un immeuble livré jusqu'en 1999 : le critère est rappelé dans la règle.
      avant(2000)
    );
  }
  ajouter(
    "risques",
    "visites",
    "État des risques",
    "Bien situé dans une zone à risques. Moins de 6 mois à la signature, remis dès la première visite.",
    t.zone_risques,
    {
      fin: (d) => ajouterMois(d, 6),
      lien: { href: "https://errial.georisques.gouv.fr/", libelle: "L'établir sur Géorisques" },
    }
  );
  if (logement) {
    ajouter(
      "bruit",
      "visites",
      "État des nuisances sonores aériennes",
      "Zone de bruit d'un aéroport. Formulaire à remplir soi-même.",
      t.zone_bruit,
      { lien: { href: `${SP}/vosdroits/F35266`, libelle: "Formulaire" } }
    );
  }
  if (residence) {
    ajouter(
      "permis_louer",
      t.permis_louer === "declaration" ? "signature" : "visites",
      t.permis_louer === "declaration"
        ? "Déclaration de mise en location"
        : "Autorisation de mise en location",
      t.permis_louer === "declaration"
        ? "À déposer en mairie dans les 15 jours de la signature. Copie du récépissé au locataire."
        : "Demandée par certaines communes à chaque nouveau locataire. Acquise après un mois sans réponse, à joindre au bail.",
      t.permis_louer === null ? null : t.permis_louer !== "non",
      {
        duBail: true,
        lien: { href: "https://www.anil.org/qui-sommes-nous/reseau-des-adil/", libelle: "Demander à l'ADIL" },
      }
    );
  }
  if (l === "tourisme") {
    ajouter(
      "enregistrement",
      "visites",
      "Numéro d'enregistrement",
      "À afficher dans chaque annonce. La mairie dit aussi s'il faut un changement d'usage.",
      true,
      { lien: { href: `${SP}/actualites/A18880`, libelle: "Où en est l'obligation" } }
    );
  }

  /* ── À la signature ────────────────────────────────────────────────────── */

  ajouter(
    "bail",
    "signature",
    l === "tourisme" ? "Contrat de séjour" : "Bail",
    {
      vide: "3 ans, 6 ans si le propriétaire est une société non familiale. Écrit, au contrat type.",
      meublee: "1 an, 9 mois pour un étudiant. Écrit, au contrat type.",
      tourisme: "Un par séjour, en deux exemplaires.",
      stationnement:
        "Durée et préavis libres. Loué avec le logement, il se mentionne dans le bail du logement.",
    }[l],
    l === "tourisme" ? "facultative" : true,
    { duBail: true, preparer: "bail" }
  );
  if (residence) {
    ajouter(
      "notice",
      "signature",
      "Notice d'information",
      "Texte officiel à joindre au bail, dans sa version en vigueur (modifiée en octobre 2026).",
      true,
      {
        duBail: true,
        lien: {
          href: "https://www.legifrance.gouv.fr/loda/id/JORFTEXT000030649902",
          libelle: "Texte en vigueur",
        },
      }
    );
    ajouter(
      "reglement",
      "signature",
      "Extrait du règlement de copropriété",
      "Destination de l'immeuble, usage des parties privatives et communes, quote-part de charges.",
      b.en_copropriete
    );
    ajouter(
      "caution",
      "signature",
      "Acte de cautionnement",
      b.assurance_gli_annuelle
        ? "Exclu par l'assurance loyers impayés, sauf locataire étudiant ou apprenti."
        : "Ou garantie Visale, gratuite. La caution garde un exemplaire de l'acte et du bail.",
      "facultative",
      {
        duBail: true,
        preparer: "caution",
        lien: { href: "https://www.visale.fr/", libelle: "Visale" },
      }
    );
  }

  /* ── À la remise des clés ──────────────────────────────────────────────── */

  ajouter(
    "etat_des_lieux",
    "cles",
    "État des lieux d'entrée",
    residence
      ? "Établi à deux, signé des deux. Le locataire a 10 jours pour le faire compléter."
      : "Pas obligatoire. Sans lui, une dégradation se prouve mal.",
    residence || "facultative",
    { duBail: true, preparer: "etat-des-lieux" }
  );
  if (l === "meublee" || l === "tourisme") {
    ajouter(
      "inventaire",
      "cles",
      "Inventaire du mobilier",
      l === "meublee"
        ? "À annexer au bail, avec l'état de chaque meuble. Sans les meubles exigés, un juge peut requalifier en location vide."
        : "Le contrat de séjour doit décrire le mobilier.",
      true,
      { duBail: true, preparer: "inventaire" }
    );
  }
  if (l !== "tourisme") {
    ajouter(
      "assurance_locataire",
      "cles",
      "Attestation d'assurance du locataire",
      logement
        ? "Risques locatifs. À la remise des clés, puis chaque année."
        : "Responsabilité civile. À la remise des clés, puis chaque année.",
      true,
      { duBail: true, fin: (d) => ajouterMois(d, 12), au: jour }
    );
  }

  /* ── De votre côté ─────────────────────────────────────────────────────── */

  ajouter(
    "titre",
    "proprietaire",
    "Justificatif de propriété",
    "Acte de vente ou dernier avis de taxe foncière.",
    true
  );
  ajouter(
    "assurance",
    "proprietaire",
    "Assurance propriétaire non occupant",
    b.en_copropriete
      ? "En copropriété, la responsabilité civile est obligatoire même sans occuper le bien."
      : "Hors copropriété, elle reste facultative.",
    b.en_copropriete || "facultative"
  );
  if (l === "meublee" || l === "tourisme") {
    ajouter(
      "immatriculation",
      "proprietaire",
      "Immatriculation de l'activité",
      "Dans les 15 jours du début de la location. Gratuite, elle donne le numéro SIRET.",
      true,
      {
        lien: {
          href: "https://formalites.entreprises.gouv.fr/",
          libelle: "Guichet des formalités",
        },
      }
    );
  }
  return sortie;
}

const A_REUNIR: readonly EtatPiece[] = ["manque", "a_dater", "perimee"];

/** Exigées, et absentes ou plus valables. Celles qu'un trait inconnu laisse en suspens n'y sont pas. */
export const aReunir = (l: PieceAttendue[]) => l.filter((p) => A_REUNIR.includes(p.etat));
export const aPreciser = (l: PieceAttendue[]) => l.filter((p) => p.etat === "a_preciser");

/** « 9 pièces à réunir, 6 à préciser » ; null si le dossier est complet. */
export function bilan(l: PieceAttendue[]): string | null {
  const n = aReunir(l).length;
  const m = aPreciser(l).length;
  return (
    [
      n > 0 && `${n} pièce${n > 1 ? "s" : ""} à réunir`,
      m > 0 && `${m}${n ? "" : ` pièce${m > 1 ? "s" : ""}`} à préciser`,
    ]
      .filter(Boolean)
      .join(", ") || null
  );
}

/** « jusqu'au 12 mars 2031 », « sans limite » ; rien si la pièce n'a pas de terme. */
export function validite(p: PieceAttendue, jour: string): string | null {
  if (p.siennes[0]?.sans_limite) return "sans limite";
  // Un diagnostic échu depuis reste bon pour le bail qu'il a accompagné.
  if (p.etat === "en_regle" && p.jusquau && p.jusquau < jour) return "valable à la signature";
  return p.jusquau && `jusqu'au ${formatDate(p.jusquau)}`;
}

/** Ce que le dossier de diagnostics joint au bail contient, amiante exclu : il se tient à disposition. */
export const DIAGNOSTICS_ANNEXES: readonly NaturePiece[] = [
  "dpe",
  "plomb",
  "electricite",
  "gaz",
  "risques",
  "bruit",
];

/**
 * Ce qu'un propriétaire peut demander à un candidat, et rien d'autre
 * (service-public.gouv.fr F1169, décret n° 2015-1437).
 */
export const PIECES_CANDIDAT: [string, string][] = [
  ["Identité", "une pièce avec photo"],
  [
    "Domicile",
    "un seul justificatif : trois dernières quittances, attestation de l'hébergeant ou avis de taxe foncière",
  ],
  [
    "Activité",
    "contrat de travail ou attestation de l'employeur, carte d'étudiant, extrait K bis, certificat Insee",
  ],
  [
    "Ressources",
    "trois dernières fiches de paie, avis d'imposition, deux derniers bilans, justificatifs de pensions ou d'allocations",
  ],
];

