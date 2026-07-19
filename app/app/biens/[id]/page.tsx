import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Calculator, FileText, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien } from "@/lib/types";
import { estPremium } from "@/lib/premium";
import {
  coutAcquisition,
  loyersEffectifsAnnuels,
  chargesAnnuellesHorsCredit,
  serviceDetteAnnuel,
  cashFlowAnnuel,
  rentaBrute,
  rentaNette,
  cashFlowMensuel,
} from "@/lib/calculs";
import { formatEuros, formatPourcent, formatDate } from "@/lib/format";
import type { Profil } from "@/lib/types";
import { comparerRegimes, ANNEE_FISCALE } from "@/lib/moteur/comparateur";
import { comparerBic } from "@/lib/moteur/comparateur-bic";
import {
  evaluerChecklist,
  evaluerChecklistMeuble,
  type RegleFiscale,
} from "@/lib/moteur/checklist";
import {
  pedagogiePourLevier,
  pedagogiePourLevierMeuble,
} from "@/lib/moteur/pedagogie";
import {
  familleFiscale,
  libelleType,
  libelleBien,
  libelleUsage,
} from "@/lib/moteur/famille";
import { BoutonSupprimer } from "@/components/biens/bouton-supprimer";
import { BanniereOptimisation } from "@/components/biens/banniere-optimisation";
import { ComparateurRegimes } from "@/components/biens/comparateur-regimes";
import { ComparateurBic } from "@/components/biens/comparateur-bic";
import { ChecklistOptimisation } from "@/components/biens/checklist-optimisation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("biens")
    .select("nom, type")
    .eq("id", id)
    .maybeSingle();
  const nom =
    data?.nom ??
    (data ? `${libelleType(data.type as Bien["type"])} sans nom` : "Bien");
  return { title: `${nom} — Mes biens` };
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-md border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
      {children}
    </span>
  );
}

function Kpi({
  libelle,
  valeur,
  detail,
  negatif = false,
}: {
  libelle: string;
  valeur: string;
  detail?: string;
  negatif?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs text-muted-foreground">{libelle}</div>
      <div
        className={`mt-1.5 text-2xl font-bold tabular-nums ${
          negatif ? "text-red-400" : ""
        }`}
      >
        {valeur}
      </div>
      {detail && (
        <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
      )}
    </div>
  );
}

function Section({
  titre,
  children,
}: {
  titre: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold">{titre}</h2>
      <dl className="mt-4 space-y-2.5">{children}</dl>
    </section>
  );
}

function Ligne({
  libelle,
  valeur,
  accent = false,
}: {
  libelle: string;
  valeur: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <dt className="text-muted-foreground">{libelle}</dt>
      <dd
        className={`text-right tabular-nums ${
          accent ? "font-semibold" : "font-medium"
        }`}
      >
        {valeur}
      </dd>
    </div>
  );
}

const AFFICHAGE_OUI_NON = (v: boolean) => (v ? "Oui" : "Non");

export default async function PageFicheBien({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [
    { data },
    { data: tousLesBiens },
    { data: profilData },
    { data: reglesData },
  ] = await Promise.all([
    supabase.from("biens").select("*").eq("id", id).maybeSingle(),
    supabase.from("biens").select("*"),
    supabase.from("profils").select("*").maybeSingle(),
    supabase
      .from("regles_fiscales")
      .select(
        "type_bien, slug, titre, resume, source_label, source_url, ordre, niveau"
      )
      .eq("annee", ANNEE_FISCALE)
      .order("ordre"),
  ]);

  if (!data) notFound();
  const bien = data as Bien;
  const biensParking = (tousLesBiens ?? []) as Bien[];
  const profil = (profilData ?? null) as Profil | null;
  // Le référentiel du bien, par famille fiscale (parking / garage-box /
  // appartement nu / meublé LMNP).
  const regles = ((reglesData ?? []) as (RegleFiscale & { type_bien: string })[]).filter(
    (r) => r.type_bien === familleFiscale(bien)
  );

  // Le meublé (LMNP) est un régime BIC : moteur, checklist et comparateur
  // dédiés. Les autres familles restent sur le comparateur foncier.
  const meuble = familleFiscale(bien) === "meuble";
  const comparaisonBic = meuble ? comparerBic({ bien, profil }) : null;
  const comparaison = meuble
    ? null
    : comparerRegimes({ bien, profil, biensParking });
  const checklist = (
    meuble
      ? evaluerChecklistMeuble({
          bien,
          profil,
          regles,
          comparaison: comparaisonBic!,
        })
      : evaluerChecklist({
          bien,
          biensParking,
          profil,
          regles,
          comparaison: comparaison!,
        })
  ).map((item) => ({
    ...item,
    pedagogie: meuble
      ? pedagogiePourLevierMeuble(item.slug, {
          bien,
          comparaison: comparaisonBic!,
        })
      : pedagogiePourLevier(item.slug, { bien, comparaison: comparaison! }),
  }));
  const recoActive = meuble
    ? comparaisonBic!.applicable && !comparaisonBic!.dejaOptimal
    : comparaison!.applicable && !comparaison!.dejaOptimal;

  // Optimisation personnalisée : le détail de tous les leviers est réservé aux
  // premium, sauf UN levier laissé ouvert en entier (preuve de qualité) — la
  // meilleure action à gain, sinon le premier levier de la liste.
  const premium = estPremium(profil);
  const slugEchantillon =
    [...checklist]
      .filter((i) => i.statut === "action")
      .sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0))[0]?.slug ??
    checklist[0]?.slug ??
    null;

  const brute = rentaBrute(bien);
  const nette = rentaNette(bien);
  const cashFlow = cashFlowMensuel(bien);
  const loyersEff = loyersEffectifsAnnuels(bien);
  const cout = coutAcquisition(bien);
  const chargesAnnuelles = chargesAnnuellesHorsCredit(bien);
  const vacant = !bien.actuellement_loue;
  const estAchat = bien.mode_acquisition === "achat";

  const euros = (v: number | null) => (v != null ? formatEuros(v) : "—");

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/app/biens"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Mes biens
      </Link>

      {/* En-tête */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {bien.nom ?? `${libelleType(bien.type)} sans nom`}
          </h1>
          {(bien.adresse || bien.ville) && (
            <p className="mt-1 text-sm text-muted-foreground">
              {[bien.adresse, [bien.code_postal, bien.ville].filter(Boolean).join(" ")]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge>
              {libelleBien(bien)}
              {libelleUsage(bien) ? ` · ${libelleUsage(bien)}` : ""}
            </Badge>
            {bien.classe_dpe && (
              <span
                className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${
                  bien.classe_dpe === "F" || bien.classe_dpe === "G"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-border text-muted-foreground"
                }`}
              >
                DPE {bien.classe_dpe}
              </span>
            )}
            {bien.location_meublee && <Badge>Meublé (LMNP)</Badge>}
            {bien.zone_encadrement && <Badge>Loyers encadrés</Badge>}
            {bien.dispositif_fiscal !== "aucun" && (
              <Badge>
                {bien.dispositif_fiscal === "pinel"
                  ? "Pinel"
                  : bien.dispositif_fiscal === "denormandie"
                    ? "Denormandie"
                    : "Loc'Avantages"}
              </Badge>
            )}
            <Badge>
              {bien.regime_actuel === "reel"
                ? "Régime réel"
                : meuble
                  ? "Micro-BIC"
                  : "Micro-foncier"}
            </Badge>
            {vacant && <Badge>Vacant</Badge>}
            {bien.mode_detention === "indivision" && (
              <Badge>Indivision · {formatPourcent(bien.quote_part, 0)}</Badge>
            )}
            {bien.mode_detention === "societe" && (
              <Badge>Détenu via société</Badge>
            )}
            {bien.en_copropriete && <Badge>Copropriété</Badge>}
            {bien.loue_avec_logement && <Badge>Loué avec un logement</Badge>}
            {bien.services_fournis && <Badge>Services fournis</Badge>}
            {bien.location_courte_duree && <Badge>Courte durée</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/app/biens/${bien.id}/declaration`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <FileText className="h-4 w-4" />
            Déclaration
            {!premium && <Lock className="h-3 w-3 text-secondary" />}
          </Link>
          <Link
            href={`/app/biens/${bien.id}/simulations`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <Calculator className="h-4 w-4" />
            Simuler
          </Link>
          <Link
            href={`/app/biens/${bien.id}/modifier`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <Pencil className="h-4 w-4" />
            Modifier
          </Link>
          <BoutonSupprimer bienId={bien.id} />
        </div>
      </div>

      {bien.mode_detention === "societe" && (
        <p className="mt-5 rounded-lg border border-secondary/20 bg-secondary/5 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-300">
          Bien détenu via une société : les calculs affichés supposent une
          détention en direct et ne s&apos;appliquent pas tels quels (SCI à
          l&apos;IR ou à l&apos;IS).
        </p>
      )}

      {/* Indicateurs */}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          libelle="Rentabilité brute"
          valeur={brute != null ? formatPourcent(brute) : "—"}
          detail={
            vacant
              ? "hypothèse : loyer envisagé"
              : "loyers / coût d'acquisition"
          }
        />
        <Kpi
          libelle="Rentabilité nette"
          valeur={nette != null ? formatPourcent(nette) : "—"}
          detail={
            vacant
              ? "hypothèse : loyer envisagé"
              : "charges déduites, hors crédit et impôts"
          }
        />
        <Kpi
          libelle="Cash-flow mensuel"
          valeur={
            cashFlow != null ? formatEuros(cashFlow, { signe: true }) : "—"
          }
          detail={vacant ? "bien vacant : sorties seules" : "loyer − charges − crédit"}
          negatif={cashFlow != null && cashFlow < 0}
        />
        <Kpi
          libelle="Loyers annuels"
          valeur={loyersEff != null ? formatEuros(loyersEff) : "—"}
          detail={vacant ? "bien actuellement vacant" : "hors charges récupérables"}
        />
      </div>

      {(brute == null || cashFlow == null) && (
        <p className="mt-3 text-xs text-muted-foreground">
          Certains indicateurs attendent le prix d&apos;achat ou le loyer.
          Complétez la fiche via « Modifier ».
        </p>
      )}

      {/* Recommandation du moteur */}
      {recoActive &&
        (meuble ? (
          <div className="mt-6">
            <BanniereOptimisation
              titre={
                comparaisonBic!.gagnant === "reel"
                  ? "Passez au régime réel"
                  : "Revenez au micro-BIC"
              }
              detail={
                comparaisonBic!.gagnant === "reel"
                  ? "Vos charges et amortissements dépassent l'abattement forfaitaire du micro-BIC."
                  : "L'abattement forfaitaire du micro-BIC dépasse vos charges et amortissements."
              }
              montant={comparaisonBic!.economieAnnuelle}
              href="#optimisation"
            />
          </div>
        ) : (
          <div className="mt-6">
            <BanniereOptimisation
              titre={
                comparaison!.gagnant === "reel"
                  ? "Passez au régime réel"
                  : "Revenez au micro-foncier"
              }
              detail={
                comparaison!.gagnant === "reel"
                  ? "Vos charges réelles dépassent l'abattement de 30 % du micro-foncier."
                  : "L'abattement de 30 % du micro-foncier dépasse vos charges réelles."
              }
              montant={comparaison!.economieAnnuelle}
              href="#optimisation"
            />
          </div>
        ))}

      {/* Comparateur et checklist */}
      {meuble ? (
        <ComparateurBic c={comparaisonBic!} />
      ) : (
        <ComparateurRegimes c={comparaison!} bien={bien} />
      )}
      <ChecklistOptimisation
        items={checklist}
        premium={premium}
        slugEchantillon={slugEchantillon}
      />

      {/* Détail 360 */}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Section titre="Acquisition">
          <Ligne
            libelle="Origine"
            valeur={
              estAchat
                ? "Achat"
                : bien.mode_acquisition === "succession"
                  ? "Succession"
                  : "Donation"
            }
          />
          <Ligne
            libelle={estAchat ? "Prix d'achat" : "Valeur à la transmission"}
            valeur={euros(bien.prix_achat)}
          />
          <Ligne
            libelle={estAchat ? "Date d'achat" : "Date de transmission"}
            valeur={bien.date_achat ? formatDate(bien.date_achat) : "—"}
          />
          <Ligne
            libelle={estAchat ? "Frais de notaire" : "Frais d'acte et droits"}
            valeur={euros(bien.frais_notaire)}
          />
          {estAchat && (
            <Ligne libelle="Frais d'agence" valeur={euros(bien.frais_agence)} />
          )}
          <div className="border-t border-border pt-2.5">
            <Ligne
              libelle={estAchat ? "Coût total" : "Prix de revient"}
              valeur={euros(cout)}
              accent
            />
          </div>
        </Section>

        <Section titre="Financement">
          {bien.credit ? (
            <>
              <Ligne libelle="Montant emprunté" valeur={euros(bien.credit_montant)} />
              <Ligne
                libelle="Taux annuel"
                valeur={
                  bien.credit_taux != null
                    ? formatPourcent(bien.credit_taux, 2)
                    : "—"
                }
              />
              <Ligne
                libelle="Durée"
                valeur={
                  bien.credit_duree_mois != null
                    ? `${Math.round(bien.credit_duree_mois / 12)} ans`
                    : "—"
                }
              />
              <Ligne
                libelle="Mensualité"
                valeur={
                  bien.credit_mensualite != null
                    ? `${formatEuros(bien.credit_mensualite, { decimales: 2 })}/mois`
                    : "—"
                }
              />
              <Ligne
                libelle="Intérêts annuels"
                valeur={euros(bien.credit_interets_annuels)}
              />
              <Ligne
                libelle="Assurance emprunteur"
                valeur={euros(bien.credit_assurance_annuelle)}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Achat comptant, sans crédit.
            </p>
          )}
        </Section>

        <Section titre="Exploitation">
          {bien.type === "appartement" && (
            <>
              <Ligne
                libelle="Surface"
                valeur={
                  bien.surface_m2 != null
                    ? `${bien.surface_m2.toLocaleString("fr-FR")} m²`
                    : "—"
                }
              />
              {bien.classe_dpe && (
                <Ligne libelle="Classe DPE" valeur={bien.classe_dpe} />
              )}
            </>
          )}
          <Ligne
            libelle="Actuellement loué"
            valeur={AFFICHAGE_OUI_NON(bien.actuellement_loue)}
          />
          <Ligne
            libelle={vacant ? "Loyer envisagé" : "Loyer mensuel"}
            valeur={
              bien.loyer_mensuel != null
                ? `${formatEuros(bien.loyer_mensuel)}/mois`
                : "—"
            }
          />
          {bien.type === "appartement" &&
            bien.loyer_mensuel != null &&
            bien.surface_m2 != null &&
            bien.surface_m2 > 0 && (
              <Ligne
                libelle="Loyer au m²"
                valeur={`${(bien.loyer_mensuel / bien.surface_m2).toLocaleString(
                  "fr-FR",
                  { maximumFractionDigits: 1 }
                )} €/m²`}
              />
            )}
          <Ligne
            libelle="Charges récupérables"
            valeur={
              bien.charges_recuperables_mensuelles != null
                ? `${formatEuros(bien.charges_recuperables_mensuelles)}/mois`
                : "—"
            }
          />
          <Ligne
            libelle="Régime actuel"
            valeur={
              bien.regime_actuel === "micro" ? "Micro-foncier" : "Régime réel"
            }
          />
          {bien.regime_actuel === "reel" && (
            <Ligne
              libelle="Au réel depuis"
              valeur={
                bien.regime_reel_depuis
                  ? formatDate(bien.regime_reel_depuis)
                  : "—"
              }
            />
          )}
          {bien.type === "appartement" ? (
            <>
              <Ligne
                libelle="Loyers encadrés"
                valeur={AFFICHAGE_OUI_NON(bien.zone_encadrement)}
              />
              <Ligne
                libelle="Loué meublé"
                valeur={AFFICHAGE_OUI_NON(bien.location_meublee)}
              />
            </>
          ) : (
            <>
              <Ligne
                libelle="Loué avec un logement"
                valeur={AFFICHAGE_OUI_NON(bien.loue_avec_logement)}
              />
              <Ligne
                libelle="Services fournis"
                valeur={AFFICHAGE_OUI_NON(bien.services_fournis)}
              />
              <Ligne
                libelle="Courte durée"
                valeur={AFFICHAGE_OUI_NON(bien.location_courte_duree)}
              />
            </>
          )}
        </Section>

        <Section titre="Charges annuelles">
          <Ligne libelle="Taxe foncière" valeur={euros(bien.taxe_fonciere)} />
          {bien.en_copropriete && (
            <Ligne
              libelle="Copropriété (non récupérable)"
              valeur={euros(bien.charges_copro_annuelles)}
            />
          )}
          <Ligne
            libelle="Assurance PNO"
            valeur={euros(bien.assurance_pno_annuelle)}
          />
          {bien.type === "appartement" && (
            <Ligne
              libelle="Garantie loyers impayés"
              valeur={euros(bien.assurance_gli_annuelle)}
            />
          )}
          <Ligne
            libelle="Travaux et entretien"
            valeur={euros(bien.travaux_annuels)}
          />
          <Ligne
            libelle="Frais de gestion"
            valeur={euros(bien.frais_gestion_annuels)}
          />
          <div className="border-t border-border pt-2.5">
            <Ligne
              libelle="Total hors crédit"
              valeur={formatEuros(chargesAnnuelles)}
              accent
            />
          </div>
        </Section>

        <Section titre="Synthèse annuelle">
          {loyersEff != null ? (
            <>
              <Ligne
                libelle="Loyers encaissés"
                valeur={formatEuros(loyersEff)}
              />
              <Ligne
                libelle="Charges"
                valeur={formatEuros(-chargesAnnuelles)}
              />
              {bien.credit && (
                <Ligne
                  libelle="Crédit (mensualités + assurance)"
                  valeur={formatEuros(-serviceDetteAnnuel(bien))}
                />
              )}
              <div className="border-t border-border pt-2.5">
                <Ligne
                  libelle="Cash-flow annuel"
                  valeur={formatEuros(cashFlowAnnuel(bien) ?? 0, {
                    signe: true,
                  })}
                  accent
                />
              </div>
              <p className="pt-1 text-xs text-muted-foreground">
                {vacant
                  ? "Bien vacant : ces sorties courent sans loyers en face tant qu'il n'est pas loué."
                  : "Avant impôts : l'imposition dépend de votre régime (micro-foncier ou réel) et de votre tranche d'imposition."}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Renseignez le loyer pour voir la synthèse annuelle.
            </p>
          )}
        </Section>
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Informations données à titre indicatif, ne constituant pas un conseil
        fiscal personnalisé.
      </p>
    </div>
  );
}
