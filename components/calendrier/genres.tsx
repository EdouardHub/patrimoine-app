import {
  BedDouble,
  Bell,
  BrushCleaning,
  ClipboardCheck,
  Eye,
  FileText,
  Receipt,
  ShoppingBag,
  StickyNote,
  Wrench,
} from "lucide-react";
import type { Entree } from "@/lib/calendrier";

type Genre = Entree["genre"];

const ICONES: Record<Genre, React.ComponentType<{ className?: string }>> = {
  sejour: BedDouble,
  menage: BrushCleaning,
  entretien: Wrench,
  achat: ShoppingBag,
  visite: Eye,
  etat_des_lieux: ClipboardCheck,
  echeance: Bell,
  autre: StickyNote,
  depense: Receipt,
  fiche: FileText,
};

export function IconeGenre({
  genre,
  className,
}: {
  genre: Genre;
  className?: string;
}) {
  const Icone = ICONES[genre];
  return <Icone aria-hidden="true" className={className} />;
}

/** Trait d'occupation, commun à la grille et aux frises. */
export const ALLURE_TRAIT =
  "absolute flex items-center overflow-hidden bg-[#cfe3d8] text-[#0a4a35]";
