import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { anneesRevolues, aujourdhui } from "@/lib/dates";
import { lireDossier } from "@/lib/donnees";
import { situationAu } from "@/lib/suivi";
import { EnTete } from "@/components/app/en-tete";
import { CalculRevente } from "@/components/biens/calcul-revente";
import { Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Revente — Mes biens" };

export default async function PageRevente({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { biens, suivi }] = await Promise.all([params, lireDossier()]);
  const bien = biens.find((b) => b.id === id);
  if (!bien) notFound();
  const jour = aujourdhui();
  const { valeur, dette } = situationAu(bien, suivi.valeurs, jour);
  const nom = bien.nom ?? "Sans nom";
  const meuble = bien.type === "appartement" && bien.location_meublee;
  const amortissable = meuble || bien.dispositif_fiscal === "bailleur_prive";

  return (
    <div>
      <EnTete
        retour={{ href: `/app/biens/${bien.id}`, libelle: nom }}
        titre={`Revente de ${nom}`}
      />
      <div className="mt-6">
        {bien.mode_detention === "societe" ? (
          <Volet titre="Bien détenu par une société">
            <p className="px-5 py-4">
              À l&apos;IS, la plus-value suit les règles professionnelles, sans
              abattement pour durée de détention. Elle n&apos;est pas calculée
              ici.
            </p>
          </Volet>
        ) : bien.prix_achat == null ? (
          <Volet titre="Prix d'acquisition inconnu">
            <p className="px-5 py-4">
              <Link href={`/app/biens/${bien.id}/modifier`} className="lien">
                Compléter la fiche
              </Link>
            </p>
          </Volet>
        ) : (
          <Volet
            titre="Plus-value des particuliers"
            pied={
              <>
                Règles en vigueur au 23 décembre 2026 (CGI, art. 150 U et
                suivants). Travaux : le forfait, ou vos factures si elles
                n&apos;ont jamais été déduites des loyers.
                {meuble &&
                  " Meublé : seuls les amortissements déduits au réel s'ajoutent à la plus-value, aucun au micro-BIC. Résidences étudiantes, seniors et médicalisées : non concernées."}
                {bien.dispositif_fiscal !== "aucun" &&
                  " Une vente avant la fin de l'engagement de location peut faire reprendre l'avantage fiscal : ce n'est pas compté."}
              </>
            }
          >
            <CalculRevente
              depart={{
                prix: valeur && valeur.origine !== "achat" ? valeur.montant : null,
                annees: bien.date_achat
                  ? anneesRevolues(bien.date_achat, jour)
                  : null,
                acquisition: bien.prix_achat,
                frais: (bien.frais_notaire ?? 0) + (bien.frais_agence ?? 0),
                titreOnereux: bien.mode_acquisition === "achat",
                amortissements: amortissable
                  ? (bien.amortissements_deduits ?? 0)
                  : null,
                dette,
              }}
            />
          </Volet>
        )}
      </div>
    </div>
  );
}
