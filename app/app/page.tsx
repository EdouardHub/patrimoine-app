import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { entreesDe, occupationsDe } from "@/lib/calendrier";
import { lireDossier } from "@/lib/donnees";
import { rappels } from "@/lib/agenda";
import { estCourteDuree } from "@/lib/moteur/famille";
import { batimentDe, mouvementsDe } from "@/lib/quartier";
import {
  anneesSuivies,
  bilanAnnee,
  situationAu,
  situationParc,
} from "@/lib/suivi";
import { Quartier } from "@/components/accueil/quartier";
import { EnTete } from "@/components/app/en-tete";
import { AnneesParc, EtatPatrimoine } from "@/components/suivi/etat-patrimoine";
import { ListeRappels } from "@/components/suivi/liste-rappels";
import { Volet } from "@/components/suivi/tableau";

export const metadata: Metadata = { title: "Accueil — Mes biens" };

/** Ce que l'accueil garde en vue, en jours autour d'aujourd'hui. */
const AVANT = 3;
const HORIZON = 92;

export default async function PageAccueil() {
  const { biens, suivi, profil } = await lireDossier();
  const jour = aujourdhui();

  if (biens.length === 0) {
    return (
      <div>
        <EnTete titre="Accueil" />
        <Volet titre="Aucun bien enregistré" className="mt-6">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 px-5 py-5">
            <Image
              src="/miniatures/terrain.webp"
              width={640}
              height={640}
              sizes="288px"
              alt=""
              className="-mt-20 size-56"
            />
            <div className="min-w-0 flex-1 basis-72">
              <p className="max-w-[62ch]">
                Un nom suffit pour créer une fiche. Prix, prêt, bail et charges
                se complètent ensuite&nbsp;; les loyers et les dépenses se saisissent
                au fil des mois.
              </p>
              <Link href="/app/biens/nouveau" className="bouton mt-4">
                <Plus aria-hidden="true" />
                Ajouter un bien
              </Link>
            </div>
          </div>
        </Volet>
      </div>
    );
  }

  const du = ajouterJours(jour, -AVANT);
  const au = ajouterJours(jour, HORIZON);
  const courtes = new Set(biens.filter(estCourteDuree).map((b) => b.id));
  const mouvements = mouvementsDe(
    biens.flatMap((b) => entreesDe(b, suivi, du, au)),
    courtes
  ).filter((m) => m.date >= du && m.date <= au);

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
      <Quartier
        biens={biens.map((b) => ({
          id: b.id,
          nom: b.nom ?? "Sans nom",
          batiment: batimentDe(b),
          courte: courtes.has(b.id),
          occupations: occupationsDe(b, suivi.evenements).filter(
            (o) => !o.fin || o.fin > du
          ),
        }))}
        mouvements={mouvements}
        jour={jour}
        horizon={HORIZON}
      />
      <div className="mt-8 space-y-6">
        <ListeRappels rappels={rappels(biens, suivi, jour, profil)} />
        <EtatPatrimoine
          lignes={lignes}
          total={situationParc(biens, suivi.valeurs, jour)}
        />
        <AnneesParc annees={annees} />
      </div>
      <p className="mt-4 text-[0.9375rem] text-muted-foreground">
        Montants à hauteur de votre quote-part. Trésorerie avant impôt : loyers
        et provisions encaissés, moins dépenses et échéances de prêt.
      </p>
    </div>
  );
}
