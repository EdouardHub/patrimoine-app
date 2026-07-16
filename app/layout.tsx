import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // NOTE: nom du produit provisoire ("Mes biens"), le vrai nom sera choisi plus tard
  title: "Mes biens — Suivi et optimisation fiscale de vos biens locatifs",
  description:
    "Suivez la rentabilité, le cash-flow et la fiscalité de vos biens locatifs, bien par bien : parkings, garages, box, appartements nus et meublés (LMNP). Simulateur sans compte, checklist des leviers et comparateur micro / réel, sources officielles à l'appui.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
