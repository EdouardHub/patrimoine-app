import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { aujourdhui } from "@/lib/dates";
import { lireDossier } from "@/lib/donnees";
import { rappels } from "@/lib/agenda";
import { formatDate } from "@/lib/format";
import {
  anneesSuivies,
  bilanAnnee,
  situationAu,
  situationParc,
} from "@/lib/suivi";
import { EnTete } from "@/components/app/en-tete";
import { AnneesParc, EtatPatrimoine } from "@/components/suivi/etat-patrimoine";
import { ListeRappels } from "@/components/suivi/liste-rappels";
import { Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Patrimoine — Mes biens" };

export default async function PagePatrimoine() {
  const { biens, suivi, profil } = await lireDossier();
  const jour = aujourdhui();

  if (biens.length === 0) {
    return (
      <div>
        <EnTete titre="Patrimoine" />
        <Volet titre="Aucun bien enregistré" className="mt-6">
          <div className="px-5 py-5">
            <p className="max-w-[62ch]">
              Un nom suffit pour créer une fiche. Prix, prêt, bail et charges se
              complètent ensuite ; les loyers et les dépenses se saisissent au
              fil des mois.
            </p>
            <Link href="/app/biens/nouveau" className="bouton mt-4">
              <Plus aria-hidden="true" />
              Ajouter un bien
            </Link>
          </div>
        </Volet>
      </div>
    );
  }

  const lignes = biens.map((bien) => ({
    bien,
    situation: situationAu(bien, suivi.valeurs, jour),
  }));
  const annees = anneesSuivies(suivi, jour)
    .slice(0, 6)
    .map((annee) => {
      const fin = `${annee}-12-31`;
      const date = fin < jour ? fin : jour;
      const bilans = biens.map((b) => bilanAnnee(b, suivi, annee, date));
      return { annee, date, parc: situationParc(biens, suivi.valeurs, date), bilans };
    });

  return (
    <div>
      <EnTete titre="Patrimoine" detail={`Au ${formatDate(jour)}`} />
      <div className="mt-6 space-y-6">
        <EtatPatrimoine
          lignes={lignes}
          total={situationParc(biens, suivi.valeurs, jour)}
        />
        <ListeRappels rappels={rappels(biens, suivi, jour, profil)} />
        <AnneesParc annees={annees} />
      </div>
      <p className="mt-4 text-[0.9375rem] text-muted-foreground">
        Montants à hauteur de votre quote-part. Trésorerie avant impôt : loyers
        et provisions encaissés, moins dépenses et échéances de prêt.
      </p>
    </div>
  );
}

