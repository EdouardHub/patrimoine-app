import { Suspense } from "react";
import type { Metadata } from "next";
import { Jeu } from "@/components/partie/jeu";

export const metadata: Metadata = {
  title: "Votre partie, Pierre à pierre",
  robots: { index: false },
};

export default function PagePartie() {
  return (
    <Suspense fallback={null}>
      <Jeu />
    </Suspense>
  );
}
