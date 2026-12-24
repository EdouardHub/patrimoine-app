import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import "../app/maquette.css";
import "./jeu.css";

const registre = Mona_Sans({
  variable: "--font-registre",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
});

export const viewport: Viewport = { themeColor: "#064638" };
export const metadata: Metadata = {
  title: "Pierre à pierre, une vie et ses murs",
  description:
    "Une personne, un métier, un peu d'épargne, et vingt ans devant elle. Des villes à leurs vrais prix, une banque qui dit oui ou non, et les hasards de la vie.",
};

export default function LayoutJeu({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${registre.variable} registre jeu flex min-h-dvh flex-col`}>{children}</div>;
}
