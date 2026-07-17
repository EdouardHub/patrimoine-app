import { FileText } from "lucide-react";
import { VerrouPremium } from "@/components/premium/verrou-premium";

/*
  Aperçu verrouillé de l'aide à la déclaration (non premium). On décrit
  honnêtement ce que l'export contient — sans révéler les montants calculés —
  puis on propose de débloquer. L'export « prêt pour la déclaration » est le
  livrable phare de l'offre Optimisation personnalisée.
*/
export function ApercuDeclarationVerrouille({
  titre,
  sousTitre,
  lignes,
}: {
  titre: string;
  sousTitre?: string;
  lignes: string[];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <span className="rounded-md bg-secondary/15 p-2 text-secondary">
          <FileText className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-lg font-semibold">{titre}</h1>
          {sousTitre && (
            <p className="text-sm text-muted-foreground">{sousTitre}</p>
          )}
        </div>
      </div>

      <p className="mt-5 text-sm text-muted-foreground">
        L&apos;aide à la déclaration reprend vos montants et indique, case par
        case, où les reporter sur votre déclaration 2026. Ce qu&apos;elle
        contient :
      </p>
      <ul className="mt-3 space-y-2">
        {lignes.map((l) => (
          <li key={l} className="flex items-start gap-2 text-sm">
            <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-secondary/60" />
            <span className="text-zinc-300">{l}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <VerrouPremium
          feature="declaration"
          titre="Débloquez votre aide à la déclaration"
          description="Vos cases pré-remplies et prêtes à recopier, calculées sur vos données, imprimables en PDF. Le document qui vous évite l'aller-retour chez le comptable."
        />
      </div>
    </div>
  );
}
