import Link from "next/link";
import type { Rappel } from "@/lib/agenda";
import { formatDateCourte, insecables } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Resume, Volet } from "./tableau";

const MONTRES = 8;

/** Ce qui attend une action, le plus pressé d'abord. */
export function ListeRappels({
  rappels,
  sansNom = false,
  liens = true,
}: {
  rappels: Rappel[];
  /** Sur la fiche d'un bien, son nom est déjà en tête. */
  sansNom?: boolean;
  /** Faux pour l'exemple de l'accueil, dont les biens n'existent pas. */
  liens?: boolean;
}) {
  if (rappels.length === 0) {
    return (
      <Volet titre="À suivre">
        <p className="px-5 py-3.5 text-muted-foreground">Rien en attente.</p>
      </Volet>
    );
  }
  const reste = rappels.slice(MONTRES);
  return (
    <Volet titre="À suivre">
      <Lignes rappels={rappels.slice(0, MONTRES)} sansNom={sansNom} liens={liens} />
      {reste.length > 0 && (
        <details className="group border-t border-border">
          <Resume>{reste.length} de plus</Resume>
          <div className="border-t border-border">
            <Lignes rappels={reste} sansNom={sansNom} liens={liens} />
          </div>
        </details>
      )}
    </Volet>
  );
}

function Lignes({
  rappels,
  sansNom,
  liens,
}: {
  rappels: Rappel[];
  sansNom: boolean;
  liens: boolean;
}) {
  const grille = "grid gap-x-4 px-5 py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]";
  return (
    <ul className="divide-y divide-border">
      {rappels.map((r, i) => {
        const contenu = (
          <>
            <span
              className={cn(
                "tabular-nums",
                r.urgence === "retard"
                  ? "font-semibold text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {r.urgence === "retard"
                ? "Retard"
                : r.date
                  ? formatDateCourte(r.date)
                  : "À compléter"}
            </span>
            <span>
              {!sansNom && r.nom && (
                <span className="font-semibold">{r.nom}. </span>
              )}
              {insecables(r.texte)}
            </span>
          </>
        );
        return (
          <li key={i}>
            {liens ? (
              <Link
                href={r.href}
                className={cn(grille, "transition-colors hover:bg-muted")}
              >
                {contenu}
              </Link>
            ) : (
              <div className={grille}>{contenu}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
