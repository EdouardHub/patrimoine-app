"use client";

import { Trash2 } from "lucide-react";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from "@/components/liquid-glass/glass-dialog";
import { supprimerBien } from "@/app/app/biens/actions";
import { useGeste } from "@/components/suivi/soumission";

/** Suppression en deux temps : le suivi part avec la fiche, la question le dit. */
export function BoutonSupprimer({ bienId, nom }: { bienId: string; nom: string }) {
  const { lancer, enCours, erreur } = useGeste();
  return (
    <div className="flex flex-wrap items-center gap-3">
      {erreur && (
        <p role="alert" className="font-semibold text-destructive">
          {erreur}
        </p>
      )}
      <GlassDialog alert>
        <GlassDialogTrigger asChild disabled={enCours}>
          <button type="button" className="bouton-2">
            <Trash2 aria-hidden="true" />
            Supprimer
          </button>
        </GlassDialogTrigger>
        <GlassDialogContent tint={0.86} className="!rounded-[22px] text-encre">
          <GlassDialogTitle>Supprimer « {nom} » ?</GlassDialogTitle>
          <GlassDialogDescription>
            Sa fiche, ses loyers, ses dépenses et ses estimations seront effacés.
            C&apos;est définitif.
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose className="!rounded-coin">Annuler</GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              className="!rounded-coin !bg-[#a63c1c]"
              onClick={() => lancer(() => supprimerBien(bienId))}
            >
              Supprimer
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  );
}
